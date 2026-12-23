import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getAllProducts } from '../services/ProducServices';
import { getAllCategories, getCategoryImageFallback } from '../services/CategoryServices';
import {
  logout as apiLogout,
  clearUserSession,
  getUserSession,
  checkBackendSession,
} from '../services/auth.js';
import {
  getCart,
  addToCart as addCartItem,
  updateCartItem,
  removeCartItem,
} from '../services/cartService';
import {
  getCategoryFrontendAsset,
  CATEGORY_FALLBACK_POOL,
  DEFAULT_PRODUCT_IMAGE,
} from '../utils/categoryAssets';

const StoreContext = createContext(null);

const STORAGE_KEYS = {
  WISHLIST: 'aurelia_wishlist_v1',
  RECENT: 'aurelia_recent_v1',
  CART: 'nexcart_guest_cart_v1',
  THEME: 'nexcart_theme_v1',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Convert backend category into storefront format (using uploaded image if available, otherwise distinct assets)
function mapBackendCategory(c, index = 0, usedFallbackImages = null) {
  const name = c.categoryName || c.name || 'Category';
  const asset = getCategoryFrontendAsset(name, index);
  const rawImg = c.imagePath || c.image || getCategoryImageFallback(c.id, name) || '';
  let resolvedImage = asset.image;
  if (rawImg) {
    if (
      rawImg.startsWith('http://') ||
      rawImg.startsWith('https://') ||
      rawImg.startsWith('data:') ||
      rawImg.startsWith('/')
    ) {
      resolvedImage = rawImg;
    } else {
      resolvedImage = `http://localhost:8080/uploads/products/${rawImg}`;
    }
  } else if (usedFallbackImages) {
    if (usedFallbackImages.has(resolvedImage)) {
      const nextUnique = CATEGORY_FALLBACK_POOL.find((img) => !usedFallbackImages.has(img));
      if (nextUnique) {
        resolvedImage = nextUnique;
      }
    }
    usedFallbackImages.add(resolvedImage);
  }
  return {
    id: c.id,
    name,
    categoryName: name,
    description: c.description || '',
    image: resolvedImage,
    imagePath: rawImg,
    hasCustomImage: Boolean(rawImg),
    icon: asset.icon,
    accentNote: asset.accentNote,
  };
}

// Convert backend product schema into storefront format
function mapBackendProduct(p) {
  const catName =
    typeof p.category === 'object' && p.category !== null
      ? p.category.categoryName || 'Electronics'
      : p.category || 'Electronics';
  const catSlug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const priceNum = Number(p.price) || 0;
  const originalPriceNum = Number(p.originalPrice) || Math.round(priceNum * 1.15); // 15% luxury markup
  const brandName = p.brand || catName;
  const stockNum = Number(p.stockQuantity !== undefined ? p.stockQuantity : p.stock) || 0;

  let imageUrl = DEFAULT_PRODUCT_IMAGE;
  if (p.imagePath) {
    if (
      p.imagePath.startsWith('http://') ||
      p.imagePath.startsWith('https://') ||
      p.imagePath.startsWith('/')
    ) {
      imageUrl = p.imagePath;
    } else {
      imageUrl = `http://localhost:8080/uploads/products/${p.imagePath}`;
    }
  }

  const defaultHighlights = [
    `Authentic ${brandName} ${catName} engineering`,
    stockNum > 0
      ? `In stock & ready for dispatch (${stockNum} units)`
      : 'Quality-verified NexCart flagship unit',
    'Free doorstep delivery with protective packaging',
    'Official brand invoice & manufacturer support',
  ];

  const defaultSpecs = {
    Brand: brandName,
    Category: catName,
    Availability: stockNum > 0 ? `In Stock (${stockNum} units)` : 'Available',
    Delivery: p.delivery || 'Free White-Glove Delivery',
    Warranty: p.warranty || '1 Year Official Manufacturer Warranty',
  };

  return {
    id: p.id,
    name: p.productName || p.name || 'Product',
    productName: p.productName || p.name || 'Product',
    brand: brandName,
    category: catSlug,
    categoryId: p.category?.id || p.categoryId,
    categoryLabel: catName,
    price: priceNum,
    originalPrice: originalPriceNum,
    rating: Number(p.rating) || 4.8,
    reviews: Number(p.reviews) || 24,
    stock: stockNum,
    stockQuantity: stockNum,
    inStock: stockNum > 0,
    image: imageUrl,
    imagePath: p.imagePath || '',
    description:
      p.description ||
      `Premium ${p.productName || p.name || 'product'} curated by NexCart with genuine quality assurance and seamless delivery.`,
    warranty: p.warranty || '1 Year Comprehensive · Manufacturer Warranty',
    delivery: p.delivery || 'Free White-Glove Delivery & Standard Installation',
    highlights:
      Array.isArray(p.highlights) && p.highlights.length > 0
        ? p.highlights
        : defaultHighlights,
    specs:
      p.specs && typeof p.specs === 'object' && Object.keys(p.specs).length > 0
        ? p.specs
        : defaultSpecs,
    badge: p.badge || 'Trending',
    isTrending: true,
    isBestSeller: true,
    isNewArrival: true,
  };
}

function getBackendCartEntries(data) {
  if (Array.isArray(data)) return data;
  const entries = data?.items || data?.cartItems || data?.cart?.items || data?.cart?.cartItems;
  if (Array.isArray(entries)) return entries;
  throw new Error('Unexpected cart response from backend.');
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [backendLoaded, setBackendLoaded] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cart, setCart] = useState(() => readStorage(STORAGE_KEYS.CART, []));
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState('');

  const [wishlist, setWishlist] = useState(() =>
    readStorage(STORAGE_KEYS.WISHLIST, [])
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState(() =>
    readStorage(STORAGE_KEYS.RECENT, [])
  );

  const [user, setUser] = useState(() => {
    try {
      const parsed = getUserSession();
      if (parsed && parsed.email) {
        return {
          ...parsed,
          name: parsed.name || parsed.username || (parsed.email ? parsed.email.split('@')[0] : 'User'),
        };
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [authChecking, setAuthChecking] = useState(true);
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartPulse, setCartPulse] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      document.body.classList.toggle('theme-dark', theme === 'dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Fetch actual products from backend and refresh whenever needed
  const refreshProducts = useCallback(async () => {
    try {
      const res = await getAllProducts();
      if (Array.isArray(res?.data)) {
        const mapped = res.data.map(mapBackendProduct);
        setProducts(mapped);
        setBackendLoaded(true);
        return mapped;
      }
    } catch (err) {
      console.warn('Could not load backend products:', err);
    }
    return null;
  }, []);

  // Fetch actual categories from backend
  const refreshCategories = useCallback(async () => {
    try {
      const res = await getAllCategories();
      if (Array.isArray(res?.data)) {
        const usedFallbackImages = new Set();
        const mapped = res.data.map((cat, idx) =>
          mapBackendCategory(cat, idx, usedFallbackImages)
        );
        setCategories(mapped);
        return mapped;
      }
    } catch (err) {
      console.warn('Could not load backend categories:', err);
    }
    return null;
  }, []);

  // Hydrate catalog on mount and sync cross-tab category image changes
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => Promise.allSettled([refreshCategories(), refreshProducts()]))
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    const onStorage = (e) => {
      if (e.key === 'nexcart_category_images_v1') {
        refreshCategories();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }, [refreshProducts, refreshCategories]);

  useEffect(() => {
    // Only persist guest cart items when no user is logged in
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart, user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore
    }
  }, [recentlyViewedIds]);

  useEffect(() => {
    try {
      if (user) {
        sessionStorage.setItem('shopeaseUser', JSON.stringify(user));
      } else {
        clearUserSession();
      }
    } catch {
      // ignore
    }
  }, [user]);

  // Toast helper
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'success', title = '') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type, title }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    setCartError('');
    try {
      const response = await getCart();
      const entries = getBackendCartEntries(response?.data);
      const mappedCart = entries.map((entry) => {
        const nestedProduct =
          entry.product || entry.productDetails || entry.productInfo || entry.item;
        const productId = nestedProduct?.id ?? entry.productId ?? entry.product?.productId;
        const catalogProduct = backendLoaded
          ? products.find((product) => String(product.id) === String(productId))
          : null;
        const productData = nestedProduct || catalogProduct || entry;
        const hasProductDetails =
          nestedProduct ||
          catalogProduct ||
          entry.productName ||
          entry.name;
        if (!hasProductDetails || !(productData.id ?? productId)) return null;

        const product = catalogProduct || mapBackendProduct({ ...productData, id: productId });

        return {
          ...product,
          id: productId ?? product.id,
          cartItemId:
            entry.cartItemId ||
            entry.cartId ||
            ((nestedProduct || entry.productId !== undefined) ? entry.id : null),
          quantity: Math.max(1, Number(entry.quantity) || 1),
        };
      }).filter(Boolean);

      setCart(mappedCart);
      return true;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Could not load your shopping bag from the server.';
      setCartError(message);
      addToast(message, 'error', 'Shopping Bag');
      return false;
    } finally {
      setCartLoading(false);
    }
  }, [addToast, backendLoaded, products]);

  // Hydrate cart when verified user is present and sync guest items
  useEffect(() => {
    if (authChecking) return;
    if (user?.email) {
      const syncGuestCart = async () => {
        try {
          const guestCartRaw = localStorage.getItem(STORAGE_KEYS.CART);
          const guestCart = guestCartRaw ? JSON.parse(guestCartRaw) : [];
          if (Array.isArray(guestCart) && guestCart.length > 0) {
            const unSynced = guestCart.filter((item) => !item.cartItemId);
            for (const item of unSynced) {
              try {
                await addCartItem(item.id, item.quantity || 1);
              } catch (e) {
                console.warn('Could not sync guest item to backend:', item, e);
              }
            }
            localStorage.removeItem(STORAGE_KEYS.CART);
          }
        } catch (err) {
          console.warn('Error syncing guest cart:', err);
        } finally {
          refreshCart();
        }
      };
      syncGuestCart();
    }
  }, [authChecking, refreshCart, user]);

  // Open cart drawer only if user is logged in
  const openCart = useCallback(() => {
    const activeUser = user || getUserSession();
    if (!activeUser?.email) {
      addToast('Please sign in to view your shopping bag.', 'info', 'Sign In Required');
      return false;
    }
    setCartDrawerOpen(true);
    return true;
  }, [user, addToast]);

  // Recently Viewed tracking
  const addToRecentlyViewed = useCallback((productId) => {
    if (!productId) return;
    setRecentlyViewedIds((prev) => {
      const filtered = prev.filter((id) => String(id) !== String(productId));
      return [productId, ...filtered].slice(0, 8);
    });
  }, []);

  // Cart operations
  const triggerCartPulse = useCallback(() => {
    setCartPulse(true);
    setTimeout(() => setCartPulse(false), 600);
  }, []);

  const addToCart = useCallback(
    async (product, quantity = 1, openDrawer = false) => {
      if (!product?.id) return false;
      const availableStock = Number(product.stock ?? product.stockQuantity ?? 0);
      if (availableStock <= 0) {
        addToast(
          `${product.name || product.productName || 'This item'} is currently out of stock.`,
          'error',
          'Out of Stock'
        );
        return false;
      }

      const safeQty = Math.max(1, Math.min(availableStock, Number(quantity) || 1));
      const activeUser = user || getUserSession();

      if (activeUser?.email) {
        // Logged-in user: sync to backend
        try {
          await addCartItem(product.id, safeQty);
          await refreshCart();
          triggerCartPulse();
          addToast(
            `${product.name || product.productName} added to your shopping bag.`,
            'success',
            'Added to Bag'
          );
          if (openDrawer) setCartDrawerOpen(true);
          return true;
        } catch (error) {
          addToast(
            error.response?.data?.message || error.message || 'Could not add this product to your bag.',
            'error',
            'Shopping Bag'
          );
          return false;
        }
      } else {
        // Guest user: immediately add to local cart state without requiring login
        setCart((prev) => {
          const list = Array.isArray(prev) ? prev : [];
          const existingIndex = list.findIndex(
            (item) => String(item.id) === String(product.id)
          );
          if (existingIndex > -1) {
            const updated = [...list];
            const currentItem = updated[existingIndex];
            const maxStock = Number(currentItem.stock ?? currentItem.stockQuantity ?? availableStock) || availableStock;
            const newQty = Math.min(maxStock, currentItem.quantity + safeQty);
            updated[existingIndex] = {
              ...currentItem,
              quantity: newQty,
            };
            return updated;
          } else {
            return [
              ...list,
              {
                ...product,
                id: product.id,
                name: product.name || product.productName || 'Product',
                price: Number(product.price) || 0,
                originalPrice: Number(product.originalPrice || product.price) || 0,
                image: product.image || product.imagePath || DEFAULT_PRODUCT_IMAGE,
                quantity: safeQty,
              },
            ];
          }
        });
        triggerCartPulse();
        addToast(
          `${product.name || product.productName} added to your shopping bag.`,
          'success',
          'Added to Bag'
        );
        return true;
      }
    },
    [user, addToast, refreshCart, triggerCartPulse]
  );

  const updateCartQuantity = useCallback(async (productId, delta) => {
    const activeUser = user || getUserSession();
    const item = cart.find((entry) => String(entry.id) === String(productId));
    if (!item) return;

    const availableStock = Number(item.stock ?? item.stockQuantity ?? 0);
    const maxAllowed = availableStock > 0 ? availableStock : Math.max(1, Number(item.quantity) || 1);
    if (delta > 0 && item.quantity >= maxAllowed) {
      addToast(`Only ${maxAllowed} unit(s) available in stock.`, 'info', 'Stock Limit');
      return;
    }

    const nextQuantity = Math.max(0, Math.min(maxAllowed, item.quantity + delta));

    if (activeUser?.email && item.cartItemId) {
      try {
        if (nextQuantity === 0) {
          await removeCartItem(item.cartItemId);
        } else {
          await updateCartItem(item.cartItemId, nextQuantity);
        }
        await refreshCart();
      } catch (error) {
        addToast(
          error.response?.data?.message || error.message || 'Could not update the item quantity.',
          'error',
          'Shopping Bag'
        );
      }
    } else {
      // Local cart update
      setCart((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        return list
          .map((entry) => {
            if (String(entry.id) === String(productId)) {
              return nextQuantity === 0 ? null : { ...entry, quantity: nextQuantity };
            }
            return entry;
          })
          .filter(Boolean);
      });
    }
  }, [user, addToast, cart, refreshCart]);

  const removeFromCart = useCallback(
    async (productId) => {
      const activeUser = user || getUserSession();
      const item = cart.find((entry) => String(entry.id) === String(productId));
      if (!item) return;

      if (activeUser?.email && item.cartItemId) {
        try {
          await removeCartItem(item.cartItemId);
          await refreshCart();
          addToast(`Removed ${item.name} from your bag.`, 'info', 'Bag Updated');
        } catch (error) {
          addToast(
            error.response?.data?.message || error.message || 'Could not remove this item.',
            'error',
            'Shopping Bag'
          );
        }
      } else {
        setCart((prev) =>
          Array.isArray(prev) ? prev.filter((p) => String(p.id) !== String(productId)) : []
        );
        addToast(`Removed ${item.name || 'item'} from your bag.`, 'info', 'Bag Updated');
      }
    },
    [user, addToast, cart, refreshCart]
  );

  const clearCart = useCallback(async () => {
    const activeUser = user || getUserSession();
    if (activeUser?.email && cart.some((item) => item.cartItemId)) {
      try {
        await Promise.all(
          cart
            .filter((item) => item.cartItemId)
            .map((item) => removeCartItem(item.cartItemId))
        );
        await refreshCart();
      } catch (error) {
        addToast(
          error.response?.data?.message || error.message || 'Could not clear the shopping bag.',
          'error',
          'Shopping Bag'
        );
      }
    }
    setCart([]);
  }, [user, addToast, cart, refreshCart]);

  // Wishlist operations
  const toggleWishlist = useCallback(
    (product) => {
      const pid = product.id;
      setWishlist((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const exists = list.some((id) => String(id) === String(pid));
        if (exists) {
          addToast(`Removed from your wishlist.`, 'info', 'Wishlist');
          return list.filter((id) => String(id) !== String(pid));
        }
        addToast(`Saved "${product.name}" to your wishlist.`, 'wishlist', 'Saved to Wishlist');
        return [pid, ...list];
      });
    },
    [addToast]
  );

  const isInWishlist = useCallback(
    (productId) => Array.isArray(wishlist) && wishlist.some((id) => String(id) === String(productId)),
    [wishlist]
  );

  // Quick View
  const openQuickView = useCallback(
    (product) => {
      setQuickViewProduct(product);
      addToRecentlyViewed(product.id);
    },
    [addToRecentlyViewed]
  );

  const closeQuickView = useCallback(() => {
    setQuickViewProduct(null);
  }, []);

  // Auth helpers
  const openAuthModal = useCallback((mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  }, []);

  const endFrontendSession = useCallback((toastMessage = '') => {
    const hadSession = Boolean(userRef.current || getUserSession());
    setUser(null);
    setCartDrawerOpen(false);
    clearUserSession();
    setCart(readStorage(STORAGE_KEYS.CART, []));
    if (hadSession && toastMessage) {
      addToast(toastMessage, 'info', 'Session Ended');
    }
  }, [addToast]);

  const syncUserSession = useCallback((userObj) => {
    const normalizedUser = {
      ...userObj,
      name:
        userObj.name ||
        userObj.username ||
        (userObj.email ? userObj.email.split('@')[0] : 'User'),
    };
    setUser(normalizedUser);
    try {
      sessionStorage.setItem('shopeaseUser', JSON.stringify(normalizedUser));
    } catch {
      addToast('Your profile could not be saved in this browser session.', 'error', 'Profile');
    }
    return normalizedUser;
  }, [addToast]);

  const verifyBackendSession = useCallback(async (showExpiredToast = false) => {
    const backendUser = await checkBackendSession();
    if (backendUser?.email) {
      const current = userRef.current;
      const nextRole = String(backendUser.role || current?.role || 'CUSTOMER')
        .replace(/^ROLE_/i, '')
        .toUpperCase();
      const merged = {
        ...(current || {}),
        ...backendUser,
        email: backendUser.email,
        name:
          backendUser.name ||
          current?.name ||
          backendUser.email.split('@')[0],
        role: nextRole === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
      };
      if (
        !current ||
        current.email !== merged.email ||
        current.role !== merged.role ||
        current.name !== merged.name
      ) {
        syncUserSession(merged);
      }
      return merged;
    }

    if (userRef.current || getUserSession()) {
      endFrontendSession(
        showExpiredToast
          ? 'Backend session ended or server restarted. Please sign in again.'
          : ''
      );
    }
    return null;
  }, [endFrontendSession, syncUserSession]);

  // Verify backend HttpSession on startup, tab focus, 401 events, and periodically while signed in
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => verifyBackendSession(false))
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    const onSessionExpired = () => {
      endFrontendSession('Backend session expired. Please sign in again.');
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      if (userRef.current || getUserSession()) {
        verifyBackendSession(true);
      }
    };

    window.addEventListener('nexcart:session-expired', onSessionExpired);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    const intervalId = setInterval(() => {
      if (userRef.current || getUserSession()) {
        verifyBackendSession(true);
      }
    }, 15000);

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('nexcart:session-expired', onSessionExpired);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [verifyBackendSession, endFrontendSession]);

  const logoutUser = useCallback(async () => {
    let logoutError = null;
    try {
      await apiLogout();
    } catch (error) {
      console.warn('Backend logout request notice:', error?.message);
      logoutError = error;
    }

    endFrontendSession('');

    if (logoutError && !logoutError.response) {
      addToast(
        'Signed out. Server was unreachable, local session cleared.',
        'info',
        'Signed Out'
      );
    } else {
      addToast('You have been signed out safely from the server.', 'info', 'Signed Out');
    }
  }, [addToast, endFrontendSession]);

  // Derived hydrated data
  const cartItems = useMemo(() => {
    if (!Array.isArray(cart)) return [];
    return cart
      .map((entry) => (entry && entry.id !== undefined ? entry : null))
      .filter(Boolean);
  }, [cart]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  );

  const cartOriginalTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0),
    [cartItems]
  );

  const cartSavings = Math.max(0, cartOriginalTotal - cartSubtotal);

  const wishlistProducts = useMemo(
    () =>
      (Array.isArray(wishlist) ? wishlist : [])
        .map((id) => products.find((p) => String(p.id) === String(id)))
        .filter(Boolean),
    [wishlist, products]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      (Array.isArray(recentlyViewedIds) ? recentlyViewedIds : [])
        .map((id) => products.find((p) => String(p.id) === String(id)))
        .filter(Boolean),
    [recentlyViewedIds, products]
  );

  const value = {
    products,
    categories,
    backendLoaded,
    catalogLoading,
    refreshProducts,
    refreshCategories,
    refreshCart,
    cartLoading,
    cartError,
    cartItems,
    cartCount,
    cartSubtotal,
    cartSavings,
    cartPulse,
    cartDrawerOpen,
    setCartDrawerOpen,
    openCart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    wishlistProducts,
    wishlistCount: wishlistProducts.length,
    toggleWishlist,
    isInWishlist,
    recentlyViewedProducts,
    addToRecentlyViewed,
    quickViewProduct,
    openQuickView,
    closeQuickView,
    authModalOpen,
    setAuthModalOpen,
    authMode,
    setAuthMode,
    openAuthModal,
    user,
    authChecking,
    isAdmin: user?.role === 'ADMIN',
    syncUserSession,
    verifyBackendSession,
    logoutUser,
    searchQuery,
    setSearchQuery,
    theme,
    isDarkMode: theme === 'dark',
    setTheme,
    toggleTheme,
    toasts,
    addToast,
    removeToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider');
  }
  return ctx;
}
