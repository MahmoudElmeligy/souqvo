import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home'; import Products from './pages/Products'; import ProductDetail from './pages/ProductDetail';
import { Login, Register } from './pages/Auth'; import Cart from './pages/Cart'; import Checkout from './pages/Checkout';
import { Orders, OrderDetail } from './pages/Orders'; import Seller from './pages/Seller'; import Admin from './pages/Admin'; import Credits from './pages/Credits';
import PageView from './pages/PageView';
import Wishlist from './pages/Wishlist'; import Compare from './pages/Compare'; import Notifications from './pages/Notifications';
import Support from './pages/Support'; import Delivery from './pages/Delivery'; import Deals from './pages/Deals';
import Brands from './pages/Brands'; import { Stores, Storefront } from './pages/Stores';
import Account from './pages/Account';
import { useAuth } from './lib/api';
const Guard = ({ children, perm }: { children: JSX.Element; perm?: string }) => {
  const user = useAuth((s) => s.user);
  if (!user) return <Navigate to="/login" />;
  if (perm && !user.permissions.includes(perm)) return <Navigate to="/" />;
  return children;
};
export default function App() {
  return (<Routes><Route element={<Layout />}>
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
  </Route></Routes>);
}
