import { Link } from 'react-router-dom';
import {
  BsInstagram,
  BsTwitterX,
  BsYoutube,
  BsLinkedin,
  BsGeoAlt,
  BsTelephone,
  BsEnvelope,
  BsShieldCheck,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';

export default function Footer() {
  const { categories } = useStore();
  const displayCategories = Array.isArray(categories) ? categories : [];

  return (
    <footer className="luxe-footer pt-5">
      <div className="container-xxl pb-5">
        <div className="row g-4 g-lg-5">
          {/* Column 1: Brand & Story */}
          <div className="col-12 col-lg-4">
            <Link to="/" className="brand-mark mb-3">
              <span className="brand-monogram">N</span>
              <span>
                <span className="brand-title">NexCart</span>
                <span className="brand-tagline">Smart Shopping</span>
              </span>
            </Link>
            <p className="small text-muted-luxe mb-4" style={{ maxWidth: '330px', lineHeight: 1.75 }}>
              NexCart curates premium electronics, bespoke appliances, and lifestyle essentials—backed by verified manufacturer warranties and rapid doorstep delivery.
            </p>
            <div className="d-flex align-items-center gap-2">
              <a href="#instagram" onClick={(e) => e.preventDefault()} className="social-circle-btn" aria-label="Instagram">
                <BsInstagram size={15} />
              </a>
              <a href="#twitter" onClick={(e) => e.preventDefault()} className="social-circle-btn" aria-label="X">
                <BsTwitterX size={15} />
              </a>
              <a href="#youtube" onClick={(e) => e.preventDefault()} className="social-circle-btn" aria-label="YouTube">
                <BsYoutube size={16} />
              </a>
              <a href="#linkedin" onClick={(e) => e.preventDefault()} className="social-circle-btn" aria-label="LinkedIn">
                <BsLinkedin size={15} />
              </a>
            </div>
          </div>

          {/* Column 2: Departments */}
          <div className="col-6 col-md-4 col-lg-3">
            <h3 className="footer-heading">Departments</h3>
            <ul className="list-unstyled mb-0">
              {displayCategories.length > 0 ? (
                displayCategories.map((cat) => (
                  <li key={cat.id}>
                    <Link to={`/shop?category=${cat.id}`} className="footer-link">
                      {cat.name}
                    </Link>
                  </li>
                ))
              ) : (
                <li>
                  <Link to="/shop" className="footer-link">
                    All Products
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Column 3: Client Concierge */}
          <div className="col-6 col-md-4 col-lg-2">
            <h3 className="footer-heading">Client Care</h3>
            <ul className="list-unstyled mb-0">
              <li>
                <Link to="/shop" className="footer-link">
                  All Flagships
                </Link>
              </li>
              <li>
                <Link to="/shop?sort=discount" className="footer-link">
                  Exclusive Offers
                </Link>
              </li>
              <li>
                <Link to="/orders" className="footer-link">
                  Track My Order
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="footer-link">
                  My Wishlist
                </Link>
              </li>
              <li>
                <Link to="/shop?sort=rating" className="footer-link">
                  Top Rated
                </Link>
              </li>
              <li>
                <Link to="/profile" className="footer-link">
                  My Profile &amp; Addresses
                </Link>
              </li>
              <li>
                <Link to="/shop" className="footer-link">
                  Genuine Brand Warranty
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Flagship Contact */}
          <div className="col-12 col-md-4 col-lg-3">
            <h3 className="footer-heading">Flagship Concierge</h3>
            <ul className="list-unstyled small d-flex flex-column gap-3 mb-4">
              <li className="d-flex align-items-start gap-2">
                <BsGeoAlt className="text-gold mt-1 flex-shrink-0" />
                <span>Level 4, NexCart Design Gallery, Bandra Kurla Complex, Mumbai 400051</span>
              </li>
              <li className="d-flex align-items-center gap-2">
                <BsTelephone className="text-gold flex-shrink-0" />
                <span>1800-209-8840 (Mon – Sun, 9 AM – 9 PM)</span>
              </li>
              <li className="d-flex align-items-center gap-2">
                <BsEnvelope className="text-gold flex-shrink-0" />
                <span>concierge@nexcart.in</span>
              </li>
            </ul>
            <div className="p-3 rounded-3 bg-alabaster border border-luxe d-flex align-items-center gap-2">
              <BsShieldCheck size={20} className="text-gold flex-shrink-0" />
              <span style={{ fontSize: '0.76rem' }}>
                256-Bit Encrypted Checkout &amp; 100% Genuine Brand Guarantee
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Payment Strip */}
      <div className="border-top border-luxe bg-alabaster py-3">
        <div className="container-xxl">
          <div className="d-flex flex-column flex-md-row align-items-center justify-content-between gap-2 small">
            <div>
              &copy; {new Date().getFullYear()} <strong className="text-charcoal">NexCart</strong>. All rights reserved.
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              {['VISA', 'MASTERCARD', 'AMEX', 'UPI', 'NO-COST EMI'].map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-1 bg-pure border border-luxe rounded fw-semibold text-charcoal"
                  style={{ fontSize: '0.68rem', letterSpacing: '0.06em' }}
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
