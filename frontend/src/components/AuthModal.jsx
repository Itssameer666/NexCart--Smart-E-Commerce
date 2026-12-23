import { useState, useEffect } from 'react';
import { BsX, BsEye, BsEyeSlash, BsShieldLock } from 'react-icons/bs';
import { useNavigate } from 'react-router-dom';
import { loginUser as apiLoginUser, registerCustomer } from '../services/auth.js';
import { useStore } from '../context/StoreContext';

export default function AuthModal() {
  const navigate = useNavigate();
  const {
    authModalOpen,
    setAuthModalOpen,
    authMode,
    setAuthMode,
    syncUserSession,
    addToast,
  } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    setError('');
    setAuthModalOpen(false);
  };

  const handleSwitchMode = (nextMode) => {
    setError('');
    setAuthMode(nextMode);
  };

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape' && authModalOpen) {
        setError('');
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (authMode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      if (authMode === 'register') {
        await registerCustomer({
          name: name.trim(),
          email: email.trim(),
          password,
          contact: undefined,
          address: undefined,
        });
      }
      const response = await apiLoginUser({ email: email.trim(), password });
      const backendUser = response.data?.user ?? response.data;
      const authority = Array.isArray(backendUser?.authorities)
        ? backendUser.authorities[0]?.authority ?? backendUser.authorities[0]
        : '';
      const role = String(backendUser?.role ?? authority)
        .replace(/^ROLE_/i, '')
        .toUpperCase();
      const sessionUser = {
        ...backendUser,
        name: backendUser?.name || name.trim() || email.split('@')[0],
        email: backendUser?.email || email.trim(),
        role: role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
      };
      syncUserSession(sessionUser);
      setAuthModalOpen(false);
      navigate('/');
      addToast(
        authMode === 'login' ? 'Signed in successfully.' : 'Your account has been created.',
        'success',
        authMode === 'login' ? 'Welcome back' : 'Account created'
      );
      setName('');
      setEmail('');
      setPassword('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.message ||
        'Authentication request failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        className="luxe-backdrop"
        onClick={handleClose}
        aria-hidden="true"
      />
      <div
        className="luxe-modal-wrap"
        role="dialog"
        aria-modal="true"
        aria-label={authMode === 'login' ? 'Sign In' : 'Create Account'}
        onClick={handleClose}
      >
        <div
          className="luxe-modal-card auth-modal p-4 p-sm-5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="nav-icon-btn position-absolute"
            style={{ top: '16px', right: '16px' }}
            onClick={handleClose}
            aria-label="Close login modal"
          >
            <BsX size={21} />
          </button>

          <div className="text-center mb-4">
            <span className="brand-monogram mx-auto mb-3">N</span>
            <h2 className="h4 font-display fw-semibold mb-1">
              {authMode === 'login' ? 'Welcome Back' : 'Join NexCart'}
            </h2>
            <p className="small text-muted-luxe mb-0">
              {authMode === 'login'
                ? 'Sign in to access your wishlist, orders & Gold privileges.'
                : 'Create your luxury member account for exclusive offers.'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="d-grid gap-2 mb-4" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`py-2 rounded-2 small fw-semibold border ${
                authMode === 'login'
                  ? 'bg-alabaster border-luxe text-charcoal'
                  : 'bg-pure border-transparent text-muted-luxe'
              }`}
              onClick={() => handleSwitchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`py-2 rounded-2 small fw-semibold border ${
                authMode === 'register'
                  ? 'bg-alabaster border-luxe text-charcoal'
                  : 'bg-pure border-transparent text-muted-luxe'
              }`}
              onClick={() => handleSwitchMode('register')}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {authMode === 'register' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold text-charcoal">
                  Full Name
                </label>
                <input
                  type="text"
                  className="newsletter-input w-100 py-2"
                  placeholder="e.g. Aarav Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="mb-3">
              <label className="form-label small fw-semibold text-charcoal">
                Email Address
              </label>
              <input
                type="email"
                className="newsletter-input w-100 py-2"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-charcoal">
                Password
              </label>
              <div className="position-relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="newsletter-input w-100 py-2 pe-5"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-sm border-0 bg-transparent text-muted-luxe position-absolute top-50 end-0 translate-middle-y me-2"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <BsEyeSlash size={16} /> : <BsEye size={16} />}
                </button>
              </div>
            </div>

            {error && <div className="text-danger small mb-3">{error}</div>}

            <button type="submit" className="btn-gold w-100 py-3 mt-1" disabled={loading}>
              {loading
                ? 'Please wait...'
                : authMode === 'login' ? 'Sign In to NexCart' : 'Create NexCart Account'}
            </button>
          </form>

          <div className="d-flex align-items-center justify-content-center gap-2 mt-4 pt-3 border-top border-luxe text-muted-luxe" style={{ fontSize: '0.75rem' }}>
            <BsShieldLock className="text-gold" />
            <span>Account access is handled by the NexCart server</span>
          </div>
        </div>
      </div>
    </>
  );
}
