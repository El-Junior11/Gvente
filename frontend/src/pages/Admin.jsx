import SiteSettings from './SiteSettings.jsx';
import PaymentReceivers from './PaymentReceivers.jsx';
import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  CreditCard, FileText, LayoutDashboard, ListChecks, Package, ShieldAlert,
  Tags, Users, Eye, CheckCircle, XCircle, RefreshCw,
} from 'lucide-react';

import { api, errorMessage } from '../lib/api.js';
import { formatDate, formatDateTime, formatPrice } from '../lib/format.js';
import {
  Async, Badge, Button, Card, Chips, Empty, ErrorBox, Notice, PageTitle,
  ReasonModal, Stat, StatusBadge, useFetch,
} from '../components/ui.jsx';

export { AdminPlans } from './AdminPlans.jsx';

const LINKS = [
  ['/admin', 'Tableau de bord', LayoutDashboard, true],
  ['/admin/utilisateurs', 'Utilisateurs', Users],
  ['/admin/offres', 'Offres', ListChecks],
  ['/admin/categories', 'Catégories', Tags],
  ['/admin/annonces', 'Modération', Package],
  ['/admin/paiements', 'Paiements', CreditCard],
  ['/admin/audit', "Journal d'audit", FileText],
];

/* Mise en page commune : empilée sur mobile, en ligne à partir de sm */
const ROW = 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between';
const ACTIONS = 'grid w-full shrink-0 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center';
const MUTED = 'break-words text-sm text-ink-muted';

/* ================= NOTIFICATIONS ================= */

const notifyAdmin = (type, message) =>
  window.dispatchEvent(new CustomEvent('admin-action-feedback', { detail: { type, message } }));

const run = async (fn, done, setError, successMessage = 'Action effectuée avec succès.') => {
  setError?.(null);
  try {
    await fn();
    if (done) await done();
    notifyAdmin('success', successMessage);
  } catch (e) {
    const message = errorMessage(e);
    setError?.(message);
    notifyAdmin('error', message);
  }
};

/* ================= LAYOUT ================= */

export function AdminLayout() {
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let timer;
    const handle = (event) => {
      setFeedback(event.detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setFeedback(null), 4500);
    };
    window.addEventListener('admin-action-feedback', handle);
    return () => {
      window.removeEventListener('admin-action-feedback', handle);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="container-page grid grid-cols-1 gap-4 py-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      {feedback && (
        <div
          role="alert"
          className={`fixed inset-x-3 top-20 z-[120] flex items-center gap-3 rounded-xl border p-4 shadow-lg sm:left-auto sm:right-4 sm:max-w-md ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span className="text-lg font-bold">{feedback.type === 'success' ? '✓' : '✕'}</span>
          <p className="min-w-0 break-words text-sm font-medium">{feedback.message}</p>
          <button type="button" onClick={() => setFeedback(null)} className="ml-auto p-2 font-bold" aria-label="Fermer">×</button>
        </div>
      )}

      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-muted">
          <ShieldAlert className="h-4 w-4" /> Administration
        </p>
        <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0" aria-label="Administration">
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  isActive ? 'bg-brand-700 text-white shadow-soft' : 'text-ink-muted hover:bg-brand-50'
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

/* ================= RECHERCHE ================= */

const Search = ({ placeholder, onSearch }) => {
  const [v, setV] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSearch(v); }} className="mb-3 flex flex-col gap-2 sm:flex-row">
      <input className="input min-w-0 flex-1" value={v} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setV(e.target.value)} />
      <Button type="submit">Chercher</Button>
    </form>
  );
};

/* ================= TABLEAU DE BORD ================= */

export function AdminHome() {
  const stats = useFetch(async () => (await api.get('/admin/stats')).data);
  const policy = useFetch(async () => (await api.get('/admin/settings')).data);
  const [error, setError] = useState(null);

  return (
    <>
      <PageTitle title="Tableau de bord" />

      <SiteSettings />

      <Async state={stats}>
        {(s) => (
          <>
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-3">
              <Stat icon={Users} label="Utilisateurs" value={s.users} />
              <Stat icon={Users} label="Vendeurs actifs" value={s.active_sellers} />
              <Stat icon={ListChecks} label="Abonnements actifs" value={s.active_subscriptions} />
              <Stat icon={Package} label="Annonces actives" value={s.active_products} />
              <Stat icon={ShieldAlert} label="Signalements ouverts" value={s.open_reports} />
              <Stat icon={CreditCard} label="Paiements en attente" value={s.pending_payments} />
            </div>

            <h2 className="mb-2 mt-6 font-semibold">Revenus enregistrés</h2>
            {s.revenue.length === 0 ? (
              <p className={MUTED}>Aucun paiement confirmé.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {s.revenue.map((r) => (
                  <Card key={`${r.currency}-${r.is_demo}`} className="!p-4">
                    <p className="break-words text-lg font-bold">{formatPrice(r.total, r.currency)}</p>
                    <Badge tone={r.is_demo ? 'amber' : 'green'}>{r.is_demo ? 'Démonstration (fictif)' : 'Réel'}</Badge>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </Async>

      <h2 className="mb-2 mt-6 font-semibold">Politique à l'expiration d'un abonnement</h2>
      {error && <ErrorBox message={error} />}

      <Async state={policy}>
        {(p) => (
          <Card className="!p-4">
            <p className="mb-3 text-sm text-ink-muted">
              Les annonces ne sont jamais supprimées. « Suspendre » les masque jusqu'au renouvellement ; « Conserver » les laisse visibles.
            </p>
            <Chips
              options={[{ label: 'Suspendre', value: 'suspend' }, { label: 'Conserver', value: 'keep' }]}
              value={p.expired_listings_policy}
              onChange={(v) => v && run(
                () => api.put('/admin/settings', { expired_listings_policy: v }),
                policy.reload, setError, 'Politique mise à jour avec succès.'
              )}
            />
          </Card>
        )}
      </Async>
    </>
  );
}

/* ================= UTILISATEURS ================= */

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [error, setError] = useState(null);
  const state = useFetch(
    async () => (await api.get('/admin/users', { params: { q: q || undefined, page_size: 50 } })).data,
    [q]
  );

  const act = (u, action, message) =>
    run(() => api.post(`/admin/users/${u.id}/${action}`), state.reload, setError, message);

  return (
    <>
      <PageTitle title="Utilisateurs" />
      <Search placeholder="Nom ou e-mail" onSearch={setQ} />
      {error && <ErrorBox message={error} />}

      <Async state={state}>
        {(pg) => pg.items.length === 0 ? <Empty title="Aucun utilisateur" /> : (
          <div className="space-y-2">
            {pg.items.map((u) => (
              <Card key={u.id} className="!p-4">
                <div className={ROW}>
                  <div className="min-w-0">
                    <p className="break-words font-semibold">
                      {u.name}{' '}
                      <Badge tone={u.is_active ? 'brand' : 'red'}>
                        {u.role === 'admin' ? 'Admin' : u.is_active ? 'Actif' : 'Suspendu'}
                      </Badge>
                    </p>
                    <p className={MUTED}>{u.email} · inscrit le {formatDate(u.created_at)}</p>
                  </div>
                  {u.role !== 'admin' && (
                    <div className={ACTIONS}>
                      {u.is_active ? (
                        <Button variant="danger" onClick={() => act(u, 'suspend', 'Utilisateur suspendu avec succès.')}>Suspendre</Button>
                      ) : (
                        <Button variant="outline" onClick={() => act(u, 'reactivate', 'Utilisateur réactivé avec succès.')}>Réactiver</Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Async>
    </>
  );
}

/* ================= CATÉGORIES ================= */

export function AdminCategories() {
  const state = useFetch(async () => (await api.get('/admin/categories')).data);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const reset = () => {
    setName('');
    setEditing(null);
    setError(null);
  };

  const save = (e) => {
    e.preventDefault();
    const value = name.trim();
    if (value.length < 2) return;

    if (editing) {
      run(
        () => api.put(`/admin/categories/${editing.id}`, {
          name: value,
          icon: editing.icon,
          sort_order: editing.sort_order,
          is_active: editing.is_active,
        }),
        () => { reset(); state.reload(); },
        setError,
        'Catégorie modifiée avec succès.'
      );
    } else {
      run(
        () => api.post('/admin/categories', { name: value }),
        () => { reset(); state.reload(); },
        setError,
        'Catégorie ajoutée avec succès.'
      );
    }
  };

  const edit = (c) => {
    setEditing(c);
    setName(c.name);
    setError(null);
  };

  const toggle = (c) =>
    run(
      () => api.put(`/admin/categories/${c.id}`, {
        name: c.name,
        icon: c.icon,
        sort_order: c.sort_order,
        is_active: !c.is_active,
      }),
      state.reload,
      setError,
      c.is_active ? 'Catégorie désactivée avec succès.' : 'Catégorie activée avec succès.'
    );

  const remove = (c) => {
    if (!window.confirm(`Voulez-vous vraiment supprimer la catégorie « ${c.name} » ?`)) return;
    run(
      () => api.delete(`/admin/categories/${c.id}`),
      state.reload,
      setError,
      'Catégorie supprimée avec succès.'
    );
  };

  return (
    <>
      <PageTitle title="Catégories" />

      <form onSubmit={save} className="mb-3 flex flex-col gap-2 sm:flex-row">
        <input
          className="input min-w-0 flex-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={editing ? 'Modifier le nom de la catégorie' : 'Nouvelle catégorie'}
          aria-label="Nom de la catégorie"
        />
        <Button type="submit" disabled={name.trim().length < 2}>
          {editing ? 'Enregistrer' : 'Ajouter'}
        </Button>
        {editing && (
          <Button type="button" variant="outline" onClick={reset}>
            Annuler
          </Button>
        )}
      </form>

      {error && <ErrorBox message={error} />}

      <Async state={state}>
        {(list) => (
          <div className="grid gap-2 xl:grid-cols-2">
            {list.map((c) => (
              <Card key={c.id} className="!p-4">
                <div className={ROW}>
                  <p className="min-w-0 break-words font-semibold">
                    {c.name} {!c.is_active && <Badge tone="gray">Désactivée</Badge>}
                  </p>
                  <div className={ACTIONS}>
                    <Button variant="outline" onClick={() => edit(c)}>
                      Modifier
                    </Button>
                    <Button variant="outline" onClick={() => toggle(c)}>
                      {c.is_active ? 'Désactiver' : 'Activer'}
                    </Button>
                    <Button variant="outline" onClick={() => remove(c)}>
                      Supprimer
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Async>
    </>
  );
}

/* ================= MODÉRATION ================= */

export function AdminProducts() {
  const [tab, setTab] = useState('reports');
  const [modal, setModal] = useState(null);
  const [error, setError] = useState(null);

  const reports = useFetch(async () => (await api.get('/admin/reports', { params: { status: 'open' } })).data);
  const products = useFetch(async () => (await api.get('/admin/products', { params: { page_size: 50 } })).data);
  const reload = () => { reports.reload(); products.reload(); };

  const handle = (id, body, message) =>
    run(() => api.post(`/admin/reports/${id}/handle`, body), reload, setError, message);
  const moderate = (id, action, reason, message) =>
    run(() => api.post(`/admin/products/${id}/moderate`, { action, reason }), reload, setError, message);

  return (
    <>
      <PageTitle title="Modération" />
      <div className="mb-3">
        <Chips
          options={[{ label: 'Signalements ouverts', value: 'reports' }, { label: 'Toutes les annonces', value: 'all' }]}
          value={tab}
          onChange={(v) => setTab(v ?? 'reports')}
        />
      </div>
      {error && <ErrorBox message={error} />}

      {tab === 'reports' ? (
        <Async state={reports}>
          {(pg) => pg.items.length === 0 ? <Empty title="Aucun signalement ouvert" /> : (
            <div className="space-y-2">
              {pg.items.map((r) => (
                <Card key={r.id} className="!p-4">
                  <p className="break-words font-semibold">{r.product_title}</p>
                  <p className={MUTED}>Motif : {r.reason}{r.details ? ` — ${r.details}` : ''}</p>
                  <div className={`mt-3 ${ACTIONS}`}>
                    <Button variant="danger" onClick={() => handle(r.id, { status: 'resolved', disable_product: true }, 'Annonce désactivée avec succès.')}>Désactiver l'annonce</Button>
                    <Button variant="outline" onClick={() => handle(r.id, { status: 'dismissed' }, 'Signalement rejeté avec succès.')}>Rejeter</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Async>
      ) : (
        <Async state={products}>
          {(pg) => pg.items.length === 0 ? <Empty title="Aucune annonce" /> : (
            <div className="space-y-2">
              {pg.items.map((p) => (
                <Card key={p.id} className="!p-4">
                  <div className={ROW}>
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{p.title}</p>
                      <p className={MUTED}>{p.seller?.name} · {formatPrice(p.price, p.currency)}</p>
                    </div>
                    <div className={ACTIONS}>
                      <StatusBadge status={p.status} />
                      {p.status === 'moderated' ? (
                        <Button variant="outline" onClick={() => moderate(p.id, 'restore', 'Rétablie après revue', 'Annonce rétablie avec succès.')}>Rétablir</Button>
                      ) : (
                        <Button variant="danger" onClick={() => setModal(p.id)}>Désactiver</Button>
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
          moderate(id, 'disable', reason, 'Annonce désactivée avec succès.');
        }}
      />
    </>
  );
}

/* ================= PAIEMENTS ================= */

const PROOF_STATUS = {
  pending: ['amber', 'En attente'],
  approved: ['green', 'Approuvé'],
  rejected: ['red', 'Refusé'],
};

const SectionHead = ({ title, text, onRefresh }) => (
  <div className={`mb-3 ${ROW}`}>
    <div className="min-w-0">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className={MUTED}>{text}</p>
    </div>
    <div className={ACTIONS}>
      <Button variant="outline" onClick={onRefresh}>
        <RefreshCw className="mr-2 inline h-4 w-4" />Actualiser
      </Button>
    </div>
  </div>
);

/* Aperçu du justificatif privé */
function ProofModal({ item, onClose }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    api.get(`/admin/payment-submissions/${item.submission_id}/proof`, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setUrl(objectUrl);
      })
      .catch((e) => {
        if (!active) return;
        setError(errorMessage(e));
        notifyAdmin('error', errorMessage(e));
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item]);

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 sm:items-center sm:p-3" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold">Justificatif de paiement</h3>
            <p className={MUTED}>Paiement #{item.payment_id}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-xl hover:bg-gray-100" aria-label="Fermer">×</button>
        </div>
        {!url && !error && <p className="py-10 text-center text-sm text-ink-muted">Chargement du justificatif...</p>}
        {error && <ErrorBox message={error} />}
        {url && <img src={url} alt="Justificatif de paiement" className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain" />}
      </div>
    </div>
  );
}

export function AdminPayments() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(null);
  const [manualStatus, setManualStatus] = useState('pending');
  const [modal, setModal] = useState(null);
  const [proof, setProof] = useState(null);
  const [error, setError] = useState(null);

  const state = useFetch(
    async () => (await api.get('/admin/payments', {
      params: { q: q || undefined, status: status || undefined, page_size: 50 },
    })).data,
    [q, status]
  );
  const manual = useFetch(
    async () => (await api.get('/admin/payment-submissions', { params: { status: manualStatus || undefined } })).data,
    [manualStatus]
  );
  const reloadAll = () => { state.reload(); manual.reload(); };

  const approve = (s) => {
    const ok = window.confirm(
      `Confirmer l'approbation du paiement #${s.payment_id} ?\n\nVérifiez d'abord que l'argent est réellement reçu sur le compte mobile money.`
    );
    if (!ok) return;
    run(
      () => api.post(`/admin/payment-submissions/${s.submission_id}/approve`),
      reloadAll, setError, 'Paiement approuvé. Abonnement activé avec succès.'
    );
  };

  const submitReason = (reason) => {
    const current = modal;
    setModal(null);

    if (current.type === 'reject') {
      run(
        () => api.post(`/admin/payment-submissions/${current.id}/reject`, { reason }),
        reloadAll, setError, 'Justificatif refusé. Le vendeur pourra en soumettre un nouveau.'
      );
      return;
    }
    run(
      () => api.post(`/admin/payments/${current.id}/status`, { status: current.status, reason }),
      reloadAll, setError,
      current.status === 'cancelled' ? 'Paiement annulé avec succès.' : 'Remboursement enregistré avec succès.'
    );
  };

  return (
    <>
      <PageTitle title="Gestion des paiements" subtitle="Suivi des paiements et vérification des justificatifs de paiement." />

      <PaymentReceivers />

      <section className="mb-8">
        <SectionHead title="Vérification des paiements manuels" text="Consultez les justificatifs et vérifiez les transactions reçues." onRefresh={manual.reload} />
        <div className="mb-3">
          <Chips
            options={Object.entries(PROOF_STATUS).map(([value, [, label]]) => ({ value, label }))}
            value={manualStatus}
            onChange={(v) => setManualStatus(v ?? 'pending')}
          />
        </div>
        {error && <ErrorBox message={error} />}

        <Async state={manual}>
          {(pg) => !pg.items || pg.items.length === 0 ? <Empty title="Aucun justificatif trouvé" /> : (
            <div className="grid gap-3 2xl:grid-cols-2">
              {pg.items.map((s) => {
                const [tone, label] = PROOF_STATUS[s.submission_status] ?? PROOF_STATUS.rejected;
                return (
                  <Card key={s.submission_id} className="!p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">Paiement #{s.payment_id}</p>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                    <div className="mt-2 space-y-1 break-words text-sm">
                      <p className="break-all text-ink-muted">{s.user_name} · {s.user_email}</p>
                      <p>Offre : <strong>{s.plan_name}</strong></p>
                      <p>Montant : <strong>{formatPrice(s.amount, s.currency)}</strong></p>
                      <p>Moyen : <strong>{s.provider}</strong></p>
                      <p className="break-all">Référence transaction : <strong>{s.transaction_reference}</strong></p>
                      <p className="text-xs text-ink-muted">Envoyé le : {formatDateTime(s.submitted_at)}</p>
                    </div>
                    {s.rejection_reason && (
                      <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        Motif du refus : {s.rejection_reason}
                      </div>
                    )}
                    <div className={`mt-3 border-t pt-3 ${ACTIONS} sm:!w-full`}>
                      <Button variant="outline" onClick={() => setProof(s)}>
                        <Eye className="mr-2 inline h-4 w-4" />Voir le justificatif
                      </Button>
                      {s.submission_status === 'pending' && (
                        <>
                          <Button onClick={() => approve(s)}>
                            <CheckCircle className="mr-2 inline h-4 w-4" />Approuver
                          </Button>
                          <Button variant="danger" onClick={() => setModal({ type: 'reject', id: s.submission_id })}>
                            <XCircle className="mr-2 inline h-4 w-4" />Refuser
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Async>
      </section>

      <section>
        <SectionHead title="Historique des paiements" text="Tous les paiements enregistrés sur la plateforme." onRefresh={state.reload} />
        <Search placeholder="N°, e-mail, référence, reçu" onSearch={setQ} />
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
            Les paiements manuels sont confirmés uniquement après vérification effective de la réception des fonds. Les paiements automatiques sont confirmés par leur prestataire.
          </Notice>
        </div>

        <Async state={state}>
          {(pg) => pg.items.length === 0 ? <Empty title="Aucun paiement" /> : (
            <div className="space-y-2">
              {pg.items.map((p) => (
                <Card key={p.id} className="!p-4">
                  <div className={ROW}>
                    <div className="min-w-0">
                      <p className="break-words font-semibold">#{p.id} · {formatPrice(p.amount, p.currency)}</p>
                      <p className={MUTED}>{p.provider}{p.is_demo ? ' (démo)' : ''} · utilisateur {p.user_id} · {formatDate(p.created_at)}</p>
                      {p.receipt_number && <p className="mt-1 break-all text-xs text-ink-muted">Reçu : {p.receipt_number}</p>}
                    </div>
                    <div className={ACTIONS}>
                      <StatusBadge status={p.status} />
                      {p.status === 'pending' && (
                        <Button variant="outline" onClick={() => setModal({ type: 'status', id: p.id, status: 'cancelled' })}>Annuler</Button>
                      )}
                      {p.status === 'confirmed' && (
                        <Button variant="outline" onClick={() => setModal({ type: 'status', id: p.id, status: 'refunded' })}>Marquer remboursé</Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Async>
      </section>

      {proof && <ProofModal item={proof} onClose={() => setProof(null)} />}

      <ReasonModal
        open={!!modal}
        title={modal?.type === 'reject' ? 'Motif du refus du justificatif' : 'Motif (journalisé)'}
        onCancel={() => setModal(null)}
        onSubmit={submitReason}
      />
    </>
  );
}

/* ================= JOURNAL D'AUDIT ================= */

export function AdminAudit() {
  const state = useFetch(async () => (await api.get('/admin/audit-logs')).data);

  return (
    <>
      <PageTitle title="Journal d'audit" />
      <Async state={state}>
        {(pg) => pg.items.length === 0 ? <Empty title="Journal vide" /> : (
          <div className="space-y-2">
            {pg.items.map((a) => (
              <Card key={a.id} className="!p-4">
                <p className="break-all font-semibold">{a.action}</p>
                <p className={MUTED}>
                  {a.entity} {a.entity_id ?? ''} · acteur {a.actor_id ?? 'système'} · {formatDateTime(a.created_at)}
                </p>
                {a.details?.reason && <p className="mt-1 break-words text-sm">Motif : {a.details.reason}</p>}
              </Card>
            ))}
          </div>
        )}
      </Async>
    </>
  );
}