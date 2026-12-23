import { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Check } from 'lucide-react';

const initialFormState = {
  productName: '',
  categoryId: '',
  price: '',
  stockQuantity: '',
  imagePath: '',
  description: '',
};

function resolveProductPreviewUrl(rawPath) {
  if (!rawPath) return '';
  if (
    rawPath.startsWith('http://') ||
    rawPath.startsWith('https://') ||
    rawPath.startsWith('data:') ||
    rawPath.startsWith('blob:') ||
    rawPath.startsWith('/')
  ) {
    return rawPath;
  }
  return `http://localhost:8080/uploads/products/${rawPath}`;
}

function buildInitialForm(product, categories) {
  if (!product) {
    return {
      ...initialFormState,
      categoryId: categories.length > 0 ? String(categories[0].id) : '',
    };
  }

  let matchedCatId = product.categoryId || '';
  if (!matchedCatId && product.category && categories.length > 0) {
    const prodCatLower = (
      typeof product.category === 'object'
        ? product.category?.categoryName || ''
        : String(product.category || '')
    ).toLowerCase();
    const found = categories.find(
      (c) => (c.categoryName || c.name || '').toLowerCase() === prodCatLower
    );
    if (found) matchedCatId = found.id;
  }

  return {
    id: product.id,
    productName: product.productName || product.name || '',
    categoryId: matchedCatId ? String(matchedCatId) : '',
    price: product.price !== undefined ? product.price : '',
    stockQuantity:
      product.stockQuantity !== undefined
        ? product.stockQuantity
        : product.stock !== undefined
        ? product.stock
        : '',
    imagePath: product.imagePath || product.image || '',
    description: product.description || '',
  };
}

const AddProductForm = ({
  onClose,
  onAdd,
  onSave,
  product = null,
  categories = [],
}) => {
  const [form, setForm] = useState(() => buildInitialForm(product, categories));
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(() =>
    product ? resolveProductPreviewUrl(product.imagePath || product.image || '') : ''
  );
  const [inputMode, setInputMode] = useState('file');
  const fileInputRef = useRef(null);

  const isEditing = Boolean(product);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      setSelectedFile(file);
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
      setForm((prev) => ({ ...prev, imagePath: objectUrl }));
    }
  };

  const handleRemoveFile = (e) => {
    e.stopPropagation();
    setSelectedFile(null);
    setPreviewUrl('');
    setForm((prev) => ({ ...prev, imagePath: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (
      !form.productName.trim() ||
      form.price === '' ||
      form.stockQuantity === ''
    ) {
      return;
    }

    // Resolve category name from categories list
    const selectedCat = categories.find(
      (c) => String(c.id) === String(form.categoryId)
    );
    const categoryName = selectedCat
      ? selectedCat.categoryName || selectedCat.name
      : 'General';

    const payload = {
      ...(form.id ? { id: form.id } : {}),
      productName: form.productName.trim(),
      categoryId: form.categoryId ? Number(form.categoryId) : (selectedCat ? selectedCat.id : 1),
      category: categoryName,
      price: Number(form.price),
      stockQuantity: Number(form.stockQuantity),
      imagePath: previewUrl || form.imagePath.trim() || '📦',
      imageFile: selectedFile,
      description: form.description.trim(),
    };

    if (onSave) {
      onSave(payload, selectedFile);
    } else if (onAdd) {
      onAdd(payload);
    }

    closeModal();
  };

  const closeModal = () => {
    setForm(initialFormState);
    setSelectedFile(null);
    setPreviewUrl('');
    onClose();
  };

  return (
    <div className="product-modal-backdrop" role="presentation" onMouseDown={closeModal}>
      <div
        className="product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="product-modal-header">
          <div>
            <h3 id="product-modal-title">
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h3>
            <p>
              {isEditing
                ? 'Update pricing, inventory details, and product imagery.'
                : 'Enter the details and upload an image for your catalog item.'}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={closeModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-form-grid">
            <label className="form-field form-field-wide">
              <span>Product Name <strong className="text-danger">*</strong></span>
              <input
                name="productName"
                value={form.productName}
                onChange={updateField}
                placeholder="e.g. LG Signature 65 OLED TV"
                required
              />
            </label>

            <label className="form-field">
              <span>Category <strong className="text-danger">*</strong></span>
              <select
                name="categoryId"
                value={form.categoryId}
                onChange={updateField}
                required
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '8px',
                  color: 'var(--admin-text)',
                  fontSize: '0.88rem',
                  outline: 'none',
                }}
              >
                <option value="">Select Category...</option>
                {categories && categories.length > 0 ? (
                  categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.categoryName || c.name}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>
                    No categories found. Please add a category first.
                  </option>
                )}
              </select>
            </label>

            <label className="form-field">
              <span>Price (₹) <strong className="text-danger">*</strong></span>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={updateField}
                placeholder="e.g. 46990"
                required
              />
            </label>

            <label className="form-field form-field-wide">
              <span>Stock Quantity <strong className="text-danger">*</strong></span>
              <input
                name="stockQuantity"
                type="number"
                min="0"
                step="1"
                value={form.stockQuantity}
                onChange={updateField}
                placeholder="e.g. 25"
                required
              />
            </label>

            <div className="form-field form-field-wide">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span>Product Image</span>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className={`btn btn-sm py-0 px-2 border-0 ${
                      inputMode === 'file' ? 'fw-bold text-warning' : 'text-muted'
                    }`}
                    style={{ fontSize: '0.74rem' }}
                    onClick={() => setInputMode('file')}
                  >
                    Upload File
                  </button>
                  <span className="text-muted" style={{ fontSize: '0.74rem' }}>|</span>
                  <button
                    type="button"
                    className={`btn btn-sm py-0 px-2 border-0 ${
                      inputMode === 'url' ? 'fw-bold text-warning' : 'text-muted'
                    }`}
                    style={{ fontSize: '0.74rem' }}
                    onClick={() => setInputMode('url')}
                  >
                    Image URL
                  </button>
                </div>
              </div>

              {inputMode === 'file' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                    id="product-file-upload"
                  />

                  {previewUrl ? (
                    <div
                      className="d-flex align-items-center gap-3 p-3 rounded-3 border"
                      style={{
                        backgroundColor: 'var(--admin-bg)',
                        borderColor: 'var(--admin-primary)',
                      }}
                    >
                      <div
                        style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          flexShrink: 0,
                          border: '1px solid var(--admin-border)',
                        }}
                      >
                        <img
                          src={previewUrl}
                          alt="Product Preview"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex align-items-center gap-1 text-success small fw-semibold">
                          <Check size={14} /> Image Selected
                        </div>
                        <div className="small fw-semibold text-truncate">
                          {selectedFile ? selectedFile.name : (form.productName || 'Current Image')}
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {selectedFile
                            ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                            : 'Existing product image'}
                        </div>
                      </div>
                      <label
                        htmlFor="product-file-upload"
                        className="btn btn-sm btn-outline-secondary py-1 px-2 me-1"
                        style={{ fontSize: '0.75rem', cursor: 'pointer' }}
                      >
                        Change
                      </label>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger p-1"
                        onClick={handleRemoveFile}
                        title="Remove Image"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor="product-file-upload"
                      className="w-100 p-4 rounded-3 border d-flex flex-column align-items-center justify-content-center text-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--admin-bg)',
                        borderColor: 'var(--admin-border)',
                        borderStyle: 'dashed',
                        borderWidth: '2px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center mb-2"
                        style={{
                          width: '44px',
                          height: '44px',
                          backgroundColor: 'var(--admin-gold-soft)',
                          color: 'var(--admin-primary)',
                        }}
                      >
                        <Upload size={20} />
                      </div>
                      <span className="fw-semibold small" style={{ color: 'var(--admin-text)' }}>
                        Click to browse or choose product image
                      </span>
                      <span className="text-muted" style={{ fontSize: '0.74rem' }}>
                        Supports JPG, PNG, WEBP, GIF up to 5MB
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <div className="image-url-field">
                  <ImageIcon size={18} />
                  <input
                    name="imagePath"
                    type="url"
                    value={form.imagePath}
                    onChange={(e) => {
                      updateField(e);
                      setPreviewUrl(e.target.value);
                    }}
                    placeholder="https://example.com/product-image.jpg"
                  />
                </div>
              )}
            </div>

            <label className="form-field form-field-wide">
              <span>Description</span>
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                placeholder="Write architectural details, features, or specifications..."
                rows="3"
              />
            </label>
          </div>

          <div className="product-modal-actions">
            <button type="button" className="modal-button secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="modal-button primary">
              {isEditing ? 'Save Changes' : 'Add to Catalog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AddProduct = ({ isOpen, product = null, ...rest }) => {
  if (!isOpen) return null;
  return (
    <AddProductForm
      key={`${product?.id ?? 'new'}-${isOpen ? 'open' : 'closed'}`}
      product={product}
      {...rest}
    />
  );
};

export default AddProduct;
