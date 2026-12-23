import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BsX, BsStars, BsTruck, BsCreditCard2Front } from 'react-icons/bs';

const ANNOUNCEMENTS = [
  {
    icon: <BsStars className="text-gold" />,
    badge: 'RAZORPAY SECURE',
    text: 'Instant Online Checkout with UPI, Cards, NetBanking & Cash on Delivery',
    cta: 'Shop Now',
    to: '/shop',
  },
  {
    icon: <BsTruck className="text-gold" />,
    badge: 'WHITE-GLOVE',
    text: 'Complimentary Insured Delivery & Professional Installation Across Flagships',
    cta: 'Explore',
    to: '/shop',
  },
  {
    icon: <BsCreditCard2Front className="text-gold" />,
    badge: 'LIVE TRACKING',
    text: 'Real-Time Shipment Progress & Transparent Warranty on Every Order',
    cta: 'Track Orders',
    to: '/orders',
  },
];

export default function PromoBar() {
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, 5200);
    return () => clearInterval(timer);
  }, []);

  if (dismissed) return null;

  const current = ANNOUNCEMENTS[activeIndex];

  return (
    <div className="promo-bar">
      <div className="container-xxl">
        <div className="promo-bar-inner">
          <div className="d-none d-lg-flex align-items-center gap-2 text-white-50">
            <span>Concierge: 1800-209-8840</span>
          </div>

          <div
            key={activeIndex}
            className="d-flex align-items-center justify-content-center gap-2 flex-wrap text-center mx-auto"
            style={{ animation: 'fadeIn 0.35s ease' }}
          >
            <span className="promo-badge-gold d-none d-sm-inline-block">{current.badge}</span>
            <span className="d-inline-flex align-items-center gap-2">
              {current.icon}
              <span>{current.text}</span>
            </span>
            <Link
              to={current.to}
              className="text-gold fw-semibold text-decoration-underline ms-1"
              style={{ textUnderlineOffset: '3px' }}
            >
              {current.cta}
            </Link>
          </div>

          <button
            type="button"
            className="promo-close-btn ms-2"
            onClick={() => setDismissed(true)}
            aria-label="Close promotional announcement"
          >
            <BsX size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
