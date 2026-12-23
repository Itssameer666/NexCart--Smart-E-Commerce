import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BsArrowRight } from 'react-icons/bs';
import ProductCard from './ProductCard';
import ProductCardSkeleton from './ProductCardSkeleton';
import RevealOnScroll from './RevealOnScroll';

export default function ProductShowcaseSection({
  id,
  eyebrow,
  title,
  subtitle,
  products,
  background = 'pure',
  viewAllLink = '/shop',
  viewAllLabel = 'View All',
  enableCategoryTabs = false,
  enableQuickSort = false,
  limit = 4,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [loading, setLoading] = useState(false);

  const categoryTabs = useMemo(() => {
    if (!enableCategoryTabs) return [];
    const seen = new Map();
    products.forEach((p) => {
      if (!seen.has(p.category)) {
        seen.set(p.category, p.categoryLabel);
      }
    });
    return [{ id: 'all', label: 'All' }, ...Array.from(seen, ([cid, label]) => ({ id: cid, label }))].slice(0, 6);
  }, [products, enableCategoryTabs]);

  const handleTabChange = (catId) => {
    if (catId === selectedCategory) return;
    setLoading(true);
    setSelectedCategory(catId);
    setTimeout(() => setLoading(false), 260);
  };

  const handleSortChange = (nextSort) => {
    setLoading(true);
    setSortBy(nextSort);
    setTimeout(() => setLoading(false), 220);
  };

  const displayedProducts = useMemo(() => {
    let list = [...products];
    if (enableCategoryTabs && selectedCategory !== 'all') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    }
    return list.slice(0, limit);
  }, [products, enableCategoryTabs, selectedCategory, sortBy, limit]);

  if (!products || products.length === 0) return null;

  return (
    <section
      id={id}
      className={`section-pad ${background === 'alabaster' ? 'bg-alabaster border-top border-bottom border-luxe' : 'bg-pure'}`}
    >
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="d-flex flex-column flex-lg-row align-items-lg-end justify-content-between gap-3 mb-4">
            <div>
              {eyebrow && <span className="eyebrow-label">{eyebrow}</span>}
              <h2 className="section-title">{title}</h2>
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              {enableQuickSort && (
                <select
                  className="luxe-select"
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value)}
                  aria-label="Sort products"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>
              )}

              {viewAllLink && (
                <Link to={viewAllLink} className="btn-outline-gold py-2 px-3" style={{ fontSize: '0.84rem' }}>
                  {viewAllLabel} <BsArrowRight />
                </Link>
              )}
            </div>
          </div>

          {enableCategoryTabs && categoryTabs.length > 1 && (
            <div className="d-flex flex-wrap gap-2 mb-4">
              {categoryTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-pill-btn ${selectedCategory === tab.id ? 'active' : ''}`}
                  onClick={() => handleTabChange(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </RevealOnScroll>

        <div className="row g-3 g-md-4">
          {loading
            ? Array.from({ length: Math.min(limit, 4) }).map((_, idx) => (
                <div key={idx} className="col-12 col-sm-6 col-lg-3">
                  <ProductCardSkeleton />
                </div>
              ))
            : displayedProducts.map((product, idx) => (
                <div key={product.id} className="col-12 col-sm-6 col-lg-3">
                  <RevealOnScroll delay={(idx % 4) * 60} className="h-100">
                    <ProductCard product={product} />
                  </RevealOnScroll>
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}
