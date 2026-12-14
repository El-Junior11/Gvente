import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, CreditCard, History, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { Async, Badge, Empty, PageTitle, StatusBadge, useFetch } from '../components/ui.jsx';

export function SubscriptionsPage() {
  const state = useFetch(async () => (await api.get('/subscriptions/me')).data);

  return (
    <div className="container-page py-6">
      <PageTitle title="Mon abonnement" subtitle="Consultez votre abonnement, son expiration et votre historique." />
      <Async state={state}>
        {({ current, history = [] }) => (
          <div className="space-y-5">
            <section className="card !p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-xl bg-brand-100 p-3 text-brand-700"><ShieldCheck className="h-6 w-6" /></div>
                <div>
                  <h2 className="font-bold">Abonnement actuel</h2>
                  <p className="text-sm text-ink-muted">Votre accès à la publication d'annonces</p>
                </div>
              </div>
              {current ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xl font-bold">{current.plan?.name || 'Abonnement'}</p>
                      <Badge tone="green">Actif</Badge>
                    </div>
                    <Link to={`/paiement/${current.plan?.id}`} className="btn btn-primary">Renouveler</Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-ink-muted">Date de début</p>
                      <p className="font-semibold">{formatDate(current.starts_at)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-ink-muted">Expiration</p>
                      <p className="font-semibold">{formatDate(current.expires_at)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-ink-muted">Durée restante</p>
                      <p className="font-semibold">{current.days_left ?? '—'} jour(s)</p>
                    </div>
                  </div>
                  <Link to="/paiements" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700">
                    <CreditCard className="h-4 w-4" /> Consulter mes paiements
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <Empty title="Aucun abonnement actif" hint="Choisissez une offre pour commencer à publier vos annonces." />
                  <Link to="/offres" className="btn btn-primary">Découvrir les offres</Link>
                </div>
              )}
            </section>

            <section className="card !p-5">
              <div className="mb-4 flex items-center gap-2">
                <History className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-bold">Historique des abonnements</h2>
              </div>
              {history.length === 0 ? <Empty title="Aucun historique disponible" /> : (
                <div className="space-y-3">
                  {history.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                      <div>
                        <p className="font-semibold">{s.plan?.name || 'Abonnement'}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDate(s.starts_at)} — {formatDate(s.expires_at)}
                        </p>
                      </div>
                      <StatusBadge status={s.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Async>
    </div>
  );
}
