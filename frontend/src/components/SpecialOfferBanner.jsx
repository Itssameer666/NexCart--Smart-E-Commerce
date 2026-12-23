import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BsArrowRight, BsClipboardCheck, BsClipboard } from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import RevealOnScroll from './RevealOnScroll';

export default function SpecialOfferBanner() {
  const { addToast } = useStore();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // Live countdown timer (seeded to 2d 14h 38m 45s)
  const [secondsLeft, setSecondsLeft] = useState(2 * 86400 + 14 * 3600 + 38 * 60 + 45);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 2 * 86400));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const days = Math.floor(secondsLeft / 86400);
  const hours = Math.floor((secondsLeft % 86400) / 3600);
  const minutes = Math.floor((secondsLeft % 3600) / 60);
  const seconds = secondsLeft % 60;

  const pad = (n) => String(n).padStart(2, '0');

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText('GOLD10').catch(() => {});
    }
    setCopied(true);
    addToast('Featured deals unlocked! Explore discounted flagship appliances in the catalog.', 'info', 'Offers Active');
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="section-pad bg-pure">
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="offer-banner-card">
            <div className="row g-0 align-items-center">
              <div className="col-lg-6 p-4 p-md-5">
                <span className="eyebrow-label">Limited Luxury Event</span>
                <h2 className="section-title mb-3">
                  The Golden Upgrade Event — Save Up to <span className="text-gold">30%</span>
                </h2>
                <p className="text-muted-luxe mb-4" style={{ maxWidth: '480px' }}>
                  Elevate your residence with flagship 8K OLED televisions, bespoke pearl-white refrigerators, and executive ultrabooks. Stack an extra 10% member privilege at checkout.
                </p>

                {/* Countdown Timer */}
                <div className="d-flex flex-wrap gap-2 gap-sm-3 mb-4">
                  <div className="countdown-box">
                    <div className="countdown-num">{pad(days)}</div>
                    <div className="countdown-label">Days</div>
                  </div>
                  <div className="countdown-box">
                    <div className="countdown-num">{pad(hours)}</div>
                    <div className="countdown-label">Hours</div>
                  </div>
                  <div className="countdown-box">
                    <div className="countdown-num">{pad(minutes)}</div>
                    <div className="countdown-label">Mins</div>
                  </div>
                  <div className="countdown-box">
                    <div className="countdown-num text-gold">{pad(seconds)}</div>
                    <div className="countdown-label">Secs</div>
                  </div>
                </div>

                {/* CTA + Promo Code */}
                <div className="d-flex flex-wrap align-items-center gap-3">
                  <button
                    type="button"
                    className="btn-gold px-4 py-3"
                    onClick={() => navigate('/shop?sort=discount')}
                  >
                    Shop Exclusive Offers <BsArrowRight />
                  </button>
                  <button
                    type="button"
                    className="promo-code-chip"
                    onClick={handleCopyCode}
                    title="Copy promo code"
                  >
                    <span className="text-muted-luxe fw-normal">Code:</span>
                    <span className="text-gold fw-bold">GOLD10</span>
                    {copied ? <BsClipboardCheck className="text-gold" /> : <BsClipboard className="text-muted-luxe" />}
                  </button>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="h-100 p-3 p-lg-4">
                  <div
                    className="overflow-hidden border border-luxe bg-pure"
                    style={{ borderRadius: '16px', aspectRatio: '16 / 10' }}
                  >
                    <img
                      src="/images/banner-offer.jpg"
                      alt="NexCart Signature Upgrade Flagship Trio"
                      className="w-100 h-100 object-fit-cover"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
