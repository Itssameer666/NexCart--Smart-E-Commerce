import { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  BsSearch,
  BsSliders,
  BsX,
  BsArrowCounterclockwise,
  BsChevronRight,
} from 'react-icons/bs';
import { formatPrice, getDiscountPercent } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import ProductCardSkeleton from '../components/ProductCardSkeleton';
import ProductShowcaseSection from '../components/ProductShowcaseSection';

const DEFAULT_PRICE_CEILING = 200000;

function toSlug(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-');
}

function productMatchesCategory(product, catFilter, categoriesList = [], resolvedCatObj = null) {
  if (!catFilter || catFilter === 'all') return true;
  const filterStr = String(catFilter).trim();
  const filterLower = filterStr.toLowerCase();
  const filterSlug = toSlug(filterStr);

  if (
    product.categoryId !== undefined &&
    product.categoryId !== null &&
    String(product.categoryId) === filterStr
  ) {
    return true;
  }
  if (
    String(product.category || '').toLowerCase() === filterLower ||
    toSlug(product.category) === filterSlug
  ) {
    return true;
  }
  if (
    String(product.categoryLabel || '').toLowerCase() === filterLower ||
    toSlug(product.categoryLabel) === filterSlug
  ) {
    return true;
  }

  const catObj =
    resolvedCatObj ||
    categoriesList.find(
      (c) =>
        String(c.id) === filterStr ||
        String(c.name || '').toLowerCase() === filterLower ||
        toSlug(c.name) === filterSlug
    );

  if (catObj) {
    const catNameLower = String(catObj.name || catObj.categoryName || '').toLowerCase();
    const catSlug = toSlug(catObj.name || catObj.categoryName);
    if (
      product.categoryId !== undefined &&
      product.categoryId !== null &&
      String(product.categoryId) === String(catObj.id)
    ) {
      return true;
    }
    if (
      String(product.categoryLabel || '').toLowerCase() === catNameLower ||
      String(product.category || '').toLowerCase() === catSlug
    ) {
      return true;
    }
  }
  return false;
}

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, recentlyViewedProducts, setSearchQuery } = useStore();

  const displayCategories = useMemo(
    () => (Array.isArray(categories) ? categories : []),
    [categories]
  );

  const selectedCategory = searchParams.get('category') || 'all';
  const query = searchParams.get('q') || '';
  const selectedBrand = searchParams.get('brand') || 'all';
  const sortBy = searchParams.get('sort') || 'featured';

  const priceCeiling = useMemo(() => {
    const highest = products.reduce((max, p) => Math.max(max, Number(p.price) || 0), 0);
    if (highest <= DEFAULT_PRICE_CEILING) return DEFAULT_PRICE_CEILING;
    return Math.ceil(highest / 10000) * 10000;
  }, [products]);

  const [selectedMaxPrice, setSelectedMaxPrice] = useState(null);
  const maxPrice = selectedMaxPrice === null ? priceCeiling : Math.min(selectedMaxPrice, priceCeiling);
  const [minRating, setMinRating] = useState(0);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const triggerBriefSkeleton = () => {
    setIsLoading(true);
    setTimeout(() => setIsLoading(false), 240);
  };

  const updateUrlParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || value === 'featured') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const handleCategorySelect = (catId) => {
    triggerBriefSkeleton();
    updateUrlParam('category', catId);
  };

  const handleBrandSelect = (brand) => {
    triggerBriefSkeleton();
    updateUrlParam('brand', brand);
  };

  const handleSortChange = (nextSort) => {
    triggerBriefSkeleton();
    updateUrlParam('sort', nextSort);
  };

  const handleResetFilters = () => {
    triggerBriefSkeleton();
    setSearchQuery('');
    setSelectedMaxPrice(null);
    setMinRating(0);
    setSearchParams({}, { replace: true });
  };

  const allBrands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))).filter(Boolean).sort(),
    [products]
  );

  const activeCategoryObj = useMemo(
    () =>
      displayCategories.find(
        (c) =>
          String(c.id) === String(selectedCategory) ||
          String(c.name || '').toLowerCase() === String(selectedCategory).toLowerCase() ||
          toSlug(c.name) === toSlug(selectedCategory)
      ),
    [displayCategories, selectedCategory]
  );

  const filteredProducts = useMemo(() => {
    let list = products.filter((product) => {
      if (!productMatchesCategory(product, selectedCategory, displayCategories, activeCategoryObj)) {
        return false;
      }
      if (
        selectedBrand !== 'all' &&
        (product.brand || '').toLowerCase() !== selectedBrand.toLowerCase()
      ) {
        return false;
      }
      if (product.price > maxPrice) {
        return false;
      }
      if (product.rating < minRating) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const match =
          (product.name || '').toLowerCase().includes(q) ||
          (product.brand || '').toLowerCase().includes(q) ||
          (product.categoryLabel || '').toLowerCase().includes(q) ||
          (product.description || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      list = [...list].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    } else if (sortBy === 'discount') {
      list = [...list].sort(
        (a, b) =>
          getDiscountPercent(b.price, b.originalPrice) -
          getDiscountPercent(a.price, a.originalPrice)
      );
    }

    return list;
  }, [products, displayCategories, activeCategoryObj, selectedCategory, selectedBrand, maxPrice, minRating, query, sortBy]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBrand !== 'all' ||
    query.trim() !== '' ||
    maxPrice < priceCeiling ||
    minRating > 0;

  const filterPanelContent = (
    <div className="d-flex flex-column gap-4">
      {/* Search within catalog */}
      <div>
        <div className="small fw-bold text-uppercase text-charcoal mb-2" style={{ letterSpacing: '0.1em' }}>
          Search Catalog
        </div>
        <div className="position-relative">
          <input
            type="text"
            className="newsletter-input w-100 py-2 pe-5"
            placeholder="Filter by keyword..."
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              updateUrlParam('q', val.trim());
            }}
          />
          <BsSearch
            size={14}
            className="position-absolute top-50 end-0 translate-middle-y me-3 text-muted-luxe"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div>
        <div className="small fw-bold text-uppercase text-charcoal mb-2" style={{ letterSpacing: '0.1em' }}>
          Categories
        </div>
        <div className="d-flex flex-column gap-1">
          <button
            type="button"
            onClick={() => handleCategorySelect('all')}
            className={`text-start border-0 rounded-2 px-3 py-2 small d-flex justify-content-between align-items-center ${
              selectedCategory === 'all'
                ? 'bg-alabaster text-gold fw-semibold'
                : 'bg-transparent text-charcoal'
            }`}
          >
            <span>All Departments</span>
            <span className="text-muted-luxe">{products.length}</span>
          </button>
          {displayCategories.map((cat) => {
            const count = products.filter((p) =>
              productMatchesCategory(p, cat.id, displayCategories, cat)
            ).length;
            const active =
              String(selectedCategory) === String(cat.id) ||
              String(selectedCategory).toLowerCase() === String(cat.name || '').toLowerCase() ||
              toSlug(selectedCategory) === toSlug(cat.name);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
                className={`text-start border-0 rounded-2 px-3 py-2 small d-flex justify-content-between align-items-center ${
                  active
                    ? 'bg-alabaster text-gold fw-semibold'
                    : 'bg-transparent text-charcoal'
                }`}
              >
                <span>{cat.name}</span>
                <span className="text-muted-luxe">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="small fw-bold text-uppercase text-charcoal" style={{ letterSpacing: '0.1em' }}>
            Max Price
          </span>
          <span className="small fw-bold text-gold">{formatPrice(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={1000}
          max={priceCeiling}
          step={5000}
          value={maxPrice}
          onChange={(e) => setSelectedMaxPrice(Number(e.target.value))}
          className="form-range-gold"
          aria-label="Maximum price filter"
        />
        <div className="d-flex justify-content-between text-muted-luxe" style={{ fontSize: '0.72rem' }}>
          <span>₹1,000</span>
          <span>{formatPrice(priceCeiling)}</span>
        </div>
      </div>

      {/* Brand Filter */}
      <div>
        <div className="small fw-bold text-uppercase text-charcoal mb-2" style={{ letterSpacing: '0.1em' }}>
          Brand
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`filter-pill-btn py-1 px-3 ${selectedBrand === 'all' ? 'active' : ''}`}
            onClick={() => handleBrandSelect('all')}
          >
            All
          </button>
          {allBrands.map((brand) => (
            <button
              key={brand}
              type="button"
              className={`filter-pill-btn py-1 px-3 ${
                selectedBrand.toLowerCase() === brand.toLowerCase() ? 'active' : ''
              }`}
              onClick={() => handleBrandSelect(brand)}
            >
              {brand}
            </button>
          ))}
        </div>
      </div>

      {/* Rating Filter */}
      <div>
        <div className="small fw-bold text-uppercase text-charcoal mb-2" style={{ letterSpacing: '0.1em' }}>
          Minimum Rating
        </div>
        <div className="d-flex flex-wrap gap-2">
          {[0, 4.7, 4.8, 4.9].map((r) => (
            <button
              key={r}
              type="button"
              className={`filter-pill-btn py-1 px-3 ${minRating === r ? 'active' : ''}`}
              onClick={() => setMinRating(r)}
            >
              {r === 0 ? 'Any' : `${r}★ & Up`}
            </button>
          ))}
        </div>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          className="btn-outline-gold w-100 py-2"
          onClick={handleResetFilters}
        >
          <BsArrowCounterclockwise /> Reset All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="page-fade">
      {/* Page Banner */}
      <div className="bg-alabaster border-bottom border-luxe py-4 py-md-5">
        <div className="container-xxl">
          <nav aria-label="Breadcrumb" className="d-flex align-items-center gap-2 small text-muted-luxe mb-2">
            <Link to="/" className="hover-gold">Home</Link>
            <BsChevronRight size={10} />
            <span className="text-charcoal fw-medium">
              {activeCategoryObj ? activeCategoryObj.name : 'All Products'}
            </span>
          </nav>

          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3">
            <div>
              <h1 className="section-title mb-1">
                {activeCategoryObj ? activeCategoryObj.name : 'Luxury Electronics Collection'}
              </h1>
              <p className="text-muted-luxe mb-0 small">
                {activeCategoryObj
                  ? activeCategoryObj.tagline
                  : 'Browse our complete white-glove collection across eight curated departments.'}
              </p>
            </div>
            <div className="small text-muted-luxe">
              Showing <strong className="text-charcoal">{filteredProducts.length}</strong> flagship{' '}
              {filteredProducts.length === 1 ? 'model' : 'models'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Catalog Grid */}
      <section className="section-pad bg-pure pt-4 pt-md-5">
        <div className="container-xxl">
          <div className="row g-4">
            {/* Desktop Sidebar */}
            <aside className="col-lg-3 d-none d-lg-block">
              <div className="shop-filter-card sticky-top" style={{ top: '96px' }}>
                {filterPanelContent}
              </div>
            </aside>

            {/* Product Listing Area */}
            <div className="col-12 col-lg-9">
              {/* Top Sort & Filter Bar */}
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pb-3 mb-4 border-bottom border-luxe">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn-outline-gold py-2 px-3 d-lg-none"
                    style={{ fontSize: '0.84rem' }}
                    onClick={() => setMobileFilterOpen(true)}
                  >
                    <BsSliders /> Filters
                  </button>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="filter-pill-btn py-1 px-3 d-inline-flex align-items-center gap-1"
                      onClick={handleResetFilters}
                    >
                      Clear Filters <BsX size={15} />
                    </button>
                  )}
                </div>

                <div className="d-flex align-items-center gap-2 ms-auto">
                  <label htmlFor="catalog-sort" className="small text-muted-luxe d-none d-sm-inline">
                    Sort by:
                  </label>
                  <select
                    id="catalog-sort"
                    className="luxe-select"
                    value={sortBy}
                    onChange={(e) => handleSortChange(e.target.value)}
                  >
                    <option value="featured">Featured Collection</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="rating">Customer Rating</option>
                    <option value="discount">Biggest Savings</option>
                  </select>
                </div>
              </div>

              {/* Grid */}
              {isLoading ? (
                <div className="row g-3 g-md-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="col-12 col-sm-6 col-xl-4">
                      <ProductCardSkeleton />
                    </div>
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="text-center py-5 px-3 rounded-4 bg-alabaster border border-luxe">
                  <h3 className="h4 font-display mb-2">No Matching Products Found</h3>
                  <p className="small text-muted-luxe mb-4">
                    Try adjusting your price range, department, or search term to explore more flagship models.
                  </p>
                  <button type="button" className="btn-gold" onClick={handleResetFilters}>
                    Reset Filters &amp; Show All
                  </button>
                </div>
              ) : (
                <div className="row g-3 g-md-4">
                  {filteredProducts.map((product) => (
                    <div key={product.id} className="col-12 col-sm-6 col-xl-4">
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recently Viewed */}
      {recentlyViewedProducts.length > 0 && (
        <ProductShowcaseSection
          eyebrow="Your History"
          title="Recently Viewed"
          products={recentlyViewedProducts}
          background="alabaster"
          viewAllLink={null}
          limit={4}
        />
      )}

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <>
          <div
            className="luxe-backdrop"
            onClick={() => setMobileFilterOpen(false)}
            aria-hidden="true"
          />
          <aside className="mobile-drawer" aria-label="Catalog filters">
            <div className="d-flex align-items-center justify-content-between p-4 border-bottom border-luxe">
              <h2 className="h5 font-display mb-0">Filter Collection</h2>
              <button
                type="button"
                className="nav-icon-btn"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filters"
              >
                <BsX size={21} />
              </button>
            </div>
            <div className="p-4 flex-grow-1 overflow-auto">{filterPanelContent}</div>
            <div className="p-3 border-top border-luxe bg-alabaster">
              <button
                type="button"
                className="btn-gold w-100"
                onClick={() => setMobileFilterOpen(false)}
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
