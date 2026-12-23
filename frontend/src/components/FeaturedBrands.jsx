import { useNavigate } from 'react-router-dom';
import { FEATURED_BRANDS } from '../data/storeData';
import RevealOnScroll from './RevealOnScroll';

export default function FeaturedBrands() {
  const navigate = useNavigate();

  return (
    <section className="section-pad bg-alabaster border-top border-bottom border-luxe">
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="text-center mb-4 mb-lg-5">
            <span className="eyebrow-label justify-content-center">Authorized Flagship Partners</span>
            <h2 className="section-title">Featured Brands</h2>
            <p className="section-subtitle mx-auto">
              Every device is sourced directly from global engineering houses with full official warranties.
            </p>
          </div>
        </RevealOnScroll>

        <div className="row g-3">
          {FEATURED_BRANDS.map((brand, idx) => (
            <div key={brand.name} className="col-6 col-md-4 col-lg-3">
              <RevealOnScroll delay={(idx % 4) * 50}>
                <div
                  className="brand-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/shop?brand=${encodeURIComponent(brand.name)}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/shop?brand=${encodeURIComponent(brand.name)}`);
                    }
                  }}
                >
                  <div className="brand-wordmark">{brand.name}</div>
                  <div className="brand-meta">{brand.subtitle}</div>
                </div>
              </RevealOnScroll>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
