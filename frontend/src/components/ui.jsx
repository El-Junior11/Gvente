
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ImageOff, Loader2, Star, X } from 'lucide-react';
import { errorMessage, imageUrl } from '../lib/api.js';
import { conditionLabel, formatPrice } from '../lib/format.js';

/** Charge des données depuis l'API avec états chargement / erreur / rechargement. */
export function useFetch(fn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const key = JSON.stringify(deps);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fnRef.current());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load, setData };
}

export const Spinner = ({ className = '' }) => (
  <Loader2 className={`h-5 w-5 animate-spin ${className}`} aria-label="Chargement" />
);

export const Loading = () => (
  <div className="flex justify-center py-10 text-brand-600">
    <Spinner className="h-7 w-7" />
  </div>
);

export function Button({ variant = 'primary', loading, className = '', children, ...props }) {
  return (
    <button
      className={`btn btn-${variant} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

export const Badge = ({ tone = 'brand', children }) => {
  const tones = {
    brand: 'bg-brand-100 text-brand-800',
    green: 'bg-emerald-100 text-emerald-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-slate-100 text-slate-700',
    amber: 'bg-amber-100 text-amber-800',
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
};

const STATUS = {
  active: ['green', 'Active'],
  inactive: ['gray', 'Désactivée'],
  suspended: ['amber', 'Suspendue (abonnement)'],
  moderated: ['red', 'Modérée'],
  pending: ['amber', 'En attente'],
  confirmed: ['green', 'Confirmé'],
  failed: ['red', 'Échoué'],
  cancelled: ['gray', 'Annulé'],
  refunded: ['gray', 'Remboursé'],
  open: ['amber', 'Ouvert'],
  resolved: ['green', 'Traité'],
  dismissed: ['gray', 'Rejeté'],
  expired: ['gray', 'Expiré'],
  replaced: ['gray', 'Remplacé'],
};

export const StatusBadge = ({ status }) => {
  const [tone, label] = STATUS[status] ?? ['gray', status];
  return <Badge tone={tone}>{label}</Badge>;
};

export function ErrorBox({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="my-3 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1 whitespace-pre-line text-sm">
        {message}
        {onRetry && (
          <button onClick={onRetry} className="ml-3 font-semibold underline">
            Réessayer
          </button>
        )}
      </div>
    </div>
  );
}

export const Notice = ({ tone = 'amber', children }) => (
  <div
    className={`rounded-xl border p-3 text-sm ${
      tone === 'amber'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
    }`}
  >
    {children}
  </div>
);

export function Empty({ title, hint, children }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-brand-200 bg-white/60 px-5 py-10 text-center">
      <p className="text-base font-semibold">{title}</p>
      {hint && <p className="mt-1 max-w-md text-sm text-ink-muted">{hint}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Affiche chargement / erreur / contenu pour un useFetch. */
export function Async({ state, children }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  return state.data ? children(state.data) : null;
}

export const PageTitle = ({ title, subtitle, children }) => (
  <div className="mb-4 flex flex-wrap items-end justify-between gap-2.5">
    <div>
      <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
    </div>
    {children}
  </div>
);

export const Stat = ({ label, value, icon: Icon }) => (
  <div className="card flex items-center gap-3 !p-4">
    {Icon && (
      <div className="rounded-xl bg-brand-100 p-2.5 text-brand-700">
        <Icon className="h-5 w-5" />
      </div>
    )}
    <div>
      <p className="text-xl font-bold text-brand-800">{value}</p>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  </div>
);

export function Field({ label, error, children, hint }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs text-ink-muted">{hint}</span>
      )}
      {error && (
        <span role="alert" className="mt-1 block text-xs text-red-600">
          {error}
        </span>
      )}
    </label>
  );
}

/** Champ lié à react-hook-form. */
export const TextField = forwardRef(function TextField(
  { label, error, hint, multiline, ...props },
  ref
) {
  return (
    <Field label={label} error={error?.message} hint={hint}>
      {multiline ? (
        <textarea ref={ref} rows={4} className="input" {...props} />
      ) : (
        <input ref={ref} className="input" {...props} />
      )}
    </Field>
  );
});

export function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;

        return (
          <button
            type="button"
            key={String(o.value)}
            onClick={() => onChange(on ? null : o.value)}
            aria-pressed={on}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              on
                ? 'border-brand-700 bg-brand-700 text-white'
                : 'border-brand-200 bg-white hover:bg-brand-50'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;

    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card w-full max-w-md animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1 hover:bg-brand-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Saisie d'un motif obligatoire (actions d'administration sensibles, journalisées). */
export function ReasonModal({ open, title, onCancel, onSubmit }) {
  const [reason, setReason] = useState('');

  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <textarea
        className="input"
        rows={3}
        placeholder="Motif (obligatoire, journalisé)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            setReason('');
            onCancel();
          }}
        >
          Annuler
        </Button>
        <Button
          disabled={reason.trim().length < 5}
          onClick={() => {
            onSubmit(reason.trim());
            setReason('');
          }}
        >
          Valider
        </Button>
      </div>
    </Modal>
  );
}

export function ProductCard({ p }) {
  const img = p.images?.[0];

  return (
    <Link
      to={`/annonce/${p.id}`}
      className="group card overflow-hidden !p-0 transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] bg-brand-50">
        {img ? (
          <img
            src={imageUrl(img.path)}
            alt={p.title}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-brand-300">
            <ImageOff className="h-10 w-10" />
          </div>
        )}

        {p.is_featured && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
            <Star className="h-3 w-3" />
            À la une
          </span>
        )}
      </div>

      <div className="p-3.5">
        <h3 className="line-clamp-2 font-semibold leading-snug">{p.title}</h3>
        <p className="mt-1 text-base font-bold text-brand-700">
          {formatPrice(p.price, p.currency)}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {p.location} · {conditionLabel(p.condition)}
        </p>
      </div>
    </Link>
  );
}

export const ProductGrid = ({ items }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {items.map((p) => (
      <ProductCard key={p.id} p={p} />
    ))}
  </div>
);

export function confirmAction(message) {
  return Promise.resolve(window.confirm(message));
}

export const Card = ({ className = '', children, ...props }) => (
  <div className={`card ${className}`} {...props}>
    {children}
  </div>
);
