import { Link } from 'react-router-dom';
import { BsHeart, BsBagPlus, BsTrash3, BsArrowRight } from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';

export default function WishlistPage() {
  const { wishlistProducts, addToCart, toggleWishlist, addToast } = useStore();

  const handleMoveAllToCart = async () => {
    const inStockItems = wishlistProducts.filter(
      (product) => Number(product.stock ?? product.stockQuantity ?? 0) > 0
    );
    if (inStockItems.length === 0) {
      addToast('No in-stock wishlist items available to add right now.', 'info', 'Out of Stock');
      return;
    }
    let addedCount = 0;
    for (const product of inStockItems) {
      const ok = await addToCart(product, 1, false);
      if (ok) addedCount += 1;
    }
    if (addedCount > 0) {
      addToast(
        `Added ${addedCount} available ${addedCount === 1 ? 'item' : 'items'} to your shopping bag.`,
        'success',
        'Bag Updated'
      );
    }
  };

  return (
    <div className="page-fade">
      <div className="bg-alabaster border-bottom border-luxe py-4 py-md-5">
        <div className="container-xxl">
          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3">
            <div>
              <span className="eyebrow-label">Saved Curation</span>
              <h1 className="section-title mb-1">My Wishlist</h1>
              <p className="text-muted-luxe mb-0 small">
                {wishlistProducts.length}{' '}
                {wishlistProducts.length === 1 ? 'item' : 'items'} saved for your home collection.
              </p>
            </div>

            {wishlistProducts.length > 0 && (
              <button
                type="button"
                className="btn-gold align-self-start align-self-md-end"
                onClick={handleMoveAllToCart}
              >
                <BsBagPlus size={16} /> Add All to Bag
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="section-pad bg-pure">
        <div className="container-xxl">
          {wishlistProducts.length === 0 ? (
            <div className="text-center py-5 px-3 rounded-4 bg-alabaster border border-luxe mx-auto" style={{ maxWidth: '580px' }}>
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle bg-pure border border-luxe mb-3"
                style={{ width: '68px', height: '68px' }}
              >
                <BsHeart size={26} className="text-gold" />
              </div>
              <h2 className="h4 font-display mb-2">Your Wishlist is Empty</h2>
              <p className="small text-muted-luxe mb-4">
                Tap the heart icon on any product to curate your personal collection of flagship electronics.
              </p>
              <Link to="/shop" className="btn-gold">
                Explore Collection <BsArrowRight />
              </Link>
            </div>
          ) : (
            <div className="row g-3 g-md-4">
              {wishlistProducts.map((product) => (
                <div key={product.id} className="col-12 col-sm-6 col-lg-3">
                  <div className="h-100 d-flex flex-column">
                    <ProductCard product={product} />
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-muted-luxe text-decoration-none mt-2 d-inline-flex align-items-center justify-content-center gap-1"
                      onClick={() => toggleWishlist(product)}
                    >
                      <BsTrash3 size={13} /> Remove from Wishlist
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
