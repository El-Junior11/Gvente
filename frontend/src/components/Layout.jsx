import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Heart, LogOut, Menu, ShieldCheck, Store, User, X } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { Loading } from './ui.jsx';

const APP_NAME = 'Market Space';

const Logo = () => (
  <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-brand-800">
    <img
      src="/images/AE.jpeg"
      alt="Market Space"
      className="h-14 w-14 rounded-full object-cover shadow-soft"
    />
    {APP_NAME}
  </Link>
);

const navLink = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-100 text-brand-800' : 'text-ink-muted hover:bg-brand-50 hover:text-brand-800'}`;

function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const close = () => { setOpen(false); setMenu(false); };
  const out = async () => { close(); await logout(); nav('/'); };
  const links = (
    <>
      <NavLink to="/" end className={navLink} onClick={close}>Accueil</NavLink>
      <NavLink to="/explorer" className={navLink} onClick={close}>Explorer</NavLink>
      <NavLink to="/offres" className={navLink} onClick={close}>Offres</NavLink>
      {user && <NavLink to="/vendre" className={navLink} onClick={close}>Vendre</NavLink>}
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-white/85 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">{links}</nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Link to="/favoris" aria-label="Favoris" className="rounded-lg p-2 text-ink-muted hover:bg-brand-50"><Heart className="h-5 w-5" /></Link>
              <Link to="/notifications" aria-label="Notifications" className="rounded-lg p-2 text-ink-muted hover:bg-brand-50"><Bell className="h-5 w-5" /></Link>
              <div className="relative">
                <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="flex items-center gap-2 rounded-xl border border-brand-100 px-3 py-1.5 text-sm font-medium hover:bg-brand-50">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-brand-800">{user.name[0]?.toUpperCase()}</span>{user.name.split(' ')[0]}<ChevronDown className="h-4 w-4" />
                </button>
                {menu && (
                  <div className="absolute right-0 mt-2 w-56 animate-fade-up rounded-2xl border border-brand-100 bg-white p-2 shadow-lift">
                    <Link to="/profil" onClick={close} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-50"><User className="h-4 w-4" />Mon profil</Link>
                    <Link to="/vendre" onClick={close} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-50"><Store className="h-4 w-4" />Espace vendeur</Link>
                    <Link to="/paiements" onClick={close} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-50">Paiements</Link>
                    {user.role === 'admin' && <Link to="/admin" onClick={close} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-50"><ShieldCheck className="h-4 w-4" />Administration</Link>}
                    <button onClick={out} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" />Se déconnecter</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/connexion" className="btn btn-ghost">Se connecter</Link>
              <Link to="/inscription" className="btn btn-primary">Commencer</Link>
            </>
          )}
        </div>
        <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="animate-fade-up border-t border-brand-100 bg-white p-4 md:hidden">
          <nav className="flex flex-col gap-1">{links}
            {user ? (<>
              <NavLink to="/favoris" className={navLink} onClick={close}>Favoris</NavLink>
              <NavLink to="/notifications" className={navLink} onClick={close}>Notifications</NavLink>
              <NavLink to="/profil" className={navLink} onClick={close}>Mon profil</NavLink>
              {user.role === 'admin' && <NavLink to="/admin" className={navLink} onClick={close}>Administration</NavLink>}
              <button onClick={out} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600">Se déconnecter</button>
            </>) : (<>
              <NavLink to="/connexion" className={navLink} onClick={close}>Se connecter</NavLink>
              <Link to="/inscription" className="btn btn-primary mt-2" onClick={close}>Commencer</Link>
            </>)}
          </nav>
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-brand-100 bg-white">
      <div className="container-page flex flex-col items-center justify-between gap-4 py-8 text-sm text-ink-muted sm:flex-row">
        <div>
          <Logo />
          <p className="mt-2">Contact : contact@market.space <span className="text-xs">(adresse fictive à remplacer)</span></p>
        </div>
        <div className="flex gap-5">
          <Link className="hover:text-brand-700" to="/legal/terms">Conditions d'utilisation</Link>
          <Link className="hover:text-brand-700" to="/legal/privacy">Confidentialité</Link>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-2">Aller au contenu</a>
      <Navbar />
      <main id="contenu" key={pathname} className="flex-1 animate-fade-up"><Outlet /></main>
      <Footer />
    </div>
  );
}

export function RequireAuth({ children, admin = false }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/connexion" state={{ from: location.pathname }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}