
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, ChevronDown, Heart, MapPin, Search,
  Share2, ShieldCheck, Sparkles, Zap
} from 'lucide-react';
import { api, errorMessage, imageUrl } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { APP_NAME, conditionLabel, formatPrice } from '../lib/format.js';
import {
  Async, Badge, Button, Chips, Empty, ErrorBox, Loading, Notice,
  PageTitle, ProductGrid, useFetch
} from '../components/ui.jsx';

// ---------- Images ----------
const CATEGORY_VISUALS = [
  {
    name: 'Matériaux des Sports',
    description: 'Découvrez les équipements sportifs.',
    image: '/images/categories/AF.jpeg',
    search: 'ballon',
  },
  {
    name: 'Parfums',
    description: 'Trouvez votre parfum préféré.',
    image: '/images/categories/AM.jpeg',
    search: 'parfum',
  },
  {
    name: 'Informatique',
    description: 'Ordinateurs et équipements informatiques.',
    image: '/images/categories/AN.jpeg',
    search: 'ordinateur',
  },
  {
    name: 'Téléphones',
    description: 'Découvrez les téléphones disponibles.',
    image: '/images/categories/AZ.jpeg',
    search: 'telephone',
  },
  {
    name: 'Huile de coco',
    description: 'Découvrez notre huile de coco naturelle.',
    image: '/images/categories/huile-de-coco.png',
    search: 'huile coco',
  },
  {
    name: 'Huile de tournesol',
    description: 'Découvrez notre huile de tournesol.',
    image: '/images/categories/huile-de-tournesol.png',
    search: 'huile tournesol',
  },
  {
    name: 'Huile d’olive',
    description: 'Découvrez notre huile d’olive.',
    image: '/images/categories/huile-d-olive.png',
    search: 'huile olive',
  },
  {
    name: 'Huile de ricin',
    description: 'Découvrez notre huile de ricin naturelle.',
    image: '/images/categories/huile-de-ricin.png',
    search: 'huile ricin',
  },
  {
    name: 'Huile de neem',
    description: 'Découvrez notre huile de neem.',
    image: '/images/categories/huile-de-neem.png',
    search: 'huile neem',
  },
  {
    name: 'Huile d’arachide',
    description: 'Découvrez notre huile d’arachide.',
    image: '/images/categories/huile-d-arachide.png',
    search: 'huile arachide',
  },
    {
    name: 'Huile de sésame',
    description: 'Découvrez notre huile de sésame naturelle.',
    image: '/images/categories/huile-de-sesame.png',
    search: 'huile sesame',
  },
  {
    name: 'Huile d’avocat',
    description: 'Découvrez notre huile d’avocat.',
    image: '/images/categories/huile-d-avocat.png',
    search: 'huile avocat',
  },
];

const PROMOTIONAL_VISUALS = [
  {
    title: 'Le monde de l’informatique',
    description: 'Découvrez les équipements et accessoires informatiques.',
    image: '/images/categories/AP.jpeg',
    search: 'ordinateur',
  },
  {
    title: 'Des surprises à découvrir',
    description: 'Explorez de nouvelles opportunités et de bonnes affaires.',
    image: '/images/categories/AV.jpeg',
    search: '',
  },
  {
    title: 'Une multitude de produits',
    description: 'Parcourez les annonces et trouvez ce que vous recherchez.',
    image: '/images/categories/AX.jpeg',
    search: '',
  },
];

// ---------- Offres ----------
export function PlanCards() {
  const { user } = useAuth();
  const nav = useNavigate();
  const plans = useFetch(async () => (await api.get('/plans')).data);

  return (
    <Async state={plans}>
      {(list) => list.length === 0 ? (
        <Empty title="Aucune offre disponible" hint="Revenez bientôt." />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {list.map((p, i) => {
            const popular = i === 1;

            return (
              <div
                key={p.id}
                className={`card relative flex flex-col ${
                  popular ? 'border-2 border-brand-600 shadow-lift md:-translate-y-2' : ''
                }`}
              >
                {popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-700 px-3 py-1 text-xs font-semibold text-white">
                    Populaire
                  </span>
                )}

                <h3 className="text-xl font-bold">{p.name}</h3>
                <p className="mt-2 text-3xl font-extrabold text-brand-700">
                  {formatPrice(p.price, p.currency)}
                </p>
                <p className="text-sm text-ink-muted">pour {p.duration_days} jours</p>

                {p.is_demo_price && (
                  <div className="mt-2">
                    <Badge tone="gray">Prix de démonstration</Badge>
                  </div>
                )}

                <p className="mt-2 text-sm text-ink-muted">{p.description}</p>

                <ul className="my-3 flex-1 space-y-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <BadgeCheck className="h-4 w-4 shrink-0 text-brand-600" />
                      {f}
                    </li>
                  ))}
                </ul>

                <Button
                  variant={popular ? 'primary' : 'outline'}
                  onClick={() => nav(user ? `/paiement/${p.id}` : '/inscription', {
                    state: { planId: p.id },
                  })}
                >
                  Choisir cette offre
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Async>
  );
}

export function PlansPage() {
  return (
    <div className="container-page py-6">
      <PageTitle
        title="Choisissez votre offre"
        subtitle="Consulter les annonces reste gratuit : l'abonnement sert uniquement à publier. Les prix sont des valeurs de démonstration modifiables par l'administrateur."
      />
      <PlanCards />
    </div>
  );
}

// ---------- Accueil ----------
const FAQ = [
  [
    'Dois-je payer pour consulter les annonces ?',
    "Non. Parcourir, rechercher et ajouter des favoris est gratuit. Seule la publication d'annonces nécessite un abonnement.",
  ],
  [
    'Quand mon abonnement devient-il actif ?',
    "Dès que le prestataire de paiement confirme la transaction côté serveur. Un simple retour sur la page de succès ne suffit pas.",
  ],
  [
    "Que deviennent mes annonces à l'expiration ?",
    'Elles ne sont jamais supprimées. Selon la politique de la plateforme, elles sont masquées puis réactivées au renouvellement.',
  ],
  [
    'Quels produits puis-je vendre ?',
    'Tout produit légal : informatique, téléphones, vêtements, meubles, véhicules, alimentation, équipements professionnels…',
  ],
];

export function HomePage() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);

  const cats = useFetch(async () => (await api.get('/categories')).data);
  const recent = useFetch(async () => (
    await api.get('/products', { params: { page_size: 6 } })
  ).data);

  return (
    <>
      {/* Hero avec image de fond */}
      <section className="relative isolate overflow-hidden bg-brand-900 text-white">
        <img
          src="/images/categories/AI.jpeg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />

        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/90 via-brand-950/75 to-brand-900/40" />

        <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-10 -z-10 h-80 w-80 rounded-full bg-brand-300/20 blur-3xl" />

        <div className="container-page relative py-16 sm:py-24 lg:py-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">
            <Sparkles className="h-4 w-4" />
            {APP_NAME} — petites annonces
          </span>

          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
            Vendez tout, partout, à votre rythme.
          </h1>

          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85">
            Choisissez une offre, publiez vos annonces et touchez des acheteurs près de chez vous.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              nav(`/explorer${q ? `?q=${encodeURIComponent(q)}` : ''}`);
            }}
            className="mt-7 flex max-w-xl gap-2 rounded-2xl bg-white p-2 shadow-lift"
          >
            <div className="flex flex-1 items-center gap-2 px-3 text-ink">
              <Search className="h-5 w-5 text-brand-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Recherche"
                placeholder="Rechercher un produit…"
                className="w-full bg-transparent py-2 outline-none placeholder:text-slate-400"
              />
            </div>
            <Button type="submit">Chercher</Button>
          </form>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to={user ? '/offres' : '/inscription'}
              className="btn bg-white text-brand-800 hover:bg-brand-50"
            >
              Commencer <ArrowRight className="h-4 w-4" />
            </Link>

            {!user && (
              <Link
                to="/connexion"
                className="btn border border-white/40 text-white hover:bg-white/10"
              >
                Se connecter
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="container-page space-y-12 py-10">

        {/* Catégories */}
        <section>
          <PageTitle
            title="Explorez nos univers"
            subtitle="Découvrez différentes catégories de produits disponibles sur VioMarket."
          />

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {CATEGORY_VISUALS.map((item) => (
              <Link
                key={item.name}
                to={`/explorer?q=${encodeURIComponent(item.search)}`}
                className="group relative isolate min-h-52 overflow-hidden rounded-2xl bg-brand-900 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  loading="lazy"
                  className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-110"
                />

                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <h3 className="text-lg font-bold">{item.name}</h3>
                  <p className="mt-1 text-xs text-white/80">{item.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                    Découvrir
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Catégories provenant de la base de données */}
        <section>
          <PageTitle title="Toutes les catégories" />

          <Async state={cats}>
            {(list) => (
              <div className="flex flex-wrap gap-2">
                {list.map((c) => (
                  <Link
                    key={c.id}
                    to={`/explorer?category_id=${c.id}`}
                    className="rounded-xl border border-brand-100 bg-white px-4 py-2 font-medium shadow-soft transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lift"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
          </Async>
        </section>

        {/* Annonces récentes */}
        <section>
          <PageTitle title="Annonces récentes">
            <Link to="/explorer" className="btn btn-ghost">
              Tout voir <ArrowRight className="h-4 w-4" />
            </Link>
          </PageTitle>

          <Async state={recent}>
            {(pg) => pg.items.length === 0 ? (
              <Empty
                title="Aucune annonce pour le moment"
                hint="Soyez le premier à publier."
              >
                <Link to="/offres" className="btn btn-primary">
                  Voir les offres
                </Link>
              </Empty>
            ) : (
              <ProductGrid items={pg.items} />
            )}
          </Async>
        </section>

        {/* Propositions visuelles */}
        <section>
          <PageTitle
            title="À découvrir sur VioMarket"
            subtitle="Quelques inspirations pour commencer votre exploration."
          />

          <div className="grid gap-5 md:grid-cols-3">
            {PROMOTIONAL_VISUALS.map((item) => (
              <Link
                key={item.title}
                to={item.search
                  ? `/explorer?q=${encodeURIComponent(item.search)}`
                  : '/explorer'}
                className="group relative isolate min-h-72 overflow-hidden rounded-2xl bg-slate-900 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />

                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <h3 className="text-xl font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">
                    {item.description}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-800 transition group-hover:bg-brand-50">
                    Explorer
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Comment ça marche */}
        <section>
          <PageTitle title="Comment ça marche" />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Zap, 'Choisissez l’offre', 'adaptée à votre activité.'],
              [BadgeCheck, 'Créez votre compte', 'ou connectez-vous.'],
              [ShieldCheck, 'Payez en sécurité', "l'abonnement s'active après confirmation du paiement."],
              [Sparkles, 'Publiez', 'et gérez vos annonces depuis votre espace.'],
            ].map(([Icon, t, d], i) => (
              <div key={t} className="card">
                <div className="mb-2 flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-700 font-bold text-white">
                    {i + 1}
                  </span>
                  <Icon className="h-5 w-5 text-brand-500" />
                </div>
                <p className="font-semibold">{t}</p>
                <p className="text-sm text-ink-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Offres */}
        <section>
          <PageTitle title="Nos offres" />
          <PlanCards />
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl">
          <PageTitle title="Questions fréquentes" />

          <div className="space-y-2">
            {FAQ.map(([qn, a], i) => (
              <div key={qn} className="card !p-0">
                <button
                  className="flex w-full items-center justify-between gap-3 p-4 text-left font-semibold"
                  aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  {qn}
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition ${
                      open === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {open === i && (
                  <p className="px-4 pb-4 text-sm text-ink-muted">{a}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

// ---------- Recherche ----------
const CONDITIONS = [
  { label: 'Neuf', value: 'new' },
  { label: 'Occasion', value: 'used' },
  { label: 'Service', value: 'not_applicable' },
];

const SORTS = [
  { label: 'Récentes', value: 'recent' },
  { label: 'Prix croissant', value: 'price_asc' },
  { label: 'Prix décroissant', value: 'price_desc' },
  { label: 'Populaires', value: 'popular' },
];

export function BrowsePage() {
  const [sp, setSp] = useSearchParams();

  const [form, setForm] = useState({
    q: sp.get('q') ?? '',
    min_price: sp.get('min_price') ?? '',
    max_price: sp.get('max_price') ?? '',
    location: sp.get('location') ?? '',
  });

  const get = (k) => sp.get(k);

  const set = (patch) => {
    const n = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (
      v ? n.set(k, v) : n.delete(k)
    ));
    n.delete('page');
    setSp(n);
  };

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cats = useFetch(async () => (await api.get('/categories')).data);
  const key = sp.toString();

  const load = async (page) => {
    setLoading(true);
    setError(null);

    try {
      const params = Object.fromEntries(sp.entries());
      const { data } = await api.get('/products', {
        params: { ...params, page, page_size: 12 },
      });

      setItems((prev) => (
        page === 1 ? data.items : [...prev, ...data.items]
      ));

      setMeta({
        page: data.page,
        pages: data.pages,
        total: data.total,
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load(1);
  }, [key]);

  return (
    <div className="container-page py-6">
      <PageTitle
        title="Explorer les annonces"
        subtitle={!loading || items.length
          ? `${meta.total} annonce${meta.total > 1 ? 's' : ''}`
          : undefined}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          set(form);
        }}
        className="card mb-4 space-y-3"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-brand-400" />
            <input
              className="input pl-9"
              placeholder="Que cherchez-vous ?"
              aria-label="Recherche"
              value={form.q}
              onChange={(e) => setForm({ ...form, q: e.target.value })}
            />
          </div>

          <div className="relative sm:w-56">
            <MapPin className="absolute left-3 top-3 h-4 w-4 text-brand-400" />
            <input
              className="input pl-9"
              placeholder="Localisation"
              aria-label="Localisation"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          <Button type="submit">Rechercher</Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            className="input w-36"
            inputMode="numeric"
            placeholder="Prix min"
            aria-label="Prix minimum"
            value={form.min_price}
            onChange={(e) => setForm({ ...form, min_price: e.target.value })}
          />
          <input
            className="input w-36"
            inputMode="numeric"
            placeholder="Prix max"
            aria-label="Prix maximum"
            value={form.max_price}
            onChange={(e) => setForm({ ...form, max_price: e.target.value })}
          />
        </div>

        {cats.data && (
          <Chips
            options={cats.data.map((c) => ({
              label: c.name,
              value: String(c.id),
            }))}
            value={get('category_id')}
            onChange={(v) => set({ category_id: v })}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Chips
            options={CONDITIONS}
            value={get('condition')}
            onChange={(v) => set({ condition: v })}
          />
          <Chips
            options={SORTS}
            value={get('sort') ?? 'recent'}
            onChange={(v) => set({ sort: v === 'recent' ? null : v })}
          />
        </div>
      </form>

      {error && <ErrorBox message={error} onRetry={() => load(1)} />}

      {!error && !loading && items.length === 0 && (
        <Empty
          title="Aucun résultat"
          hint="Essayez d'autres mots-clés ou retirez des filtres."
        />
      )}

      {items.length > 0 && <ProductGrid items={items} />}

      {loading && <Loading />}

      {!loading && meta.page < meta.pages && (
        <div className="mt-6 flex justify-center">
          <Button variant="outline" onClick={() => load(meta.page + 1)}>
            Voir plus
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------- Détail d'une annonce ----------
const REASONS = [
  { label: 'Spam', value: 'spam' },
  { label: 'Fraude', value: 'fraud' },
  { label: 'Interdit', value: 'prohibited' },
  { label: 'Inapproprié', value: 'inappropriate' },
  { label: 'Autre', value: 'other' },
];

export function ProductPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();

  const state = useFetch(
    async () => (await api.get(`/products/${id}`)).data,
    [id, user?.id]
  );

  const [msg, setMsg] = useState('');
  const [reason, setReason] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);

  const needLogin = () => {
    nav('/connexion', { state: { from: `/annonce/${id}` } });
    return true;
  };

  const run = async (fn, ok) => {
    setBusy(true);
    setInfo(null);

    try {
      await fn();
      setInfo({ ok: true, text: ok });
    } catch (e) {
      setInfo({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const toggleFav = async (p) => {
    if (!user) return needLogin();

    try {
      await (
        p.is_favorite
          ? api.delete(`/favorites/${p.id}`)
          : api.put(`/favorites/${p.id}`)
      );

      state.setData({ ...p, is_favorite: !p.is_favorite });
    } catch (e) {
      setInfo({ ok: false, text: errorMessage(e) });
    }

    return null;
  };

  const share = async (p) => {
    const data = {
      title: p.title,
      text: `${p.title} — ${formatPrice(p.price, p.currency)} sur ${APP_NAME}`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(data.url);
        setInfo({
          ok: true,
          text: 'Lien copié dans le presse-papiers.',
        });
      }
    } catch {
      /* partage annulé */
    }
  };

  return (
    <div className="container-page py-6">
      <Async state={state}>
        {(p) => (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <div className="overflow-hidden rounded-2xl border border-brand-100 bg-brand-50">
                {p.images.length ? (
                  <img
                    src={imageUrl(p.images[active]?.path)}
                    alt={p.title}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center text-brand-300">
                    Pas de photo
                  </div>
                )}
              </div>

              {p.images.length > 1 && (
                <div className="mt-2 flex gap-2 overflow-x-auto">
                  {p.images.map((im, i) => (
                    <button
                      key={im.id}
                      onClick={() => setActive(i)}
                      aria-label={`Photo ${i + 1}`}
                      className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                        i === active ? 'border-brand-600' : 'border-transparent'
                      }`}
                    >
                      <img
                        src={imageUrl(im.path)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              <h2 className="mt-4 text-lg font-semibold">Description</h2>
              <p className="mt-2 whitespace-pre-line text-ink/90">
                {p.description}
              </p>
            </div>

            <aside className="space-y-3 lg:col-span-2">
              <div className="card">
                <h1 className="text-2xl font-bold leading-snug">{p.title}</h1>

                <p className="mt-2 text-3xl font-extrabold text-brand-700">
                  {formatPrice(p.price, p.currency)}
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge>{conditionLabel(p.condition)}</Badge>
                  <Badge tone="gray">{p.category.name}</Badge>
                  {p.is_featured && <Badge tone="amber">À la une</Badge>}
                  <Badge tone={p.available ? 'green' : 'red'}>
                    {p.available
                      ? (p.track_stock ? `${p.quantity} en stock` : 'Disponible')
                      : 'Indisponible'}
                  </Badge>
                </div>

                <p className="mt-2 flex items-center gap-1 text-sm text-ink-muted">
                  <MapPin className="h-4 w-4" />
                  {p.location} · {p.views} vue{p.views > 1 ? 's' : ''}
                </p>

                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => toggleFav(p)}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        p.is_favorite ? 'fill-brand-600 text-brand-600' : ''
                      }`}
                    />
                    {p.is_favorite ? 'Retiré des favoris' : 'Favori'}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => share(p)}
                    aria-label="Partager"
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <Link
                to={`/vendeur/${p.seller.id}`}
                className="card block transition hover:shadow-lift"
              >
                <p className="text-xs uppercase tracking-wide text-ink-muted">
                  Vendeur
                </p>
                <p className="font-semibold">{p.seller.name}</p>
                <p className="text-sm text-ink-muted">
                  {p.seller.location ?? 'Localisation non précisée'} — voir le profil
                </p>
              </Link>

              {user?.id === p.seller.id ? (
                <Link
                  to={`/vendre/annonces/${p.id}/modifier`}
                  className="btn btn-primary w-full"
                >
                  Modifier mon annonce
                </Link>
              ) : (
                <>
                  <div className="card">
                    <h2 className="font-semibold">Contacter le vendeur</h2>

                    <textarea
                      className="input mt-2"
                      rows={3}
                      value={msg}
                      onChange={(e) => setMsg(e.target.value)}
                      placeholder="Bonjour, cet article est-il toujours disponible ?"
                      aria-label="Message"
                    />

                    <Button
                      className="mt-2 w-full"
                      loading={busy}
                      disabled={!!user && msg.trim().length < 5}
                      onClick={() => (
                        user
                          ? run(async () => {
                              await api.post(`/products/${id}/contact`, {
                                message: msg,
                              });
                              setMsg('');
                            }, 'Message envoyé au vendeur.')
                          : needLogin()
                      )}
                    >
                      {user ? 'Envoyer le message' : 'Se connecter pour contacter'}
                    </Button>
                  </div>

                  <div className="card">
                    <h2 className="font-semibold">Signaler cette annonce</h2>

                    <div className="mt-2">
                      <Chips
                        options={REASONS}
                        value={reason}
                        onChange={setReason}
                      />
                    </div>

                    <Button
                      variant="ghost"
                      className="mt-2"
                      disabled={!reason && !!user}
                      onClick={() => (
                        user
                          ? run(async () => {
                              await api.post(`/products/${id}/report`, {
                                reason,
                              });
                              setReason(null);
                            }, 'Signalement transmis à la modération.')
                          : needLogin()
                      )}
                    >
                      Signaler
                    </Button>
                  </div>
                </>
              )}

              {info && (
                <Notice tone={info.ok ? 'green' : 'amber'}>
                  {info.text}
                </Notice>
              )}
            </aside>
          </div>
        )}
      </Async>
    </div>
  );
}

export function SellerPage() {
  const { id } = useParams();

  const seller = useFetch(
    async () => (await api.get(`/sellers/${id}`)).data,
    [id]
  );

  const list = useFetch(
    async () => (
      await api.get('/products', {
        params: { seller_id: id, page_size: 30 },
      })
    ).data,
    [id]
  );

  return (
    <div className="container-page py-6">
      <Async state={seller}>
        {(s) => (
          <div className="card mb-6 flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 text-2xl font-bold text-white">
              {s.seller.name[0]}
            </span>

            <div>
              <h1 className="text-2xl font-bold">{s.seller.name}</h1>
              <p className="text-sm text-ink-muted">
                {s.seller.location ?? 'Localisation non précisée'} · {s.active_listings} annonce{s.active_listings > 1 ? 's' : ''} active{s.active_listings > 1 ? 's' : ''}
              </p>
              {s.seller.bio && (
                <p className="mt-2 text-sm">{s.seller.bio}</p>
              )}
            </div>
          </div>
        )}
      </Async>

      <Async state={list}>
        {(pg) => pg.items.length === 0
          ? <Empty title="Aucune annonce active" />
          : <ProductGrid items={pg.items} />}
      </Async>
    </div>
  );
}

const LEGAL = {
  terms: [
    "Conditions d'utilisation",
    "Texte type à faire valider par un juriste avant toute mise en production.\n\n1. VioMarket met en relation vendeurs et acheteurs ; elle n'est pas partie aux ventes.\n2. Le vendeur est responsable de la légalité et de l'exactitude de ses annonces.\n3. L'abonnement donne accès à la publication selon les limites de l'offre ; il n'est actif qu'après confirmation du paiement.\n4. Les annonces non conformes peuvent être modérées ou désactivées.\n5. À l'expiration, les données sont conservées ; la publication est suspendue jusqu'au renouvellement.",
  ],
  privacy: [
    'Politique de confidentialité',
    "Texte type à faire valider avant toute mise en production.\n\nNous collectons : nom, e-mail, téléphone (facultatif), annonces, historique de paiements (jamais de numéro de carte). Les mots de passe sont hachés. Vos données servent uniquement au fonctionnement du service. Vous pouvez demander l'accès, la rectification ou la suppression de vos données via l'adresse de contact.",
  ],
};

export function LegalPage() {
  const { doc } = useParams();
  const [title, body] = LEGAL[doc] ?? LEGAL.terms;

  return (
    <div className="container-page max-w-3xl py-6">
      <PageTitle title={title} />
      <p className="card whitespace-pre-line leading-7">{body}</p>
    </div>
  );
}
