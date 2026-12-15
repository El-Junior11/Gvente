import { useState } from 'react';

import { api, errorMessage } from '../lib/api.js';
import { Async, Button, Card, ErrorBox, useFetch } from '../components/ui.jsx';

const FIELDS = [
  ['mvola', 'MVola', '034 00 000 00'],
  ['orange_money', 'Orange Money', '032 00 000 00'],
  ['airtel_money', 'Airtel Money', '033 00 000 00'],
];

const notify = (type, message) =>
  window.dispatchEvent(new CustomEvent('admin-action-feedback', { detail: { type, message } }));

function Form({ initial }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.put('/admin/payment-receivers', v);
      setV(data);
      notify('success', 'Numéros enregistrés.');
    } catch (err) {
      setError(errorMessage(err));
      notify('error', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        {FIELDS.map(([key, label, example]) => (
          <label key={key} className="block min-w-0 text-sm font-medium text-ink-muted">
            {label}
            <input
              className="input mt-1 w-full"
              type="tel"
              value={v[key] ?? ''}
              placeholder={example}
              onChange={(e) => setV({ ...v, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {error && <ErrorBox message={error} />}
      <div className="grid sm:flex sm:justify-end">
        <Button type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
      </div>
    </form>
  );
}

export default function PaymentReceivers() {
  const state = useFetch(async () => (await api.get('/admin/payment-receivers')).data);

  return (
    <section className="mb-8">
      <h2 className="text-lg font-bold">Numéros de réception</h2>
      <p className="mb-3 text-sm text-ink-muted">Laissez un champ vide pour désactiver ce moyen de paiement.</p>
      <Card className="!p-4">
        <Async state={state}>{(data) => <Form initial={data} />}</Async>
      </Card>
    </section>
  );
}
