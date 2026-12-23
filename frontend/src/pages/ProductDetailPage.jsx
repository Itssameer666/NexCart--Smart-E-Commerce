import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  BsChevronRight,
  BsHeart,
  BsHeartFill,
  BsBagPlus,
  BsDash,
  BsPlus,
  BsShieldCheck,
  BsTruck,
  BsCreditCard2Front,
  BsCheck2Circle,
  BsArrowLeft,
} from 'react-icons/bs';
import { formatPrice, getDiscountPercent } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import { RatingStars } from '../components/ProductCard';
import ProductShowcaseSection from '../components/ProductShowcaseSection';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';
import { getUserSession } from '../services/auth.js';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    products,
    addToCart,
    toggleWishlist,
    isInWishlist,
    addToRecentlyViewed,
    recentlyViewedProducts,
    user,
    addToast,
  } = useStore();

  const [qtyState, setQtyState] = useState({ productId: id, value: 1 });
  const qty = qtyState.productId === id ? qtyState.value : 1;
  const setQty = (updater) => {
    setQtyState((prev) => {
      const current = prev.productId === id ? prev.value : 1;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { productId: id, value: next };
    });
  };

  const product = useMemo(
    () => products.find((p) => String(p.id) === String(id)),
    [products, id]
  );

  useEffect(() => {
    if (product) {
      addToRecentlyViewed(product.id);
    }
  }, [product, addToRecentlyViewed]);

  if (!product) {
    return (
      <div className="container-xxl py-5 text-center page-fade">
        <div className="py-5">
          <h1 className="font-display mb-3">Product Not Found</h1>
          <p className="text-muted-luxe mb-4">
            The flagship item you are looking for may have moved or been updated.
          </p>
          <button type="button" className="btn-gold" onClick={() => navigate('/shop')}>
            <BsArrowLeft /> Return to Collection
          </button>
        </div>
      </div>
    );
  }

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
          'Free doorstep delivery & protective packaging',
          'Official brand invoice & manufacturer support',
        ];
  const safeSpecs =
    product.specs && typeof product.specs === 'object' && Object.keys(product.specs).length > 0
      ? product.specs
      : {
          Brand: product.brand || 'NexCart',
          Category: product.categoryLabel || 'Collection',
          Availability: (product.stock ?? 1) > 0 ? 'In Stock' : 'Available',
          Warranty: product.warranty || '1 Year Official Manufacturer Warranty',
        };
  const safeDelivery =
    product.delivery || 'Free White-Glove Delivery & Standard Installation';
  const safeWarranty =
    product.warranty || '1 Year Comprehensive · Manufacturer Warranty';

  const discount = getDiscountPercent(safePrice, safeOriginalPrice);
  const wishlisted = isInWishlist(product.id);
  const availableStock = Number(product.stock ?? product.stockQuantity ?? 0);
  const isOutOfStock = availableStock <= 0;
  const maxQty = availableStock > 0 ? availableStock : 1;

  const handleBuyNow = async () => {
    const ok = await addToCart(product, qty, false);
    if (!ok) return;
    const activeUser = user || getUserSession();
    if (activeUser?.email) {
      navigate('/checkout');
    } else {
      addToast('Item added to bag! Please sign in to continue to checkout.', 'info', 'Sign In Required');
      navigate('/login');
    }
  };

  const catalogPool = Array.isArray(products) ? products : [];
  const relatedProducts = catalogPool.filter(
    (p) => String(p.id) !== String(product.id) && (p.category === product.category || p.brand === product.brand)
  ).slice(0, 4);

  return (
    <div className="page-fade">
      {/* Breadcrumb Bar */}
      <div className="bg-alabaster border-bottom border-luxe py-3">
        <div className="container-xxl">
          <nav className="d-flex align-items-center gap-2 small text-muted-luxe flex-wrap">
            <Link to="/">Home</Link>
            <BsChevronRight size={10} />
            <Link to={`/shop?category=${product.categoryId || product.category}`}>{product.categoryLabel}</Link>
            <BsChevronRight size={10} />
            <span className="text-charcoal fw-medium text-truncate">{product.name}</span>
          </nav>
        </div>
      </div>

      {/* Main Detail Section */}
      <section className="section-pad bg-pure pt-4 pt-md-5">
        <div className="container-xxl">
          <div className="row g-4 g-lg-5 align-items-start">
            {/* Visual Showcase */}
            <div className="col-lg-6">
              <div
                className="position-relative rounded-4 overflow-hidden bg-alabaster border border-luxe"
                style={{ aspectRatio: '1 / 1' }}
              >
                {discount > 0 && (
                  <span className="product-discount-badge">{discount}% OFF</span>
                )}
                {product.badge && (
                  <span className="product-tag-badge">{product.badge}</span>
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

            {/* Product Details & Purchase Box */}
            <div className="col-lg-6">
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="product-brand">{product.brand}</span>
                <span className="text-muted-luxe">·</span>
                <span className={`small fw-semibold ${isOutOfStock ? 'text-danger' : 'text-success'}`}>
                  {isOutOfStock
                    ? 'Currently Out of Stock'
                    : `In Stock (${availableStock} available) · Ready to Ship`}
                </span>
              </div>

              <h1 className="font-display fw-semibold mb-3" style={{ fontSize: 'clamp(1.65rem, 2.5vw, 2.25rem)' }}>
                {product.name}
              </h1>

              <div className="d-flex align-items-center gap-2 mb-4">
                <RatingStars rating={safeRating} size={15} />
                <span className="fw-semibold text-charcoal small">{safeRating.toFixed(1)}</span>
                <span className="small text-muted-luxe">({safeReviews} verified client reviews)</span>
              </div>

              <div className="p-4 rounded-4 bg-alabaster border border-luxe mb-4">
                <div className="d-flex align-items-baseline gap-3 flex-wrap">
                  <span className="fs-2 fw-bold text-charcoal">{formatPrice(safePrice)}</span>
                  {safeOriginalPrice > safePrice && (
                    <span className="fs-5 text-muted-luxe text-decoration-line-through">
                      {formatPrice(safeOriginalPrice)}
                    </span>
                  )}
                  {discount > 0 && (
                    <span className="small fw-bold text-gold">
                      You save {formatPrice(safeOriginalPrice - safePrice)} ({discount}%)
                    </span>
                  )}
                </div>
                <div className="small text-muted-luxe mt-2">
                  Inclusive of all taxes · No-Cost EMI from{' '}
                  <strong className="text-charcoal">{formatPrice(Math.round(safePrice / 24))}/mo</strong>
                </div>
              </div>

              <p className="text-muted-luxe mb-4" style={{ lineHeight: 1.75 }}>
                {product.description}
              </p>

              {/* Quantity & CTA Buttons */}
              <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
                <div className="cart-qty-control" style={{ height: '48px' }}>
                  <button
                    type="button"
                    className="cart-qty-btn h-100 px-3"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <BsDash size={16} />
                  </button>
                  <span className="cart-qty-value px-3">{qty}</span>
                  <button
                    type="button"
                    className="cart-qty-btn h-100 px-3"
                    disabled={isOutOfStock || qty >= maxQty}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                  >
                    <BsPlus size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  className="btn-gold flex-grow-1 px-4"
                  style={{ height: '48px', ...(isOutOfStock ? { opacity: 0.6, cursor: 'not-allowed' } : {}) }}
                  disabled={isOutOfStock}
                  onClick={() => addToCart(product, qty, false)}
                >
                  <BsBagPlus size={17} /> {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                </button>

                <button
                  type="button"
                  className="btn-charcoal px-4"
                  style={{ height: '48px', ...(isOutOfStock ? { opacity: 0.6, cursor: 'not-allowed' } : {}) }}
                  disabled={isOutOfStock}
                  onClick={handleBuyNow}
                >
                  Buy Now
                </button>

                <button
                  type="button"
                  className="btn-outline-gold px-3"
                  style={{ height: '48px' }}
                  onClick={() => toggleWishlist(product)}
                  aria-label="Toggle wishlist"
                >
                  {wishlisted ? <BsHeartFill className="text-danger" size={18} /> : <BsHeart size={18} />}
                </button>
              </div>

              {/* Service Guarantees */}
              <div className="row g-3 mb-4">
                <div className="col-12 col-sm-4">
                  <div className="p-3 rounded-3 border border-luxe h-100">
                    <BsTruck className="text-gold mb-2" size={18} />
                    <div className="small fw-semibold text-charcoal">White-Glove Delivery</div>
                    <div className="text-muted-luxe" style={{ fontSize: '0.73rem' }}>
                      {safeDelivery}
                    </div>
                  </div>
                </div>
                <div className="col-12 col-sm-4">
                  <div className="p-3 rounded-3 border border-luxe h-100">
                    <BsShieldCheck className="text-gold mb-2" size={18} />
                    <div className="small fw-semibold text-charcoal">Official Warranty</div>
                    <div className="text-muted-luxe" style={{ fontSize: '0.73rem' }}>
                      {safeWarranty}
                    </div>
                  </div>
                </div>
                <div className="col-12 col-sm-4">
                  <div className="p-3 rounded-3 border border-luxe h-100">
                    <BsCreditCard2Front className="text-gold mb-2" size={18} />
                    <div className="small fw-semibold text-charcoal">Flexible Finance</div>
                    <div className="text-muted-luxe" style={{ fontSize: '0.73rem' }}>
                      Up to 24 months No-Cost EMI
                    </div>
                  </div>
                </div>
              </div>

              {/* Highlights */}
              <div className="mb-4">
                <h2 className="h6 text-uppercase fw-bold mb-3" style={{ letterSpacing: '0.1em' }}>
                  Signature Highlights
                </h2>
                <div className="d-flex flex-column gap-2">
                  {safeHighlights.map((item) => (
                    <div key={item} className="d-flex align-items-start gap-2 small">
                      <BsCheck2Circle className="text-gold mt-1 flex-shrink-0" size={15} />
                      <span className="text-charcoal">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical Specs */}
              <div>
                <h2 className="h6 text-uppercase fw-bold mb-3" style={{ letterSpacing: '0.1em' }}>
                  Technical Specifications
                </h2>
                <div className="rounded-3 border border-luxe overflow-hidden">
                  {Object.entries(safeSpecs).map(([key, val], idx) => (
                    <div
                      key={key}
                      className={`row g-0 px-3 py-2 small ${
                        idx % 2 === 0 ? 'bg-alabaster' : 'bg-pure'
                      } ${idx !== 0 ? 'border-top border-luxe' : ''}`}
                    >
                      <div className="col-5 text-muted-luxe fw-medium">{key}</div>
                      <div className="col-7 text-charcoal fw-semibold">{val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <ProductShowcaseSection
          eyebrow="Curated Pairings"
          title="You May Also Appreciate"
          products={relatedProducts}
          background="alabaster"
          viewAllLink={`/shop?category=${product.category}`}
          viewAllLabel={`All ${product.categoryLabel}`}
          limit={4}
        />
      )}

      {/* Recently Viewed */}
      {recentlyViewedProducts.length > 1 && (
        <ProductShowcaseSection
          eyebrow="Continue Exploring"
          title="Recently Viewed"
          products={recentlyViewedProducts.filter((p) => p.id !== product.id)}
          background="pure"
          viewAllLink="/shop"
          viewAllLabel="Browse All"
          limit={4}
        />
      )}
    </div>
  );
}
