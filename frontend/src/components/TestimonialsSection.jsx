import { BsPatchCheckFill, BsQuote } from 'react-icons/bs';
import { TESTIMONIALS } from '../data/storeData';
import { RatingStars } from './ProductCard';
import RevealOnScroll from './RevealOnScroll';

export default function TestimonialsSection() {
  return (
    <section className="section-pad bg-pure">
      <div className="container-xxl">
        <RevealOnScroll>
          <div className="text-center mb-4 mb-lg-5">
            <span className="eyebrow-label justify-content-center">Client Reflections</span>
            <h2 className="section-title">Trusted by Discerning Homes</h2>
            <p className="section-subtitle mx-auto">
              Verified reviews from architects, homeowners, and collectors who chose NexCart for their living spaces.
            </p>
          </div>
        </RevealOnScroll>

        <div className="row g-4">
          {TESTIMONIALS.map((review, idx) => (
            <div key={review.id} className="col-12 col-lg-4">
              <RevealOnScroll delay={idx * 80} className="h-100">
                <article className="testimonial-card">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <RatingStars rating={review.rating} size={13} />
                    <BsQuote size={26} style={{ color: '#E8DFC2' }} />
                  </div>

                  <p className="text-charcoal mb-4 flex-grow-1" style={{ fontSize: '0.94rem', lineHeight: 1.75 }}>
                    &ldquo;{review.quote}&rdquo;
                  </p>

                  <div className="pt-3 border-top border-luxe">
                    <div className="d-flex align-items-center gap-3">
                      <span className="testimonial-avatar">{review.initials}</span>
                      <div>
                        <div className="d-flex align-items-center gap-1 fw-semibold text-charcoal small">
                          {review.name}
                          <BsPatchCheckFill size={13} className="text-gold" title="Verified Buyer" />
                        </div>
                        <div className="text-muted-luxe" style={{ fontSize: '0.75rem' }}>
                          {review.role}
                        </div>
                      </div>
                    </div>
                    <div
                      className="mt-2 px-2 py-1 rounded bg-alabaster border border-luxe text-muted-luxe d-inline-block"
                      style={{ fontSize: '0.72rem' }}
                    >
                      Purchased: <strong className="text-charcoal">{review.product}</strong>
                    </div>
                  </div>
                </article>
              </RevealOnScroll>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
