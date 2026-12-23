import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './AdminDash.css';
import { useNavigate } from 'react-router-dom';

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Search,
  Bell,
  Sun,
  Moon,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  Clock,
  XCircle,
  DollarSign,
  ShoppingBag,
  Menu,
  X,
  Eye,
  Plus,
  LogOut,
  Trash2,
  Layers,
  Pencil,
  Settings,
  Camera,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AddProduct from '../components/AddProduct';
import CategoryModal from '../components/CategoryModal';
import AdminAiAssistant from '../components/AdminAiAssistant';
import {
  getUserSession,
  saveUserSession,
  clearUserSession,
  getAdminProfile,
  updateAdminProfile,
  getAllAdminUsers,
} from '../services/auth.js';
import {
  addProduct as apiAddProduct,
  updateProduct as apiUpdateProduct,
  deleteProduct as apiDeleteProduct,
  getAllProducts,
} from '../services/ProducServices.js';
import {
  getAllCategories,
  addCategory as apiAddCategory,
  updateCategory as apiUpdateCategory,
  deleteCategory as apiDeleteCategory,
  getCategoryImageFallback,
} from '../services/CategoryServices.js';
import {
  getAllAdminOrders,
  updateAdminOrderStatus,
  refundAndCancelAdminOrder,
  reconcileAdminRefund,
} from '../services/orderService.js';
import { useStore } from '../context/StoreContext';

const ORDER_STATUS_OPTIONS = [
  { value: 'PAYMENT_PENDING', label: 'Awaiting Payment' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REJECTED', label: 'Rejected' },
];

const VALID_ORDER_TRANSITIONS = {
  PAYMENT_PENDING: [],
  PLACED: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED', 'REJECTED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: [],
};

function formatOrderStatusLabel(raw) {
  const upper = String(raw || 'PENDING').trim().toUpperCase();
  const match = ORDER_STATUS_OPTIONS.find((opt) => opt.value === upper);
  return match ? match.label : 'Pending';
}

function mapAdminProduct(p) {
  return {
    id: p.id,
    name: p.productName || p.name,
    productName: p.productName || p.name,
    categoryId: p.category?.id,
    category:
      typeof p.category === 'object' && p.category !== null
        ? p.category?.categoryName || 'General'
        : p.category || 'General',
    price: Number(p.price) || 0,
    stock: Number(p.stockQuantity !== undefined ? p.stockQuantity : p.stock) || 0,
    stockQuantity: Number(p.stockQuantity !== undefined ? p.stockQuantity : p.stock) || 0,
    sales: 0,
    image: p.imagePath
      ? p.imagePath.startsWith('http') || p.imagePath.startsWith('/')
        ? p.imagePath
        : `http://localhost:8080/uploads/products/${p.imagePath}`
      : '📦',
    imagePath: p.imagePath || '',
    description: p.description || '',
  };
}

function formatCompactInr(amount) {
  const num = Number(amount) || 0;
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1)}L`;
  }
  if (num >= 1000) {
    return `₹${(num / 1000).toFixed(1)}K`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

// Status Badge
const StatusBadge = ({ status }) => {
  const styles = {
    'Awaiting Payment': 'secondary',
    Pending: 'warning',
    Confirmed: 'info',
    Processing: 'primary',
    Shipped: 'info',
    Delivered: 'success',
    Cancelled: 'danger',
    Rejected: 'danger',
  };

  const icons = {
    'Awaiting Payment': <Clock size={13} />,
    Pending: <Clock size={13} />,
    Confirmed: <CheckCircle size={13} />,
    Processing: <Clock size={13} />,
    Shipped: <Package size={13} />,
    Delivered: <CheckCircle size={13} />,
    Cancelled: <XCircle size={13} />,
    Rejected: <XCircle size={13} />,
  };

  const badgeColor = styles[status] || 'secondary';
  const badgeIcon = icons[status] || <Clock size={13} />;

  return (
    <span className={`badge bg-${badgeColor}-subtle text-${badgeColor} px-3 py-2`}>
      {badgeIcon} {status}
    </span>
  );
};

const AdminDash = () => {
  const navigate = useNavigate();
  const { user, authChecking, logoutUser, refreshProducts, refreshCategories, addToast, isDarkMode: darkMode, toggleTheme } = useStore();

  useEffect(() => {
    if (!authChecking && (!user || user.role !== 'ADMIN')) {
      navigate('/login');
    }
  }, [authChecking, user, navigate]);

  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  
  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  const [currentUser, setCurrentUser] = useState(() =>
    getUserSession() || {
      name: 'Sameer Ali',
      email: 'admin@nexcart.in',
      phone: '+91 98765 43210',
      role: 'ADMIN',
      avatar: '/assets/sam.jpeg',
    }
  );
  const [profileForm, setProfileForm] = useState(() => ({
    name: getUserSession()?.name || 'Sameer Ali',
    email: getUserSession()?.email || 'admin@nexcart.in',
    phone: getUserSession()?.phone || '+91 98765 43210',
    role: getUserSession()?.role || 'ADMIN',
  }));
  const [profilePassword, setProfilePassword] = useState('');
  const [profilePasswordConfirm, setProfilePasswordConfirm] = useState('');
  const [profileAvatar, setProfileAvatar] = useState(() =>
    getUserSession()?.avatar || '/assets/sam.jpeg'
  );
  const [profileSaved, setProfileSaved] = useState(false);

  // Categories Catalog (Only real data from backend)
  const [categories, setCategories] = useState([]);

  // Product Catalog (Only real data from backend)
  const [products, setProducts] = useState([]);

  const [isLoadingBackend, setIsLoadingBackend] = useState(true);
  const [backendError, setBackendError] = useState(null);

  // Backend Orders (Only real data from backend)
  const [orders, setOrders] = useState([]);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const seenOrderIdsRef = useRef(null);

  // Customers (synced from backend only)
  const [customers, setCustomers] = useState([]);

  // Load original data from backend
  const loadBackendData = useCallback(async () => {
    setIsLoadingBackend(true);
    setBackendError(null);
    let hasError = false;

    // 1. Fetch categories
    try {
      const catRes = await getAllCategories();
      if (Array.isArray(catRes.data)) {
        setCategories(catRes.data);
      }
    } catch (err) {
      console.error('Failed to load categories from backend:', err);
      hasError = true;
    }

    // 2. Fetch products
    try {
      const res = await getAllProducts();
      if (Array.isArray(res.data)) {
        setProducts(res.data.map(mapAdminProduct));
      }
    } catch (err) {
      console.error('Failed to load products from backend:', err);
      hasError = true;
    }

    // 3. Fetch real customers / users from backend
    try {
      const uRes = await getAllAdminUsers();
      if (Array.isArray(uRes?.data)) {
        setCustomers(
          uRes.data.map(u => ({
            id: u.id,
            name: u.name || 'User #' + u.id,
            email: u.email || '—',
            phone: u.phone || u.contact || '',
            orders: 0,
            spent: '₹0',
            status: u.role === 'ADMIN' ? 'Admin' : 'Active',
          }))
        );
      }
    } catch (err) {
      console.warn('Failed to load users from backend:', err?.message);
    }

    // 4. Fetch real orders from backend
    try {
      const oRes = await getAllAdminOrders();
      if (Array.isArray(oRes?.data)) {
        const nextOrders = oRes.data.map(o => {
            const firstItem = Array.isArray(o.items) && o.items.length > 0 ? o.items[0] : null;
            const itemLabel = firstItem
              ? `${firstItem.productName}${o.items.length > 1 ? ` +${o.items.length - 1} more` : ''}`
              : 'Order Items';
            const rawStatus = String(o.orderStatus || 'PENDING').trim().toUpperCase();
            return {
              id: `ORD-${o.orderId}`,
              rawId: o.orderId,
              customer: o.deliveryFullName || 'Customer',
              product: itemLabel,
              rawAmount: Number(o.totalAmount) || 0,
              amount: `₹${Number(o.totalAmount || 0).toLocaleString('en-IN')}`,
              status: formatOrderStatusLabel(rawStatus),
              rawStatus,
              paymentMethod: o.paymentMethod || 'COD',
              items: Array.isArray(o.items) ? o.items : [],
              deliveryFullName: o.deliveryFullName || 'Customer',
              deliveryPhone: o.deliveryPhone || '—',
              deliveryAddressLine: o.deliveryAddressLine || '—',
              deliveryCity: o.deliveryCity || '',
              deliveryState: o.deliveryState || '',
              deliveryPincode: o.deliveryPincode || '',
              rawOrderDate: o.orderDate || null,
              date: o.orderDate
                ? new Date(o.orderDate).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : '—',
            };
          });

        const nextOrderIds = nextOrders.map((order) => Number(order.rawId));
        if (seenOrderIdsRef.current === null) {
          seenOrderIdsRef.current = new Set(nextOrderIds);
          setNotifications(
            nextOrders.slice(0, 5).map((order) => ({
              id: order.rawId,
              title: 'New order received',
              customer: order.customer,
              detail: `${order.id} • ${order.amount}`,
              date: order.date,
            }))
          );
        } else {
          const newOrders = nextOrders.filter(
            (order) => !seenOrderIdsRef.current.has(Number(order.rawId))
          );

          if (newOrders.length > 0) {
            seenOrderIdsRef.current = new Set(nextOrderIds);
            setNotifications((current) => [
              ...newOrders.map((order) => ({
                id: order.rawId,
                title: 'New order received',
                customer: order.customer,
                detail: `${order.id} • ${order.amount}`,
                date: order.date,
              })),
              ...current,
            ].slice(0, 8));
            setUnreadNotifications((count) => count + newOrders.length);

            const newestOrder = newOrders[0];
            addToast(
              `${newestOrder.customer} placed ${newestOrder.id}`,
              'success',
              'New Order'
            );
          }
        }

        setOrders(nextOrders);
      }
    } catch (err) {
      console.warn('Failed to load orders from backend:', err?.message);
    }

    // 5. Fetch admin profile from backend
    try {
      const profRes = await getAdminProfile();
      if (profRes?.data) {
        const p = profRes.data;
        setCurrentUser(prev => ({
          ...prev,
          id: p.id,
          name: p.name || prev.name,
          email: p.email || prev.email,
          phone: p.phone || p.contact || prev.phone,
          role: p.role || 'ADMIN',
        }));
        setProfileForm({
          name: p.name || '',
          email: p.email || '',
          phone: p.phone || p.contact || '',
          role: p.role || 'ADMIN',
        });
      }
    } catch (err) {
      console.warn('Could not fetch admin profile from backend:', err?.message);
    }

    if (hasError) {
      setBackendError('Backend connect nahi ho pa raha hai (http://localhost:8080). Make sure Spring Boot server is running.');
    }
    setIsLoadingBackend(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadBackendData();
    });
    const orderPollingTimer = window.setInterval(() => {
      if (active) loadBackendData();
    }, 15000);

    return () => {
      active = false;
      window.clearInterval(orderPollingTimer);
    };
  }, [loadBackendData]);

  // --- Product Handlers ---
  const handleAddProductClick = () => {
    setEditingProduct(null);
    setIsProductModalOpen(true);
  };

  const handleEditProductClick = (product) => {
    setEditingProduct(product);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (productData, imageFile) => {
    if (editingProduct) {
      // Edit mode: save to backend
      try {
        const res = await apiUpdateProduct(editingProduct.id, productData, imageFile);
        if (res?.data) {
          const p = res.data;
          setProducts(current =>
            current.map(item =>
              item.id === editingProduct.id
                ? {
                    ...item,
                    ...p,
                    name: p.productName || item.name,
                    stock: p.stockQuantity !== undefined ? p.stockQuantity : item.stock,
                    category: typeof p.category === 'object' ? p.category?.categoryName : (p.category || item.category),
                    image: p.imagePath
                      ? p.imagePath.startsWith('http') || p.imagePath.startsWith('/')
                        ? p.imagePath
                        : `http://localhost:8080/uploads/products/${p.imagePath}`
                      : item.image,
                  }
                : item
            )
          );
        }
        setIsProductModalOpen(false);
        setEditingProduct(null);
        refreshProducts?.();
      } catch (err) {
        console.error('Failed to update product in backend:', err);
        alert('Product update failed in backend: ' + (err.response?.data?.message || err.message));
      }
    } else {
      // Add mode: save to backend
      try {
        const res = await apiAddProduct(productData, imageFile);
        if (res?.data) {
          const p = res.data;
          const newItem = {
            id: p.id,
            name: p.productName,
            productName: p.productName,
            categoryId: p.category?.id || productData.categoryId,
            category: typeof p.category === 'object' ? p.category?.categoryName : productData.category,
            price: Number(p.price) || productData.price,
            stock: Number(p.stockQuantity) || productData.stockQuantity,
            stockQuantity: Number(p.stockQuantity) || productData.stockQuantity,
            sales: 0,
            image: p.imagePath
              ? p.imagePath.startsWith('http') || p.imagePath.startsWith('/')
                ? p.imagePath
                : `http://localhost:8080/uploads/products/${p.imagePath}`
              : (productData.imagePath || '📦'),
            imagePath: p.imagePath || '',
            description: p.description || productData.description || '',
          };
          setProducts(current => [newItem, ...current]);
          setIsProductModalOpen(false);
          refreshProducts?.();
        }
      } catch (err) {
        console.error('Failed to add product in backend:', err);
        alert('Product add failed in backend: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  const handleDeleteProduct = async (id) => {
    if (window.confirm('Are you sure you want to remove this product from the catalog?')) {
      try {
        await apiDeleteProduct(id);
        setProducts(current => current.filter(p => p.id !== id));
        refreshProducts?.();
      } catch (err) {
        console.error('Failed to delete product in backend:', err);
        alert('Failed to delete product in backend: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  // --- Category Handlers ---
  const handleAddCategoryClick = () => {
    setEditingCategory(null);
    setIsCategoryModalOpen(true);
  };

  const handleEditCategoryClick = (cat) => {
    const fallbackImg = cat.imagePath || getCategoryImageFallback(cat.id, cat.categoryName || cat.name);
    setEditingCategory(fallbackImg ? { ...cat, imagePath: fallbackImg } : cat);
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (categoryData, imageFile = null) => {
    if (editingCategory) {
      // Update Category in backend
      try {
        const res = await apiUpdateCategory(editingCategory.id, categoryData, imageFile);
        const updatedCat = res?.data?.id
          ? res.data
          : {
              ...editingCategory,
              categoryName: categoryData.categoryName,
              name: categoryData.categoryName,
              description: categoryData.description,
              imagePath: categoryData.imagePath || editingCategory.imagePath,
            };

        setCategories(current =>
          current.map(c => (c.id === editingCategory.id ? updatedCat : c))
        );

        setProducts(current =>
          current.map(p => {
            const pCatName = typeof p.category === 'object' ? p.category?.categoryName : p.category;
            if (pCatName === editingCategory.categoryName || String(p.categoryId) === String(editingCategory.id)) {
              return { ...p, category: categoryData.categoryName };
            }
            return p;
          })
        );
        setIsCategoryModalOpen(false);
        setEditingCategory(null);
        await refreshCategories?.();
        addToast?.('Category updated successfully.', 'success', 'Category Updated');
      } catch (err) {
        console.error('Failed to update category in backend:', err);
        alert('Category update failed in backend: ' + (err.response?.data?.message || err.message));
      }
    } else {
      // Add Category in backend
      try {
        const res = await apiAddCategory(categoryData, imageFile);
        if (res?.data) {
          setCategories(current => [...current, res.data]);
          setIsCategoryModalOpen(false);
          await refreshCategories?.();
          addToast?.('Category created successfully.', 'success', 'Category Added');
        }
      } catch (err) {
        console.error('Failed to add category in backend:', err);
        alert('Category add failed in backend: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  const handleDeleteCategory = async (id) => {
    const categoryToDelete = categories.find(c => c.id === id);
    const catName = categoryToDelete?.categoryName || categoryToDelete?.name || 'this category';

    if (!window.confirm(`Are you sure you want to delete category "${catName}"?`)) {
      return;
    }

    try {
      await apiDeleteCategory(id);
      setCategories(current => current.filter(c => c.id !== id));
      refreshCategories?.();
    } catch (err) {
      console.error('Failed to delete category in backend:', err);
      alert('Failed to delete category in backend: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleLogout = () => {
    clearUserSession();
    logoutUser();
    navigate('/login');
  };

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileForm(current => ({ ...current, [name]: value }));
    setProfileSaved(false);
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast?.('Please select a valid image file.', 'error', 'Invalid image');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      addToast?.('Profile image must be smaller than 2 MB.', 'error', 'Image too large');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProfileAvatar(reader.result);
      setProfileSaved(false);
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();

    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      addToast?.('Name and email are required.', 'error', 'Profile incomplete');
      return;
    }

    if (profilePassword && profilePassword.length < 6) {
      addToast?.('Password must be at least 6 characters.', 'error', 'Profile incomplete');
      return;
    }

    if (profilePassword && profilePassword !== profilePasswordConfirm) {
      addToast?.('Passwords do not match.', 'error', 'Profile incomplete');
      return;
    }

    try {
      const payload = {
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
      };
      if (profilePassword && profilePassword.trim().length >= 6) {
        payload.password = profilePassword.trim();
      }

      const res = await updateAdminProfile(payload);
      const savedUser = res?.data || payload;

      const updatedUser = {
        ...currentUser,
        id: savedUser.id || currentUser.id,
        name: savedUser.name || payload.name,
        email: savedUser.email || payload.email,
        phone: savedUser.phone || payload.phone,
        role: savedUser.role || currentUser.role || 'ADMIN',
        avatar: profileAvatar,
      };

      setCurrentUser(updatedUser);
      saveUserSession(updatedUser);
      setProfilePassword('');
      setProfilePasswordConfirm('');
      setProfileSaved(true);
      addToast?.('Admin profile updated successfully in backend database.', 'success', 'Profile saved');
    } catch (err) {
      console.error('Failed to update admin profile in backend:', err);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data ||
        err?.message ||
        'Could not update profile in backend.';
      addToast?.(typeof msg === 'string' ? msg : 'Error updating profile', 'error', 'Update Failed');
    }
  };

  const handleOrderStatusChange = async (order, nextRawStatus) => {
    if (!order?.rawId || !nextRawStatus || nextRawStatus === order.rawStatus) return;

    setUpdatingOrderId(order.rawId);
    try {
      const res = await updateAdminOrderStatus(order.rawId, nextRawStatus);
      const updatedRaw = String(res?.data?.orderStatus || nextRawStatus).trim().toUpperCase();
      const updatedLabel = formatOrderStatusLabel(updatedRaw);

      setOrders((current) =>
        current.map((entry) =>
          entry.rawId === order.rawId
            ? { ...entry, rawStatus: updatedRaw, status: updatedLabel }
            : entry
        )
      );

      setSelectedOrderDetails((prev) =>
        prev && prev.rawId === order.rawId
          ? { ...prev, rawStatus: updatedRaw, status: updatedLabel }
          : prev
      );

      // OrderService restores product stock when an order is CANCELLED or REJECTED
      if (updatedRaw === 'CANCELLED' || updatedRaw === 'REJECTED') {
        try {
          const pRes = await getAllProducts();
          if (Array.isArray(pRes?.data)) {
            setProducts(pRes.data.map(mapAdminProduct));
          }
          refreshProducts?.();
        } catch {
          // ignore product sync notice
        }
      }

      addToast?.(
        `Order ${order.id} status updated to ${updatedLabel}.`,
        'success',
        'Status Updated'
      );
    } catch (err) {
      const msg = !err?.response
        ? 'Could not reach server (check that Spring Boot SecurityConfig allows PATCH method in CORS).'
        : err.response?.data?.message ||
          (typeof err.response?.data === 'string' ? err.response.data : null) ||
          err.message ||
          'Could not update order status.';
      addToast?.(msg, 'error', 'Update Failed');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAdminRefundAction = async (order, mode = 'refund') => {
    if (!order?.rawId) return;
    if (
      mode === 'refund' &&
      !window.confirm(
        `Process full Razorpay refund and cancel Order ${order.id}?`
      )
    ) {
      return;
    }

    setUpdatingOrderId(order.rawId);
    try {
      const res =
        mode === 'reconcile'
          ? await reconcileAdminRefund(order.rawId)
          : await refundAndCancelAdminOrder(order.rawId);
      const updatedRaw = String(res?.data?.orderStatus || order.rawStatus)
        .trim()
        .toUpperCase();
      const updatedLabel = formatOrderStatusLabel(updatedRaw);

      setOrders((current) =>
        current.map((entry) =>
          entry.rawId === order.rawId
            ? { ...entry, rawStatus: updatedRaw, status: updatedLabel }
            : entry
        )
      );
      setSelectedOrderDetails((prev) =>
        prev && prev.rawId === order.rawId
          ? { ...prev, rawStatus: updatedRaw, status: updatedLabel }
          : prev
      );

      if (updatedRaw === 'CANCELLED') {
        try {
          const pRes = await getAllProducts();
          if (Array.isArray(pRes?.data)) {
            setProducts(pRes.data.map(mapAdminProduct));
          }
          refreshProducts?.();
        } catch {
          // ignore
        }
      }

      addToast?.(
        mode === 'reconcile'
          ? `Refund status reconciled for ${order.id} (Current status: ${updatedLabel}).`
          : `Refund processed for ${order.id} (Current status: ${updatedLabel}).`,
        'success',
        'Razorpay Refund'
      );
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (typeof err.response?.data === 'string' ? err.response.data : null) ||
        err.message ||
        'Refund action failed.';
      addToast?.(msg, 'error', 'Refund Error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const renderStatusDropdown = (order) => {
    const allowedNext = VALID_ORDER_TRANSITIONS[order.rawStatus] || [];
    const isTerminal = allowedNext.length === 0;
    const isBusy = updatingOrderId === order.rawId;

    return (
      <select
        className="order-status-select"
        value={order.rawStatus}
        disabled={isBusy || isTerminal}
        onChange={(e) => handleOrderStatusChange(order, e.target.value)}
        aria-label={`Update status for ${order.id}`}
        title={isTerminal ? `Order is ${order.status} (final state)` : 'Select next order status'}
      >
        {ORDER_STATUS_OPTIONS.map((opt) => {
          const isCurrent = opt.value === order.rawStatus;
          const isAllowed = isCurrent || allowedNext.includes(opt.value);
          return (
            <option key={opt.value} value={opt.value} disabled={!isAllowed}>
              {opt.label}
            </option>
          );
        })}
      </select>
    );
  };

  const navigation = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'ai-assistant', label: 'AI Assistant', icon: Sparkles },
    { id: 'profile', label: 'Profile', icon: Settings }
  ];

  const filteredCategories = categories.filter(category =>
    `${category.categoryName || category.name || ''} ${category.description || ''}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const filteredOrders = orders.filter(order => {
    const matchesStatus =
      orderStatusFilter === 'All' || order.status === orderStatusFilter;

    const matchesSearch =
      `${order.id} ${order.customer} ${order.product}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  const filteredProducts = products.filter(product =>
    `${product.name} ${product.category}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const customersWithStats = useMemo(() => {
    return customers.map((customer) => {
      const custPhone = String(customer.phone || '').replace(/\D/g, '');
      const custName = String(customer.name || '').trim().toLowerCase();
      const matchedOrders = orders.filter((o) => {
        if (['CANCELLED', 'REJECTED', 'PAYMENT_PENDING'].includes(o.rawStatus)) return false;
        const orderPhone = String(o.deliveryPhone || '').replace(/\D/g, '');
        if (custPhone && orderPhone && custPhone === orderPhone) return true;
        const orderName = String(o.deliveryFullName || '').trim().toLowerCase();
        return Boolean(custName && orderName && custName === orderName);
      });
      const spentSum = matchedOrders.reduce((s, o) => s + (Number(o.rawAmount) || 0), 0);
      return {
        ...customer,
        orders: matchedOrders.length,
        spent: `₹${spentSum.toLocaleString('en-IN')}`,
      };
    });
  }, [customers, orders]);

  const filteredCustomers = customersWithStats.filter(customer =>
    `${customer.name} ${customer.email} ${customer.phone || ''}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => !['CANCELLED', 'REJECTED', 'PAYMENT_PENDING'].includes(o.rawStatus)),
    [orders]
  );

  const totalOrderRevenue = useMemo(
    () => activeOrders.reduce((sum, o) => sum + (Number(o.rawAmount) || 0), 0),
    [activeOrders]
  );

  const productSalesMap = useMemo(() => {
    const counts = new Map();
    activeOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        if (!item.productId) return;
        counts.set(String(item.productId), (counts.get(String(item.productId)) || 0) + (Number(item.quantity) || 1));
      });
    });
    return counts;
  }, [activeOrders]);

  const topSellingProducts = useMemo(() => {
    return [...products]
      .map((p) => ({
        ...p,
        sales: productSalesMap.get(String(p.id)) || 0,
      }))
      .sort((a, b) => b.sales - a.sales || b.price - a.price)
      .slice(0, 5);
  }, [products, productSalesMap]);

  const deliveredCount = useMemo(
    () => orders.filter((o) => o.rawStatus === 'DELIVERED').length,
    [orders]
  );

  const onlinePaidCount = useMemo(
    () => activeOrders.filter((o) => String(o.paymentMethod || '').toUpperCase() === 'RAZORPAY').length,
    [activeOrders]
  );

  const averageOrderValue = activeOrders.length > 0 ? Math.round(totalOrderRevenue / activeOrders.length) : 0;
  const deliveryRate = orders.length > 0 ? Math.round((deliveredCount / orders.length) * 100) : 0;
  const onlineSharePercent = activeOrders.length > 0 ? Math.round((onlinePaidCount / activeOrders.length) * 100) : 0;

  const stats = [
    {
      title: 'Active Revenue',
      value: `₹${totalOrderRevenue.toLocaleString('en-IN')}`,
      change: `${activeOrders.length} active orders`,
      positive: true,
      icon: DollarSign,
      color: 'green'
    },
    {
      title: 'Total Orders',
      value: String(orders.length),
      change: `${deliveredCount} delivered`,
      positive: true,
      icon: ShoppingCart,
      color: 'purple'
    },
    {
      title: 'Registered Users',
      value: String(customers.length),
      change: `${customers.filter((c) => c.status !== 'Admin').length} customers`,
      positive: true,
      icon: Users,
      color: 'blue'
    },
    {
      title: 'Catalog Items',
      value: String(products.length),
      change: `${categories.length} categories`,
      positive: true,
      icon: Package,
      color: 'orange'
    }
  ];

  const chartData = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      days.push({
        key,
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        total: 0,
      });
    }

    activeOrders.forEach((order) => {
      if (!order.rawOrderDate) return;
      const d = new Date(order.rawOrderDate);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = days.find((b) => b.key === key);
      if (bucket) {
        bucket.total += Number(order.rawAmount) || 0;
      }
    });

    const maxTotal = Math.max(...days.map((d) => d.total), 1);
    return days.map((d) => ({
      day: d.day,
      amount: d.total > 0 ? Math.max(12, Math.round((d.total / maxTotal) * 100)) : 4,
      label: formatCompactInr(d.total),
    }));
  }, [activeOrders]);

  const categorySalesBreakdown = useMemo(() => {
    const productCatMap = new Map(products.map((p) => [String(p.id), p.category || 'General']));
    const totals = new Map();
    activeOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const catName = productCatMap.get(String(item.productId)) || 'General';
        totals.set(catName, (totals.get(catName) || 0) + (Number(item.lineTotal) || 0));
      });
    });

    const colors = ['indigo', 'blue', 'green', 'orange'];
    const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
    const sumAll = entries.reduce((acc, [, val]) => acc + val, 0);

    if (entries.length === 0) {
      return categories.slice(0, 5).map((cat, idx) => {
        const name = cat.categoryName || cat.name || 'Category';
        const prodCount = products.filter(
          (p) => (p.category || '').toLowerCase() === name.toLowerCase()
        ).length;
        const pct = products.length > 0 ? Math.round((prodCount / products.length) * 100) : 0;
        return {
          name,
          percent: pct,
          amount: `${prodCount} ${prodCount === 1 ? 'item' : 'items'}`,
          color: colors[idx % colors.length],
        };
      });
    }

    return entries.slice(0, 6).map(([name, val], idx) => ({
      name,
      percent: sumAll > 0 ? Math.round((val / sumAll) * 100) : 0,
      amount: `₹${val.toLocaleString('en-IN')}`,
      color: colors[idx % colors.length],
    }));
  }, [activeOrders, products, categories]);

  return (
    <div className={`admin-dashboard ${darkMode ? 'admin-dark' : ''}`}>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="admin-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>

        <div className="admin-brandbar">
          <div className="brand-content">
            <div className="brand-icon">
              <ShoppingBag size={22} />
            </div>
            <span>NexCart Admin</span>
          </div>

          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X />
          </button>
        </div>

        <nav className="admin-navigation">
          <p className="nav-heading">MAIN MENU</p>

          {navigation.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`admin-nav-item ${
                  activeTab === item.id ? 'is-active' : ''
                }`}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <p className="nav-heading mt-4">SESSION</p>

          <button
            type="button"
            className="admin-nav-item border-0 bg-transparent text-danger"
            onClick={handleLogout}
          >
            <LogOut size={19} />
            <span>Sign Out to Login</span>
          </button>
        </nav>

        <div className="admin-store-status">
          <span>Store Status</span>
          <span className="live-status">● Live</span>
          <p>NexCart Management Studio</p>
        </div>
      </aside>

      {/* Main Area */}
      <div className="admin-main">

        {/* Header */}
        <header className="admin-topbar">

          <div className="header-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Toggle navigation menu"
            >
              <Menu />
            </button>

            <div className="admin-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search products, orders, customers..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="header-actions">

            <button
              type="button"
              className="btn btn-sm btn-outline-warning d-none d-md-inline-flex align-items-center gap-1 me-2 px-3 py-1"
              style={{ fontSize: '0.82rem', borderColor: 'var(--admin-primary)', color: 'var(--admin-primary)' }}
              onClick={loadBackendData}
              title="Refresh and sync data from backend"
            >
              ↻ Sync Backend
            </button>

            <button
              type="button"
              className="btn btn-sm btn-outline-danger d-none d-md-inline-flex align-items-center gap-1 me-2 px-3 py-1"
              style={{ fontSize: '0.82rem' }}
              onClick={handleLogout}
            >
              <LogOut size={14} /> Sign Out
            </button>

            <button
              className="header-icon"
              onClick={toggleTheme}
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label="Toggle theme mode"
            >
              {darkMode ? <Sun /> : <Moon />}
            </button>

            <button
              type="button"
              className="header-icon notification"
              aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
              aria-expanded={notificationOpen}
              onClick={() => setNotificationOpen((open) => !open)}
            >
              <Bell />
              {unreadNotifications > 0 && (
                <span className="notification-count">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>
              )}
            </button>
            {notificationOpen && (
              <div className="admin-notification-panel">
                <div className="admin-notification-header">
                  <strong>Notifications</strong>
                  {notifications.length > 0 && (
                    <button type="button" onClick={() => setUnreadNotifications(0)}>
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="admin-notification-empty">No new order notifications</div>
                ) : (
                  <div className="admin-notification-list">
                    {notifications.map((notification) => (
                      <button
                        type="button"
                        className="admin-notification-item"
                        key={notification.id}
                        onClick={() => {
                          setUnreadNotifications(0);
                          setNotificationOpen(false);
                          setActiveTab('orders');
                        }}
                      >
                        <span className="admin-notification-icon">
                          <ShoppingCart size={17} />
                        </span>
                        <span className="admin-notification-copy">
                          <strong>{notification.title}</strong>
                          <span>{notification.customer} • {notification.detail}</span>
                          <small>{notification.date}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="admin-profile"
              onClick={() => setActiveTab('profile')}
              title="Edit admin profile"
              aria-label="Edit admin profile"
            >
              <img
                src={currentUser.avatar || '/assets/sam.jpeg'}
                alt="Admin Avatar"
                onError={(e) => {
                  e.currentTarget.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200';
                }}
              />
              <div>
                <strong>{currentUser.name || 'Sameer Ali'}</strong>
                <small>{currentUser.role === 'ADMIN' ? 'Store Administrator' : 'Staff Manager'}</small>
              </div>
            </button>

          </div>
        </header>

        {/* Workspace */}
        <main className="admin-workspace">

          {backendError && (
            <div className="alert alert-warning mb-4 d-flex align-items-center justify-content-between py-2 px-3 small rounded-3">
              <span>⚠️ {backendError}</span>
              <button className="btn btn-sm btn-outline-dark py-0 px-2" onClick={loadBackendData}>
                Retry Sync
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="admin-stack">

              <div className="admin-welcome">
                <div>
                  <h2>Welcome back, {currentUser.name || 'Sameer'}! 👋</h2>
                  <p>
                    Here is your luxury store performance summary and real-time activity for today.
                  </p>
                </div>
                <div className="welcome-date">
                  <span>ADMIN PANEL</span>
                  <strong>NexCart Management Studio</strong>
                </div>
              </div>

              {/* Statistics */}
              <div className="row g-4">
                {stats.map((stat, index) => {
                  const Icon = stat.icon;

                  return (
                    <div className="col-12 col-sm-6 col-xl-3" key={index}>
                      <div className="admin-stat-card">
                        <div className="stat-top">
                          <span>{stat.title}</span>
                          <div className={`stat-icon ${stat.color}`}>
                            <Icon size={21} />
                          </div>
                        </div>

                        <h3>{stat.value}</h3>

                        <div className="stat-bottom">
                          <span className={stat.positive ? 'positive' : 'negative'}>
                            {stat.positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                            {stat.change}
                          </span>
                          <small>Live backend data</small>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Charts */}
              <div className="row g-4">

                <div className="col-12 col-xl-8">
                  <div className="admin-panel">
                    <div className="panel-heading">
                      <div>
                        <h5>Revenue Analytics</h5>
                        <p>Weekly luxury appliance sales trajectory</p>
                      </div>
                      <span className="panel-label">Last 7 Days</span>
                    </div>

                    <div className="admin-chart">
                      {chartData.map((bar, index) => (
                        <div className="chart-column" key={index}>
                          <strong>{bar.label}</strong>
                          <div className="chart-bar-area">
                            <div
                              className="chart-bar"
                              style={{ height: `${bar.amount}%` }}
                            />
                          </div>
                          <span>{bar.day}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="col-12 col-xl-4">
                  <div className="admin-panel">
                    <div className="panel-heading">
                      <div>
                        <h5>Top Selling Products</h5>
                        <p>Most popular client choices</p>
                      </div>
                    </div>

                    {topSellingProducts.length === 0 ? (
                      <p className="text-muted small py-3 mb-0">No products available in backend yet.</p>
                    ) : (
                      topSellingProducts.map(product => (
                        <div className="top-product" key={product.id}>
                          <div className="product-emoji" style={{ width: '42px', height: '42px', overflow: 'hidden', borderRadius: '8px' }}>
                            {product.image && (product.image.startsWith('/') || product.image.startsWith('http')) ? (
                              <img src={product.image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <span>{product.image || '📦'}</span>
                            )}
                          </div>
                          <div className="product-info">
                            <strong className="text-truncate" style={{ maxWidth: '170px' }}>{product.name}</strong>
                            <small>{product.sales} {product.sales === 1 ? 'unit' : 'units'} sold · Stock {product.stock}</small>
                          </div>
                          <b>₹{Number(product.price || 0).toLocaleString('en-IN')}</b>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

              {/* Recent Orders */}
              <div className="admin-panel">
                <div className="panel-heading">
                  <div>
                    <h5>Recent Store Orders</h5>
                    <p>Latest customer transactions with white-glove status</p>
                  </div>
                  <button
                    className="view-link"
                    onClick={() => setActiveTab('orders')}
                  >
                    View All →
                  </button>
                </div>

                <div className="table-responsive">
                  <table className="table admin-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Product</th>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Update Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.length > 0 ? (
                        orders.slice(0, 6).map(order => (
                          <tr key={order.id}>
                            <td className="order-id">{order.id}</td>
                            <td>{order.customer}</td>
                            <td>{order.product}</td>
                            <td>{order.date}</td>
                            <td className="amount">
                            <div>{order.amount}</div>
                            <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {String(order.paymentMethod || '').toUpperCase() === 'RAZORPAY'
                                ? 'Online (Razorpay)'
                                : order.paymentMethod || 'COD'}
                            </small>
                          </td>
                            <td><StatusBadge status={order.status} /></td>
                            <td>{renderStatusDropdown(order)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="text-center py-4 text-muted">
                            No orders placed in backend yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* PRODUCTS */}
          {activeTab === 'products' && (
            <div className="admin-stack">

              <div className="section-heading section-heading-row">
                <div>
                  <h2>Products Catalog ({products.length})</h2>
                  <p>View and manage your store inventory, pricing, and stock.</p>
                </div>
                <button
                  type="button"
                  className="add-product-button"
                  onClick={handleAddProductClick}
                >
                  <Plus size={17} />
                  Add Product
                </button>
              </div>

              <div className="admin-panel">
                <div className="table-responsive">
                  <table className="table admin-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>Total Sales</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {isLoadingBackend ? (
                        <tr>
                          <td colSpan="6" className="text-center py-4 text-muted">
                            <span className="spinner-border spinner-border-sm text-warning me-2" role="status" />
                            Loading original products from backend...
                          </td>
                        </tr>
                      ) : filteredProducts.length > 0 ? (
                        filteredProducts.map(product => (
                          <tr key={product.id}>
                            <td>
                              <span className="table-product">
                                {product.image && (product.image.startsWith('/') || product.image.startsWith('http')) ? (
                                  <img
                                    className="table-product-image"
                                    src={product.image}
                                    alt={product.name}
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <span className="table-product-emoji">{product.image || '📦'}</span>
                                )}
                                <span className="fw-semibold">{product.name}</span>
                              </span>
                            </td>
                            <td><span className="badge bg-secondary-subtle text-secondary px-2 py-1">{product.category}</span></td>
                            <td className="amount fw-bold">
                              ₹{Number(product.price || 0).toLocaleString('en-IN')}
                            </td>
                            <td>
                              <span className={(product.stock || 0) <= 10 ? 'stock-low' : 'stock-good'}>
                                {product.stock || 0} units
                              </span>
                            </td>
                            <td>{product.sales || 0} sold</td>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-warning p-1"
                                  onClick={() => handleEditProductClick(product)}
                                  title="Edit Product"
                                  style={{ borderColor: 'var(--admin-primary)', color: 'var(--admin-primary)' }}
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger p-1"
                                  onClick={() => handleDeleteProduct(product.id)}
                                  title="Delete Product"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="6" className="text-center py-4 text-muted">
                            No products found in backend database. Click "Add Product" to add your first product.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="admin-stack">

              <div className="section-heading section-heading-row">
                <div>
                  <h2>Categories Management ({categories.length})</h2>
                  <p>Organize, create, update, and manage your luxury product departments.</p>
                </div>
                <button
                  type="button"
                  className="add-product-button"
                  onClick={handleAddCategoryClick}
                >
                  <Plus size={17} />
                  Add Category
                </button>
              </div>

              <div className="admin-panel">
                <div className="table-responsive">
                  <table className="table admin-table">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th>Description</th>
                        <th>Products Count</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {isLoadingBackend ? (
                        <tr>
                          <td colSpan="4" className="text-center py-4 text-muted">
                            <span className="spinner-border spinner-border-sm text-warning me-2" role="status" />
                            Loading original categories from backend...
                          </td>
                        </tr>
                      ) : filteredCategories.length > 0 ? (
                        filteredCategories.map(cat => {
                          const count = products.filter(p => {
                            const pCatName = typeof p.category === 'object' ? p.category?.categoryName : p.category;
                            return (
                              (pCatName || '').toLowerCase() === (cat.categoryName || cat.name || '').toLowerCase() ||
                              String(p.categoryId) === String(cat.id)
                            );
                          }).length;

                          return (
                            <tr key={cat.id}>
                              <td>
                                <div className="d-flex align-items-center gap-2">
                                  <div
                                    className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden"
                                    style={{
                                      width: '38px',
                                      height: '38px',
                                      backgroundColor: 'var(--admin-gold-soft)',
                                      color: 'var(--admin-primary)',
                                      flexShrink: 0,
                                    }}
                                  >
                                    {(() => {
                                      const catImg = cat.imagePath || getCategoryImageFallback(cat.id, cat.categoryName || cat.name);
                                      if (!catImg) return <Layers size={17} />;
                                      const resolvedSrc =
                                        catImg.startsWith('http') || catImg.startsWith('data:') || catImg.startsWith('/')
                                          ? catImg
                                          : `http://localhost:8080/uploads/products/${catImg}`;
                                      return (
                                        <img
                                          src={resolvedSrc}
                                          alt={cat.categoryName || cat.name}
                                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                      );
                                    })()}
                                  </div>
                                  <div>
                                    <span className="fw-semibold d-block">{cat.categoryName || cat.name}</span>
                                    <small className="text-muted">ID #{cat.id}</small>
                                  </div>
                                </div>
                              </td>
                              <td className="text-muted" style={{ maxWidth: '380px' }}>
                                {cat.description || <span className="fst-italic text-secondary">No description provided</span>}
                              </td>
                              <td>
                                <span className="badge bg-secondary-subtle text-secondary px-3 py-1 fw-semibold">
                                  {count} {count === 1 ? 'item' : 'items'}
                                </span>
                              </td>
                              <td>
                                <div className="d-flex align-items-center gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-warning p-1"
                                    onClick={() => handleEditCategoryClick(cat)}
                                    title="Edit Category"
                                    style={{ borderColor: 'var(--admin-primary)', color: 'var(--admin-primary)' }}
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger p-1"
                                    onClick={() => handleDeleteCategory(cat.id)}
                                    title="Delete Category"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="4" className="text-center py-4 text-muted">
                            No categories found in backend database. Click "Add Category" to create one.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* ORDERS */}
          {activeTab === 'orders' && (
            <div className="admin-stack">

              <div className="section-heading">
                <h2>Orders Management</h2>
                <p>View, filter, and monitor white-glove customer orders.</p>
              </div>

              <div className="filter-buttons">
                {['All', 'Awaiting Payment', 'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Rejected'].map(status => (
                  <button
                    key={status}
                    onClick={() => setOrderStatusFilter(status)}
                    className={orderStatusFilter === status ? 'selected' : ''}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="admin-panel">
                <div className="table-responsive">
                  <table className="table admin-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Product</th>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Update Status</th>
                        <th>Details</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredOrders.map(order => (
                        <tr key={order.id}>
                          <td className="order-id">{order.id}</td>
                          <td>{order.customer}</td>
                          <td>{order.product}</td>
                          <td>{order.date}</td>
                          <td className="amount">
                            <div>{order.amount}</div>
                            <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {String(order.paymentMethod || '').toUpperCase() === 'RAZORPAY'
                                ? 'Online (Razorpay)'
                                : order.paymentMethod || 'COD'}
                            </small>
                          </td>
                          <td><StatusBadge status={order.status} /></td>
                          <td>{renderStatusDropdown(order)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                              onClick={() => setSelectedOrderDetails(order)}
                            >
                              <Eye size={15} /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredOrders.length === 0 && (
                    <p className="empty-message">No orders found.</p>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* CUSTOMERS */}
          {activeTab === 'customers' && (
            <div className="admin-stack">

              <div className="section-heading">
                <h2>Customer Directory</h2>
                <p>View client profiles, spending tiers, and order frequency.</p>
              </div>

              <div className="admin-panel">
                <div className="table-responsive">
                  <table className="table admin-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Total Orders</th>
                        <th>Total Spent</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredCustomers.map(customer => (
                        <tr key={customer.id}>
                          <td>
                            <span className="customer-avatar">
                              {/*customer.name.charAt(0) */}
                              {customer.name}
                            </span>
                            
                          </td>
                          <td>{customer.email}</td>
                          <td>{customer.orders} orders</td>
                          <td className="amount">{customer.spent}</td>
                          <td>
                            <span className={`customer-status ${customer.status.toLowerCase()}`}>
                              {customer.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredCustomers.length === 0 && (
                    <p className="empty-message">No customers found.</p>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* ADMIN PROFILE */}
          {activeTab === 'profile' && (
            <div className="admin-stack">
              <div className="section-heading section-heading-row">
                <div>
                  <h2>Admin Profile</h2>
                  <p>Manage your account details and profile preferences.</p>
                </div>
                {profileSaved && <span className="profile-saved-badge">Changes saved</span>}
              </div>

              <form className="profile-edit-layout" onSubmit={handleProfileSave}>
                <aside className="admin-panel profile-summary-card">
                  <div className="profile-avatar-wrap">
                    <img
                      src={profileAvatar || '/assets/sam.jpeg'}
                      alt="Admin profile"
                      onError={(event) => {
                        event.currentTarget.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400';
                      }}
                    />
                    <label className="profile-avatar-edit" title="Change profile photo">
                      <Camera size={16} />
                      <input type="file" accept="image/*" onChange={handleAvatarChange} />
                    </label>
                  </div>
                  <h3>{profileForm.name || 'Admin User'}</h3>
                  <p>{profileForm.email}</p>
                  <span className="profile-role-badge"><ShieldCheck size={14} /> Administrator</span>
                  <div className="profile-summary-meta">
                    <span>Account status</span>
                    <strong><i /> Active</strong>
                  </div>
                </aside>

                <section className="admin-panel profile-form-card">
                  <div className="profile-form-section">
                    <h5>Personal Information</h5>
                    <p className="panel-subtitle">Update the details shown across your admin account.</p>

                    <div className="row g-4 mt-1">
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-name">Full name</label>
                        <input id="admin-profile-name" className="profile-input" name="name" value={profileForm.name} onChange={handleProfileChange} required />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-email">Email address</label>
                        <input id="admin-profile-email" className="profile-input" type="email" name="email" value={profileForm.email} onChange={handleProfileChange} required />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-phone">Phone number</label>
                        <input id="admin-profile-phone" className="profile-input" name="phone" value={profileForm.phone} onChange={handleProfileChange} />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-role">Account role</label>
                        <input id="admin-profile-role" className="profile-input" value="Store Administrator" readOnly />
                      </div>
                    </div>
                  </div>

                  <div className="profile-form-section profile-password-section">
                    <h5>Security</h5>
                    <p className="panel-subtitle">Set a new password for this admin account.</p>
                    <div className="row g-4 mt-1">
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-password">New password</label>
                        <input
                          id="admin-profile-password"
                          className="profile-input"
                          type="password"
                          value={profilePassword}
                          onChange={(event) => {
                            setProfilePassword(event.target.value);
                            setProfileSaved(false);
                            if (!event.target.value) setProfilePasswordConfirm('');
                          }}
                          placeholder="Leave blank to keep existing password"
                          minLength={profilePassword ? 6 : undefined}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="profile-label" htmlFor="admin-profile-password-confirm">Confirm new password</label>
                        <input
                          id="admin-profile-password-confirm"
                          className="profile-input"
                          type="password"
                          value={profilePasswordConfirm}
                          onChange={(event) => {
                            setProfilePasswordConfirm(event.target.value);
                            setProfileSaved(false);
                          }}
                          placeholder="Re-enter new password"
                          minLength={profilePassword ? 6 : undefined}
                          disabled={!profilePassword}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="profile-form-actions">
                    <button
                      type="button"
                      className="profile-button secondary"
                      onClick={() => {
                        const session = getUserSession();
                        setProfileForm({
                          name: session?.name || 'Sameer Ali',
                          email: session?.email || 'admin@nexcart.in',
                          phone: session?.phone || '+91 98765 43210',
                          role: session?.role || 'ADMIN',
                        });
                        setProfileAvatar(session?.avatar || '/assets/sam.jpeg');
                        setProfilePassword('');
                        setProfilePasswordConfirm('');
                        setProfileSaved(false);
                      }}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="profile-button primary">Save changes</button>
                  </div>
                </section>
              </form>
            </div>
          )}

          {/* ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="admin-stack">

              <div className="section-heading">
                <h2>Store Analytics &amp; Reports</h2>
                <p>Category performance, profit margins, and KPI trajectory.</p>
              </div>

              <div className="row g-4">

                <div className="col-12 col-xl-6">
                  <div className="admin-panel">
                    <h5>Sales Distribution by Department</h5>
                    <p className="panel-subtitle">
                      {activeOrders.length > 0
                        ? 'Live category-wise revenue share from orders'
                        : 'Live catalog distribution by category'}
                    </p>

                    {categorySalesBreakdown.length === 0 ? (
                      <p className="text-muted small py-3 mb-0">
                        No category or order data available yet.
                      </p>
                    ) : (
                      categorySalesBreakdown.map(category => (
                        <div className="category-row" key={category.name}>
                          <div className="category-info">
                            <span>{category.name}</span>
                            <strong>{category.amount} ({category.percent}%)</strong>
                          </div>
                          <div className="progress">
                            <div
                              className={`progress-bar ${category.color}`}
                              style={{ width: `${category.percent}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="col-12 col-xl-6">
                  <div className="admin-panel">
                    <h5>Order &amp; Payment Insights</h5>
                    <p className="panel-subtitle">Live metrics calculated from backend records</p>

                    <div className="row g-3 mt-3">
                      <div className="col-6">
                        <div className="analytics-kpi">
                          <p>Average Order Value</p>
                          <h3>₹{averageOrderValue.toLocaleString('en-IN')}</h3>
                          <span>Across {activeOrders.length} active orders</span>
                        </div>
                      </div>

                      <div className="col-6">
                        <div className="analytics-kpi">
                          <p>Online Payment Share</p>
                          <h3>{onlineSharePercent}%</h3>
                          <span>{onlinePaidCount} Razorpay · {Math.max(0, activeOrders.length - onlinePaidCount)} COD</span>
                        </div>
                      </div>

                      <div className="col-6">
                        <div className="analytics-kpi">
                          <p>Delivery Completion</p>
                          <h3>{deliveryRate}%</h3>
                          <span>{deliveredCount} of {orders.length} orders delivered</span>
                        </div>
                      </div>

                      <div className="col-6">
                        <div className="analytics-kpi">
                          <p>Registered Accounts</p>
                          <h3>{customers.length}</h3>
                          <span>{customers.filter((c) => c.status !== 'Admin').length} customer accounts</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* AI ASSISTANT (ADMIN ONLY) */}
          {activeTab === 'ai-assistant' && (
            <div className="dashboard-section fade-in">
              <div className="section-header mb-3">
                <div>
                  <h2>NexCart Admin AI Assistant</h2>
                  <p className="text-muted">
                    Ask natural-language questions about inventory, low-stock items, top selling products, and sales performance.
                  </p>
                </div>
              </div>
              <AdminAiAssistant />
            </div>
          )}

        </main>

        <footer className="admin-footer">
          &copy; {new Date().getFullYear()} NexCart — Admin Control Dashboard. All Rights Reserved.
        </footer>

      </div>

      {/* Add / Edit Product Modal */}
      <AddProduct
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        product={editingProduct}
        categories={categories}
      />

      {/* Add / Edit Category Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
        category={editingCategory}
      />

      {/* Order Details Modal */}
      {selectedOrderDetails && (
        <div
          className="product-modal-backdrop"
          role="presentation"
          onMouseDown={() => setSelectedOrderDetails(null)}
        >
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => e.stopPropagation()}
            style={{ maxWidth: '640px' }}
          >
            <div className="product-modal-header">
              <div>
                <h3 className="mb-1">Order {selectedOrderDetails.id}</h3>
                <p className="text-muted small mb-0">
                  Placed on {selectedOrderDetails.date} · Payment: {selectedOrderDetails.paymentMethod || 'COD'}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setSelectedOrderDetails(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 rounded-3 border mb-3">
              <div>
                <small className="text-muted d-block mb-1">Current Status</small>
                <StatusBadge status={selectedOrderDetails.status} />
              </div>
              <div>
                <small className="text-muted d-block mb-1">Update Status</small>
                {renderStatusDropdown(selectedOrderDetails)}
              </div>
            </div>

            <div className="p-3 rounded-3 border mb-3 small">
              <strong className="d-block mb-1">Delivery Address</strong>
              <div>{selectedOrderDetails.deliveryFullName}</div>
              <div>{selectedOrderDetails.deliveryAddressLine}</div>
              <div>
                {selectedOrderDetails.deliveryCity}, {selectedOrderDetails.deliveryState} -{' '}
                {selectedOrderDetails.deliveryPincode}
              </div>
              <div className="text-muted mt-1">Phone: {selectedOrderDetails.deliveryPhone}</div>
            </div>

            <div className="table-responsive border rounded-3">
              <table className="table admin-table mb-0">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.isArray(selectedOrderDetails.items) && selectedOrderDetails.items.length > 0 ? (
                    selectedOrderDetails.items.map((item, idx) => (
                      <tr key={`${item.productId || idx}`}>
                        <td>{item.productName}</td>
                        <td>{item.quantity}</td>
                        <td>₹{Number(item.purchasePrice || 0).toLocaleString('en-IN')}</td>
                        <td className="fw-semibold">
                          ₹{Number(item.lineTotal || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="text-center text-muted py-3">
                        {selectedOrderDetails.product}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
              <span className="text-muted small">Total Order Amount</span>
              <strong className="fs-5">{selectedOrderDetails.amount}</strong>
            </div>

            {String(selectedOrderDetails.paymentMethod || '').toUpperCase() === 'RAZORPAY' &&
              ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(selectedOrderDetails.rawStatus) && (
                <div className="d-flex flex-wrap justify-content-end gap-2 mt-3 pt-3 border-top">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={updatingOrderId === selectedOrderDetails.rawId}
                    onClick={() => handleAdminRefundAction(selectedOrderDetails, 'reconcile')}
                  >
                    Reconcile Refund Status
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    disabled={updatingOrderId === selectedOrderDetails.rawId}
                    onClick={() => handleAdminRefundAction(selectedOrderDetails, 'refund')}
                  >
                    {updatingOrderId === selectedOrderDetails.rawId
                      ? 'Processing…'
                      : 'Refund & Cancel Order'}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDash;

