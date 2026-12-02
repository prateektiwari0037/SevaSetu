import React, { lazy, Suspense } from 'react';
import { LoadingGrid } from './components/ui';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';

// Layouts
import PublicLayout from './components/layout/PublicLayout';
const DashboardLayout = lazy(() => import('./components/layout/DashboardLayout'));

// Customer module providers
import { FavoritesProvider } from './context/FavoritesContext';

// Route Guards
import { PublicRoute } from './routes/PublicRoute';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { RoleBasedRoute, VerifiedProviderRoute } from './routes/RoleBasedRoute';

// Public Pages
import Home from './pages/public/Home';
const About = lazy(() => import('./pages/public/About'));
const Services = lazy(() => import('./pages/public/Services'));
const ServiceDetail = lazy(() => import('./pages/public/ServiceDetail'));
const Providers = lazy(() => import('./pages/public/Providers'));
const ProviderDetail = lazy(() => import('./pages/public/ProviderDetail'));
const Shops = lazy(() => import('./pages/public/Shops'));
const ShopDetail = lazy(() => import('./pages/public/ShopDetail'));
const Login = lazy(() => import('./pages/public/Login'));
const Register = lazy(() => import('./pages/public/Register'));
const ForgotPassword = lazy(() => import('./pages/public/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/public/ResetPassword'));
const Contact = lazy(() => import('./pages/public/Contact'));
const PrivacyPolicy = lazy(() => import('./pages/public/PrivacyPolicy'));
const Terms = lazy(() => import('./pages/public/Terms'));
import Forbidden from './pages/public/Forbidden';
const NotFound = lazy(() => import('./pages/public/NotFound'));

// Customer Pages
const CustomerDashboard = lazy(() => import('./pages/customer/CustomerDashboard'));
const CustomerBookings = lazy(() => import('./pages/customer/CustomerBookings'));
const BookingDetails = lazy(() => import('./pages/customer/BookingDetails'));
const BookService = lazy(() => import('./pages/customer/BookService'));
const CompareQuotations = lazy(() => import('./pages/customer/CompareQuotations'));
const EmergencyBooking = lazy(() => import('./pages/customer/EmergencyBooking'));
const Addresses = lazy(() => import('./pages/customer/Addresses'));
const Favorites = lazy(() => import('./pages/customer/Favorites'));
const CustomerReviews = lazy(() => import('./pages/customer/CustomerReviews'));
const CustomerNotifications = lazy(() => import('./pages/customer/CustomerNotifications'));
const CustomerSubscriptions = lazy(() => import('./pages/customer/CustomerSubscriptions'));
const CustomerComplaints = lazy(() => import('./pages/customer/CustomerComplaints'));
const CustomerSupport = lazy(() => import('./pages/customer/CustomerSupport'));
const CustomerProfile = lazy(() => import('./pages/customer/CustomerProfile'));
const CustomerSettings = lazy(() => import('./pages/customer/CustomerSettings'));
const CustomerServices = lazy(() => import('./pages/customer/CustomerServices'));
const CustomerServiceDetail = lazy(() => import('./pages/customer/CustomerServiceDetail'));
const CustomerProviders = lazy(() => import('./pages/customer/CustomerProviders'));
const CustomerProviderDetail = lazy(() => import('./pages/customer/CustomerProviderDetail'));

// Provider Pages
const ProviderDashboard = lazy(() => import('./pages/provider/ProviderDashboard'));
const ProviderBookings = lazy(() => import('./pages/provider/ProviderBookings'));
const ProviderBookingDetails = lazy(() => import('./pages/provider/ProviderBookingDetails'));
const ProviderQuotations = lazy(() => import('./pages/provider/ProviderQuotations'));
const ProviderServices = lazy(() => import('./pages/provider/ProviderServices'));
const AddProviderService = lazy(() => import('./pages/provider/AddProviderService'));
const ProviderAvailability = lazy(() => import('./pages/provider/ProviderAvailability'));
const ProviderEarnings = lazy(() => import('./pages/provider/ProviderEarnings'));
const ProviderVerification = lazy(() => import('./pages/provider/ProviderVerification'));
const ProviderReviews = lazy(() => import('./pages/provider/ProviderReviews'));
const ProviderNotifications = lazy(() => import('./pages/provider/ProviderNotifications'));
const ProviderProfile = lazy(() => import('./pages/provider/ProviderProfile'));
const ProviderSettings = lazy(() => import('./pages/provider/ProviderSettings'));

// Admin Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminProviders = lazy(() => import('./pages/admin/AdminProviders'));
const AdminVerifications = lazy(() => import('./pages/admin/AdminVerifications'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminServices = lazy(() => import('./pages/admin/AdminServices'));
const AdminBookings = lazy(() => import('./pages/admin/AdminBookings'));
const AdminQuotations = lazy(() => import('./pages/admin/AdminQuotations'));
const AdminComplaints = lazy(() => import('./pages/admin/AdminComplaints'));
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments'));
const AdminSubscriptions = lazy(() => import('./pages/admin/AdminSubscriptions'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));

/** /customer/book-service?serviceId=X&providerId=Y -> /customer/book/X?providerId=Y */
function LegacyBookRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const serviceId = params.get('serviceId');
  const providerId = params.get('providerId');
  const target = serviceId ? `/customer/book/${serviceId}` : '/customer/book';
  return <Navigate to={providerId ? `${target}?providerId=${providerId}` : target} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="route-loading"><LoadingGrid count={3} label="Loading page…" /></div>}>
    <Routes>
      {/* Public Pages Layout */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/services" element={<Services />} />
        <Route path="/services/:id" element={<ServiceDetail />} />
        <Route path="/providers" element={<Providers />} />
        <Route path="/providers/:id" element={<ProviderDetail />} />
        <Route path="/shops" element={<Shops />} />
        <Route path="/shops/:id" element={<ShopDetail />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<Terms />} />

        {/* Public-only Auth Routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        {/* Fallbacks under Public Layout */}
        <Route path="/forbidden" element={<Forbidden />} />
      </Route>

      {/* Customer Panel */}
      <Route
        path="/customer"
        element={
          <RoleBasedRoute allowedRoles={['CUSTOMER']}>
            <FavoritesProvider>
              <DashboardLayout />
            </FavoritesProvider>
          </RoleBasedRoute>
        }
      >
        <Route index element={<Navigate to="/customer/dashboard" replace />} />
        <Route path="dashboard" element={<CustomerDashboard />} />
        <Route path="services" element={<CustomerServices />} />
        <Route path="services/:id" element={<CustomerServiceDetail />} />
        <Route path="providers" element={<Navigate to="/customer/services" replace />} />
        <Route path="providers/:id" element={<CustomerProviderDetail />} />
        <Route path="bookings" element={<CustomerBookings />} />
        <Route path="bookings/:id" element={<BookingDetails />} />
        <Route path="book" element={<BookService />} />
        <Route path="book/:serviceId" element={<BookService />} />
        {/* Legacy link target kept so existing links keep working */}
        <Route path="book-service" element={<LegacyBookRedirect />} />
        <Route path="quotations/:id" element={<CompareQuotations />} />
        <Route path="emergency" element={<EmergencyBooking />} />
        <Route path="addresses" element={<Addresses />} />
        <Route path="favorites" element={<Favorites />} />
        <Route path="reviews" element={<CustomerReviews />} />
        <Route path="notifications" element={<CustomerNotifications />} />
        <Route path="subscriptions" element={<CustomerSubscriptions />} />
        <Route path="complaints" element={<CustomerComplaints />} />
        <Route path="support" element={<CustomerSupport />} />
        <Route path="profile" element={<CustomerProfile />} />
        <Route path="settings" element={<CustomerSettings />} />
      </Route>

      {/* Provider Panel (Strict Onboarding Verification Guard on operational routes) */}
      <Route
        path="/provider"
        element={
          <RoleBasedRoute allowedRoles={['PROVIDER']}>
            <DashboardLayout />
          </RoleBasedRoute>
        }
      >
        <Route index element={<Navigate to="/provider/verification" replace />} />
        <Route path="verification" element={<ProviderVerification />} />
        <Route path="dashboard" element={<VerifiedProviderRoute><ProviderDashboard /></VerifiedProviderRoute>} />
        <Route path="onboarding" element={<VerifiedProviderRoute><Navigate to="/provider/profile" replace /></VerifiedProviderRoute>} />
        <Route path="bookings" element={<VerifiedProviderRoute><ProviderBookings /></VerifiedProviderRoute>} />
        <Route path="bookings/:id" element={<VerifiedProviderRoute><ProviderBookingDetails /></VerifiedProviderRoute>} />
        <Route path="quotations" element={<VerifiedProviderRoute><ProviderQuotations /></VerifiedProviderRoute>} />
        <Route path="services" element={<VerifiedProviderRoute><ProviderServices /></VerifiedProviderRoute>} />
        <Route path="services/add" element={<VerifiedProviderRoute><AddProviderService /></VerifiedProviderRoute>} />
        <Route path="services/new" element={<VerifiedProviderRoute><AddProviderService /></VerifiedProviderRoute>} />
        <Route path="availability" element={<VerifiedProviderRoute><ProviderAvailability /></VerifiedProviderRoute>} />
        <Route path="earnings" element={<VerifiedProviderRoute><ProviderEarnings /></VerifiedProviderRoute>} />
        <Route path="reviews" element={<VerifiedProviderRoute><ProviderReviews /></VerifiedProviderRoute>} />
        <Route path="notifications" element={<VerifiedProviderRoute><ProviderNotifications /></VerifiedProviderRoute>} />
        <Route path="profile" element={<VerifiedProviderRoute><ProviderProfile /></VerifiedProviderRoute>} />
        <Route path="settings" element={<VerifiedProviderRoute><ProviderSettings /></VerifiedProviderRoute>} />
      </Route>

      {/* Legacy Shop Route Fallback */}
      <Route path="/shop/*" element={<Navigate to="/" replace />} />

      {/* Admin Panel */}
      <Route
        path="/admin"
        element={
          <RoleBasedRoute allowedRoles={['ADMIN']}>
            <DashboardLayout />
          </RoleBasedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="providers" element={<AdminProviders />} />
        <Route path="verifications" element={<AdminVerifications />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="services" element={<AdminServices />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="quotations" element={<AdminQuotations />} />
        <Route path="complaints" element={<AdminComplaints />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="subscriptions" element={<AdminSubscriptions />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      {/* 404 Catch All */}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}
