import { useEffect } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import PromoBar from './components/PromoBar';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartSidebar from './components/CartSidebar';
import QuickViewModal from './components/QuickViewModal';
import AuthModal from './components/AuthModal';
import AiChatWidget from './components/AiChatWidget';
import ToastContainer from './components/ToastContainer';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import WishlistPage from './pages/WishlistPage';
import ProfilePage from './pages/ProfilePage';
import MyOrdersPage from './pages/MyOrdersPage';
import CheckoutPage from './pages/CheckoutPage';
import AddAddressPage from './pages/AddAddressPage';
import LoginPage from './pages/LoginPage';
import AdminDash from './pages/AdminDash';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname, search]);
  return null;
}

function StorefrontLayout({ children }) {
  return (
    <div className="d-flex flex-column min-vh-100 bg-pure text-charcoal">
      <PromoBar />
      <Navbar />
      <main className="flex-grow-1">{children}</main>
      <Footer />
      <CartSidebar />
      <QuickViewModal />
      <AuthModal />
      <AiChatWidget />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <ScrollToTop />
        <Routes>
          {/* Admin Dashboard */}
          <Route path="/admin" element={<AdminDash />} />
          <Route path="/adminDash" element={<AdminDash />} />

          {/* Luxury Login Page */}
          <Route path="/login" element={<LoginPage />} />

          {/* Storefront Pages */}
          <Route
            path="/"
            element={
              <StorefrontLayout>
                <HomePage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/shop"
            element={
              <StorefrontLayout>
                <ShopPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/product/:id"
            element={
              <StorefrontLayout>
                <ProductDetailPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/wishlist"
            element={
              <StorefrontLayout>
                <WishlistPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/profile"
            element={
              <StorefrontLayout>
                <ProfilePage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/orders"
            element={
              <StorefrontLayout>
                <MyOrdersPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/track-order"
            element={
              <StorefrontLayout>
                <MyOrdersPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/checkout"
            element={
              <StorefrontLayout>
                <CheckoutPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/address/new"
            element={
              <StorefrontLayout>
                <AddAddressPage />
              </StorefrontLayout>
            }
          />
          <Route
            path="/address/edit/:id"
            element={
              <StorefrontLayout>
                <AddAddressPage />
              </StorefrontLayout>
            }
          />

          {/* Catch-all fallback to HomePage */}
          <Route
            path="*"
            element={
              <StorefrontLayout>
                <HomePage />
              </StorefrontLayout>
            }
          />
        </Routes>
        <ToastContainer />
      </HashRouter>
    </StoreProvider>
  );
}
