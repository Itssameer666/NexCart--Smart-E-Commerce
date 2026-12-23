import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BsSearch,
  BsHeart,
  BsBag,
  BsPerson,
  BsList,
  BsX,
  BsChevronDown,
  BsBoxArrowRight,
  BsBoxSeam,
  BsPencil,
  BsSnow,
  BsTv,
  BsPhone,
  BsDroplet,
  BsWind,
  BsLaptop,
  BsGrid,
  BsDisc,
  BsSun,
  BsMoon,
} from 'react-icons/bs';
import { formatPrice } from '../data/storeData';
import { useStore } from '../context/StoreContext';
import { getUserSession } from '../services/auth.js';

export function CategoryIcon({ name, size = 16 }) {
  switch (name) {
    case 'snow':
      return <BsSnow size={size} />;
    case 'fridge':
      return <BsGrid size={size} />;
    case 'tv':
      return <BsTv size={size} />;
    case 'phone':
      return <BsPhone size={size} />;
    case 'droplet':
      return <BsDroplet size={size} />;
    case 'wind':
      return <BsWind size={size} />;
    case 'washer':
      return <BsDisc size={size} />;
    case 'laptop':
      return <BsLaptop size={size} />;
    default:
      return <BsGrid size={size} />;
  }
}

export default function Navbar() {
  const {
    products,
    categories,
    cartCount,
    cartPulse,
    setCartDrawerOpen,
    wishlistCount,
    user,
    isAdmin,
    logoutUser,
    searchQuery,
    setSearchQuery,
    theme,
    toggleTheme,
    addToast,
  } = useStore();

  const handleCartClick = () => {
    const activeUser = user || getUserSession();
    if (!activeUser?.email) {
      addToast('Please sign in to view your shopping bag.', 'info', 'Sign In Required');
      navigate('/login');
      return;
    }
    setCartDrawerOpen(true);
  };

  const displayCategories = Array.isArray(categories) ? categories : [];

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchRef = useRef(null);
  const profileMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = searchQuery.trim()
    ? (Array.isArray(products) ? products : []).filter((p) => {
        const q = searchQuery.toLowerCase();
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.categoryLabel || '').toLowerCase().includes(q)
        );
      }).slice(0, 5)
    : [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchQuery(trimmed);
    setSearchFocused(false);
    setMobileMenuOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const handleSelectSuggestion = (product) => {
    setSearchFocused(false);
    setMobileMenuOpen(false);
    navigate(`/product/${product.id}`);
  };

  return (
    <>
      <nav className={`luxe-navbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="container-xxl">
          <div className="d-flex align-items-center justify-content-between gap-3 py-3">
            {/* Left: Mobile Trigger + Brand Logo */}
            <div className="d-flex align-items-center gap-2 gap-sm-3">
              <button
                type="button"
                className="nav-icon-btn d-xl-none"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
              >
                <BsList size={21} />
              </button>

              <Link to="/" className="brand-mark">
                <span className="brand-monogram" aria-hidden="true">
                  N
                </span>
                <span>
                  <span className="brand-title">NexCart</span>
                  <span className="brand-tagline">Smart Shopping</span>
                </span>
              </Link>
            </div>

            {/* Center: Navigation Links (Desktop) */}
            <div className="d-none d-xl-flex align-items-center gap-4">
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-luxe-link ${isActive ? 'active' : ''}`}
              >
                Home
              </NavLink>

              <div className="nav-cat-dropdown">
                <Link
                  to="/shop"
                  className="nav-luxe-link d-inline-flex align-items-center gap-1"
                >
                  Categories <BsChevronDown size={11} />
                </Link>
                <div className="nav-cat-menu">
                  <div className="d-flex align-items-center justify-content-between mb-2 pb-2 border-bottom border-luxe">
                    <span className="small fw-semibold text-uppercase text-muted-luxe" style={{ letterSpacing: '0.1em' }}>
                      Shop by Department
                    </span>
                    <Link to="/shop" className="small fw-semibold text-gold">
                      View All
                    </Link>
                  </div>
                  <div className="row g-1">
                    {displayCategories.map((cat) => (
                      <div key={cat.id} className="col-6">
                        <Link
                          to={`/shop?category=${cat.id}`}
                          className="nav-cat-item"
                        >
                          <span className="text-gold d-inline-flex">
                            <CategoryIcon name={cat.icon} size={15} />
                          </span>
                          <span>{cat.name}</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <NavLink
                to="/shop"
                className={({ isActive }) => `nav-luxe-link ${isActive ? 'active' : ''}`}
              >
                Shop All
              </NavLink>

              <Link to="/shop?sort=discount" className="nav-luxe-link">
                Exclusive Offers
              </Link>

              <NavLink
                to="/wishlist"
                className={({ isActive }) => `nav-luxe-link ${isActive ? 'active' : ''}`}
              >
                Wishlist
              </NavLink>

              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `nav-luxe-link text-gold fw-bold ${isActive ? 'active' : ''}`
                  }
                >
                  ⚡ Admin Panel
                </NavLink>
              )}
            </div>

            {/* Right: Search + Auth + Wishlist + Cart */}
            <div className="d-flex align-items-center gap-2 gap-md-3">
              {/* Desktop/Tablet Search */}
              <div ref={searchRef} className="nav-search-wrap d-none d-md-block">
                <form onSubmit={handleSearchSubmit}>
                  <input
                    type="text"
                    className="nav-search-input"
                    placeholder="Search OLED TVs, ACs, Laptops..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    aria-label="Search products"
                  />
                  <button type="submit" className="nav-search-btn" aria-label="Submit search">
                    <BsSearch size={15} />
                  </button>
                </form>

                {searchFocused && searchQuery.trim().length > 0 && (
                  <div className="search-dropdown">
                    {suggestions.length > 0 ? (
                      <>
                        {suggestions.map((item) => (
                          <div
                            key={item.id}
                            className="search-dropdown-item"
                            onClick={() => handleSelectSuggestion(item)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => e.key === 'Enter' && handleSelectSuggestion(item)}
                          >
                            <img
                              src={item.image}
                              alt={item.name}
                              className="search-dropdown-thumb"
                            />
                            <div className="flex-grow-1 min-w-0">
                              <div className="small fw-semibold text-charcoal text-truncate">
                                {item.name}
                              </div>
                              <div className="d-flex align-items-center justify-content-between mt-1">
                                <span className="text-muted-luxe" style={{ fontSize: '0.72rem' }}>
                                  {item.categoryLabel}
                                </span>
                                <span className="small fw-bold text-gold">
                                  {formatPrice(item.price)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={handleSearchSubmit}
                          className="w-100 border-0 bg-alabaster py-2 small fw-semibold text-gold"
                        >
                          View all results for &ldquo;{searchQuery}&rdquo;
                        </button>
                      </>
                    ) : (
                      <div className="p-3 text-center small text-muted-luxe">
                        No products matching &ldquo;{searchQuery}&rdquo;
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Login / Register or User Chip */}
              {user ? (
                <div className="nav-profile-wrap" ref={profileMenuRef}>
                  <button
                    type="button"
                    className="nav-profile-trigger"
                    onClick={() => setProfileMenuOpen((open) => !open)}
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                  >
                    <span className="nav-profile-avatar">
                      {(user?.name || user?.username || user?.email || 'U').charAt(0).toUpperCase()}
                    </span>
                    <span className="small fw-semibold text-charcoal text-truncate d-none d-sm-inline" style={{ maxWidth: '105px' }}>
                      {(user?.name || user?.username || (user?.email ? user.email.split('@')[0] : 'User')).split(' ')[0]}
                    </span>
                    {isAdmin && <span className="nav-admin-pill d-none d-sm-inline">Admin</span>}
                    <BsChevronDown size={12} className="d-none d-sm-inline" />
                  </button>
                  {profileMenuOpen && (
                    <div className="nav-profile-dropdown" role="menu">
                      <div className="nav-profile-dropdown-header">
                        <strong>{user?.name || user?.username || 'Account'}</strong>
                        <span>{user?.email}</span>
                      </div>
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <BsPerson size={16} /> My Profile
                      </Link>
                      <Link
                        to="/orders"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <BsBoxSeam size={15} /> My Orders &amp; Track
                      </Link>
                      <Link
                        to="/profile?edit=true"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <BsPencil size={15} /> Edit Profile
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          logoutUser();
                          setProfileMenuOpen(false);
                        }}
                      >
                        <BsBoxArrowRight size={15} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="d-flex align-items-center gap-1">
                  <Link
                    to="/login"
                    className="btn-outline-gold py-2 px-3"
                    style={{ fontSize: '0.82rem' }}
                  >
                    <BsPerson size={16} />
                    <span className="d-none d-lg-inline">Login / Register</span>
                    <span className="d-lg-none d-none d-sm-inline">Login</span>
                  </Link>
                </div>
              )}

              {/* Theme Toggle (Light / Dark) */}
              <button
                type="button"
                className="nav-icon-btn"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
                title={theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
              >
                {theme === 'dark' ? <BsSun size={17} /> : <BsMoon size={16} />}
              </button>

              {/* Wishlist Counter */}
              <Link
                to="/wishlist"
                className="nav-icon-btn"
                aria-label={`Wishlist with ${wishlistCount} items`}
                title="Wishlist"
              >
                <BsHeart size={17} />
                {wishlistCount > 0 && (
                  <span className="nav-counter-badge">{wishlistCount}</span>
                )}
              </Link>

              {/* Shopping Cart Counter */}
              <button
                type="button"
                className={`nav-icon-btn ${cartPulse ? 'cart-pulse' : ''}`}
                onClick={handleCartClick}
                aria-label={`Shopping bag with ${cartCount} items`}
                title="Shopping Bag"
              >
                <BsBag size={17} />
                {cartCount > 0 && (
                  <span className="nav-counter-badge">{cartCount}</span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="d-md-none pb-3">
            <form onSubmit={handleSearchSubmit} className="position-relative">
              <input
                type="text"
                className="nav-search-input"
                placeholder="Search ACs, Refrigerators, Smartphones..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search products mobile"
              />
              <button type="submit" className="nav-search-btn" aria-label="Search">
                <BsSearch size={15} />
              </button>
            </form>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="luxe-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="mobile-drawer" aria-label="Mobile navigation">
            <div className="d-flex align-items-center justify-content-between p-4 border-bottom border-luxe">
              <Link
                to="/"
                className="brand-mark"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="brand-monogram">N</span>
                <span>
                  <span className="brand-title">NexCart</span>
                  <span className="brand-tagline">Smart Shopping</span>
                </span>
              </Link>
              <button
                type="button"
                className="nav-icon-btn"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                <BsX size={22} />
              </button>
            </div>

            <div className="p-4 flex-grow-1 overflow-auto">
              <div className="d-flex flex-column gap-2 mb-4">
                <Link
                  to="/"
                  className="py-2 fw-semibold text-charcoal border-bottom border-luxe"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Home
                </Link>
                <Link
                  to="/shop"
                  className="py-2 fw-semibold text-charcoal border-bottom border-luxe"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Shop All Products
                </Link>
                <Link
                  to="/shop?sort=discount"
                  className="py-2 fw-semibold text-charcoal border-bottom border-luxe"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Exclusive Offers
                </Link>
                <Link
                  to="/wishlist"
                  className="py-2 fw-semibold text-charcoal border-bottom border-luxe d-flex justify-content-between"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span>My Wishlist</span>
                  <span className="text-gold">{wishlistCount}</span>
                </Link>
                {user && (
                  <Link
                    to="/orders"
                    className="py-2 fw-semibold text-charcoal border-bottom border-luxe"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    My Orders &amp; Track
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="py-2 fw-bold text-warning border-bottom border-luxe"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    ⚡ Admin Dashboard
                  </Link>
                )}
              </div>

              <div className="mb-4">
                <div
                  className="small fw-bold text-uppercase text-muted-luxe mb-2"
                  style={{ letterSpacing: '0.12em' }}
                >
                  Departments
                </div>
                <div className="d-flex flex-column gap-1">
                  {displayCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/shop?category=${cat.id}`}
                      className="nav-cat-item"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <span className="text-gold d-inline-flex">
                        <CategoryIcon name={cat.icon} size={15} />
                      </span>
                      <span>{cat.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-top border-luxe bg-alabaster">
              {user ? (
                <div>
                  <div>
                    <div className="small fw-bold text-charcoal">
                      {user?.name || user?.username || (user?.email ? user.email.split('@')[0] : 'User')}
                    </div>
                    <div className="text-gold" style={{ fontSize: '0.72rem' }}>
                      {user?.tier || (isAdmin ? 'Store Administrator' : 'Gold Member')}
                    </div>
                  </div>
                  <div className="d-grid gap-2 mt-3">
                    <Link
                      to="/profile"
                      className="btn-outline-gold py-2 px-3 text-center"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      My Profile
                    </Link>
                    <Link
                      to="/orders"
                      className="btn-outline-gold py-2 px-3 text-center"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      My Orders &amp; Track
                    </Link>
                    <Link
                      to="/profile?edit=true"
                      className="btn-outline-gold py-2 px-3 text-center"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Edit Profile
                    </Link>
                  <button
                    type="button"
                    className="btn-outline-gold py-2 px-3"
                    style={{ fontSize: '0.8rem' }}
                    onClick={() => {
                      logoutUser();
                      setMobileMenuOpen(false);
                    }}
                  >
                    Sign Out
                  </button>
                  </div>
                </div>
              ) : (
                <div className="d-grid gap-2">
                  <Link
                    to="/login"
                    className="btn-gold w-100 text-center text-decoration-none"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <BsPerson size={16} /> Login / Register
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
