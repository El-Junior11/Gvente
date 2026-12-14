
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle2,
  Clock3,
  FlaskConical,
  X,
  Bell,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  User,
  UserRound,
  Trash2,
  FileText,
  XCircle
} from 'lucide-react';
import { api, errorMessage } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { formatDate, formatPrice } from '../lib/format.js';
import {
  Async,
  Badge,
  Button,
  Empty,
  ErrorBox,
  Modal,
  Notice,
  PageTitle,
  ProductGrid,
  StatusBadge,
  TextField,
  useFetch,
} from '../components/ui.jsx';
// ---------- Favoris / historique ----------
export function FavoritesPage() {
  const state = useFetch(async () => (await api.get('/favorites', { params: { page_size: 50 } })).data);
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle title="Mes favoris" />
      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty
              title="Aucun favori"
              hint="Cliquez sur « Favori » dans une annonce pour la retrouver ici."
            >
              <Link to="/explorer" className="btn btn-primary">
                Explorer
              </Link>
            </Empty>
          ) : (
            <ProductGrid items={pg.items} />
          )
        }
      </Async>
    </div>
  );
}
export function HistoryPage() {
  const state = useFetch(async () => (await api.get('/me/history')).data);
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle title="Consultées récemment" />
      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty title="Aucune consultation" />
          ) : (
            <ProductGrid items={pg.items} />
          )
        }
      </Async>
    </div>
  );
}
// ---------- Notifications ----------
export function NotificationsPage() {
  const state = useFetch(async () => (await api.get('/notifications')).data);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState(null);
  const removeNotification = async (id) => {
    setDeleting(id);
    setError(null);
    try {
      await api.delete(`/notifications/${id}`);
      state.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleting(null);
    }
  };
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle
        title="Notifications"
        icon={<Bell className="h-5 w-5 text-brand-600" />}
      >
        {state.data?.unread > 0 && (
          <Button
            variant="outline"
            onClick={async () => {
              await api.post('/notifications/read-all');
              state.reload();
            }}
          >
            Tout marquer comme lu ({state.data.unread})
          </Button>
        )}
      </PageTitle>
      {error && <ErrorBox message={error} />}
      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty title="Rien pour le moment" />
          ) : (
            <div className="space-y-2">
              {pg.items.map((n) => (
                <div
                  key={n.id}
                  className={`card flex items-start gap-3 !p-4 ${
                    n.is_read ? '' : 'border-brand-500 bg-brand-50/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      if (!n.is_read) {
                        await api.post(`/notifications/${n.id}/read`);
                        state.reload();
                      }
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{n.title}</p>
                        {n.body && (
                          <p className="mt-0.5 text-sm text-ink-muted">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-ink-muted">
                          {formatDate(n.created_at)}
                        </p>
                      </div>
                      {!n.is_read && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeNotification(n.id)}
                    disabled={deleting === n.id}
                    aria-label="Supprimer la notification"
                    title="Supprimer"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting === n.id ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-red-600" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )
        }
      </Async>
    </div>
  );
}
// ---------- Paiement ----------
export function CheckoutPage() {
  const { planId } = useParams();
  const nav = useNavigate();
  const plans = useFetch(async () => (await api.get('/plans')).data);
  const providers = useFetch(async () => (await api.get('/payments/providers')).data);
  const [provider, setProvider] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);
  const [reference, setReference] = useState('');
  const [proof, setProof] = useState(null);
  const [sent, setSent] = useState(false);
  const plan = plans.data?.find((p) => String(p.id) === planId);
  const selected = providers.data?.find((p) => p.name === provider);
  const isManual = session?.mode === 'manual';
  const pay = async () => {
    if (!selected || !plan || busy) return;
    setBusy(true);
    setError(null);
    try {
      const manual = selected.mode === 'manual';
      const endpoint = manual ? '/payments/manual-checkout' : '/payments/checkout';
      const payload = manual ? { plan_id: Number(planId), channel: selected.channel } : { plan_id: Number(planId), provider };
      const { data } = await api.post(endpoint, payload);
      setSession(data);
      if (data.checkout_url && !manual && !data.is_demo) {
        const url = new URL(data.checkout_url);
        if (url.protocol !== 'https:') throw new Error('Adresse de paiement non sécurisée.');
        window.location.assign(url.href);
      }
    } catch (e) {
      setError(e.response ? errorMessage(e) : e.message || 'Impossible de créer le paiement.');
    } finally {
      setBusy(false);
    }
  };
  const submitProof = async (e) => {
    e.preventDefault();
    if (!isManual || !session?.payment?.id || busy) return;
    if (reference.trim().length < 3 || reference.trim().length > 120) return setError('Référence : entre 3 et 120 caractères.');
    if (!proof || !['image/jpeg', 'image/png', 'image/webp'].includes(proof.type)) return setError('Justificatif JPEG, PNG ou WEBP obligatoire.');
    if (proof.size > 5 * 1024 * 1024) return setError('Image trop volumineuse (maximum 5 Mo).');
    setBusy(true);
    setError(null);
    try {
      const data = new FormData();
      data.append('transaction_reference', reference.trim());
      data.append('proof', proof);
      await api.post(`/payments/${session.payment.id}/submit-proof`, data);
      setSent(true);
      setProof(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const simulate = async () => {
    if (!session?.is_demo || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/payments/${session.payment.id}/demo-confirm`);
      nav(`/paiement/resultat/${session.payment.id}`, { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle title="Paiement de l'abonnement" subtitle="Choisissez un moyen de paiement et suivez les étapes de validation." />
      <div className="mx-auto max-w-3xl space-y-4">
        <Async state={plans}>
          {() => !plan ? <ErrorBox message="Offre introuvable." /> : (
            <div className="card flex flex-col gap-3 !p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Votre abonnement</p>
                <h2 className="mt-1 text-lg font-bold">{plan.name}</h2>
                <p className="text-sm text-ink-muted">Durée : {plan.duration_days} jours</p>
                {plan.is_demo_price && <Badge tone="amber">Prix de démonstration</Badge>}
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-ink-muted">Montant total</p>
                <p className="text-2xl font-extrabold text-brand-700">{formatPrice(plan.price, plan.currency)}</p>
              </div>
            </div>
          )}
        </Async>
        {error && <ErrorBox message={error} />}
        {!session ? (
          <div className="card space-y-4 !p-5">
            <div>
              <h2 className="text-lg font-bold">Moyen de paiement</h2>
              <p className="text-sm text-ink-muted">Seules les méthodes actuellement disponibles peuvent être sélectionnées.</p>
            </div>
            <Async state={providers}>
              {(list) => list.length === 0 ? (
                <Empty title="Aucun moyen de paiement configuré" hint="Les méthodes de paiement seront disponibles après configuration par l'administrateur." />
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {list.map((p) => (
                      <button key={p.name} type="button" onClick={() => setProvider(p.name)} aria-pressed={provider === p.name}
                        className={`flex min-h-20 items-center justify-between gap-3 rounded-xl border-2 p-4 text-left transition hover:bg-brand-50 ${provider === p.name ? 'border-brand-600 bg-brand-50' : 'border-brand-100 bg-white'}`}>
                        <span className="min-w-0">
                          <span className="block font-semibold">{p.label}</span>
                          <span className="mt-1 block text-xs text-ink-muted">{p.is_demo ? 'Simulation sans argent réel' : p.mode === 'manual' ? 'Validation après justificatif' : 'Paiement via prestataire'}</span>
                        </span>
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${provider === p.name ? 'border-brand-600' : 'border-slate-300'}`}>
                          {provider === p.name && <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />}
                        </span>
                      </button>
                    ))}
                  </div>
                  <Button className="w-full" loading={busy} disabled={!selected || !plan} onClick={pay}>Continuer</Button>
                </div>
              )}
            </Async>
            <p className="text-xs text-ink-muted">Aucun abonnement n'est activé avant confirmation du paiement.</p>
          </div>
        ) : (
          <div className="card space-y-4 !p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Commande n°{session.payment.id}</h2>
              <StatusBadge status={session.payment.status || 'pending'} />
            </div>
            {session.instructions && <Notice>{session.instructions}</Notice>}
            {isManual && (
              <>
                <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
                  <p className="text-xs text-ink-muted">Numéro destinataire</p>
                  <p className="mt-1 break-all text-xl font-bold text-brand-800">{session.receiver_number}</p>
                  <p className="mt-2 text-sm">Montant : <strong>{formatPrice(session.payment.amount, session.payment.currency)}</strong></p>
                </div>
                {!sent ? (
                  <form onSubmit={submitProof} className="space-y-3">
                    <div>
                      <label htmlFor="transaction-reference" className="mb-1 block text-sm font-semibold">Référence de transaction</label>
                      <input id="transaction-reference" className="input" value={reference} maxLength={120} minLength={3} required
                        onChange={(e) => setReference(e.target.value)} placeholder="Référence reçue après le transfert" />
                    </div>
                    <div>
                      <label htmlFor="payment-proof" className="mb-1 block text-sm font-semibold">Justificatif de paiement</label>
                      <input id="payment-proof" className="input" type="file" accept="image/jpeg,image/png,image/webp" required
                        onChange={(e) => setProof(e.target.files?.[0] || null)} />
                      <p className="mt-1 text-xs text-ink-muted">Capture ou photo du reçu (JPEG, PNG, WEBP). Maximum 5 Mo côté interface ; la limite du serveur peut différer.</p>
                    </div>
                    <Button type="submit" className="w-full" loading={busy} disabled={!proof || reference.trim().length < 3}>Envoyer le justificatif</Button>
                  </form>
                ) : (
                  <Notice tone="green"><CheckCircle2 className="mr-1 inline h-4 w-4" />Justificatif transmis. En attente de vérification par l'administrateur.</Notice>
                )}
              </>
            )}
            {session.is_demo && (
              <>
                <Notice><FlaskConical className="mr-1 inline h-4 w-4" />Mode démonstration : aucun argent réel n'est débité.</Notice>
                <Button className="w-full" loading={busy} onClick={simulate}>Simuler la confirmation du prestataire</Button>
              </>
            )}
            {!isManual && !session.is_demo && <p className="text-sm text-ink-muted">Votre abonnement sera activé après confirmation du prestataire.</p>}
            <Button variant="outline" className="w-full" onClick={() => nav(`/paiement/resultat/${session.payment.id}`, { replace: true })}>Suivre le paiement</Button>
          </div>
        )}
      </div>
    </div>
  );
}
const RESULT = {
  pending: [Clock3, 'text-amber-600', 'Paiement en attente de confirmation', 'Nous attendons la confirmation du prestataire. Cette page se met à jour automatiquement.'],
  confirmed: [CheckCircle2, 'text-emerald-600', 'Paiement confirmé', 'Votre abonnement est actif. Vous pouvez publier vos annonces.'],
  failed: [XCircle, 'text-red-600', 'Paiement échoué', "Aucun abonnement n'a été activé. Vous pouvez réessayer."],
  cancelled: [XCircle, 'text-slate-500', 'Paiement annulé', "Aucun abonnement n'a été activé."],
  refunded: [XCircle, 'text-slate-500', 'Paiement remboursé', "L'abonnement associé a été désactivé."],
};
export function PaymentResultPage() {
  const { id } = useParams();
  const state = useFetch(
    async () => (await api.get(`/payments/${id}`)).data,
    [id]
  );
  const status = state.data?.status;
  const reload = useRef(state.reload);
  reload.current = state.reload;
  useEffect(() => {
    if (status !== 'pending') return undefined;
    const t = setInterval(() => reload.current(), 4000);
    return () => clearInterval(t);
  }, [status]);
  return (
    <div className="container-page py-5 sm:py-6">
      <Async state={state}>
        {(p) => {
          const [Icon, color, title, text] = RESULT[p.status];
          return (
            <div className="card !p-5 text-center">
              <Icon className={`mx-auto h-12 w-12 ${color}`} />
              <h1 className="mt-2 text-xl font-bold">{title}</h1>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <StatusBadge status={p.status} />
                {p.is_demo && (
                  <Badge tone="amber">
                    Paiement de démonstration (fictif)
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-sm text-ink-muted">{text}</p>
              <p className="mt-2 font-semibold">
                {formatPrice(p.amount, p.currency)} · {p.provider}
              </p>
              {p.receipt_number && (
                <p className="text-sm text-ink-muted">
                  Reçu {p.receipt_number}
                </p>
              )}
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {p.status === 'confirmed' && (
                  <Link to="/vendre" className="btn btn-primary">
                    Ouvrir mon espace vendeur
                  </Link>
                )}
                {['failed', 'cancelled'].includes(p.status) && (
                  <Link to="/offres" className="btn btn-primary">
                    Choisir une offre
                  </Link>
                )}
              </div>
            </div>
          );
        }}
      </Async>
    </div>
  );
}
export function PaymentsPage() {
  const state = useFetch(async () => (await api.get('/payments')).data);
  const nav = useNavigate();
  const [receipt, setReceipt] = useState(null);
  const open = async (p) => {
    if (p.status === 'pending') {
      return nav(`/paiement/resultat/${p.id}`);
    }
    try {
      setReceipt(
        (await api.get(`/payments/${p.id}/receipt`)).data
      );
    } catch (e) {
      setReceipt({ error: errorMessage(e) });
    }
    return null;
  };
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle title="Historique des paiements" />
      <Async state={state}>
        {(list) =>
          list.length === 0 ? (
            <Empty title="Aucun paiement">
              <Link to="/offres" className="btn btn-primary">
                Voir les offres
              </Link>
            </Empty>
          ) : (
            <div className="space-y-2">
              {list.map((p) => (
                <button
                  key={p.id}
                  onClick={() => open(p)}
                  className="card flex w-full items-center justify-between !p-4 text-left transition hover:shadow-lift"
                >
                  <div>
                    <p className="font-semibold">
                      {p.plan?.name ?? `Offre #${p.plan_id}`}
                    </p>
                    <p className="text-sm text-ink-muted">
                      {formatPrice(p.amount, p.currency)} · {p.provider}
                      {p.is_demo ? ' (démo)' : ''} ·{' '}
                      {formatDate(p.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </button>
              ))}
            </div>
          )
        }
      </Async>
      <Modal
        open={!!receipt}
        title="Reçu"
        onClose={() => setReceipt(null)}
      >
        {receipt?.error ? (
          <ErrorBox message={receipt.error} />
        ) : (
          receipt && (
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{receipt.receipt_number}</p>
              <p>
                {receipt.plan} —{' '}
                {formatPrice(receipt.amount, receipt.currency)}
              </p>
              <p>Client : {receipt.customer}</p>
              <p>Date : {formatDate(receipt.date)}</p>
              {receipt.notice && <Notice>{receipt.notice}</Notice>}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
// ---------- Profil ----------
const profileSchema = z.object({
  name: z.string().min(2, 'Nom trop court'),
  phone: z.string().optional(),
  location: z.string().optional(),
  bio: z.string().max(1000).optional(),
});
const pwdSchema = z.object({
  current_password: z.string().min(1, 'Requis'),
  new_password: z
    .string()
    .min(8, '8 caractères minimum')
    .regex(/[A-Za-z]/, 'Ajoutez une lettre')
    .regex(/\d/, 'Ajoutez un chiffre'),
});
export function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState(null);
  const f = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone ?? '',
      location: user.location ?? '',
      bio: user.bio ?? '',
    },
  });
  const p = useForm({
    resolver: zodResolver(pwdSchema),
  });
  const save = f.handleSubmit(async (v) => {
    try {
      setUser((await api.patch('/users/me', v)).data);
      setMsg({
        ok: true,
        text: 'Profil enregistré.',
      });
    } catch (e) {
      setMsg({
        ok: false,
        text: errorMessage(e),
      });
    }
  });
  const change = p.handleSubmit(async (v) => {
    try {
      await api.post('/users/me/password', v);
      await logout();
      nav('/connexion');
    } catch (e) {
      setMsg({
        ok: false,
        text: errorMessage(e),
      });
    }
  });
  return (
    <div className="container-page py-5 sm:py-6">
      <PageTitle
        title={user.name}
        subtitle={`${user.email}${
          user.role === 'admin' ? ' · Administrateur' : ''
        }`}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link to="/abonnement" className="btn btn-outline">
          Mon abonnement
        </Link>
        <Link to="/paiements" className="btn btn-outline">
          Paiements
        </Link>
        <Link to="/notifications" className="btn btn-outline">
          Notifications
        </Link>
        <Link to="/historique" className="btn btn-outline">
          Historique de consultation
        </Link>
        {user.role === 'admin' && (
          <Link to="/admin" className="btn btn-primary">
            Espace administrateur
          </Link>
        )}
      </div>
      {msg && (
        <div className="mb-4">
          <Notice tone={msg.ok ? 'green' : 'amber'}>
            {msg.text}
          </Notice>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={save}
          className="card !p-4 sm:!p-5"
          noValidate
        >
          <div className="mb-4 flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-100 text-brand-700">
              <UserRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-semibold">Mon profil</h2>
              <p className="text-xs text-ink-muted">
                Gérez vos informations personnelles
              </p>
            </div>
          </div>
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                Nom
              </span>
            }
            error={f.formState.errors.name}
            {...f.register('name')}
          />
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                Téléphone
              </span>
            }
            {...f.register('phone')}
          />
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                Localisation
              </span>
            }
            {...f.register('location')}
          />
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                Présentation
              </span>
            }
            multiline
            {...f.register('bio')}
          />
          <Button
            type="submit"
            className="w-full sm:w-auto"
            loading={f.formState.isSubmitting}
          >
            Enregistrer
          </Button>
        </form>
        <form
          onSubmit={change}
          className="card !p-4 sm:!p-5"
          noValidate
        >
          <div className="mb-4 flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-100 text-brand-700">
              <LockKeyhole className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-semibold">
                Changer le mot de passe
              </h2>
              <p className="text-xs text-ink-muted">
                Sécurisez votre compte
              </p>
            </div>
          </div>
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="h-3.5 w-3.5" />
                Mot de passe actuel
              </span>
            }
            type="password"
            error={p.formState.errors.current_password}
            {...p.register('current_password')}
          />
          <TextField
            label={
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="h-3.5 w-3.5" />
                Nouveau mot de passe
              </span>
            }
            type="password"
            error={p.formState.errors.new_password}
            {...p.register('new_password')}
          />
          <Button
            type="submit"
            variant="outline"
            className="w-full sm:w-auto"
            loading={p.formState.isSubmitting}
          >
            Modifier le mot de passe
          </Button>
        </form>
      </div>
      <div className="mt-4">
        <Button
          variant="danger"
          onClick={async () => {
            await logout();
            nav('/');
          }}
        >
          Se déconnecter
        </Button>
      </div>
    </div>
  );
}