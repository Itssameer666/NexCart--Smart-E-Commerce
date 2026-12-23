import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BsHeart,
  BsHeartFill,
  BsEye,
  BsBagPlus,
  BsCheck2,
  BsStarFill,
  BsStarHalf,
  BsStar,
} from 'react-icons/bs';
import { formatPrice, getDiscountPercent } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import { DEFAULT_PRODUCT_IMAGE } from '../utils/categoryAssets';

export function RatingStars({ rating, size = 12 }) {
  const stars = [];
  for (let i = 1; i <= 5; i += 1) {
    if (rating >= i) {
      stars.push(<BsStarFill key={i} size={size} className="text-gold" />);
    } else if (rating >= i - 0.5) {
      stars.push(<BsStarHalf key={i} size={size} className="text-gold" />);
    } else {
      stars.push(<BsStar key={i} size={size} style={{ color: '#D8D5CD' }} />);
    }
  }
  return <span className="d-inline-flex align-items-center gap-1">{stars}</span>;
}

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isInWishlist, openQuickView, addToRecentlyViewed } = useStore();
  const [heartPopping, setHeartPopping] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const wishlisted = isInWishlist(product.id);
  const discount = getDiscountPercent(product.price, product.originalPrice);
  const availableStock = Number(product.stock ?? product.stockQuantity ?? 0);
  const isOutOfStock = availableStock <= 0;

  const handleWishlistClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setHeartPopping(true);
    toggleWishlist(product);
    setTimeout(() => setHeartPopping(false), 450);
  };

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await addToCart(product, 1, false);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    }
  };

  const handleQuickView = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  };

  return (
    <article className="product-card">
      <div className="product-media-wrap">
        {discount > 0 && !isOutOfStock && (
          <span className="product-discount-badge">{discount}% OFF</span>
        )}
        {isOutOfStock ? (
          <span
            className="product-tag-badge"
            style={{ background: '#dc2626', color: '#ffffff' }}
          >
            Out of Stock
          </span>
        ) : (
          product.badge && (
            <span className="product-tag-badge">{product.badge}</span>
          )
        )}

        <button
          type="button"
          className={`product-wishlist-btn ${wishlisted ? 'active' : ''} ${
            heartPopping ? 'pop' : ''
          }`}
          onClick={handleWishlistClick}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          title={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
        >
          {wishlisted ? <BsHeartFill size={15} /> : <BsHeart size={15} />}
        </button>

        <Link
          to={`/product/${product.id}`}
          onClick={() => addToRecentlyViewed(product.id)}
          className="d-block w-100 h-100"
        >
          <img
            src={product.image || DEFAULT_PRODUCT_IMAGE}
            alt={product.name}
            className="product-media-img"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = DEFAULT_PRODUCT_IMAGE;
            }}
          />
        </Link>

        <div className="product-quickview-bar">
          <button
            type="button"
            className="quickview-pill-btn"
            onClick={handleQuickView}
          >
            <BsEye size={14} /> Quick View
          </button>
        </div>
      </div>

      <div className="product-body">
        <div className="product-meta-row">
          <span className="product-brand">{product.brand}</span>
          <span className="text-muted-luxe" style={{ fontSize: '0.72rem' }}>
            {product.categoryLabel}
          </span>
        </div>

        <Link
          to={`/product/${product.id}`}
          onClick={() => addToRecentlyViewed(product.id)}
          className="product-title"
          title={product.name}
        >
          {product.name}
        </Link>

        <div className="product-stars-row">
          <RatingStars rating={product.rating} size={12} />
          <span className="small fw-semibold text-charcoal ms-1">
            {product.rating.toFixed(1)}
          </span>
          <span className="text-muted-luxe" style={{ fontSize: '0.75rem' }}>
            ({product.reviews})
          </span>
        </div>

        <div className="product-price-row">
          <span className="product-price-current">{formatPrice(product.price)}</span>
          {product.originalPrice > product.price && (
            <span className="product-price-original">
              {formatPrice(product.originalPrice)}
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn-gold product-add-btn"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
          style={isOutOfStock ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
        >
          {isOutOfStock ? (
            'Out of Stock'
          ) : justAdded ? (
            <>
              <BsCheck2 size={17} /> Added to Bag
            </>
          ) : (
            <>
              <BsBagPlus size={15} /> Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  );
}
