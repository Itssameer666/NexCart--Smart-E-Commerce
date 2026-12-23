import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BsX,
  BsHeart,
  BsHeartFill,
  BsBagPlus,
  BsDash,
  BsPlus,
  BsShieldCheck,
  BsTruck,
  BsCheck2Circle,
  BsArrowUpRight,
} from 'react-icons/bs';
import { formatPrice, getDiscountPercent } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import { RatingStars } from './ProductCard';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';

function QuickViewContent({ product, closeQuickView }) {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const [qty, setQty] = useState(1);

  const availableStock = Number(product.stock ?? product.stockQuantity ?? 0);
  const isOutOfStock = availableStock <= 0;
  const maxQty = availableStock > 0 ? availableStock : 1;

  const safePrice = Number(product.price) || 0;
  const safeOriginalPrice = Number(product.originalPrice) || safePrice;
  const safeRating = Number(product.rating) || 4.8;
  const safeReviews = Number(product.reviews) || 24;
  const safeHighlights =
    Array.isArray(product.highlights) && product.highlights.length > 0
      ? product.highlights
      : [
          `Authentic ${product.brand || 'NexCart'} ${product.categoryLabel || 'product'}`,
          'Verified genuine quality & sealed unit',
          'Priority doorstep dispatch',
          'Official brand invoice & warranty support',
        ];
  const safeDelivery =
    product.delivery || 'Free White-Glove Delivery & Standard Installation';
  const safeWarranty =
    product.warranty || '1 Year Comprehensive · Manufacturer Warranty';

  const discount = getDiscountPercent(safePrice, safeOriginalPrice);
  const wishlisted = isInWishlist(product.id);

  const handleAdd = async () => {
    const ok = await addToCart(product, qty, true);
    if (ok) closeQuickView();
  };

  return (
    <div
      className="luxe-modal-card p-4 p-md-5"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="nav-icon-btn position-absolute"
        style={{ top: '18px', right: '18px', zIndex: 5 }}
        onClick={closeQuickView}
        aria-label="Close quick view"
      >
        <BsX size={22} />
      </button>

      <div className="row g-4 align-items-center">
        {/* Image */}
        <div className="col-md-5">
          <div
            className="position-relative rounded-4 overflow-hidden bg-alabaster border border-luxe"
            style={{ aspectRatio: '1 / 1' }}
          >
            {discount > 0 && (
              <span className="product-discount-badge">{discount}% OFF</span>
            )}
            <img
              src={product.image || DEFAULT_PRODUCT_IMAGE}
              alt={product.name}
              className="w-100 h-100 object-fit-cover"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
              }}
            />
          </div>
        </div>

        {/* Details */}
        <div className="col-md-7">
          <div className="d-flex align-items-center gap-2 mb-2">
            <span className="product-brand">{product.brand}</span>
            <span className="text-muted-luxe">·</span>
            <span className="small text-muted-luxe">{product.categoryLabel}</span>
            <span className="text-muted-luxe">·</span>
            <span className={`small fw-semibold ${isOutOfStock ? 'text-danger' : 'text-success'}`}>
              {isOutOfStock ? 'Out of Stock' : `${availableStock} in stock`}
            </span>
          </div>

          <h2 className="h4 font-display fw-semibold mb-2 pe-4">{product.name}</h2>

          <div className="d-flex align-items-center gap-2 mb-3">
            <RatingStars rating={safeRating} size={13} />
            <span className="small fw-semibold text-charcoal">
              {safeRating.toFixed(1)}
            </span>
            <span className="small text-muted-luxe">
              ({safeReviews} verified reviews)
            </span>
          </div>

          <div className="d-flex align-items-baseline gap-3 mb-3 pb-3 border-bottom border-luxe">
            <span className="fs-3 fw-bold text-charcoal">
              {formatPrice(safePrice)}
            </span>
            {safeOriginalPrice > safePrice && (
              <span className="text-muted-luxe text-decoration-line-through fs-6">
                {formatPrice(safeOriginalPrice)}
              </span>
            )}
            {discount > 0 && (
              <span className="small fw-semibold text-gold">
                Save {formatPrice(safeOriginalPrice - safePrice)}
              </span>
            )}
          </div>

          <p className="small text-muted-luxe mb-3" style={{ lineHeight: 1.7 }}>
            {product.description || `Explore the ${product.name || 'item'} crafted with precision and backed by official NexCart assurance.`}
          </p>

          {/* Key Highlights */}
          <div className="mb-3">
            <div className="row g-2">
              {safeHighlights.slice(0, 4).map((hl) => (
                <div key={hl} className="col-12 col-sm-6">
                  <div className="d-flex align-items-start gap-2" style={{ fontSize: '0.78rem' }}>
                    <BsCheck2Circle className="text-gold mt-1 flex-shrink-0" size={14} />
                    <span className="text-charcoal">{hl}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery & Warranty Chips */}
          <div className="d-flex flex-wrap gap-2 mb-4">
            <span className="px-2 py-1 rounded bg-alabaster border border-luxe d-inline-flex align-items-center gap-1" style={{ fontSize: '0.74rem' }}>
              <BsTruck className="text-gold" /> {safeDelivery}
            </span>
            <span className="px-2 py-1 rounded bg-alabaster border border-luxe d-inline-flex align-items-center gap-1" style={{ fontSize: '0.74rem' }}>
              <BsShieldCheck className="text-gold" /> {safeWarranty}
            </span>
          </div>

          {/* Quantity & Actions */}
          <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3">
            <div className="cart-qty-control" style={{ height: '46px' }}>
              <button
                type="button"
                className="cart-qty-btn h-100 px-2"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <BsDash size={16} />
              </button>
              <span className="cart-qty-value px-2">{qty}</span>
              <button
                type="button"
                className="cart-qty-btn h-100 px-2"
                disabled={isOutOfStock || qty >= maxQty}
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                aria-label="Increase quantity"
              >
                <BsPlus size={16} />
              </button>
            </div>

            <button
              type="button"
              className="btn-gold flex-grow-1 py-2 px-4"
              style={{ height: '46px', ...(isOutOfStock ? { opacity: 0.6, cursor: 'not-allowed' } : {}) }}
              disabled={isOutOfStock}
              onClick={handleAdd}
            >
              <BsBagPlus size={16} /> {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>

            <button
              type="button"
              className="btn-outline-gold px-3"
              style={{ height: '46px' }}
              onClick={() => toggleWishlist(product)}
              aria-label="Toggle wishlist"
            >
              {wishlisted ? <BsHeartFill className="text-danger" /> : <BsHeart />}
            </button>
          </div>

          <div className="mt-3 pt-3 border-top border-luxe d-flex justify-content-between align-items-center">
            <span className="small text-muted-luxe">
              No-Cost EMI from <strong className="text-charcoal">{formatPrice(Math.round(safePrice / 12))}/mo</strong>
            </span>
            <Link
              to={`/product/${product.id}`}
              onClick={closeQuickView}
              className="small fw-semibold text-gold d-inline-flex align-items-center gap-1"
            >
              Full Specifications <BsArrowUpRight />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickViewModal() {
  const { quickViewProduct, closeQuickView } = useStore();

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape' && quickViewProduct) closeQuickView();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [quickViewProduct, closeQuickView]);

  if (!quickViewProduct) return null;

  return (
    <>
      <div className="luxe-backdrop" onClick={closeQuickView} aria-hidden="true" />
      <div
        className="luxe-modal-wrap"
        role="dialog"
        aria-modal="true"
        aria-label={quickViewProduct.name}
        onClick={closeQuickView}
      >
        <QuickViewContent
          key={quickViewProduct.id}
          product={quickViewProduct}
          closeQuickView={closeQuickView}
        />
      </div>
    </>
  );
}
