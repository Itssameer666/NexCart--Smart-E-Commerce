import { useMemo } from 'react';
import HeroSlider from '../components/HeroSlider';
import CategoriesSection from '../components/CategoriesSection';
import ProductShowcaseSection from '../components/ProductShowcaseSection';
import SpecialOfferBanner from '../components/SpecialOfferBanner';
import FeaturedBrands from '../components/FeaturedBrands';
import TestimonialsSection from '../components/TestimonialsSection';
import NewsletterSection from '../components/NewsletterSection';
import { useStore } from '../context/StoreContext';

export default function HomePage() {
  const { products, catalogLoading, recentlyViewedProducts } = useStore();

  const trendingProducts = useMemo(
    () => products.filter((p) => p.isTrending),
    [products]
  );

  const bestSellingProducts = useMemo(
    () => products.filter((p) => p.isBestSeller),
    [products]
  );

  const newArrivals = useMemo(
    () => products.filter((p) => p.isNewArrival),
    [products]
  );

  return (
    <div className="page-fade">
      {/* 3. Hero Image Slider */}
      <HeroSlider />

      {/* 4. Shop by Categories */}
      <CategoriesSection />

      {!catalogLoading && products.length === 0 && (
        <section className="section-pad bg-alabaster border-top border-bottom border-luxe">
          <div className="container-xxl text-center py-4">
            <h2 className="h4 font-display mb-2">No Products in Store Yet</h2>
            <p className="text-muted-luxe small mb-0">
              Products added from the Admin Dashboard will appear here automatically.
            </p>
          </div>
        </section>
      )}

      {/* 5. Trending Products */}
      <ProductShowcaseSection
        id="trending-products"
        eyebrow="Most Coveted Now"
        title="Trending Products"
        subtitle="Architectural electronics and intelligent appliances capturing modern interiors this season."
        products={trendingProducts}
        background="alabaster"
        viewAllLink="/shop"
        viewAllLabel="Explore All Trending"
        enableCategoryTabs
        limit={8}
      />

      {/* 6. Best Selling Products */}
      <ProductShowcaseSection
        id="best-sellers"
        eyebrow="Client Favorites"
        title="Best Selling Products"
        subtitle="Our highest-rated flagship models trusted by thousands of luxury residences nationwide."
        products={bestSellingProducts}
        background="pure"
        viewAllLink="/shop?sort=rating"
        viewAllLabel="View All Best Sellers"
        enableQuickSort
        limit={8}
      />

      {/* 7. Special Discount Banner */}
      <SpecialOfferBanner />

      {/* 8. New Arrivals */}
      <ProductShowcaseSection
        id="new-arrivals"
        eyebrow="Just Unveiled"
        title="New Arrivals"
        subtitle="Freshly launched 2026 signature editions featuring AI climate care, QD-OLED cinema, and titanium craft."
        products={newArrivals}
        background="alabaster"
        viewAllLink="/shop"
        viewAllLabel="Shop New Releases"
        limit={4}
      />

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <ProductShowcaseSection
          id="recently-viewed"
          eyebrow="Continue Exploring"
          title="Recently Viewed"
          subtitle="Return seamlessly to the pieces you inspected during your visit."
          products={recentlyViewedProducts}
          background="pure"
          viewAllLink="/shop"
          viewAllLabel="Browse Catalog"
          limit={4}
        />
      )}

      {/* 9. Featured Brands */}
      <FeaturedBrands />

      {/* 10. Customer Testimonials */}
      <TestimonialsSection />

      {/* 11. Newsletter Subscription */}
      <NewsletterSection />
    </div>
  );
}
