import { useState } from 'react';
import { BsEnvelope, BsCheckCircleFill, BsArrowRight } from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import RevealOnScroll from './RevealOnScroll';

export default function NewsletterSection() {
  const { addToast } = useStore();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubscribed(true);
    setEmail('');
    addToast('Welcome to the NexCart Private Circle. Enjoy member perks & priority releases.', 'success', 'Subscribed');
  };

  return (
    <section className="section-pad bg-pure pt-0">
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="newsletter-card text-center">
            <div className="mx-auto" style={{ maxWidth: '620px' }}>
              <span className="eyebrow-label justify-content-center">Private Circle</span>
              <h2 className="section-title">Receive Curated Releases &amp; Golden Privileges</h2>
              <p className="text-muted-luxe mb-4">
                Join our private dispatch for early access to flagship OLED launches, seasonal atelier previews, and exclusive member pricing.
              </p>

              {subscribed ? (
                <div className="d-inline-flex align-items-center gap-2 bg-pure border border-luxe rounded-3 px-4 py-3 text-charcoal">
                  <BsCheckCircleFill className="text-gold" size={20} />
                  <span className="fw-medium small">
                    You&apos;re on the list! Explore our latest releases in the{' '}
                    <strong className="text-gold">NexCart Store</strong>.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="row g-2 justify-content-center">
                    <div className="col-12 col-sm-8">
                      <div className="position-relative">
                        <BsEnvelope
                          className="position-absolute top-50 translate-middle-y text-muted-luxe"
                          style={{ left: '15px' }}
                        />
                        <input
                          type="email"
                          className="newsletter-input w-100 ps-5"
                          placeholder="Enter your email address"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError('');
                          }}
                          aria-label="Email address for newsletter"
                        />
                      </div>
                    </div>
                    <div className="col-12 col-sm-auto">
                      <button type="submit" className="btn-gold w-100 h-100 px-4 py-3">
                        Subscribe <BsArrowRight />
                      </button>
                    </div>
                  </div>
                  {error && (
                    <div className="text-danger small mt-2">{error}</div>
                  )}
                  <div className="text-muted-luxe mt-3" style={{ fontSize: '0.75rem' }}>
                    Zero spam. Unsubscribe with one click anytime.
                  </div>
                </form>
              )}
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
