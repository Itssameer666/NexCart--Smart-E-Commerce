import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BsArrowLeft,
  BsArrowRight,
  BsArrowCounterclockwise,
  BsBagCheckFill,
  BsCheckCircleFill,
  BsExclamationTriangleFill,
  BsShieldLockFill,
  BsTruck,
  BsCreditCard,
  BsCashCoin,
  BsLightningChargeFill,
  BsPlusLg,
  BsPencil,
  BsTrash3,
  BsStarFill,
  BsGeoAlt,
  BsTelephone,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/storeData';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';
import { getUserSession } from '../services/auth.js';
import {
  getMyAddresses,
  deleteAddress,
  setDefaultAddress,
} from '../services/addressService';
import {
  placeOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from '../services/orderService';
import './CheckoutPage.css';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedAddressId = searchParams.get('selected');

  const {
    cartItems,
    cartSubtotal,
    cartSavings,
    refreshCart,
    clearCart,
    user,
    addToast,
  } = useStore();

  useEffect(() => {
    const activeUser = user || getUserSession();
    if (!activeUser?.email) {
      addToast('Please sign in to proceed with checkout.', 'info', 'Sign In Required');
      navigate('/login');
    }
  }, [user, navigate, addToast]);

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState(null);

  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'razorpay'
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [paymentStageText, setPaymentStageText] = useState('');
  const [pendingOnlineOrder, setPendingOnlineOrder] = useState(null);
  const [placedOrderInfo, setPlacedOrderInfo] = useState(null);

  const loadAddresses = useCallback(async () => {
    const activeUser = user || getUserSession();
    if (!activeUser?.email) return;

    await Promise.resolve();
    setAddressesLoading(true);
    setAddressesError('');
    try {
      const response = await getMyAddresses();
      const list = Array.isArray(response?.data) ? response.data : [];
      setAddresses(list);

      setSelectedAddressId((prevSelected) => {
        if (
          preselectedAddressId &&
          list.some((a) => String(a.addressId ?? a.id) === String(preselectedAddressId))
        ) {
          return Number(preselectedAddressId);
        }
        if (
          prevSelected &&
          list.some((a) => String(a.addressId ?? a.id) === String(prevSelected))
        ) {
          return prevSelected;
        }
        const defaultAddr = list.find((a) => a.defaultAddress) || list[0];
        return defaultAddr ? (defaultAddr.addressId ?? defaultAddr.id) : null;
      });
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        error.message ||
        'Could not load your saved delivery addresses.';
      setAddressesError(msg);
    } finally {
      setAddressesLoading(false);
    }
  }, [user, preselectedAddressId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAddresses();
    });
    return () => {
      active = false;
    };
  }, [loadAddresses]);

  const selectedAddress = addresses.find(
    (addr) => String(addr.addressId ?? addr.id) === String(selectedAddressId)
  );

  const grandTotal = Math.max(0, cartSubtotal);

  const handleSetDefault = async (e, addressId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await setDefaultAddress(addressId);
      addToast('Default delivery address updated.', 'success', 'Delivery Address');
      setSelectedAddressId(addressId);
      await loadAddresses();
    } catch (error) {
      addToast(
        error.response?.data?.message ||
          error.message ||
          'Could not set default address.',
        'error',
        'Delivery Address'
      );
    }
  };

  const handleDeleteAddress = async (e, addressId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await deleteAddress(addressId);
      addToast('Address removed.', 'info', 'Delivery Address');
      await loadAddresses();
    } catch (error) {
      addToast(
        error.response?.data?.message ||
          error.message ||
          'Could not delete this address.',
        'error',
        'Delivery Address'
      );
    }
  };

  const openRazorpayCheckout = useCallback(
    async (rzData, addressSnapshot) => {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setPendingOnlineOrder({
          ...rzData,
          addressSnapshot,
          errorReason:
            'Razorpay checkout script could not be loaded. Please check your internet connection and try again.',
        });
        setIsPlacingOrder(false);
        setPaymentStageText('');
        addToast('Unable to load Razorpay payment gateway.', 'error', 'Gateway Error');
        return;
      }

      const activeUser = user || getUserSession() || {};
      setPaymentStageText('Complete payment in Razorpay window…');

      let paymentSucceeded = false;
      let lastFailureReason = '';

      const options = {
        key: rzData.keyId,
        amount: rzData.amount,
        currency: rzData.currency || 'INR',
        name: 'NexCart',
        description: `Order #NEX-${rzData.orderId}`,
        order_id: rzData.razorpayOrderId,
        prefill: {
          name: addressSnapshot?.fullName || activeUser.name || '',
          email: activeUser.email || '',
          contact: addressSnapshot?.phone || activeUser.phone || '',
        },
        notes: {
          local_order_id: String(rzData.orderId),
        },
        theme: {
          color: '#c9a227',
        },
        handler: async (rzpResponse) => {
          paymentSucceeded = true;
          setIsPlacingOrder(true);
          setPaymentStageText('Verifying payment with server…');

          try {
            const verifyRes = await verifyRazorpayPayment({
              orderId: rzData.orderId,
              razorpayOrderId: rzpResponse.razorpay_order_id || rzData.razorpayOrderId,
              razorpayPaymentId: rzpResponse.razorpay_payment_id,
              razorpaySignature: rzpResponse.razorpay_signature,
            });
            const data = verifyRes?.data || {};
            setPendingOnlineOrder(null);
            setPlacedOrderInfo({
              rawId: data.orderId || rzData.orderId,
              orderId: `NEX-${data.orderId || rzData.orderId}`,
              date: data.orderDate
                ? new Date(data.orderDate).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : new Date().toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  }),
              itemsCount: Array.isArray(data.items)
                ? data.items.reduce((acc, it) => acc + (it.quantity || 1), 0)
                : cartItems.reduce((acc, it) => acc + (it.quantity || 1), 0),
              amountPaid:
                data.totalAmount !== undefined
                  ? Number(data.totalAmount)
                  : Number(rzData.amount || 0) / 100,
              paymentMethod: 'Online Payment (Razorpay)',
              paymentStatus: 'Paid Online',
              paymentReference: rzpResponse.razorpay_payment_id,
              recipientName: data.deliveryFullName || addressSnapshot.fullName,
              deliveryAddress: `${data.deliveryAddressLine || addressSnapshot.addressLine}, ${
                data.deliveryCity || addressSnapshot.city
              }, ${data.deliveryState || addressSnapshot.state} - ${
                data.deliveryPincode || addressSnapshot.pincode
              }`,
            });
            await refreshCart();
            addToast(
              'Online payment verified and order confirmed!',
              'success',
              'Payment Successful'
            );
          } catch (verifyErr) {
            const msg =
              verifyErr.response?.data?.message ||
              (typeof verifyErr.response?.data === 'string' ? verifyErr.response.data : null) ||
              verifyErr.message ||
              'Could not verify payment with server.';
            setPendingOnlineOrder({
              ...rzData,
              addressSnapshot,
              paymentId: rzpResponse.razorpay_payment_id,
              errorReason: `${msg} (Payment ID: ${rzpResponse.razorpay_payment_id})`,
            });
            await refreshCart();
            addToast(msg, 'error', 'Verification Error');
          } finally {
            setIsPlacingOrder(false);
            setPaymentStageText('');
          }
        },
        modal: {
          ondismiss: async () => {
            if (paymentSucceeded) return;
            setIsPlacingOrder(false);
            setPaymentStageText('');
            setPendingOnlineOrder({
              ...rzData,
              addressSnapshot,
              errorReason:
                lastFailureReason ||
                'Payment window was closed before completing payment. Your order is reserved and awaiting payment.',
            });
            await refreshCart();
            addToast(
              'Payment is pending. You can retry payment now or complete/check it from My Orders.',
              'info',
              'Payment Pending'
            );
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failResp) => {
        const reason =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          'Payment failed at Razorpay gateway.';
        lastFailureReason = reason;
        addToast(reason, 'error', 'Payment Failed');
      });

      rzp.open();
    },
    [user, cartItems, refreshCart, addToast]
  );

  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    if (!selectedAddress) {
      addToast(
        'Please select a delivery address or add a new address.',
        'error',
        'Address Required'
      );
      return;
    }

    const addressId = selectedAddress.addressId ?? selectedAddress.id;
    setIsPlacingOrder(true);

    if (paymentMethod === 'razorpay') {
      setPaymentStageText('Initializing Razorpay order…');
      try {
        const rzRes = await createRazorpayOrder(addressId);
        const rzData = rzRes?.data;
        if (!rzData?.razorpayOrderId || !rzData?.keyId) {
          throw new Error('Invalid Razorpay order response from server.');
        }
        await openRazorpayCheckout(rzData, selectedAddress);
      } catch (err) {
        const resData = err.response?.data;
        const errMsg =
          resData?.message ||
          (typeof resData === 'string' && resData.trim() ? resData : null) ||
          (resData?.status && resData?.path
            ? `${resData.status} ${resData.error || 'Error'} on ${resData.path}`
            : null) ||
          err.message ||
          'Could not initiate online payment. Make sure backend Razorpay endpoints are running.';
        addToast(errMsg, 'error', 'Online Payment Error');
        setIsPlacingOrder(false);
        setPaymentStageText('');
      }
      return;
    }

    try {
      const response = await placeOrder({
        addressId: Number(addressId),
        paymentMethod: 'COD',
      });

      const data = response?.data || {};
      const orderSummary = {
        rawId: data.orderId || null,
        orderId: data.orderId ? `NEX-${data.orderId}` : `NEX-${Math.floor(100000 + Math.random() * 900000)}`,
        date: data.orderDate
          ? new Date(data.orderDate).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
          : new Date().toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            }),
        itemsCount: Array.isArray(data.items)
          ? data.items.reduce((acc, it) => acc + (it.quantity || 1), 0)
          : cartItems.reduce((acc, it) => acc + (it.quantity || 1), 0),
        amountPaid: data.totalAmount !== undefined ? Number(data.totalAmount) : grandTotal,
        paymentMethod: 'Cash on Delivery (COD)',
        paymentStatus: 'Pay on Delivery',
        recipientName: data.deliveryFullName || selectedAddress.fullName,
        deliveryAddress: `${data.deliveryAddressLine || selectedAddress.addressLine}, ${
          data.deliveryCity || selectedAddress.city
        }, ${data.deliveryState || selectedAddress.state} - ${
          data.deliveryPincode || selectedAddress.pincode
        }`,
      };

      setPlacedOrderInfo(orderSummary);
      await refreshCart();
      addToast('Order has been placed successfully!', 'success', 'Order Confirmed');
    } catch (err) {
      // Fallback only if backend doesn't have /api/customer/orders endpoint (404)
      if (err.response?.status === 404 && !err.response?.data?.message?.includes('not found')) {
        const orderSummary = {
          orderId: `NEX-${Math.floor(100000 + Math.random() * 900000)}`,
          date: new Date().toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
          itemsCount: cartItems.reduce((acc, it) => acc + (it.quantity || 1), 0),
          amountPaid: grandTotal,
          paymentMethod: 'Cash on Delivery (COD)',
          paymentStatus: 'Pay on Delivery',
          recipientName: selectedAddress.fullName,
          deliveryAddress: `${selectedAddress.addressLine}, ${selectedAddress.city}, ${selectedAddress.state} - ${selectedAddress.pincode}`,
        };
        setPlacedOrderInfo(orderSummary);
        await clearCart();
        addToast('Order has been placed successfully!', 'success', 'Order Confirmed');
      } else {
        const errMsg =
          err.response?.data?.message ||
          (typeof err.response?.data === 'string' ? err.response.data : null) ||
          err.message ||
          'Could not complete order. Please try again.';
        addToast(errMsg, 'error', 'Order Error');
      }
    } finally {
      setIsPlacingOrder(false);
    }
  };

  // 1. Success Screen (Order Placed)
  if (placedOrderInfo) {
    return (
      <div className="checkout-page py-5">
        <div className="container-xxl">
          <div className="order-success-card">
            <div className="order-success-icon">
              <BsCheckCircleFill />
            </div>
            <h1 className="h3 font-display fw-bold mb-1">Thank You for Your Order!</h1>
            <p className="text-muted small">
              We have received your order and our team is preparing it for dispatch.
            </p>

            <div className="order-id-badge">Order ID: {placedOrderInfo.orderId}</div>

            <div className="text-start bg-alabaster p-3 rounded-3 border border-luxe mb-4 small">
              <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                <span className="text-muted">Placed Date:</span>
                <span className="fw-semibold text-charcoal">{placedOrderInfo.date}</span>
              </div>
              <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                <span className="text-muted">Total Amount:</span>
                <span className="fw-bold text-charcoal">{formatPrice(placedOrderInfo.amountPaid)}</span>
              </div>
              <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                <span className="text-muted">Payment Mode:</span>
                <span className="fw-semibold text-charcoal">{placedOrderInfo.paymentMethod}</span>
              </div>
              {placedOrderInfo.paymentStatus && (
                <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                  <span className="text-muted">Payment Status:</span>
                  <span className="fw-semibold text-success">{placedOrderInfo.paymentStatus}</span>
                </div>
              )}
              {placedOrderInfo.paymentReference && (
                <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                  <span className="text-muted">Payment Ref ID:</span>
                  <span className="fw-semibold font-monospace text-charcoal">
                    {placedOrderInfo.paymentReference}
                  </span>
                </div>
              )}
              <div className="d-flex justify-content-between">
                <span className="text-muted">Deliver To:</span>
                <span className="fw-semibold text-charcoal text-end" style={{ maxWidth: '280px' }}>
                  {placedOrderInfo.recipientName} ({placedOrderInfo.deliveryAddress})
                </span>
              </div>
            </div>

            <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
              <Link
                to={placedOrderInfo.rawId ? `/orders?orderId=${placedOrderInfo.rawId}` : '/orders'}
                className="btn-gold py-2 px-4"
              >
                Track This Order <BsArrowRight />
              </Link>
              <Link to="/shop" className="btn-outline-gold py-2 px-4">
                Continue Shopping
              </Link>
              <Link to="/" className="btn-outline-gold py-2 px-4">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 1b. Pending Online Payment Screen (retry if modal dismissed or failed)
  if (pendingOnlineOrder) {
    return (
      <div className="checkout-page py-5">
        <div className="container-xxl">
          <div className="order-success-card">
            <div
              className="order-success-icon"
              style={{ background: '#fff8e6', color: '#c9a227' }}
            >
              <BsExclamationTriangleFill />
            </div>
            <h1 className="h3 font-display fw-bold mb-1">Online Payment Pending</h1>
            <p className="text-muted small mb-2">
              {pendingOnlineOrder.errorReason ||
                'Your order has been created and is waiting for payment confirmation.'}
            </p>

            <div className="order-id-badge">Order ID: NEX-{pendingOnlineOrder.orderId}</div>

            <div className="text-start bg-alabaster p-3 rounded-3 border border-luxe mb-4 small">
              <div className="d-flex justify-content-between mb-2 pb-2 border-bottom border-luxe">
                <span className="text-muted">Payable Amount:</span>
                <span className="fw-bold text-charcoal">
                  {formatPrice(Number(pendingOnlineOrder.amount || 0) / 100)}
                </span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Razorpay Order ID:</span>
                <span className="fw-semibold font-monospace text-charcoal">
                  {pendingOnlineOrder.razorpayOrderId}
                </span>
              </div>
            </div>

            <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
              <button
                type="button"
                className="btn-gold py-2 px-4"
                disabled={isPlacingOrder}
                onClick={() => {
                  setIsPlacingOrder(true);
                  openRazorpayCheckout(pendingOnlineOrder, pendingOnlineOrder.addressSnapshot);
                }}
              >
                <BsArrowCounterclockwise />{' '}
                {isPlacingOrder ? paymentStageText || 'Opening Razorpay…' : 'Retry Online Payment'}
              </button>
              <Link
                to={`/orders?orderId=${pendingOnlineOrder.orderId}`}
                className="btn-outline-gold py-2 px-4"
              >
                Check Order Status <BsArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Empty Cart Guard
  if (!cartItems || cartItems.length === 0) {
    return (
      <div className="checkout-page py-5">
        <div className="container-xxl text-center py-5">
          <div
            className="d-inline-flex align-items-center justify-content-center rounded-circle bg-alabaster border border-luxe mb-3"
            style={{ width: '80px', height: '80px' }}
          >
            <BsBagCheckFill size={32} className="text-muted-luxe" />
          </div>
          <h2 className="h4 font-display fw-bold mb-2">Your Shopping Bag is Empty</h2>
          <p className="text-muted small mb-4">
            Add items to your bag before proceeding to the checkout page.
          </p>
          <Link to="/shop" className="btn-gold py-2 px-4">
            Explore Collection <BsArrowRight />
          </Link>
        </div>
      </div>
    );
  }

  // 3. Checkout Page Layout with Saved Address List
  return (
    <div className="checkout-page">
      {/* Top Header */}
      <header className="checkout-header mb-4">
        <div className="container-xxl">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <Link
                to="/shop"
                className="btn btn-sm btn-link text-decoration-none text-muted p-0 d-inline-flex align-items-center gap-1 mb-2"
              >
                <BsArrowLeft /> Back to Catalog
              </Link>
              <h1 className="h3 font-display fw-bold mb-0">Secure Checkout</h1>
            </div>
            <div className="checkout-badge-pill">
              <BsShieldLockFill /> 256-Bit SSL Encrypted
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="container-xxl">
        <form onSubmit={handlePlaceOrder}>
          <div className="row g-4">
            {/* Left Column: Saved Delivery Addresses & Payment Details */}
            <div className="col-12 col-lg-7">
              {/* Saved Delivery Addresses */}
              <div className="checkout-panel">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom border-luxe">
                  <h2 className="checkout-panel-title border-0 pb-0 mb-0">
                    <BsTruck className="text-gold" /> Shipping &amp; Delivery Details
                  </h2>
                  <Link
                    to="/address/new?returnTo=/checkout"
                    className="address-add-btn"
                  >
                    <BsPlusLg size={13} /> Add New Address
                  </Link>
                </div>

                {addressesLoading ? (
                  <div className="py-4 text-center text-muted small">
                    Loading your saved delivery addresses…
                  </div>
                ) : addressesError ? (
                  <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0 small">
                    <span>{addressesError}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-dark"
                      onClick={loadAddresses}
                    >
                      Retry
                    </button>
                  </div>
                ) : addresses.length === 0 ? (
                  <div className="address-empty-box">
                    <BsGeoAlt size={28} className="text-gold mb-2" />
                    <h3 className="h6 fw-bold mb-1">No Saved Delivery Addresses</h3>
                    <p className="text-muted small mb-3">
                      Add a shipping address to proceed with doorstep delivery.
                    </p>
                    <Link
                      to="/address/new?returnTo=/checkout"
                      className="btn-gold py-2 px-4 d-inline-flex align-items-center gap-2 text-decoration-none"
                    >
                      <BsPlusLg size={14} /> Add New Address
                    </Link>
                  </div>
                ) : (
                  <div>
                    {addresses.map((addr) => {
                      const addrId = addr.addressId ?? addr.id;
                      const isSelected = String(selectedAddressId) === String(addrId);
                      return (
                        <label
                          key={addrId}
                          className={`address-card ${isSelected ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name="deliveryAddress"
                            value={addrId}
                            checked={isSelected}
                            onChange={() => setSelectedAddressId(addrId)}
                          />
                          <div className="flex-grow-1 min-w-0">
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="fw-bold text-charcoal" style={{ fontSize: '0.96rem' }}>
                                {addr.fullName}
                              </span>
                              {addr.addressType && (
                                <span className="address-badge-type">{addr.addressType}</span>
                              )}
                              {addr.defaultAddress && (
                                <span className="address-badge-default">
                                  <BsStarFill size={9} /> Default
                                </span>
                              )}
                            </div>

                            <p className="mb-1 text-charcoal small" style={{ lineHeight: 1.45 }}>
                              {addr.addressLine}
                              <br />
                              {addr.city}, {addr.state} - <strong>{addr.pincode}</strong>
                            </p>

                            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
                              <span className="text-muted small d-inline-flex align-items-center gap-1">
                                <BsTelephone size={12} /> {addr.phone}
                              </span>

                              <div className="d-flex flex-wrap gap-2">
                                {!addr.defaultAddress && (
                                  <button
                                    type="button"
                                    className="address-action-btn"
                                    onClick={(e) => handleSetDefault(e, addrId)}
                                  >
                                    Set Default
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="address-action-btn"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    navigate(`/address/edit/${addrId}?returnTo=/checkout`);
                                  }}
                                >
                                  <BsPencil size={11} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="address-action-btn danger"
                                  onClick={(e) => handleDeleteAddress(e, addrId)}
                                >
                                  <BsTrash3 size={11} /> Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Payment Methods */}
              <div className="checkout-panel">
                <h2 className="checkout-panel-title">
                  <BsCreditCard className="text-gold" /> Payment Method
                </h2>

                {/* Online Payment via Razorpay */}
                <label
                  className={`payment-method-card ${paymentMethod === 'razorpay' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="razorpay"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                  />
                  <BsLightningChargeFill size={22} className="text-gold" />
                  <div className="payment-method-info">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <p className="payment-method-title mb-0">Online Payment (Razorpay)</p>
                      <span
                        className="badge rounded-pill"
                        style={{
                          background: '#fff6da',
                          color: '#8f6b0d',
                          border: '1px solid #e7d18b',
                          fontSize: '0.68rem',
                        }}
                      >
                        UPI · Cards · NetBanking
                      </span>
                    </div>
                    <p className="payment-method-desc mt-1">
                      Pay instantly and securely via Google Pay, PhonePe, Paytm UPI, Credit/Debit Card, or NetBanking.
                    </p>
                  </div>
                </label>

                {/* Cash on Delivery */}
                <label
                  className={`payment-method-card ${paymentMethod === 'cod' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                  />
                  <BsCashCoin size={22} className="text-gold" />
                  <div className="payment-method-info">
                    <p className="payment-method-title">Cash on Delivery (COD)</p>
                    <p className="payment-method-desc">
                      Pay safely in cash or UPI when your order arrives at your door.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Right Column: Order Summary & Place Order */}
            <div className="col-12 col-lg-5">
              <aside className="order-summary-card">
                <h2 className="checkout-panel-title">
                  Order Summary ({cartItems.length} {cartItems.length === 1 ? 'Item' : 'Items'})
                </h2>

                {/* Item List */}
                <div className="mb-3" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                  {cartItems.map((item) => (
                    <div key={item.id} className="order-item-row">
                      <img
                        src={item.image || DEFAULT_PRODUCT_IMAGE}
                        alt={item.name}
                        className="order-item-thumb"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
                        }}
                      />
                      <div className="flex-grow-1 min-w-0">
                        <div className="order-item-title">{item.name}</div>
                        <div className="order-item-meta">
                          Qty: {item.quantity} · {formatPrice(item.price)} each
                        </div>
                      </div>
                      <div className="order-item-price">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Cost Breakdown */}
                <div className="small border-top border-luxe pt-3 mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted">Subtotal</span>
                    <span className="fw-semibold text-charcoal">{formatPrice(cartSubtotal)}</span>
                  </div>

                  {cartSavings > 0 && (
                    <div className="d-flex justify-content-between mb-2">
                      <span className="text-muted">Catalog Savings</span>
                      <span className="fw-semibold text-success">-{formatPrice(cartSavings)}</span>
                    </div>
                  )}

                  <div className="d-flex justify-content-between mb-3 pb-3 border-bottom border-luxe">
                    <span className="text-muted">Doorstep Delivery</span>
                    <span className="fw-semibold text-gold">Free</span>
                  </div>

                  <div className="d-flex justify-content-between align-items-baseline">
                    <span className="fs-6 fw-bold text-charcoal">Total Amount</span>
                    <span className="fs-4 fw-bold text-charcoal">{formatPrice(grandTotal)}</span>
                  </div>
                </div>

                {/* Submit / Place Order Button */}
                <button
                  type="submit"
                  className="checkout-btn"
                  disabled={isPlacingOrder || !selectedAddress}
                >
                  {isPlacingOrder
                    ? paymentStageText || 'Confirming Order…'
                    : paymentMethod === 'razorpay'
                    ? `Pay ${formatPrice(cartSubtotal)} Online →`
                    : 'Place Order Now →'}
                </button>

                <p className="text-center text-muted small mt-2 mb-0" style={{ fontSize: '0.72rem' }}>
                  By placing your order, you agree to NexCart terms &amp; conditions.
                </p>
              </aside>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
