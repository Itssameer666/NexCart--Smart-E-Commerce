import { useState, useEffect, useRef } from 'react';
import { X, Layers, Upload, Image as ImageIcon, Check } from 'lucide-react';

function resolveCategoryPreview(cat) {
  if (!cat) return '';
  const raw = cat.imagePath || cat.image || '';
  if (!raw) return '';
  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('data:') ||
    raw.startsWith('blob:') ||
    raw.startsWith('/')
  ) {
    return raw;
  }
  return `http://localhost:8080/uploads/products/${raw}`;
}

const CategoryModal = ({ isOpen, onClose, onSave, category = null }) => {
  const [form, setForm] = useState({
    categoryName: '',
    description: '',
    imagePath: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [inputMode, setInputMode] = useState('file');
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (category) {
        const resolvedImg = resolveCategoryPreview(category);
        setForm({
          categoryName: category.categoryName || category.name || '',
          description: category.description || '',
          imagePath: category.imagePath || category.image || '',
        });
        setPreviewUrl(resolvedImg);
        setSelectedFile(null);
      } else {
        setForm({
          categoryName: '',
          description: '',
          imagePath: '',
        });
        setPreviewUrl('');
        setSelectedFile(null);
      }
      setInputMode('file');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    });
    return () => {
      active = false;
    };
  }, [category, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.categoryName.trim()) return;

    const resolvedImg = selectedFile ? '' : form.imagePath.trim();
    onSave(
      {
        categoryName: form.categoryName.trim(),
        description: form.description.trim(),
        imagePath: resolvedImg,
        clearImage: !selectedFile && !resolvedImg,
      },
      selectedFile
    );
  };

  const isEditing = Boolean(category);

  return (
    <div className="product-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="product-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        style={{ maxWidth: '520px' }}
      >
        <div className="product-modal-header">
          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center"
              style={{
                width: '38px',
                height: '38px',
                backgroundColor: 'var(--admin-gold-soft)',
                color: 'var(--admin-primary)',
              }}
            >
              <Layers size={20} />
            </div>
            <div>
              <h3 className="mb-0">{isEditing ? 'Edit Category' : 'Add New Category'}</h3>
              <p className="text-muted small mb-0">
                {isEditing
                  ? 'Update category name, image, and department description.'
                  : 'Create a new department with a cover image to organize products.'}
              </p>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="d-flex flex-column gap-3">
            <label className="form-field">
              <span>Category Name <strong className="text-danger">*</strong></span>
              <input
                name="categoryName"
                value={form.categoryName}
                onChange={handleChange}
                placeholder="e.g. Smart Watches, Audio Systems"
                required
                autoFocus
              />
            </label>

            {/* Category Image Upload / URL */}
            <div className="form-field">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span>Category Image</span>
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
                    id="category-file-upload"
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
                          width: '58px',
                          height: '58px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          flexShrink: 0,
                          border: '1px solid var(--admin-border)',
                        }}
                      >
                        <img
                          src={previewUrl}
                          alt="Category Preview"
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
                          {selectedFile ? selectedFile.name : (form.categoryName || 'Current Image')}
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {selectedFile
                            ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                            : 'Saved category image'}
                        </div>
                      </div>
                      <label
                        htmlFor="category-file-upload"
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
                      htmlFor="category-file-upload"
                      className="w-100 p-3 rounded-3 border d-flex flex-column align-items-center justify-content-center text-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--admin-bg)',
                        borderColor: 'var(--admin-border)',
                        borderStyle: 'dashed',
                        borderWidth: '2px',
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center mb-2"
                        style={{
                          width: '40px',
                          height: '40px',
                          backgroundColor: 'var(--admin-gold-soft)',
                          color: 'var(--admin-primary)',
                        }}
                      >
                        <Upload size={18} />
                      </div>
                      <span className="fw-semibold small" style={{ color: 'var(--admin-text)' }}>
                        Click to choose category image
                      </span>
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Supports JPG, PNG, WEBP up to 5MB
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <div className="image-url-field">
                  <ImageIcon size={18} />
                  <input
                    name="imagePath"
                    type="text"
                    value={form.imagePath}
                    onChange={(e) => {
                      handleChange(e);
                      setSelectedFile(null);
                      setPreviewUrl(e.target.value);
                    }}
                    placeholder="https://example.com/category-image.jpg"
                  />
                </div>
              )}
            </div>

            <label className="form-field">
              <span>Description</span>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Briefly describe what items belong to this category..."
                rows="3"
              />
            </label>
          </div>

          <div className="product-modal-actions mt-4">
            <button type="button" className="modal-button secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="modal-button primary">
              {isEditing ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CategoryModal;
