import { Navigate, Route, Routes } from 'react-router-dom';
import Layout, { RequireAuth } from './components/Layout.jsx';
import { AdminAudit, AdminCategories, AdminHome, AdminLayout, AdminPayments, AdminPlans, AdminProducts, AdminUsers } from './pages/Admin.jsx';
import { CheckoutPage, FavoritesPage, HistoryPage, NotificationsPage, PaymentResultPage, PaymentsPage, ProfilePage } from './pages/Account.jsx';
import { ForgotPage, LoginPage, RegisterPage } from './pages/Auth.jsx';
import { BrowsePage, HomePage, LegalPage, PlansPage, ProductPage, SellerPage } from './pages/Public.jsx';
import { DashboardPage, MessagesPage, MyProductsPage, ProductFormPage } from './pages/Seller.jsx';
import { SubscriptionsPage } from './pages/Subscriptions.jsx';

const priv = (el, admin) => <RequireAuth admin={admin}>{el}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="explorer" element={<BrowsePage />} />
        <Route path="offres" element={<PlansPage />} />
        <Route path="annonce/:id" element={<ProductPage />} />
        <Route path="vendeur/:id" element={<SellerPage />} />
        <Route path="legal/:doc" element={<LegalPage />} />
        <Route path="connexion" element={<LoginPage />} />
        <Route path="inscription" element={<RegisterPage />} />
        <Route path="mot-de-passe-oublie" element={<ForgotPage />} />

        <Route path="paiement/:planId" element={priv(<CheckoutPage />)} />
        <Route path="paiement/resultat/:id" element={priv(<PaymentResultPage />)} />
        <Route path="paiements" element={priv(<PaymentsPage />)} />
        <Route path="favoris" element={priv(<FavoritesPage />)} />
        <Route path="historique" element={priv(<HistoryPage />)} />
        <Route path="notifications" element={priv(<NotificationsPage />)} />
        <Route path="profil" element={priv(<ProfilePage />)} />
        <Route path="abonnement" element={priv(<SubscriptionsPage />)} />

        <Route path="vendre" element={priv(<DashboardPage />)} />
        <Route path="vendre/annonces" element={priv(<MyProductsPage />)} />
        <Route path="vendre/annonces/nouvelle" element={priv(<ProductFormPage />)} />
        <Route path="vendre/annonces/:id/modifier" element={priv(<ProductFormPage />)} />
        <Route path="vendre/messages" element={priv(<MessagesPage />)} />

        <Route path="admin" element={priv(<AdminLayout />, true)}>
          <Route index element={<AdminHome />} />
          <Route path="utilisateurs" element={<AdminUsers />} />
          <Route path="offres" element={<AdminPlans />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="annonces" element={<AdminProducts />} />
          <Route path="paiements" element={<AdminPayments />} />
          <Route path="audit" element={<AdminAudit />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
