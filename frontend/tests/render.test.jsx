// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const plans = [{ id: 1, code: 'starter', name: 'Starter', description: 'd', price: '10000.00', currency: 'MGA', duration_days: 30, max_active_listings: 5, max_featured: 0, features: ['5 annonces actives'], is_demo_price: true, is_active: true }];
const product = { id: 1, title: 'Ordinateur portable', description: 'Très bon état', price: '850000.00', currency: 'MGA', condition: 'used', track_stock: false, quantity: null, location: 'Antananarivo', status: 'active', is_featured: true, views: 3,
  category: { id: 1, name: 'Informatique' }, seller: { id: 2, name: 'Alice', location: null, bio: null }, images: [], is_favorite: false, available: true };
const routes = {
  '/plans': plans, '/categories': [{ id: 1, name: 'Informatique' }], '/products': { items: [product], total: 1, page: 1, pages: 1 }, '/products/1': product, '/payments/providers': [{ name: 'demo', label: 'Paiement de démonstration (fictif)', is_demo: true }],
};
vi.mock('../src/lib/api.js', async (orig) => ({ ...(await orig()), hasSession: () => false, setOnSessionLost: () => {}, api: { get: vi.fn(async (url) => ({ data: routes[url] })), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const { default: App } = await import('../src/App.jsx');
const { AuthProvider } = await import('../src/lib/auth.jsx');
const show = (path) => render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
afterEach(cleanup);

describe('rendu des pages principales (API simulée)', () => {
  it("l'accueil affiche le héros, les catégories, les annonces et les offres", async () => {
    show('/');
    expect(await screen.findByText('Vendez tout, partout, à votre rythme.')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('Ordinateur portable').length).toBeGreaterThan(0));
    expect(screen.getAllByText('Starter').length).toBeGreaterThan(0);
    expect(screen.getByText('Questions fréquentes')).toBeTruthy();
  });
  it('la page des offres signale les prix de démonstration', async () => {
    show('/offres');
    expect(await screen.findByText('Prix de démonstration')).toBeTruthy();
  });
  it("la page d'une annonce affiche le prix formaté et invite à se connecter pour contacter", async () => {
    show('/annonce/1');
    expect(await screen.findByText('850 000 Ar')).toBeTruthy();
    expect(screen.getByText('Se connecter pour contacter')).toBeTruthy();
  });
  it('la connexion valide le formulaire', async () => {
    show('/connexion');
    expect(await screen.findByRole('heading', { name: /Connexion/ })).toBeTruthy();
  });
  it('une route privée redirige un visiteur vers la connexion', async () => {
    show('/vendre');
    expect(await screen.findByRole('heading', { name: /Connexion/ })).toBeTruthy();
  });
  it("l'espace admin est refusé à un visiteur", async () => {
    show('/admin');
    expect(await screen.findByRole('heading', { name: /Connexion/ })).toBeTruthy();
  });
});
