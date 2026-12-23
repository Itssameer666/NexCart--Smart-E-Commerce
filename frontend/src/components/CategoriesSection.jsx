import { Link, useNavigate } from 'react-router-dom';
import { BsArrowRight } from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { getCategoryFrontendAsset } from '../utils/categoryAssets';
import { CategoryIcon } from './Navbar';
import RevealOnScroll from './RevealOnScroll';

export default function CategoriesSection() {
  const navigate = useNavigate();
  const { products, categories, catalogLoading } = useStore();

  const displayCategories = Array.isArray(categories) ? categories : [];

  const getCategoryProducts = (catId, catName) =>
    products.filter(
      (p) =>
        String(p.categoryId) === String(catId) ||
        String(p.category).toLowerCase() === String(catId).toLowerCase() ||
        String(p.categoryLabel).toLowerCase() === String(catName || catId).toLowerCase()
    );

  const resolveCardImage = (category, idx) => {
    if (category.hasCustomImage && category.image) {
      return category.image;
    }
    const matchingProducts = getCategoryProducts(category.id, category.name);
    const productWithImg = matchingProducts.find(
      (p) => p.image && !p.image.includes('images.unsplash.com/photo-1505740420928')
    );
    if (productWithImg) {
      return productWithImg.image;
    }
    return category.image || getCategoryFrontendAsset(category.name, idx).image;
  };

  const colClass =
    displayCategories.length <= 3
      ? 'col-12 col-sm-6 col-md-4'
      : 'col-6 col-md-4 col-lg-3';

  return (
    <section id="shop-categories" className="section-pad bg-pure">
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-4 mb-lg-5">
            <div>
              <span className="eyebrow-label">Curated Departments</span>
              <h2 className="section-title">Shop by Categories</h2>
              <p className="section-subtitle">
                Explore signature collections designed for elevated everyday comfort and architectural harmony.
              </p>
            </div>
            <Link
              to="/shop"
              className="btn-outline-gold align-self-start align-self-md-end"
            >
              Browse Full Catalog <BsArrowRight />
            </Link>
          </div>
        </RevealOnScroll>

        {catalogLoading && displayCategories.length === 0 ? (
          <div className="py-5 text-center text-muted-luxe small">
            Loading categories from store…
          </div>
        ) : displayCategories.length === 0 ? (
          <div className="py-5 text-center rounded-4 bg-alabaster border border-luxe">
            <p className="text-muted-luxe small mb-0">
              No categories found in backend yet. Add categories from the Admin Dashboard.
            </p>
          </div>
        ) : (
        <div className="row g-3 g-md-4">
          {displayCategories.map((category, idx) => {
            const count = getCategoryProducts(category.id, category.name).length;
            const cardImage = resolveCardImage(category, idx);
            return (
              <div key={category.id} className={colClass}>
                <RevealOnScroll delay={(idx % 4) * 65} className="h-100">
                  <div
                    className="category-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/shop?category=${category.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/shop?category=${category.id}`);
                      }
                    }}
                  >
                    <div className="category-img-box">
                      <img
                        src={cardImage}
                        alt={category.name}
                        className="category-img"
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = getCategoryFrontendAsset(category.name, idx).image;
                        }}
                      />
                      <span className="category-icon-pill" aria-hidden="true">
                        <CategoryIcon name={category.icon} size={15} />
                      </span>
                    </div>

                    <div className="d-flex align-items-start justify-content-between gap-2 mt-auto">
                      <div>
                        <h3 className="category-name">{category.name}</h3>
                        <div className="category-count">
                          {count > 0 ? (
                            <>
                              {count} {count === 1 ? 'Flagship Model' : 'Flagship Models'} ·{' '}
                            </>
                          ) : (
                            <>Explore Collection · </>
                          )}
                          <span className="text-gold fw-medium">{category.accentNote || 'Curated'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>
              </div>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}
