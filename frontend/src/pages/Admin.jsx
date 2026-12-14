import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  CreditCard,
  FileText,
  LayoutDashboard,
  ListChecks,
  Package,
  ShieldAlert,
  Tags,
  Users,
  Eye,
  CheckCircle,
  XCircle,
  RefreshCw,
} from 'lucide-react';

import { api, errorMessage } from '../lib/api.js';
import { formatDate, formatDateTime, formatPrice } from '../lib/format.js';

import {
  Async,
  Badge,
  Button,
  Card,
  Chips,
  Empty,
  ErrorBox,
  Notice,
  PageTitle,
  ReasonModal,
  Stat,
  StatusBadge,
  useFetch,
} from '../components/ui.jsx';

const LINKS = [
  ['/admin', 'Tableau de bord', LayoutDashboard, true],
  ['/admin/utilisateurs', 'Utilisateurs', Users],
  ['/admin/offres', 'Offres', ListChecks],
  ['/admin/categories', 'Catégories', Tags],
  ['/admin/annonces', 'Modération', Package],
  ['/admin/paiements', 'Paiements', CreditCard],
  ['/admin/audit', "Journal d'audit", FileText],
];

/* =========================================================
   NOTIFICATIONS ADMIN
========================================================= */

const notifyAdmin = (type, message) => {
  window.dispatchEvent(
    new CustomEvent('admin-action-feedback', {
      detail: { type, message },
    })
  );
};

const run = async (
  fn,
  done,
  setError,
  successMessage = 'Action effectuée avec succès.'
) => {
  setError?.(null);

  try {
    await fn();

    if (done) {
      await done();
    }

    notifyAdmin('success', successMessage);
  } catch (e) {
    const message = errorMessage(e);

    setError?.(message);
    notifyAdmin('error', message);
  }
};

/* =========================================================
   ADMIN LAYOUT
========================================================= */

export function AdminLayout() {
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const handleFeedback = (event) => {
      setFeedback(event.detail);

      window.clearTimeout(window.adminFeedbackTimeout);

      window.adminFeedbackTimeout = window.setTimeout(() => {
        setFeedback(null);
      }, 4500);
    };

    window.addEventListener('admin-action-feedback', handleFeedback);

    return () => {
      window.removeEventListener('admin-action-feedback', handleFeedback);
      window.clearTimeout(window.adminFeedbackTimeout);
    };
  }, []);

  return (
    <div className="container-page grid gap-4 py-5 lg:grid-cols-[220px_1fr]">
      {feedback && (
        <div
          role="alert"
          className={`fixed right-4 top-20 z-[100] flex max-w-md items-center gap-3 rounded-xl border p-4 shadow-lg ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span className="text-lg font-bold">
            {feedback.type === 'success' ? '✓' : '✕'}
          </span>

          <p className="text-sm font-medium">{feedback.message}</p>

          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-auto font-bold"
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <ShieldAlert className="h-4 w-4" />
          Administration
        </p>

        <nav
          className="flex gap-1 overflow-x-auto lg:flex-col"
          aria-label="Administration"
        >
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-brand-700 text-white shadow-soft'
                    : 'text-ink-muted hover:bg-brand-50'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}

/* =========================================================
   SEARCH
========================================================= */

const Search = ({ placeholder, onSearch }) => {
  const [v, setV] = useState('');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(v);
      }}
      className="mb-3 flex gap-2"
    >
      <input
        className="input"
        value={v}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setV(e.target.value)}
      />

      <Button type="submit">Chercher</Button>
    </form>
  );
};

/* =========================================================
   ADMIN HOME
========================================================= */

export function AdminHome() {
  const stats = useFetch(async () => (await api.get('/admin/stats')).data);
  const policy = useFetch(async () => (await api.get('/admin/settings')).data);

  const [error, setError] = useState(null);

  return (
    <>
      <PageTitle title="Tableau de bord" />

      <Async state={stats}>
        {(s) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Stat icon={Users} label="Utilisateurs" value={s.users} />
              <Stat icon={Users} label="Vendeurs actifs" value={s.active_sellers} />
              <Stat
                icon={ListChecks}
                label="Abonnements actifs"
                value={s.active_subscriptions}
              />
              <Stat
                icon={Package}
                label="Annonces actives"
                value={s.active_products}
              />
              <Stat
                icon={ShieldAlert}
                label="Signalements ouverts"
                value={s.open_reports}
              />
              <Stat
                icon={CreditCard}
                label="Paiements en attente"
                value={s.pending_payments}
              />
            </div>

            <h2 className="mb-2 mt-6 font-semibold">
              Revenus enregistrés
            </h2>

            {s.revenue.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Aucun paiement confirmé.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {s.revenue.map((r) => (
                  <Card key={r.currency + r.is_demo} className="!p-4">
                    <p className="text-lg font-bold">
                      {formatPrice(r.total, r.currency)}
                    </p>

                    {r.is_demo ? (
                      <Badge tone="amber">Démonstration (fictif)</Badge>
                    ) : (
                      <Badge tone="green">Réel</Badge>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </Async>

      <h2 className="mb-2 mt-6 font-semibold">
        Politique à l'expiration d'un abonnement
      </h2>

      {error && <ErrorBox message={error} />}

      <Async state={policy}>
        {(p) => (
          <Card className="!p-4">
            <p className="mb-3 text-sm text-ink-muted">
              Les annonces ne sont jamais supprimées. « Suspendre » les masque
              jusqu'au renouvellement ; « Conserver » les laisse visibles.
            </p>

            <Chips
              options={[
                { label: 'Suspendre', value: 'suspend' },
                { label: 'Conserver', value: 'keep' },
              ]}
              value={p.expired_listings_policy}
              onChange={(v) =>
                v &&
                run(
                  () =>
                    api.put('/admin/settings', {
                      expired_listings_policy: v,
                    }),
                  policy.reload,
                  setError,
                  'Politique mise à jour avec succès.'
                )
              }
            />
          </Card>
        )}
      </Async>
    </>
  );
}

/* =========================================================
   ADMIN USERS
========================================================= */

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [error, setError] = useState(null);

  const state = useFetch(
    async () =>
      (
        await api.get('/admin/users', {
          params: { q: q || undefined, page_size: 50 },
        })
      ).data,
    [q]
  );

  return (
    <>
      <PageTitle title="Utilisateurs" />

      <Search placeholder="Nom ou e-mail" onSearch={setQ} />

      {error && <ErrorBox message={error} />}

      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty title="Aucun utilisateur" />
          ) : (
            <div className="space-y-2">
              {pg.items.map((u) => (
                <Card key={u.id} className="!p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {u.name}{' '}
                        <Badge tone={u.is_active ? 'brand' : 'red'}>
                          {u.role === 'admin'
                            ? 'Admin'
                            : u.is_active
                              ? 'Actif'
                              : 'Suspendu'}
                        </Badge>
                      </p>

                      <p className="text-sm text-ink-muted">
                        {u.email} · inscrit le {formatDate(u.created_at)}
                      </p>
                    </div>

                    {u.role !== 'admin' &&
                      (u.is_active ? (
                        <Button
                          variant="danger"
                          onClick={() =>
                            run(
                              () => api.post(`/admin/users/${u.id}/suspend`),
                              state.reload,
                              setError,
                              'Utilisateur suspendu avec succès.'
                            )
                          }
                        >
                          Suspendre
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          onClick={() =>
                            run(
                              () => api.post(`/admin/users/${u.id}/reactivate`),
                              state.reload,
                              setError,
                              'Utilisateur réactivé avec succès.'
                            )
                          }
                        >
                          Réactiver
                        </Button>
                      ))}
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </Async>
    </>
  );
}

/* =========================================================
   PLAN EDITOR
========================================================= */

function PlanEditor({ plan, onSaved }) {
  const [v, setV] = useState({
    price: String(Number(plan.price)),
    duration_days: String(plan.duration_days),
    max_active_listings: String(plan.max_active_listings),
    max_featured: String(plan.max_featured),
  });

  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);

  const inp = (k, label) => (
    <label className="text-xs text-ink-muted">
      {label}

      <input
        className="input mt-1"
        inputMode="numeric"
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </label>
  );

  const save = () =>
    run(
      () =>
        api.patch(`/admin/plans/${plan.id}`, {
          price: v.price,
          duration_days: Number(v.duration_days),
          max_active_listings: Number(v.max_active_listings),
          max_featured: Number(v.max_featured),
          is_demo_price: false,
        }),
      () => {
        setOk(true);
        onSaved();
      },
      setError,
      'Offre modifiée avec succès.'
    );

  return (
    <Card className="!p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-bold">
          {plan.name}{' '}
          <span className="font-normal text-ink-muted">
            ({plan.code})
          </span>
        </p>

        <Badge tone={plan.is_active ? 'green' : 'gray'}>
          {plan.is_active ? 'Active' : 'Désactivée'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {inp('price', `Prix (${plan.currency})`)}
        {inp('duration_days', 'Durée (jours)')}
        {inp('max_active_listings', 'Annonces max')}
        {inp('max_featured', 'Mises en avant')}
      </div>

      {error && <ErrorBox message={error} />}

      {ok && (
        <div className="mt-2">
          <Notice tone="green">Offre mise à jour.</Notice>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button onClick={save}>Enregistrer</Button>

        <Button
          variant="outline"
          onClick={() =>
            run(
              () =>
                api.patch(`/admin/plans/${plan.id}`, {
                  is_active: !plan.is_active,
                }),
              onSaved,
              setError,
              plan.is_active
                ? 'Offre désactivée avec succès.'
                : 'Offre activée avec succès.'
            )
          }
        >
          {plan.is_active ? 'Désactiver' : 'Activer'}
        </Button>
      </div>
    </Card>
  );
}

/* =========================================================
   ADMIN PLANS
========================================================= */

export function AdminPlans() {
  const state = useFetch(async () => (await api.get('/admin/plans')).data);

  return (
    <>
      <PageTitle
        title="Offres d'abonnement"
        subtitle="Prix, durées et limites sont modifiables ici sans toucher au code."
      />

      <Async state={state}>
        {(list) => (
          <div className="space-y-3">
            {list.map((p) => (
              <PlanEditor
                key={`${p.id}-${p.price}-${p.duration_days}`}
                plan={p}
                onSaved={state.reload}
              />
            ))}
          </div>
        )}
      </Async>
    </>
  );
}

/* =========================================================
   ADMIN CATEGORIES
========================================================= */

export function AdminCategories() {
  const state = useFetch(async () => (await api.get('/admin/categories')).data);

  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  return (
    <>
      <PageTitle title="Catégories" />

      <form
        onSubmit={(e) => {
          e.preventDefault();

          run(
            () => api.post('/admin/categories', { name: name.trim() }),
            () => {
              setName('');
              state.reload();
            },
            setError,
            'Catégorie ajoutée avec succès.'
          );
        }}
        className="mb-3 flex gap-2"
      >
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nouvelle catégorie"
          aria-label="Nouvelle catégorie"
        />

        <Button type="submit" disabled={name.trim().length < 2}>
          Ajouter
        </Button>
      </form>

      {error && <ErrorBox message={error} />}

      <Async state={state}>
        {(list) => (
          <div className="space-y-2">
            {list.map((c) => (
              <Card key={c.id} className="!p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">
                    {c.name}{' '}
                    {!c.is_active && <Badge tone="gray">Désactivée</Badge>}
                  </p>

                  <Button
                    variant="outline"
                    onClick={() =>
                      run(
                        () =>
                          api.put(`/admin/categories/${c.id}`, {
                            name: c.name,
                            icon: c.icon,
                            sort_order: c.sort_order,
                            is_active: !c.is_active,
                          }),
                        state.reload,
                        setError,
                        c.is_active
                          ? 'Catégorie désactivée avec succès.'
                          : 'Catégorie activée avec succès.'
                      )
                    }
                  >
                    {c.is_active ? 'Désactiver' : 'Activer'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Async>
    </>
  );
}

/* =========================================================
   ADMIN PRODUCTS
========================================================= */

export function AdminProducts() {
  const [tab, setTab] = useState('reports');
  const [modal, setModal] = useState(null);
  const [error, setError] = useState(null);

  const reports = useFetch(
    async () =>
      (
        await api.get('/admin/reports', {
          params: { status: 'open' },
        })
      ).data
  );

  const products = useFetch(
    async () =>
      (
        await api.get('/admin/products', {
          params: { page_size: 50 },
        })
      ).data
  );

  const reload = () => {
    reports.reload();
    products.reload();
  };

  return (
    <>
      <PageTitle title="Modération" />

      <div className="mb-3">
        <Chips
          options={[
            { label: 'Signalements ouverts', value: 'reports' },
            { label: 'Toutes les annonces', value: 'all' },
          ]}
          value={tab}
          onChange={(v) => setTab(v ?? 'reports')}
        />
      </div>

      {error && <ErrorBox message={error} />}

      {tab === 'reports' ? (
        <Async state={reports}>
          {(pg) =>
            pg.items.length === 0 ? (
              <Empty title="Aucun signalement ouvert" />
            ) : (
              <div className="space-y-2">
                {pg.items.map((r) => (
                  <Card key={r.id} className="!p-4">
                    <p className="font-semibold">{r.product_title}</p>

                    <p className="text-sm text-ink-muted">
                      Motif : {r.reason}
                      {r.details ? ` — ${r.details}` : ''}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        onClick={() =>
                          run(
                            () =>
                              api.post(`/admin/reports/${r.id}/handle`, {
                                status: 'resolved',
                                disable_product: true,
                              }),
                            reload,
                            setError,
                            'Annonce désactivée avec succès.'
                          )
                        }
                      >
                        Désactiver l'annonce
                      </Button>

                      <Button
                        variant="outline"
                        onClick={() =>
                          run(
                            () =>
                              api.post(`/admin/reports/${r.id}/handle`, {
                                status: 'dismissed',
                              }),
                            reload,
                            setError,
                            'Signalement rejeté avec succès.'
                          )
                        }
                      >
                        Rejeter
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )
          }
        </Async>
      ) : (
        <Async state={products}>
          {(pg) => (
            <div className="space-y-2">
              {pg.items.map((p) => (
                <Card key={p.id} className="!p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{p.title}</p>

                      <p className="text-sm text-ink-muted">
                        {p.seller.name} · {formatPrice(p.price, p.currency)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge status={p.status} />

                      {p.status === 'moderated' ? (
                        <Button
                          variant="outline"
                          onClick={() =>
                            run(
                              () =>
                                api.post(`/admin/products/${p.id}/moderate`, {
                                  action: 'restore',
                                  reason: 'Rétablie après revue',
                                }),
                              reload,
                              setError,
                              'Annonce rétablie avec succès.'
                            )
                          }
                        >
                          Rétablir
                        </Button>
                      ) : (
                        <Button
                          variant="danger"
                          onClick={() => setModal(p.id)}
                        >
                          Désactiver
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Async>
      )}

      <ReasonModal
        open={!!modal}
        title="Motif de la désactivation"
        onCancel={() => setModal(null)}
        onSubmit={(reason) => {
          const id = modal;
          setModal(null);

          run(
            () =>
              api.post(`/admin/products/${id}/moderate`, {
                action: 'disable',
                reason,
              }),
            reload,
            setError,
            'Annonce désactivée avec succès.'
          );
        }}
      />
    </>
  );
}

/* =========================================================
   ADMIN PAYMENTS
========================================================= */

export function AdminPayments() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(null);
  const [manualStatus, setManualStatus] = useState('pending');

  const [modal, setModal] = useState(null);
  const [proofModal, setProofModal] = useState(null);

  const [error, setError] = useState(null);
  const [proofError, setProofError] = useState(null);
  const [proofUrl, setProofUrl] = useState(null);
  const [proofLoading, setProofLoading] = useState(false);

  const state = useFetch(
    async () =>
      (
        await api.get('/admin/payments', {
          params: {
            q: q || undefined,
            status: status || undefined,
            page_size: 50,
          },
        })
      ).data,
    [q, status]
  );

  const manualState = useFetch(
    async () =>
      (
        await api.get('/admin/payment-submissions', {
          params: {
            status: manualStatus || undefined,
          },
        })
      ).data,
    [manualStatus]
  );

  const reloadAll = () => {
    state.reload();
    manualState.reload();
  };

  /* Charger le justificatif privé */

  useEffect(() => {
    if (!proofModal) {
      setProofUrl(null);
      setProofError(null);
      return undefined;
    }

    let active = true;
    let objectUrl = null;

    const loadProof = async () => {
      setProofLoading(true);
      setProofError(null);

      try {
        const response = await api.get(
          `/admin/payment-submissions/${proofModal.submission_id}/proof`,
          { responseType: 'blob' }
        );

        if (!active) return;

        objectUrl = URL.createObjectURL(response.data);
        setProofUrl(objectUrl);
      } catch (e) {
        if (active) {
          const message = errorMessage(e);
          setProofError(message);
          notifyAdmin('error', message);
        }
      } finally {
        if (active) {
          setProofLoading(false);
        }
      }
    };

    loadProof();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [proofModal]);

  /* Approuver un paiement manuel */

  const approveSubmission = async (submission) => {
    const confirmed = window.confirm(
      `Confirmer l'approbation du paiement #${submission.payment_id} ?\n\nVérifiez d'abord que l'argent est réellement reçu sur le compte mobile money.`
    );

    if (!confirmed) return;

    await run(
      () =>
        api.post(
          `/admin/payment-submissions/${submission.submission_id}/approve`
        ),
      reloadAll,
      setError,
      'Paiement approuvé. Abonnement activé avec succès.'
    );
  };

  /* Refuser un paiement manuel */

  const rejectSubmission = (submission) => {
    setModal({
      type: 'reject_submission',
      submission,
    });
  };

  const submitRejection = (reason) => {
    const submission = modal?.submission;

    if (!submission) return;

    setModal(null);

    run(
      () =>
        api.post(
          `/admin/payment-submissions/${submission.submission_id}/reject`,
          { reason }
        ),
      reloadAll,
      setError,
      'Justificatif refusé. Le vendeur pourra soumettre un nouveau justificatif.'
    );
  };

  return (
    <>
      <PageTitle
        title="Gestion des paiements"
        subtitle="Suivi des paiements et vérification des justificatifs de paiement."
      />

      {/* PAIEMENTS MANUELS */}

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">
              Vérification des paiements manuels
            </h2>

            <p className="text-sm text-ink-muted">
              Consultez les justificatifs et vérifiez les transactions reçues.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={() => manualState.reload()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        </div>

        <div className="mb-3">
          <Chips
            options={[
              { label: 'En attente', value: 'pending' },
              { label: 'Approuvés', value: 'approved' },
              { label: 'Refusés', value: 'rejected' },
            ]}
            value={manualStatus}
            onChange={(v) => setManualStatus(v ?? 'pending')}
          />
        </div>

        {error && <ErrorBox message={error} />}

        <Async state={manualState}>
          {(pg) =>
            !pg.items || pg.items.length === 0 ? (
              <Empty title="Aucun justificatif trouvé" />
            ) : (
              <div className="space-y-3">
                {pg.items.map((s) => (
                  <Card key={s.submission_id} className="!p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold">
                          Paiement #{s.payment_id}
                        </p>

                        <p className="mt-1 text-sm text-ink-muted">
                          {s.user_name} · {s.user_email}
                        </p>

                        <p className="mt-1 text-sm">
                          Offre : <strong>{s.plan_name}</strong>
                        </p>

                        <p className="mt-1 text-sm">
                          Montant :{' '}
                          <strong>
                            {formatPrice(s.amount, s.currency)}
                          </strong>
                        </p>

                        <p className="mt-1 text-sm">
                          Moyen :{' '}
                          <strong>{s.provider}</strong>
                        </p>

                        <p className="mt-1 break-all text-sm">
                          Référence transaction :{' '}
                          <strong>{s.transaction_reference}</strong>
                        </p>

                        <p className="mt-1 text-xs text-ink-muted">
                          Envoyé le : {formatDateTime(s.submitted_at)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={
                            s.submission_status === 'approved'
                              ? 'green'
                              : s.submission_status === 'rejected'
                                ? 'red'
                                : 'amber'
                          }
                        >
                          {s.submission_status === 'pending'
                            ? 'En attente'
                            : s.submission_status === 'approved'
                              ? 'Approuvé'
                              : 'Refusé'}
                        </Badge>

                        <Button
                          variant="outline"
                          onClick={() => setProofModal(s)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Voir le justificatif
                        </Button>
                      </div>
                    </div>

                    {s.rejection_reason && (
                      <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        Motif du refus : {s.rejection_reason}
                      </div>
                    )}

                    {s.submission_status === 'pending' && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                        <Button
                          onClick={() => approveSubmission(s)}
                        >
                          <CheckCircle className="mr-2 h-4 w-4" />
                          Approuver le paiement
                        </Button>

                        <Button
                          variant="danger"
                          onClick={() => rejectSubmission(s)}
                        >
                          <XCircle className="mr-2 h-4 w-4" />
                          Refuser
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )
          }
        </Async>
      </section>

      {/* HISTORIQUE DES PAIEMENTS */}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">
              Historique des paiements
            </h2>

            <p className="text-sm text-ink-muted">
              Tous les paiements enregistrés sur la plateforme.
            </p>
          </div>

          <Button variant="outline" onClick={() => state.reload()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        </div>

        <Search
          placeholder="N°, e-mail, référence, reçu"
          onSearch={setQ}
        />

        <div className="mb-3">
          <Chips
            options={[
              { label: 'Tous', value: null },
              { label: 'En attente', value: 'pending' },
              { label: 'Confirmés', value: 'confirmed' },
              { label: 'Échoués', value: 'failed' },
              { label: 'Annulés', value: 'cancelled' },
              { label: 'Remboursés', value: 'refunded' },
            ]}
            value={status}
            onChange={setStatus}
          />
        </div>

        <div className="mb-3">
          <Notice>
            Les paiements manuels sont confirmés uniquement après vérification
            effective de la réception des fonds. Les paiements automatiques
            sont confirmés par leur prestataire.
          </Notice>
        </div>

        <Async state={state}>
          {(pg) =>
            pg.items.length === 0 ? (
              <Empty title="Aucun paiement" />
            ) : (
              <div className="space-y-2">
                {pg.items.map((p) => (
                  <Card key={p.id} className="!p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          #{p.id} · {formatPrice(p.amount, p.currency)}
                        </p>

                        <p className="text-sm text-ink-muted">
                          {p.provider}
                          {p.is_demo ? ' (démo)' : ''} · utilisateur{' '}
                          {p.user_id} · {formatDate(p.created_at)}
                        </p>

                        {p.receipt_number && (
                          <p className="mt-1 text-xs text-ink-muted">
                            Reçu : {p.receipt_number}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusBadge status={p.status} />

                        {p.status === 'pending' && (
                          <Button
                            variant="outline"
                            onClick={() =>
                              setModal({
                                type: 'payment_status',
                                id: p.id,
                                status: 'cancelled',
                              })
                            }
                          >
                            Annuler
                          </Button>
                        )}

                        {p.status === 'confirmed' && (
                          <Button
                            variant="outline"
                            onClick={() =>
                              setModal({
                                type: 'payment_status',
                                id: p.id,
                                status: 'refunded',
                              })
                            }
                          >
                            Marquer remboursé
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )
          }
        </Async>
      </section>

      {/* MODAL APERÇU JUSTIFICATIF */}

      {proofModal && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3"
          onClick={() => setProofModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold">
                  Justificatif de paiement
                </h3>

                <p className="text-sm text-ink-muted">
                  Paiement #{proofModal.payment_id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setProofModal(null)}
                className="rounded-lg px-3 py-2 text-xl hover:bg-gray-100"
                aria-label="Fermer"
              >
                ×
              </button>
            </div>

            {proofLoading && (
              <p className="py-10 text-center text-sm text-ink-muted">
                Chargement du justificatif...
              </p>
            )}

            {proofError && (
              <ErrorBox message={proofError} />
            )}

            {proofUrl && (
              <img
                src={proofUrl}
                alt="Justificatif de paiement"
                className="mx-auto max-h-[65vh] w-auto rounded-lg object-contain"
              />
            )}

            <div className="mt-4 flex justify-end">
              <Button
                variant="outline"
                onClick={() => setProofModal(null)}
              >
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL MOTIF REFUS OU ACTION PAIEMENT */}

      <ReasonModal
        open={!!modal}
        title={
          modal?.type === 'reject_submission'
            ? 'Motif du refus du justificatif'
            : 'Motif (journalisé)'
        }
        onCancel={() => setModal(null)}
        onSubmit={(reason) => {
          if (modal?.type === 'reject_submission') {
            submitRejection(reason);
            return;
          }

          const current = modal;
          setModal(null);

          run(
            () =>
              api.post(`/admin/payments/${current.id}/status`, {
                status: current.status,
                reason,
              }),
            reloadAll,
            setError,
            current.status === 'cancelled'
              ? 'Paiement annulé avec succès.'
              : 'Remboursement enregistré avec succès.'
          );
        }}
      />
    </>
  );
}

/* =========================================================
   ADMIN AUDIT
========================================================= */

export function AdminAudit() {
  const state = useFetch(async () => (await api.get('/admin/audit-logs')).data);

  return (
    <>
      <PageTitle title="Journal d'audit" />

      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty title="Journal vide" />
          ) : (
            <div className="space-y-2">
              {pg.items.map((a) => (
                <Card key={a.id} className="!p-4">
                  <p className="font-semibold">{a.action}</p>

                  <p className="text-sm text-ink-muted">
                    {a.entity} {a.entity_id ?? ''} · acteur{' '}
                    {a.actor_id ?? 'système'} · {formatDateTime(a.created_at)}
                  </p>

                  {a.details?.reason && (
                    <p className="mt-1 text-sm">
                      Motif : {a.details.reason}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )
        }
      </Async>
    </>
  );
}