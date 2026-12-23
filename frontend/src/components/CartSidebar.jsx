import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BsArrowRight,
  BsBag,
  BsDash,
  BsEye,
  BsPlus,
  BsShieldCheck,
  BsTrash3,
  BsX,
} from 'react-icons/bs';
import { formatPrice } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import { getUserSession } from '../services/auth.js';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';

export default function CartSidebar() {
  const navigate = useNavigate();
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    cartSavings,
    cartDrawerOpen,
    setCartDrawerOpen,
    cartLoading,
    cartError,
    refreshCart,
    updateCartQuantity,
    removeFromCart,
    openQuickView,
    addToast,
    user,
  } = useStore();

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const activeUser = user || getUserSession();
    if (!activeUser?.email) {
      setCartDrawerOpen(false);
      navigate('/login');
      addToast('Please sign in to view your shopping bag.', 'info', 'Sign In Required');
      return;
    }
    refreshCart();
  }, [cartDrawerOpen, user, navigate, setCartDrawerOpen, refreshCart, addToast]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape' && cartDrawerOpen) {
        setCartDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [cartDrawerOpen, setCartDrawerOpen]);

  if (!cartDrawerOpen) return null;

  const grandTotal = Math.max(0, cartSubtotal);

  const handleCheckout = () => {
    setCartDrawerOpen(false);
    navigate('/checkout');
  };

  return (
    <>
      <div
        className="luxe-backdrop"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="cart-drawer" aria-label="Shopping Bag">
        {/* Header */}
        <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom border-luxe">
          <div className="d-flex align-items-center gap-2">
            <BsBag className="text-gold" size={19} />
            <h2 className="h5 mb-0 font-display fw-semibold">
              Shopping Bag <span className="text-muted-luxe fs-6 font-sans">({cartCount})</span>
            </h2>
          </div>
          <button
            type="button"
            className="nav-icon-btn"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping bag"
          >
            <BsX size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-grow-1 overflow-auto p-4">
          {cartError && cartItems.length > 0 && (
            <div className="alert alert-warning small d-flex justify-content-between align-items-center gap-2">
              <span>{cartError}</span>
              <button type="button" className="btn btn-sm btn-outline-warning" onClick={refreshCart}>
                Retry
              </button>
            </div>
          )}
          {cartLoading && cartItems.length === 0 ? (
            <div className="text-center py-5 text-muted-luxe" role="status">
              Loading your bag from the server...
            </div>
          ) : cartError && cartItems.length === 0 ? (
            <div className="text-center py-5 my-4">
              <p className="small text-danger mb-3">{cartError}</p>
              <button type="button" className="btn-outline-gold py-2 px-3" onClick={refreshCart}>
                Try again
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="text-center py-5 my-4">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle bg-alabaster border border-luxe mb-3"
                style={{ width: '68px', height: '68px' }}
              >
                <BsBag size={26} className="text-muted-luxe" />
              </div>
              <h3 className="h5 font-display mb-2">Your Bag is Empty</h3>
              <p className="small text-muted-luxe mb-4">
                Discover flagship OLED TVs, whisper-quiet ACs, and bespoke appliances curated for modern spaces.
              </p>
              <Link
                to="/shop"
                className="btn-gold"
                onClick={() => setCartDrawerOpen(false)}
              >
                Explore Collection <BsArrowRight />
              </Link>
            </div>
          ) : (
            <>
              {/* Free White-Glove Delivery Notice */}
              <div className="p-3 rounded-3 bg-alabaster border border-luxe mb-4 d-flex align-items-center gap-2 small">
                <BsShieldCheck size={18} className="text-gold flex-shrink-0" />
                <span>
                  Complimentary <strong className="text-charcoal">White-Glove Delivery</strong> unlocked for your bag.
                </span>
              </div>

              {/* Cart Item List */}
              <div className="d-flex flex-column gap-3">
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="d-flex gap-3 p-3 rounded-3 border border-luxe bg-pure"
                  >
                    <Link
                      to={`/product/${item.id}`}
                      onClick={() => setCartDrawerOpen(false)}
                      className="flex-shrink-0 rounded-2 overflow-hidden bg-alabaster border border-luxe"
                      style={{ width: '78px', height: '78px' }}
                    >
                      <img
                        src={item.image || DEFAULT_PRODUCT_IMAGE}
                        alt={item.name}
                        className="w-100 h-100 object-fit-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
                        }}
                      />
                    </Link>

                    <div className="flex-grow-1 min-w-0">
                      <div className="d-flex align-items-start justify-content-between gap-2">
                        <Link
                          to={`/product/${item.id}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="small fw-semibold text-charcoal lh-sm"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {item.name}
                        </Link>
                        <div className="d-flex align-items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm p-1 text-muted-luxe border-0 bg-transparent"
                            onClick={() => {
                              setCartDrawerOpen(false);
                              openQuickView(item);
                            }}
                            aria-label={`Quick view ${item.name}`}
                            title="Quick View"
                          >
                            <BsEye size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm p-1 text-muted-luxe border-0 bg-transparent"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`Remove ${item.name}`}
                            title="Remove item"
                          >
                            <BsTrash3 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="text-muted-luxe mt-1" style={{ fontSize: '0.72rem' }}>
                        {item.brand} · {item.categoryLabel}
                      </div>

                      <div className="d-flex align-items-center justify-content-between mt-2">
                        <div className="cart-qty-control">
                          <button
                            type="button"
                            className="cart-qty-btn"
                            onClick={() => updateCartQuantity(item.id, -1)}
                            aria-label="Decrease quantity"
                          >
                            <BsDash size={14} />
                          </button>
                          <span className="cart-qty-value">{item.quantity}</span>
                          <button
                            type="button"
                            className="cart-qty-btn"
                            onClick={() => updateCartQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                          >
                            <BsPlus size={14} />
                          </button>
                        </div>

                        <div className="text-end">
                          <div className="small fw-bold text-charcoal">
                            {formatPrice(item.price * item.quantity)}
                          </div>
                          {item.originalPrice > item.price && (
                            <div
                              className="text-muted-luxe text-decoration-line-through"
                              style={{ fontSize: '0.7rem' }}
                            >
                              {formatPrice(item.originalPrice * item.quantity)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer Totals */}
        {cartItems.length > 0 && (
          <div className="p-4 border-top border-luxe bg-alabaster">
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted-luxe">Subtotal</span>
              <span className="fw-semibold text-charcoal">{formatPrice(cartSubtotal)}</span>
            </div>
            {cartSavings > 0 && (
              <div className="d-flex justify-content-between small mb-2">
                <span className="text-muted-luxe">Catalog Savings</span>
                <span className="fw-semibold text-success">-{formatPrice(cartSavings)}</span>
              </div>
            )}
            <div className="d-flex justify-content-between small mb-3 pb-3 border-bottom border-luxe">
              <span className="text-muted-luxe">White-Glove Delivery</span>
              <span className="fw-semibold text-gold">Complimentary</span>
            </div>

            <div className="d-flex justify-content-between align-items-baseline mb-3">
              <span className="fw-semibold text-charcoal">Total Payable</span>
              <span className="fs-5 fw-bold text-charcoal">{formatPrice(grandTotal)}</span>
            </div>

            <button
              type="button"
              className="btn-gold w-100 py-3"
              onClick={handleCheckout}
            >
              Proceed to Checkout <BsArrowRight />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
