import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Loading } from './components/States';
import Home from './pages/Home'; import Products from './pages/Products'; import ProductDetail from './pages/ProductDetail';
import { Login, Register } from './pages/Auth'; import Cart from './pages/Cart';
import { useAuth } from './lib/api';

// The shopping path stays in the first bundle; everything a visitor is less
// likely to open on arrival is split out, so the first paint carries less code.
const Checkout = lazy(() => import('./pages/Checkout'));
const Orders = lazy(() => import('./pages/Orders').then((m) => ({ default: m.Orders })));
const OrderDetail = lazy(() => import('./pages/Orders').then((m) => ({ default: m.OrderDetail })));
const Seller = lazy(() => import('./pages/Seller'));
const Admin = lazy(() => import('./pages/Admin'));
const Credits = lazy(() => import('./pages/Credits'));
const PageView = lazy(() => import('./pages/PageView'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Compare = lazy(() => import('./pages/Compare'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Support = lazy(() => import('./pages/Support'));
const Delivery = lazy(() => import('./pages/Delivery'));
const Deals = lazy(() => import('./pages/Deals'));
const Brands = lazy(() => import('./pages/Brands'));
const Stores = lazy(() => import('./pages/Stores').then((m) => ({ default: m.Stores })));
const Storefront = lazy(() => import('./pages/Stores').then((m) => ({ default: m.Storefront })));
const Account = lazy(() => import('./pages/Account'));

const Guard = ({ children, perm }: { children: JSX.Element; perm?: string }) => {
  const user = useAuth((s) => s.user);
  if (!user) return <Navigate to="/login" />;
  if (perm && !user.permissions.includes(perm)) return <Navigate to="/" />;
  return children;
};

export default function App() {
  return (<Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-16"><Loading /></div>}>
    <Routes><Route element={<Layout />}>
      <Route index element={<Home />} /><Route path="products" element={<Products />} /><Route path="products/:slug" element={<ProductDetail />} /><Route path="deals" element={<Deals />} />
      <Route path="brands" element={<Brands />} /><Route path="stores" element={<Stores />} /><Route path="stores/:slug" element={<Storefront />} />
      <Route path="login" element={<Login />} /><Route path="register" element={<Register />} /><Route path="credits" element={<Credits />} /><Route path="pages/:slug" element={<PageView />} />
      <Route path="cart" element={<Guard><Cart /></Guard>} /><Route path="checkout" element={<Guard><Checkout /></Guard>} />
      <Route path="orders" element={<Guard><Orders /></Guard>} /><Route path="orders/:id" element={<Guard><OrderDetail /></Guard>} />
      <Route path="seller" element={<Guard perm="products:manage_own"><Seller /></Guard>} /><Route path="admin" element={<Guard perm="orders:read_all"><Admin /></Guard>} />
      <Route path="wishlist" element={<Guard><Wishlist /></Guard>} /><Route path="compare" element={<Compare />} />
      <Route path="account" element={<Guard><Account /></Guard>} />
      <Route path="notifications" element={<Guard><Notifications /></Guard>} /><Route path="support" element={<Guard><Support /></Guard>} />
      <Route path="delivery" element={<Guard perm="shipments:manage"><Delivery /></Guard>} />
    </Route></Routes>
  </Suspense>);
}
