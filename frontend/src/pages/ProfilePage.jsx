import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BsArrowLeft,
  BsBoxSeam,
  BsCheck2,
  BsEye,
  BsEyeSlash,
  BsGeoAlt,
  BsPencil,
  BsPerson,
  BsPlusLg,
  BsShieldCheck,
  BsStarFill,
  BsTelephone,
  BsTrash3,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { getCustomerProfile, updateCustomerProfile } from '../services/auth.js';
import {
  getMyAddresses,
  deleteAddress,
  setDefaultAddress,
} from '../services/addressService';
import './ProfilePage.css';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, syncUserSession, addToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize with session user data so user never gets blocked by initial loading
  const [profile, setProfile] = useState(() => ({
    name: user?.name || user?.username || (user?.email ? user.email.split('@')[0] : 'Customer'),
    email: user?.email || '',
    phone: user?.phone || user?.contact || '',
    role: user?.role || 'CUSTOMER',
    tier: user?.tier || (user?.role === 'ADMIN' ? 'Store Administrator' : 'Gold Member'),
  }));

  const [form, setForm] = useState({
    name: user?.name || user?.username || '',
    email: user?.email || '',
    phone: user?.phone || user?.contact || '',
    password: '',
    confirmPassword: '',
  });

  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

  const loadAddresses = useCallback(async () => {
    if (!user?.email) return;
    setAddressesLoading(true);
    try {
      const res = await getMyAddresses();
      setAddresses(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user?.email) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAddresses();
    });
    return () => {
      active = false;
    };
  }, [user?.email, loadAddresses]);

  const handleSetDefaultAddress = async (addrId) => {
    try {
      await setDefaultAddress(addrId);
      addToast('Default delivery address updated.', 'success', 'Saved Addresses');
      await loadAddresses();
    } catch (error) {
      addToast(error.response?.data?.message || error.message || 'Could not update default address.', 'error', 'Saved Addresses');
    }
  };

  const handleDeleteAddress = async (addrId) => {
    try {
      await deleteAddress(addrId);
      addToast('Delivery address removed.', 'info', 'Saved Addresses');
      await loadAddresses();
    } catch (error) {
      addToast(error.response?.data?.message || error.message || 'Could not remove address.', 'error', 'Saved Addresses');
    }
  };

  // Mode is controlled by query param ?edit=true or local state
  const isEditing = searchParams.get('edit') === 'true';

  // Fetch live profile from backend on mount or when user changes
  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    getCustomerProfile()
      .then((response) => {
        const backendProfile =
          response.data?.user || response.data?.profile || response.data;
        if (backendProfile && typeof backendProfile === 'object') {
          const mappedProfile = {
            id: backendProfile.id,
            name: backendProfile.name || backendProfile.fullName || user.name || '',
            email: backendProfile.email || user.email || '',
            phone: backendProfile.phone || backendProfile.contact || backendProfile.phoneNumber || user.phone || '',
            role: backendProfile.role || user.role || 'CUSTOMER',
            tier: backendProfile.tier || user.tier || (user.role === 'ADMIN' ? 'Store Administrator' : 'Gold Member'),
          };
          if (active) {
            setProfile(mappedProfile);
            setForm({
              name: mappedProfile.name,
              email: mappedProfile.email,
              phone: mappedProfile.phone,
              password: '',
              confirmPassword: '',
            });
            setProfileError('');
          }
        }
      })
      .catch((error) => {
        if (active) {
          console.warn('Backend profile fetch note:', error?.message);
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  const startEditing = () => {
    setForm({
      name: profile?.name || '',
      email: profile?.email || '',
      phone: profile?.phone || '',
      password: '',
      confirmPassword: '',
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSearchParams({ edit: 'true' });
    setProfileError('');
  };

  const cancelEditing = () => {
    setForm({
      name: profile?.name || '',
      email: profile?.email || '',
      phone: profile?.phone || '',
      password: '',
      confirmPassword: '',
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSearchParams({});
    setProfileError('');
  };

  // Submit profile edit directly to backend API
  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const password = form.password;
    const confirmPassword = form.confirmPassword;

    if (!name || !email) {
      addToast('Name and email are required.', 'error', 'Profile');
      return;
    }

    if (password && password.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setProfileError(msg);
      addToast(msg, 'error', 'Profile');
      return;
    }

    if (password && password !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setProfileError(msg);
      addToast(msg, 'error', 'Profile');
      return;
    }

    const updatedFields = { name, email, phone };
    if (password) updatedFields.password = password;
    setSaving(true);
    setProfileError('');

    try {
      // 1. Send update request to Spring Boot backend
      const response = await updateCustomerProfile(updatedFields);
      const responseProfile =
        response.data?.user || response.data?.profile || response.data;

      const updatedProfile = {
        ...profile,
        ...updatedFields,
        ...(responseProfile && typeof responseProfile === 'object' ? responseProfile : {}),
      };
      updatedProfile.name = updatedProfile.name || updatedProfile.fullName || name;
      updatedProfile.email = updatedProfile.email || email;
      updatedProfile.phone = updatedProfile.phone || updatedProfile.contact || updatedProfile.phoneNumber || phone;
      delete updatedProfile.password;

      // 2. Update state and sync session
      setProfile(updatedProfile);
      setForm({
        name: updatedProfile.name,
        email: updatedProfile.email,
        phone: updatedProfile.phone,
        password: '',
        confirmPassword: '',
      });
      setShowPassword(false);
      setShowConfirmPassword(false);
      syncUserSession({ ...user, ...updatedProfile });
      setSearchParams({});
      addToast('Profile has been updated successfully in backend database.', 'success', 'Saved');
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        (typeof error.response?.data === 'string' ? error.response.data : null) ||
        error.message ||
        'Failed to save profile in backend database.';
      setProfileError(msg);
      addToast('Backend update failed: ' + msg, 'error', 'Error');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <section className="profile-page">
        <div className="profile-empty-card">
          <BsPerson size={36} />
          <h1>Sign in to view your profile</h1>
          <p>Your personal account details, tier status, and order history will appear here after login.</p>
          <Link className="profile-action primary" to="/login">
            Go to Login
          </Link>
        </div>
      </section>
    );
  }

  const initials = (profile.name || profile.email || 'U')
    .split(/\s|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <section className="profile-page">
      <div className="profile-page-heading">
        <div>
          <span className="profile-eyebrow">MY NEXCART ACCOUNT</span>
          <h1>{isEditing ? 'Edit Profile' : 'My Profile'}</h1>
          <p>View and manage your personal account information.</p>
        </div>
        <Link className="profile-back-link" to="/">
          <BsArrowLeft /> Back to Home
        </Link>
      </div>

      <div className="profile-page-grid">
        {/* Left Side: Avatar & Account Summary */}
        <aside className="profile-account-card">
          <div className="profile-initials">{initials}</div>
          <h2>{profile.name || 'Customer'}</h2>
          <p>{profile.email}</p>
          <span className="profile-member-badge">
            {profile.tier || (user.role === 'ADMIN' ? 'Store Administrator' : 'Gold Member')}
          </span>
          <div className="profile-account-meta">
            <span>Account Type</span>
            <strong>{profile.role === 'ADMIN' ? 'Administrator' : 'Customer'}</strong>
          </div>
          <div className="profile-account-meta mt-2 pt-2">
            <span>Security Status</span>
            <strong className="text-success d-inline-flex align-items-center gap-1">
              <BsShieldCheck size={14} /> Database Verified
            </strong>
          </div>
        </aside>

        {/* Right Side: Profile Details & Edit Options */}
        <div className="profile-details-card">
          {/* Prominent Tab Switcher: My Profile vs Edit Profile */}
          <div className="profile-tabs">
            <button
              type="button"
              className={`profile-tab-btn ${!isEditing ? 'active' : ''}`}
              onClick={cancelEditing}
            >
              <BsPerson size={16} /> My Profile
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${isEditing ? 'active' : ''}`}
              onClick={startEditing}
            >
              <BsPencil size={15} /> Edit Profile
            </button>
            <Link
              to="/orders"
              className="profile-tab-btn text-decoration-none"
            >
              <BsBoxSeam size={15} /> My Orders &amp; Track
            </Link>
          </div>

          <div className="profile-details-heading mb-4">
            <div>
              <h2 className="h5 mb-1">{isEditing ? 'Edit Account Details' : 'Personal Information'}</h2>
              <p className="small text-muted-luxe">
                {isEditing
                  ? 'Update your name, email, and phone number directly in backend database.'
                  : 'Your contact details and account credentials.'}
              </p>
            </div>
            {!isEditing && (
              <button
                type="button"
                className="profile-action secondary d-inline-flex align-items-center gap-2"
                onClick={startEditing}
              >
                <BsPencil size={14} /> Edit Profile
              </button>
            )}
          </div>

          {isEditing ? (
            /* Edit Profile Form */
            <form onSubmit={handleSubmit}>
              <div className="profile-fields">
                <label>
                  Full Name
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    autoComplete="name"
                    required
                    placeholder="Enter your full name"
                  />
                </label>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    autoComplete="email"
                    required
                    placeholder="Enter your email"
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    autoComplete="tel"
                    placeholder="e.g. +91 9876543210"
                  />
                </label>
                <label>
                  New Password
                  <span className="profile-password-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                      autoComplete="new-password"
                      minLength={6}
                      placeholder="Leave blank to keep existing password"
                    />
                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <BsEyeSlash size={16} /> : <BsEye size={16} />}
                    </button>
                  </span>
                </label>
                <label>
                  Confirm New Password
                  <span className="profile-password-wrap">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={form.confirmPassword}
                      onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                      autoComplete="new-password"
                      minLength={6}
                      placeholder="Re-enter new password"
                      disabled={!form.password}
                    />
                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      disabled={!form.password}
                    >
                      {showConfirmPassword ? <BsEyeSlash size={16} /> : <BsEye size={16} />}
                    </button>
                  </span>
                </label>
              </div>

              <p className="profile-session-note">
                Changes will be saved directly to the database through the backend API.
              </p>
              {profileError && (
                <p className="profile-inline-error text-danger small mt-2" role="alert">
                  {profileError}
                </p>
              )}

              <div className="profile-form-actions">
                <button
                  type="button"
                  className="profile-action secondary"
                  onClick={cancelEditing}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="profile-action primary d-inline-flex align-items-center gap-2"
                  disabled={saving}
                >
                  <BsCheck2 size={18} /> {saving ? 'Saving in Backend...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            /* View Profile Information */
            <>
              <dl className="profile-details-list">
                <div>
                  <dt>Full Name</dt>
                  <dd>{profile.name || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Email Address</dt>
                  <dd>{profile.email || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Phone Number</dt>
                  <dd>{profile.phone || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Account Role</dt>
                  <dd>{profile.role === 'ADMIN' ? 'Administrator' : 'Customer'}</dd>
                </div>
                <div>
                  <dt>Privilege Tier</dt>
                  <dd className="text-gold fw-semibold">
                    {profile.tier || (user.role === 'ADMIN' ? 'Store Administrator' : 'Gold Member')}
                  </dd>
                </div>
              </dl>

              {/* Saved Delivery Addresses Section */}
              <div className="mt-4 pt-4 border-top border-luxe">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <div>
                    <h3 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
                      <BsGeoAlt className="text-gold" /> Saved Delivery Addresses ({addresses.length})
                    </h3>
                    <small className="text-muted-luxe">
                      Manage shipping destinations for faster checkout.
                    </small>
                  </div>
                  <Link
                    to="/address/new?returnTo=/profile"
                    className="profile-action secondary d-inline-flex align-items-center gap-1 text-decoration-none"
                    style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
                  >
                    <BsPlusLg size={12} /> Add Address
                  </Link>
                </div>

                {addressesLoading ? (
                  <p className="small text-muted-luxe mb-0">Loading saved addresses…</p>
                ) : addresses.length === 0 ? (
                  <div className="p-3 rounded-3 bg-alabaster border border-luxe small text-muted-luxe">
                    No saved delivery addresses yet. Add one now to speed up your next order.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {addresses.map((addr) => {
                      const addrId = addr.addressId ?? addr.id;
                      return (
                        <div
                          key={addrId}
                          className="p-3 rounded-3 border border-luxe bg-alabaster small"
                        >
                          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                            <div className="d-flex flex-wrap align-items-center gap-2">
                              <strong className="text-charcoal">{addr.fullName}</strong>
                              {addr.addressType && (
                                <span className="badge bg-white text-dark border">
                                  {addr.addressType}
                                </span>
                              )}
                              {addr.defaultAddress && (
                                <span
                                  className="badge"
                                  style={{ background: '#fff5d6', color: '#8f6b0d', border: '1px solid #e7d18b' }}
                                >
                                  <BsStarFill size={9} /> Default
                                </span>
                              )}
                            </div>
                            <div className="d-flex flex-wrap gap-2">
                              {!addr.defaultAddress && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary py-0 px-2"
                                  style={{ fontSize: '0.74rem' }}
                                  onClick={() => handleSetDefaultAddress(addrId)}
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary py-0 px-2"
                                style={{ fontSize: '0.74rem' }}
                                onClick={() => navigate(`/address/edit/${addrId}?returnTo=/profile`)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger py-0 px-2"
                                style={{ fontSize: '0.74rem' }}
                                onClick={() => handleDeleteAddress(addrId)}
                                aria-label="Remove address"
                              >
                                <BsTrash3 size={11} />
                              </button>
                            </div>
                          </div>
                          <div className="text-charcoal">
                            {addr.addressLine}, {addr.city}, {addr.state} - <strong>{addr.pincode}</strong>
                          </div>
                          <div className="text-muted-luxe mt-1 d-inline-flex align-items-center gap-1">
                            <BsTelephone size={11} /> {addr.phone}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
