import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BsArrowCounterclockwise,
  BsArrowLeft,
  BsArrowRight,
  BsBoxSeam,
  BsCheck2,
  BsCheckCircleFill,
  BsClockHistory,
  BsGeoAlt,
  BsSearch,
  BsShieldCheck,
  BsTruck,
  BsXCircleFill,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/storeData';
import { getUserSession } from '../services/auth.js';
import {
  cancelOrder,
  getOrderDetails,
  getOrderHistory,
} from '../services/orderService';
import './MyOrdersPage.css';

const TRACKING_STAGES = [
  {
    key: 'PENDING',
    label: 'Order Placed',
    subtitle: 'Awaiting confirmation',
    icon: BsClockHistory,
  },
  {
    key: 'CONFIRMED',
    label: 'Confirmed',
    subtitle: 'Verified by store',
    icon: BsCheck2,
  },
  {
    key: 'PROCESSING',
    label: 'Processing',
    subtitle: 'Packing & QC',
    icon: BsBoxSeam,
  },
  {
    key: 'SHIPPED',
    label: 'Shipped',
    subtitle: 'Out on transit',
    icon: BsTruck,
  },
  {
    key: 'DELIVERED',
    label: 'Delivered',
    subtitle: 'Arrived safely',
    icon: BsCheckCircleFill,
  },
];

const STATUS_META = {
  PAYMENT_PENDING: {
    label: 'Awaiting Payment',
    badgeClass: 'pending',
    message: 'Your online payment is awaiting confirmation from Razorpay.',
  },
  PENDING: {
    label: 'Pending Confirmation',
    badgeClass: 'pending',
    message: 'Your order has been received and is awaiting store confirmation.',
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass: 'confirmed',
    message: 'Great news! Your order is confirmed and scheduled for packing.',
  },
  PROCESSING: {
    label: 'Processing',
    badgeClass: 'processing',
    message: 'Your items are undergoing quality inspection and white-glove packaging.',
  },
  SHIPPED: {
    label: 'Shipped',
    badgeClass: 'shipped',
    message: 'Your shipment is on the way with our delivery partner.',
  },
  DELIVERED: {
    label: 'Delivered',
    badgeClass: 'delivered',
    message: 'Delivered to your shipping address. Thank you for shopping with NexCart!',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'cancelled',
    message: 'This order was cancelled and reserved stock has been released.',
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass: 'rejected',
    message: 'This order could not be fulfilled and was declined by the store.',
  },
};

function getStageIndex(rawStatus) {
  const upper = String(rawStatus || 'PENDING').trim().toUpperCase();
  const idx = TRACKING_STAGES.findIndex((s) => s.key === upper);
  return idx >= 0 ? idx : 0;
}

function formatOrderDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function TrackingTimeline({ status }) {
  const upper = String(status || 'PENDING').trim().toUpperCase();
  const meta = STATUS_META[upper] || STATUS_META.PENDING;

  if (upper === 'PAYMENT_PENDING') {
    return (
      <div
        className="tracking-cancelled-banner"
        style={{
          background: '#fffaf0',
          borderColor: '#f0d890',
          color: '#7c5d12',
        }}
      >
        <BsClockHistory size={22} className="flex-shrink-0" />
        <div>
          <div className="fw-bold small">Awaiting Online Payment Confirmation</div>
          <div className="small opacity-75">{meta.message}</div>
        </div>
      </div>
    );
  }

  if (upper === 'CANCELLED' || upper === 'REJECTED') {
    return (
      <div className="tracking-cancelled-banner">
        <BsXCircleFill size={22} className="flex-shrink-0" />
        <div>
          <div className="fw-bold small">
            Order {upper === 'CANCELLED' ? 'Cancelled' : 'Rejected'}
          </div>
          <div className="small opacity-75">{meta.message}</div>
        </div>
      </div>
    );
  }

  const activeIndex = getStageIndex(upper);

  return (
    <div className="tracking-stepper-box">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom border-luxe">
        <span className="small fw-semibold text-charcoal d-inline-flex align-items-center gap-2">
          <BsTruck className="text-gold" /> Live Shipment Tracking
        </span>
        <span className="small text-muted">{meta.message}</span>
      </div>

      <div className="tracking-steps">
        {TRACKING_STAGES.map((stage, idx) => {
          const StepIcon = stage.icon;
          const isDone = idx < activeIndex || upper === 'DELIVERED';
          const isActive = idx === activeIndex && upper !== 'DELIVERED';
          return (
            <div
              key={stage.key}
              className={`tracking-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}
            >
              <div className="tracking-step-dot">
                <StepIcon size={15} />
              </div>
              <div>
                <div className="tracking-step-title">{stage.label}</div>
                <div className="tracking-step-sub">{stage.subtitle}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightedParam = searchParams.get('orderId') || '';

  const { user, addToast } = useStore();
  const activeUser = user || getUserSession();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(Boolean(activeUser?.email));
  const [errorMsg, setErrorMsg] = useState('');
  const [filterTab, setFilterTab] = useState('ALL');
  const [trackInput, setTrackInput] = useState(highlightedParam);
  const [trackingLookupLoading, setTrackingLookupLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState(() => {
    const digits = highlightedParam.replace(/\D/g, '');
    return digits ? Number(digits) : null;
  });

  const loadOrders = useCallback(async () => {
    const current = user || getUserSession();
    if (!current?.email) return;

    await Promise.resolve();
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getOrderHistory();
      const list = Array.isArray(res?.data) ? res.data : [];
      setOrders(list);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (typeof err.response?.data === 'string' ? err.response.data : null) ||
        err.message ||
        'Could not load your orders from the server.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!activeUser?.email) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOrders();
    });
    return () => {
      active = false;
    };
  }, [activeUser?.email, loadOrders]);

  const handleTrackLookup = async (e) => {
    e.preventDefault();
    const numericStr = trackInput.replace(/\D/g, '');
    if (!numericStr) {
      setHighlightedOrderId(null);
      setSearchParams({}, { replace: true });
      return;
    }
    const targetId = Number(numericStr);
    setTrackingLookupLoading(true);
    try {
      const res = await getOrderDetails(targetId);
      const found = res?.data;
      if (found?.orderId) {
        setOrders((prev) => {
          const exists = prev.some((o) => Number(o.orderId) === Number(found.orderId));
          return exists
            ? prev.map((o) => (Number(o.orderId) === Number(found.orderId) ? found : o))
            : [found, ...prev];
        });
        setHighlightedOrderId(found.orderId);
        setFilterTab('ALL');
        setSearchParams({ orderId: String(found.orderId) }, { replace: true });
        addToast(`Tracking live status for Order #NEX-${found.orderId}.`, 'success', 'Order Found');
      }
    } catch (err) {
      addToast(
        err.response?.data?.message || `Order #${targetId} was not found for your account.`,
        'error',
        'Track Order'
      );
    } finally {
      setTrackingLookupLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(`Cancel Order #NEX-${orderId}? Only pending orders can be cancelled.`)) {
      return;
    }
    setCancellingId(orderId);
    try {
      const res = await cancelOrder(orderId);
      const updated = res?.data;
      setOrders((prev) =>
        prev.map((o) =>
          Number(o.orderId) === Number(orderId)
            ? updated || { ...o, orderStatus: 'CANCELLED' }
            : o
        )
      );
      addToast(`Order #NEX-${orderId} has been cancelled.`, 'info', 'Order Cancelled');
    } catch (err) {
      addToast(
        err.response?.data?.message || err.message || 'Could not cancel this order.',
        'error',
        'Cancel Failed'
      );
    } finally {
      setCancellingId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    let list = Array.isArray(orders) ? orders : [];
    if (filterTab === 'ACTIVE') {
      list = list.filter((o) =>
        ['PAYMENT_PENDING', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(
          String(o.orderStatus || '').toUpperCase()
        )
      );
    } else if (filterTab === 'DELIVERED') {
      list = list.filter(
        (o) => String(o.orderStatus || '').toUpperCase() === 'DELIVERED'
      );
    } else if (filterTab === 'CANCELLED') {
      list = list.filter((o) =>
        ['CANCELLED', 'REJECTED'].includes(String(o.orderStatus || '').toUpperCase())
      );
    }
    if (highlightedOrderId) {
      list = [...list].sort((a, b) =>
        Number(a.orderId) === highlightedOrderId
          ? -1
          : Number(b.orderId) === highlightedOrderId
          ? 1
          : 0
      );
    }
    return list;
  }, [orders, filterTab, highlightedOrderId]);

  if (!activeUser?.email) {
    return (
      <div className="orders-page py-5">
        <div className="container-xxl text-center py-5">
          <div
            className="d-inline-flex align-items-center justify-content-center rounded-circle bg-alabaster border border-luxe mb-3"
            style={{ width: '76px', height: '76px' }}
          >
            <BsTruck size={30} className="text-gold" />
          </div>
          <h1 className="h3 font-display fw-bold mb-2">Track Your Orders</h1>
          <p className="text-muted small mb-4">
            Sign in to view your order history, live shipment status, and delivery tracking.
          </p>
          <button
            type="button"
            className="btn-gold py-2 px-4"
            onClick={() => navigate('/login')}
          >
            Sign In to Continue <BsArrowRight />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="orders-page">
      {/* Page Header */}
      <header className="orders-header mb-4">
        <div className="container-xxl">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <Link
                to="/profile"
                className="btn btn-sm btn-link text-decoration-none text-muted p-0 d-inline-flex align-items-center gap-1 mb-2"
              >
                <BsArrowLeft /> Back to Profile
              </Link>
              <h1 className="h3 font-display fw-bold mb-1">My Orders &amp; Live Tracking</h1>
              <p className="text-muted small mb-0">
                Track your order progress from confirmation to doorstep delivery.
              </p>
            </div>
            <button
              type="button"
              className="btn-outline-gold py-2 px-3 d-inline-flex align-items-center gap-2"
              onClick={loadOrders}
              disabled={loading}
            >
              <BsArrowCounterclockwise /> {loading ? 'Refreshing…' : 'Refresh Status'}
            </button>
          </div>
        </div>
      </header>

      <div className="container-xxl">
        {/* Quick Order Tracking Search Bar */}
        <form onSubmit={handleTrackLookup} className="track-search-bar mb-4">
          <div className="position-relative flex-grow-1" style={{ minWidth: '220px' }}>
            <BsSearch
              size={14}
              className="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted"
            />
            <input
              type="text"
              className="track-search-input w-100"
              placeholder="Enter Order ID to track (e.g. NEX-12 or 12)"
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn-gold py-2 px-4"
            disabled={trackingLookupLoading}
          >
            {trackingLookupLoading ? 'Tracking…' : 'Track Order'}
          </button>
          {highlightedOrderId && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary py-2 px-3"
              onClick={() => {
                setTrackInput('');
                setHighlightedOrderId(null);
                setSearchParams({}, { replace: true });
              }}
            >
              Show All
            </button>
          )}
        </form>

        {/* Filter Pills */}
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
          <div className="d-flex flex-wrap gap-2">
            {[
              { id: 'ALL', label: `All Orders (${orders.length})` },
              { id: 'ACTIVE', label: 'In Progress' },
              { id: 'DELIVERED', label: 'Delivered' },
              { id: 'CANCELLED', label: 'Cancelled / Rejected' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`order-filter-pill ${filterTab === tab.id ? 'active' : ''}`}
                onClick={() => setFilterTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="small text-muted d-inline-flex align-items-center gap-1">
            <BsShieldCheck className="text-gold" /> Live synced with store backend
          </span>
        </div>

        {/* Orders Content */}
        {loading && orders.length === 0 ? (
          <div className="user-order-card text-center py-5 text-muted small">
            Loading your orders and tracking status…
          </div>
        ) : errorMsg ? (
          <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span className="small">{errorMsg}</span>
            <button type="button" className="btn btn-sm btn-outline-dark" onClick={loadOrders}>
              Retry
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="user-order-card text-center py-5">
            <BsBoxSeam size={34} className="text-gold mb-2" />
            <h2 className="h5 font-display fw-bold mb-1">No Orders Found</h2>
            <p className="text-muted small mb-4">
              {orders.length === 0
                ? 'You have not placed any orders yet. Explore our collection to get started.'
                : 'No orders match the selected filter.'}
            </p>
            <Link to="/shop" className="btn-gold py-2 px-4 text-decoration-none">
              Browse Products <BsArrowRight />
            </Link>
          </div>
        ) : (
          <div className="d-flex flex-column gap-4">
            {filteredOrders.map((order) => {
              const rawStatus = String(order.orderStatus || 'PENDING').trim().toUpperCase();
              const rawPayment = String(order.paymentMethod || 'COD').trim().toUpperCase();
              const paymentLabel =
                rawPayment === 'RAZORPAY'
                  ? 'Online Payment (Razorpay)'
                  : rawPayment === 'COD'
                  ? 'Cash on Delivery (COD)'
                  : order.paymentMethod || 'COD';
              const meta = STATUS_META[rawStatus] || STATUS_META.PENDING;
              const isHighlighted = Number(order.orderId) === Number(highlightedOrderId);
              const canCancel = rawStatus === 'PENDING' && rawPayment !== 'RAZORPAY';

              return (
                <article
                  key={order.orderId}
                  className={`user-order-card ${isHighlighted ? 'highlighted' : ''}`}
                >
                  {/* Top Bar */}
                  <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 pb-3 border-bottom border-luxe">
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <span className="fw-bold text-charcoal font-monospace fs-6">
                          Order #NEX-{order.orderId}
                        </span>
                        <span className={`order-status-pill ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      <div className="small text-muted">
                        Placed on {formatOrderDate(order.orderDate)} · Payment:{' '}
                        <strong className="text-charcoal">{paymentLabel}</strong>
                      </div>
                    </div>

                    <div className="text-sm-end">
                      <div className="small text-muted">Total Amount</div>
                      <div className="fs-5 fw-bold text-charcoal">
                        {formatPrice(Number(order.totalAmount) || 0)}
                      </div>
                    </div>
                  </div>

                  {/* Live Tracking Timeline */}
                  <TrackingTimeline status={rawStatus} />

                  {/* Items & Delivery Info */}
                  <div className="row g-3 mt-1">
                    <div className="col-12 col-lg-7">
                      <div className="p-3 rounded-3 bg-alabaster border border-luxe h-100">
                        <div className="small fw-bold text-uppercase text-muted mb-2" style={{ letterSpacing: '0.06em' }}>
                          Ordered Items ({Array.isArray(order.items) ? order.items.length : 0})
                        </div>
                        <div className="d-flex flex-column gap-2">
                          {(Array.isArray(order.items) ? order.items : []).map((item, idx) => (
                            <div
                              key={`${item.productId || idx}`}
                              className="d-flex justify-content-between align-items-center small py-1 border-bottom border-luxe"
                            >
                              <div>
                                <span className="fw-semibold text-charcoal">{item.productName}</span>
                                <span className="text-muted ms-2">
                                  × {item.quantity} ({formatPrice(Number(item.purchasePrice) || 0)} each)
                                </span>
                              </div>
                              <strong className="text-charcoal">
                                {formatPrice(Number(item.lineTotal) || 0)}
                              </strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="col-12 col-lg-5">
                      <div className="p-3 rounded-3 bg-alabaster border border-luxe h-100 d-flex flex-column justify-content-between">
                        <div className="small">
                          <div className="fw-bold text-uppercase text-muted mb-2 d-flex align-items-center gap-1" style={{ letterSpacing: '0.06em' }}>
                            <BsGeoAlt className="text-gold" /> Delivery Destination
                          </div>
                          <div className="fw-semibold text-charcoal">{order.deliveryFullName}</div>
                          <div className="text-muted">{order.deliveryAddressLine}</div>
                          <div className="text-muted">
                            {order.deliveryCity}, {order.deliveryState} -{' '}
                            <strong className="text-charcoal">{order.deliveryPincode}</strong>
                          </div>
                          <div className="text-muted mt-1">Phone: {order.deliveryPhone}</div>
                        </div>

                        {canCancel ? (
                          <div className="mt-3 pt-2 border-top border-luxe d-flex justify-content-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={cancellingId === order.orderId}
                              onClick={() => handleCancelOrder(order.orderId)}
                            >
                              {cancellingId === order.orderId ? 'Cancelling…' : 'Cancel Order'}
                            </button>
                          </div>
                        ) : rawStatus === 'PENDING' && rawPayment === 'RAZORPAY' ? (
                          <div className="mt-3 pt-2 border-top border-luxe text-muted" style={{ fontSize: '0.76rem' }}>
                            Paid online via Razorpay. Cancellation requires admin refund processing.
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
