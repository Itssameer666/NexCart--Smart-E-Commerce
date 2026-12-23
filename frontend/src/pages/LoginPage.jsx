import { useState } from 'react';
import {
  FaEye,
  FaEyeSlash,
  FaLock,
  FaUser,
  FaShieldAlt,
  FaCheckCircle,
  FaEnvelope,
  FaSignOutAlt,
  FaArrowRight,
  FaArrowLeft,
  FaPhone,
  FaSun,
  FaMoon,
} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { loginUser as apiLoginUser, registerCustomer } from '../services/auth.js';
import './LoginPage.css';

export default function LoginPage({ onNavigate }) {
  const navigate = useNavigate();
  const { user: activeSessionUser, syncUserSession, logoutUser, theme, toggleTheme } = useStore();

  const doNavigate = (target = 'home') => {
    if (typeof onNavigate === 'function') {
      onNavigate(target);
    } else {
      navigate(target === 'admin' || target === 'adminDash' ? '/admin' : '/');
    }
  };

  // 'login' or 'register'
  const [authMode, setAuthMode] = useState('login');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const currentUser = activeSessionUser && activeSessionUser.email ? activeSessionUser : null;

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  const handleSwitchMode = (mode) => {
    setAuthMode(mode);
    setError('');
    setSuccessMsg('');
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (authMode === 'register' && !formData.name.trim()) {
      setError('Please provide your full name.');
      return;
    }

    if (!formData.email.trim() || !formData.password) {
      setError('Please provide both email address and password.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);

      if (authMode === 'register') {
        // Register customer
        await registerCustomer({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          contact: formData.phone.trim() || undefined,
          address: undefined,
        });

        setAuthMode('login');
        setFormData((prev) => ({ ...prev, password: '' }));
        setSuccessMsg('Account created successfully! Please sign in with your credentials.');
        return;
      }

      // Execute login for Admin & Customer
      const response = await apiLoginUser({
        email: formData.email.trim(),
        password: formData.password,
      });

      const user = response.data?.user ?? response.data;
      const authority = Array.isArray(user?.authorities)
        ? user.authorities[0]?.authority ?? user.authorities[0]
        : '';
      const actualRole = String(user?.role ?? authority)
        .replace(/^ROLE_/i, '')
        .toUpperCase();

      const sessionObj = {
        ...user,
        email: user.email ?? formData.email.trim(),
        name: user.name || (formData.email.split('@')[0]),
        role: actualRole === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
      };

      syncUserSession(sessionObj);

      if (sessionObj.role === 'ADMIN') {
        setSuccessMsg(`Welcome Admin, ${sessionObj.name}! Redirecting to Admin Dashboard…`);
        setTimeout(() => {
          doNavigate('admin');
        }, 600);
      } else {
        setSuccessMsg(`Welcome, ${sessionObj.name}! Redirecting to Home…`);
        setTimeout(() => {
          doNavigate('home');
        }, 600);
      }
    } catch (err) {
      console.warn('Backend login/register response:', err);

      if (!err.response) {
        setError(
          'Spring Boot backend (port 8080) is currently offline or starting up. Please verify the server and try again.'
        );
      } else {
        const message = err.response?.data?.message || err.response?.data;
        setError(
          typeof message === 'string'
            ? message
            : 'Invalid email or password. Please verify your credentials and try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const handleLogout = () => {
    logoutUser();
    setSuccessMsg('');
    setError('');
  };

  return (
    <div className="luxe-login-wrapper">
      {/* Top Navigation Pill */}
      <div className="d-flex flex-wrap align-items-center justify-content-center gap-2 mb-3">
        <button
          type="button"
          className="btn btn-sm text-charcoal border border-luxe rounded-pill px-3 py-1 bg-pure shadow-sm d-inline-flex align-items-center gap-2"
          style={{ fontSize: '0.78rem', cursor: 'pointer' }}
          onClick={() => doNavigate('home')}
        >
          <FaArrowLeft style={{ color: '#C9A227' }} /> Return to Boutique Home
        </button>

        <div className="luxe-login-badge mb-0">
          <span className="live-dot" />
          <FaShieldAlt style={{ fontSize: '0.8rem', color: '#C9A227' }} />
          <span>Unified Access • Admin &amp; Customer</span>
        </div>

        <button
          type="button"
          className="btn btn-sm text-charcoal border border-luxe rounded-pill px-3 py-1 bg-pure shadow-sm d-inline-flex align-items-center gap-2"
          style={{ fontSize: '0.78rem', cursor: 'pointer' }}
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {theme === 'dark' ? (
            <>
              <FaSun style={{ color: '#D4AF37' }} /> Light Mode
            </>
          ) : (
            <>
              <FaMoon style={{ color: '#C9A227' }} /> Dark Mode
            </>
          )}
        </button>
      </div>

      {/* Main Login Card */}
      <div className="luxe-login-card">
        {/* Brand Header */}
        <header className="luxe-brand-header">
          <div className="luxe-brand-crest">N</div>
          <h1 className="luxe-brand-title">NexCart</h1>
          <div className="luxe-brand-sub">Smart Shopping &amp; E-Commerce Atelier</div>
          <h2 className="luxe-page-heading">
            {authMode === 'login' ? 'Sign In to Your Account' : 'Create an Account'}
          </h2>
          <p className="luxe-page-sub">
            {authMode === 'login'
              ? 'Enter your email and password to access your customer account or admin dashboard.'
              : 'Join NexCart to browse bespoke appliances, track orders, and curate your wishlist.'}
          </p>
        </header>

        {/* If user is already signed in */}
        {currentUser ? (
          <div className="luxe-active-session">
            <div className="luxe-session-avatar">
              {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="luxe-session-name">{currentUser.name || 'Signed-In User'}</div>
            <div className="text-muted small mb-1">{currentUser.email}</div>
            <div className="luxe-session-role">
              {currentUser.role === 'ADMIN' ? '🛡️ Store Administrator' : '👤 Valued Customer'}
            </div>

            {successMsg && (
              <div className="luxe-alert luxe-alert-success d-flex align-items-center justify-content-center gap-2 mb-3">
                <FaCheckCircle /> {successMsg}
              </div>
            )}

            <div className="d-flex flex-column gap-2 mt-3">
              {currentUser.role === 'ADMIN' ? (
                <button
                  type="button"
                  className="luxe-submit-btn"
                  onClick={() => doNavigate('admin')}
                >
                  Enter Admin Dashboard <FaArrowRight />
                </button>
              ) : (
                <button
                  type="button"
                  className="luxe-submit-btn"
                  onClick={() => doNavigate('home')}
                >
                  Continue to Storefront <FaArrowRight />
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline-secondary w-100 py-2 d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '10px', fontSize: '0.85rem' }}
                onClick={handleLogout}
              >
                <FaSignOutAlt /> Sign Out / Switch Account
              </button>
              <button
                type="button"
                className="btn btn-link text-decoration-none text-muted small mt-1"
                onClick={() => doNavigate('home')}
              >
                &larr; Return to Home Page
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Simple Form (Unified for Admin & Customer) */}
            <form onSubmit={handleSubmit} noValidate>
              {/* Full Name field only in Register mode */}
              {authMode === 'register' && (
                <div className="luxe-form-group">
                  <label className="luxe-label" htmlFor="name-input">
                    Full Name
                  </label>
                  <div className="luxe-input-wrapper">
                    <FaUser className="luxe-input-icon" />
                    <input
                      id="name-input"
                      name="name"
                      type="text"
                      className="luxe-input"
                      placeholder="e.g. Sameer Ali"
                      value={formData.name}
                      onChange={handleChange}
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Email Address */}
              <div className="luxe-form-group">
                <label className="luxe-label" htmlFor="email-input">
                  Email Address
                </label>
                <div className="luxe-input-wrapper">
                  <FaEnvelope className="luxe-input-icon" />
                  <input
                    id="email-input"
                    name="email"
                    type="email"
                    className="luxe-input"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {/* Phone field only in Register mode */}
              {authMode === 'register' && (
                <div className="luxe-form-group">
                  <label className="luxe-label" htmlFor="phone-input">
                    Phone Number (Optional)
                  </label>
                  <div className="luxe-input-wrapper">
                    <FaPhone className="luxe-input-icon" />
                    <input
                      id="phone-input"
                      name="phone"
                      type="tel"
                      className="luxe-input"
                      placeholder="e.g. +91 98765 43210"
                      value={formData.phone}
                      onChange={handleChange}
                      autoComplete="tel"
                    />
                  </div>
                </div>
              )}

              {/* Password */}
              <div className="luxe-form-group">
                <label className="luxe-label" htmlFor="password-input">
                  Password
                </label>
                <div className="luxe-input-wrapper">
                  <FaLock className="luxe-input-icon" />
                  <input
                    id="password-input"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="luxe-input"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                  <button
                    type="button"
                    className="luxe-eye-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password (in Login mode) */}
              {authMode === 'login' && (
                <div className="luxe-options-row">
                  <label className="luxe-checkbox-label">
                    <input type="checkbox" defaultChecked />
                    <span>Remember this device</span>
                  </label>
                  <a
                    href="#forgot"
                    className="luxe-forgot-link"
                    onClick={(e) => {
                      e.preventDefault();
                      alert('Password reset instructions will be sent to your registered email.');
                    }}
                  >
                    Forgot password?
                  </a>
                </div>
              )}

              {/* Success Notice */}
              {successMsg && (
                <div className="luxe-alert luxe-alert-success mb-3" role="alert">
                  <div>{successMsg}</div>
                </div>
              )}

              {/* Error Notice */}
              {error && (
                <div className="luxe-alert luxe-alert-warning mb-3" role="alert">
                  <div>{error}</div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="luxe-submit-btn"
                disabled={loading}
              >
                {loading
                  ? 'Verifying…'
                  : authMode === 'login'
                  ? 'Sign In →'
                  : 'Create Account →'}
              </button>

              {/* Switch Mode Link */}
              <div className="text-center mt-3 pt-2" style={{ fontSize: '0.85rem' }}>
                {authMode === 'login' ? (
                  <span className="text-muted">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      className="btn btn-link p-0 text-gold fw-bold text-decoration-none"
                      style={{ fontSize: '0.85rem' }}
                      onClick={() => handleSwitchMode('register')}
                    >
                      Create Account
                    </button>
                  </span>
                ) : (
                  <span className="text-muted">
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="btn btn-link p-0 text-gold fw-bold text-decoration-none"
                      style={{ fontSize: '0.85rem' }}
                      onClick={() => handleSwitchMode('login')}
                    >
                      Sign In
                    </button>
                  </span>
                )}
              </div>
            </form>
          </>
        )}

        {/* Footer */}
        <footer className="luxe-card-footer">
          <span className="luxe-footer-brand">&copy; {new Date().getFullYear()} NexCart</span>
          <span className="luxe-footer-status">
            <FaCheckCircle style={{ fontSize: '0.78rem' }} /> Spring Boot Port 8080
          </span>
        </footer>
      </div>
    </div>
  );
}
