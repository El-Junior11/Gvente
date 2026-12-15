import { useState } from 'react';
import { Plus, X } from 'lucide-react';

import { api, errorMessage } from '../lib/api.js';
import { formatPrice } from '../lib/format.js';
import { Async, Badge, Button, Empty, ErrorBox, PageTitle, useFetch } from '../components/ui.jsx';

const notify = (type, message) =>
  window.dispatchEvent(new CustomEvent('admin-action-feedback', { detail: { type, message } }));

const NUMBERS = [
  ['price', 'Prix', 0],
  ['duration_days', 'Durée (jours)', 1],
  ['max_active_listings', 'Annonces actives max', 1],
  ['max_featured', 'Mises en avant', 0],
];

const EMPTY = {
  name: '', code: '', currency: 'MGA', price: '',
  duration_days: '30', max_active_listings: '10', max_featured: '0',
};

const toForm = (p) => ({
  name: p.name,
  code: p.code,
  currency: p.currency,
  price: String(Number(p.price)),
  duration_days: String(p.duration_days),
  max_active_listings: String(p.max_active_listings),
  max_featured: String(p.max_featured),
});

const Field = ({ label, ...props }) => (
  <label className="block min-w-0 text-sm font-medium text-ink-muted">
    {label}
    <input className="input mt-1 w-full text-base sm:text-sm" required {...props} />
  </label>
);

/* Formulaire unique : création (sans plan) ou modification (avec plan) */
function PlanForm({ plan, onSaved, onCancel }) {
  const [v, setV] = useState(plan ? toForm(plan) : EMPTY);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const body = {
      name: v.name.trim(),
      price: Number(v.price),
      duration_days: Number(v.duration_days),
      max_active_listings: Number(v.max_active_listings),
      max_featured: Number(v.max_featured),
      is_demo_price: false,
    };

    try {
      if (plan) {
        await api.patch(`/admin/plans/${plan.id}`, body);
      } else {
        await api.post('/admin/plans', {
          ...body,
          code: v.code.trim().toLowerCase(),
          currency: v.currency.trim().toUpperCase(),
        });
      }
      notify('success', plan ? 'Offre modifiée.' : 'Offre ajoutée.');
      onSaved();
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      notify('error', message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom" value={v.name} onChange={set('name')} minLength={2} />
        {!plan && (
          <>
            <Field
              label="Code (ex. premium)"
              value={v.code}
              onChange={set('code')}
              pattern="[A-Za-z0-9_\-]{2,30}"
              title="2 à 30 lettres, chiffres, tirets"
            />
            <Field label="Devise" value={v.currency} onChange={set('currency')} maxLength={3} minLength={3} />
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {NUMBERS.map(([k, label, min]) => (
          <Field key={k} label={label} type="number" inputMode="numeric" min={min} step={k === 'price' ? 'any' : 1} value={v[k]} onChange={set(k)} />
        ))}
      </div>

      {error && <ErrorBox message={error} />}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? 'Enregistrement…' : plan ? 'Enregistrer' : "Ajouter l'offre"}
        </Button>
      </div>
    </form>
  );
}

function PlanCard({ plan, onSaved }) {
  const [editing, setEditing] = useState(false);

  const toggle = async () => {
    try {
      await api.patch(`/admin/plans/${plan.id}`, { is_active: !plan.is_active });
      notify('success', plan.is_active ? 'Offre désactivée.' : 'Offre activée.');
      onSaved();
    } catch (err) {
      notify('error', errorMessage(err));
    }
  };

  const limits = [
    ['Durée', `${plan.duration_days} jours`],
    ['Annonces', plan.max_active_listings],
    ['Mises en avant', plan.max_featured],
  ];

  return (
    <article
      className={`flex min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-soft sm:p-5 ${
        editing ? 'border-brand-700 md:col-span-2 2xl:col-span-3' : 'border-brand-50'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words text-lg font-bold">{plan.name}</h2>
        <Badge tone={plan.is_active ? 'green' : 'gray'}>{plan.is_active ? 'Active' : 'Désactivée'}</Badge>
      </div>

      {editing ? (
        <div className="mt-3">
          <PlanForm
            plan={plan}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              onSaved();
            }}
          />
        </div>
      ) : (
        <>
          <p className="mt-2 break-words text-3xl font-extrabold text-brand-700">
            {formatPrice(plan.price, plan.currency)}
          </p>
          <dl className="my-4 space-y-2 text-sm">
            {limits.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-3">
                <dt className="text-ink-muted">{term}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto grid grid-cols-2 gap-2">
            <Button onClick={() => setEditing(true)}>Modifier</Button>
            <Button variant="outline" onClick={toggle}>
              {plan.is_active ? 'Désactiver' : 'Activer'}
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

export function AdminPlans() {
  const state = useFetch(async () => (await api.get('/admin/plans')).data);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageTitle title="Offres d'abonnement" subtitle="Créez et modifiez les prix, durées et limites." />

      <div className="mb-4 flex sm:justify-end">
        <Button className="w-full sm:w-auto" variant={adding ? 'outline' : undefined} onClick={() => setAdding(!adding)}>
          <span className="flex items-center justify-center gap-2">
            {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {adding ? 'Fermer' : 'Nouvelle offre'}
          </span>
        </Button>
      </div>

      {adding && (
        <div className="mb-4 rounded-2xl border border-brand-700 bg-brand-50 p-4 sm:p-5">
          <PlanForm
            onSaved={() => {
              setAdding(false);
              state.reload();
            }}
          />
        </div>
      )}

      <Async state={state}>
        {(list) =>
          list.length === 0 ? (
            <Empty title="Aucune offre. Ajoutez la première." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {list.map((p) => (
                <PlanCard key={p.id} plan={p} onSaved={state.reload} />
              ))}
            </div>
          )
        }
      </Async>
    </>
  );
}
