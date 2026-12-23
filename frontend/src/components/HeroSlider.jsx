import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BsArrowRight,
  BsChevronLeft,
  BsChevronRight,
  BsShieldCheck,
  BsTruck,
  BsHeadset,
  BsAward,
} from 'react-icons/bs';
import { HERO_SLIDES } from '../data/storeData';

const TRUST_HIGHLIGHTS = [
  {
    icon: <BsTruck />,
    title: 'White-Glove Delivery',
    desc: 'Insured delivery & installation',
  },
  {
    icon: <BsShieldCheck />,
    title: '100% Authentic Warranty',
    desc: 'Authorized flagship dealer',
  },
  {
    icon: <BsAward />,
    title: '24-Month No-Cost EMI',
    desc: 'Transparent flexible plans',
  },
  {
    icon: <BsHeadset />,
    title: 'Dedicated Concierge',
    desc: '7-day luxury specialist care',
  },
];

export default function HeroSlider() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const navigate = useNavigate();

  const nextSlide = useCallback(() => {
    setCurrent((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrent((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return undefined;
    const interval = setInterval(nextSlide, 5800);
    return () => clearInterval(interval);
  }, [paused, nextSlide]);

  const slide = HERO_SLIDES[current];

  const handlePrimaryCta = () => {
    if (slide.ctaCategory && slide.ctaCategory !== 'all') {
      navigate(`/shop?category=${slide.ctaCategory}`);
    } else {
      navigate('/shop');
    }
  };

  const handleSecondaryCta = () => {
    if (slide.secondaryCategory) {
      navigate(`/shop?category=${slide.secondaryCategory}`);
    } else {
      navigate('/shop');
    }
  };

  return (
    <section
      aria-label="Featured luxury collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hero-slider-wrapper">
        <div className="container-xxl">
          <div className="hero-slide-grid">
            {/* Editorial Copy */}
            <div key={`copy-${slide.id}`} className="hero-content-animate">
              <div className="hero-offer-pill">
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: '#C9A227',
                    display: 'inline-block',
                  }}
                />
                {slide.eyebrow}
              </div>

              <h1 className="hero-headline">
                {slide.titleLead}{' '}
                <br className="d-none d-sm-inline" />
                <span>{slide.titleAccent}</span>
              </h1>

              <p className="hero-description">{slide.description}</p>

              <div className="d-flex flex-wrap align-items-center gap-3">
                <button
                  type="button"
                  className="btn-gold px-4 py-3"
                  onClick={handlePrimaryCta}
                >
                  {slide.ctaLabel} <BsArrowRight />
                </button>
                <button
                  type="button"
                  className="btn-outline-gold px-4 py-3 bg-pure"
                  onClick={handleSecondaryCta}
                >
                  {slide.secondaryLabel}
                </button>
              </div>

              {/* Subtle Editorial Stats */}
              <div className="d-flex flex-wrap gap-4 mt-4 pt-3 border-top border-luxe">
                <div>
                  <div className="fw-bold text-charcoal fs-5 font-display">4.9 / 5</div>
                  <div className="text-muted-luxe" style={{ fontSize: '0.76rem' }}>
                    18,000+ Verified Homes
                  </div>
                </div>
                <div>
                  <div className="fw-bold text-charcoal fs-5 font-display">8 Curated</div>
                  <div className="text-muted-luxe" style={{ fontSize: '0.76rem' }}>
                    Flagship Departments
                  </div>
                </div>
                <div>
                  <div className="fw-bold text-charcoal fs-5 font-display">Zero-Cost</div>
                  <div className="text-muted-luxe" style={{ fontSize: '0.76rem' }}>
                    White-Glove Setup
                  </div>
                </div>
              </div>
            </div>

            {/* Editorial Visual */}
            <div key={`visual-${slide.id}`} className="hero-content-animate">
              <div className="hero-visual-frame">
                <img
                  src={slide.image}
                  alt={`${slide.titleLead} ${slide.titleAccent}`}
                  className="hero-visual-img"
                />
                <div className="hero-floating-tag">
                  <div
                    className="text-uppercase fw-bold text-gold"
                    style={{ fontSize: '0.66rem', letterSpacing: '0.12em' }}
                  >
                    {slide.featuredTag}
                  </div>
                  <div className="fw-bold text-charcoal mt-1" style={{ fontSize: '0.96rem' }}>
                    {slide.featuredPrice}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slider Controls */}
          <div className="hero-controls-bar">
            <div className="hero-dots" role="tablist" aria-label="Hero slides">
              {HERO_SLIDES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === current}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`hero-dot ${idx === current ? 'active' : ''}`}
                  onClick={() => setCurrent(idx)}
                />
              ))}
              <span className="ms-2 small text-muted-luxe fw-medium">
                0{current + 1} / 0{HERO_SLIDES.length}
              </span>
            </div>

            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="hero-arrow-btn"
                onClick={prevSlide}
                aria-label="Previous slide"
              >
                <BsChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="hero-arrow-btn"
                onClick={nextSlide}
                aria-label="Next slide"
              >
                <BsChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Strip */}
      <div className="trust-strip">
        <div className="container-xxl">
          <div className="row g-3 g-lg-4">
            {TRUST_HIGHLIGHTS.map((item) => (
              <div key={item.title} className="col-6 col-lg-3">
                <div className="trust-item">
                  <span className="trust-icon-box">{item.icon}</span>
                  <div>
                    <div className="fw-semibold text-charcoal" style={{ fontSize: '0.86rem' }}>
                      {item.title}
                    </div>
                    <div className="text-muted-luxe" style={{ fontSize: '0.75rem' }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
