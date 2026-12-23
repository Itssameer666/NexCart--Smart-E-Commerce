import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BsArrowLeft,
  BsBriefcase,
  BsCheck2,
  BsGeoAlt,
  BsHouseDoor,
  BsShieldLockFill,
  BsTruck,
} from 'react-icons/bs';
import { useStore } from '../context/StoreContext';
import { getUserSession } from '../services/auth.js';
import {
  addAddress,
  getMyAddresses,
  setDefaultAddress,
  updateAddress,
} from '../services/addressService';
import './CheckoutPage.css';

const ADDRESS_TYPES = [
  { value: 'Home', label: 'Home', icon: BsHouseDoor },
  { value: 'Work', label: 'Work', icon: BsBriefcase },
  { value: 'Other', label: 'Other', icon: BsGeoAlt },
];

export default function AddAddressPage() {
  const navigate = useNavigate();
  const { id: editAddressId } = useParams();
  const [searchParams] = useSearchParams();
  const isEditMode = Boolean(editAddressId);
  const returnTo = searchParams.get('returnTo') || '/checkout';

  const { user, addToast } = useStore();

  const [formData, setFormData] = useState(() => ({
    fullName: user?.name || '',
    phone: (user?.phone || user?.contact || '').replace(/\D/g, ''),
    addressLine: '',
    city: '',
    state: '',
    pincode: '',
    addressType: 'Home',
    makeDefault: false,
  }));

  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const activeUser = user || getUserSession();
    if (!activeUser?.email) {
      addToast('Please sign in to manage delivery addresses.', 'info', 'Sign In Required');
      navigate('/login');
    }
  }, [user, navigate, addToast]);

  useEffect(() => {
    if (!isEditMode || !editAddressId) return;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (active) setLoadingExisting(true);
        return getMyAddresses();
      })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        const match = list.find(
          (addr) => String(addr.addressId ?? addr.id) === String(editAddressId)
        );
        if (!match) {
          addToast('Address not found.', 'error', 'Delivery Address');
          navigate(returnTo);
          return;
        }
        setFormData({
          fullName: match.fullName || '',
          phone: match.phone || '',
          addressLine: match.addressLine || '',
          city: match.city || '',
          state: match.state || '',
          pincode: match.pincode || '',
          addressType: match.addressType || 'Home',
          makeDefault: Boolean(match.defaultAddress),
        });
      })
      .catch((error) => {
        if (!active) return;
        addToast(
          error.response?.data?.message || error.message || 'Could not load address details.',
          'error',
          'Delivery Address'
        );
      })
      .finally(() => {
        if (active) setLoadingExisting(false);
      });

    return () => {
      active = false;
    };
  }, [isEditMode, editAddressId, navigate, returnTo, addToast]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const fullName = formData.fullName.trim();
    const cleanedPhone = formData.phone.replace(/\D/g, '');
    const addressLine = formData.addressLine.trim();
    const city = formData.city.trim();
    const state = formData.state.trim();
    const cleanedPincode = formData.pincode.replace(/\D/g, '');
    const addressType = (formData.addressType || 'Home').trim();

    if (!fullName || !addressLine || !city || !state) {
      addToast('Please fill in all required address fields.', 'error', 'Incomplete Details');
      return;
    }

    if (!/^[0-9]{10,15}$/.test(cleanedPhone)) {
      addToast('Phone number must contain 10 to 15 digits.', 'error', 'Invalid Phone');
      return;
    }

    if (!/^[0-9]{6}$/.test(cleanedPincode)) {
      addToast('PIN code must be exactly 6 digits.', 'error', 'Invalid PIN Code');
      return;
    }

    const payload = {
      fullName,
      phone: cleanedPhone,
      addressLine,
      city,
      state,
      pincode: cleanedPincode,
      addressType,
    };

    setSaving(true);
    try {
      let response;
      if (isEditMode) {
        response = await updateAddress(editAddressId, payload);
      } else {
        response = await addAddress(payload);
      }

      const saved = response?.data;
      const savedId = saved?.addressId ?? saved?.id ?? editAddressId;

      if (formData.makeDefault && savedId && !saved?.defaultAddress) {
        try {
          await setDefaultAddress(savedId);
        } catch (defaultErr) {
          console.warn('Could not mark address as default:', defaultErr?.message);
        }
      }

      addToast(
        isEditMode ? 'Delivery address updated successfully.' : 'New delivery address saved!',
        'success',
        'Delivery Address'
      );

      const separator = returnTo.includes('?') ? '&' : '?';
      navigate(savedId ? `${returnTo}${separator}selected=${savedId}` : returnTo);
    } catch (error) {
      const apiMsg =
        error.response?.data?.message ||
        (typeof error.response?.data === 'string' ? error.response.data : null) ||
        error.message ||
        'Could not save delivery address.';
      addToast(apiMsg, 'error', 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="checkout-page">
      {/* Header */}
      <header className="checkout-header mb-4">
        <div className="container-xxl">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <Link
                to={returnTo}
                className="btn btn-sm btn-link text-decoration-none text-muted p-0 d-inline-flex align-items-center gap-1 mb-2"
              >
                <BsArrowLeft /> Back to Checkout
              </Link>
              <h1 className="h3 font-display fw-bold mb-0">
                {isEditMode ? 'Edit Delivery Address' : 'Add New Delivery Address'}
              </h1>
            </div>
            <div className="checkout-badge-pill">
              <BsShieldLockFill /> Saved Securely to Your Account
            </div>
          </div>
        </div>
      </header>

      <div className="container-xxl">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-8">
            <div className="checkout-panel">
              <h2 className="checkout-panel-title">
                <BsTruck className="text-gold" /> Shipping &amp; Delivery Details
              </h2>

              {loadingExisting ? (
                <div className="py-5 text-center text-muted small">
                  Loading address details…
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-12 col-sm-6">
                      <label className="checkout-label" htmlFor="fullName">
                        Full Name *
                      </label>
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        maxLength={100}
                        className="checkout-input"
                        placeholder="e.g. Sameer Ali"
                        value={formData.fullName}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12 col-sm-6">
                      <label className="checkout-label" htmlFor="phone">
                        Contact Phone *
                      </label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        maxLength={15}
                        className="checkout-input"
                        placeholder="10-digit mobile number (e.g. 9876543210)"
                        value={formData.phone}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="checkout-label">Address Type *</label>
                      <div className="d-flex flex-wrap gap-2">
                        {ADDRESS_TYPES.map((typeOption) => {
                          const Icon = typeOption.icon;
                          const isSelected = formData.addressType === typeOption.value;
                          return (
                            <button
                              key={typeOption.value}
                              type="button"
                              className={`address-type-pill ${isSelected ? 'active' : ''}`}
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  addressType: typeOption.value,
                                }))
                              }
                            >
                              <Icon size={14} />
                              <span>{typeOption.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="col-12">
                      <label className="checkout-label" htmlFor="addressLine">
                        Street Address / Flat / Building *
                      </label>
                      <input
                        id="addressLine"
                        name="addressLine"
                        type="text"
                        maxLength={255}
                        className="checkout-input"
                        placeholder="House/Flat No., Street, Landmark"
                        value={formData.addressLine}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12 col-sm-4">
                      <label className="checkout-label" htmlFor="city">
                        City *
                      </label>
                      <input
                        id="city"
                        name="city"
                        type="text"
                        maxLength={100}
                        className="checkout-input"
                        placeholder="e.g. Lucknow"
                        value={formData.city}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12 col-sm-4">
                      <label className="checkout-label" htmlFor="state">
                        State / Region *
                      </label>
                      <input
                        id="state"
                        name="state"
                        type="text"
                        maxLength={100}
                        className="checkout-input"
                        placeholder="e.g. Uttar Pradesh"
                        value={formData.state}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12 col-sm-4">
                      <label className="checkout-label" htmlFor="pincode">
                        PIN Code *
                      </label>
                      <input
                        id="pincode"
                        name="pincode"
                        type="text"
                        maxLength={6}
                        className="checkout-input"
                        placeholder="e.g. 226001"
                        value={formData.pincode}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="address-default-checkbox mt-1">
                        <input
                          type="checkbox"
                          name="makeDefault"
                          checked={formData.makeDefault}
                          onChange={handleChange}
                        />
                        <span>Set as default delivery address</span>
                      </label>
                    </div>

                    <div className="col-12 pt-2 d-flex flex-wrap gap-2 justify-content-end">
                      <Link
                        to={returnTo}
                        className="btn btn-outline-secondary px-4 py-2 d-inline-flex align-items-center"
                        style={{ borderRadius: '10px' }}
                      >
                        Cancel
                      </Link>
                      <button
                        type="submit"
                        className="checkout-btn"
                        style={{ width: 'auto', padding: '0.75rem 1.75rem' }}
                        disabled={saving}
                      >
                        <BsCheck2 size={18} />
                        {saving
                          ? 'Saving Address…'
                          : isEditMode
                          ? 'Update Address'
                          : 'Save & Deliver Here'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
