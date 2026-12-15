import { useEffect, useState } from 'react';
import { api, errorMessage } from '../lib/api.js';
import { DEFAULTS, img, merge } from './siteContent.js';

const NAMES = { t: 'Textes', hero: 'Image principale', categories: 'Univers', promos: 'Promotions', steps: 'Comment ça marche', faq: 'FAQ', legal: 'Pages légales', terms: 'Conditions', privacy: 'Confidentialité', name: 'Nom', title: 'Titre', description: 'Description', image: 'Image', search: 'Mot recherché' };
const label = (k) => NAMES[k] ?? String(k).replaceAll('_', ' ');
const blank = (v) => Array.isArray(v) ? v.map(blank) : typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)])) : '';
const notify = (type, message) => window.dispatchEvent(new CustomEvent('admin-action-feedback', { detail: { type, message } }));

function Field({ name, value, onChange }) {
  if (name === 'image' || name === 'hero') {
    const upload = async (file) => {
      if (!file) return;
      try {
        const { data } = await api.post('/admin/site/images', file, { headers: { 'Content-Type': file.type } });
        onChange(`db:${data.id}`);
      } catch (e) { notify('error', errorMessage(e)); }
    };
    return (
      <div className="space-y-2 text-sm">
        <p className="font-medium">{label(name)}</p>
        {value && <img src={img(value)} alt="" className="h-28 w-full max-w-xs rounded-xl object-cover" />}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="w-full" onChange={(e) => upload(e.target.files[0])} />
      </div>
    );
  }
  if (typeof value === 'string') {
    return (
      <label className="block text-sm font-medium capitalize">
        {label(name)}
        <textarea className="input mt-1 w-full normal-case" rows={value.length > 200 ? 8 : value.length > 60 ? 3 : 1} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }
  const list = Array.isArray(value);
  const resizable = list && typeof value[0] !== 'string';
  return (
    <details className="rounded-xl border border-brand-100 p-3">
      <summary className="cursor-pointer font-semibold capitalize">{label(name)}</summary>
      <div className="mt-3 space-y-3">
        {Object.entries(value).map(([k, v]) => (
          <div key={k} className="space-y-1">
            <Field name={list ? (typeof v === 'string' ? `Ligne ${+k + 1}` : `Élément ${+k + 1}`) : k} value={v}
              onChange={(n) => onChange(list ? value.map((o, i) => (i === +k ? n : o)) : { ...value, [k]: n })} />
            {resizable && value.length > 1 && (
              <button type="button" className="text-sm text-red-600" onClick={() => onChange(value.filter((_, i) => i !== +k))}>Supprimer</button>
            )}
          </div>
        ))}
        {resizable && <button type="button" className="font-medium text-brand-700" onClick={() => onChange([...value, blank(value[0])])}>+ Ajouter</button>}
      </div>
    </details>
  );
}

export default function SiteSettings() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    api.get('/site').then((r) => setData(merge(DEFAULTS, r.data))).catch((e) => setFailed(errorMessage(e)));
  }, []);

  const save = async () => {
    try {
      await api.put('/admin/site', data);
      notify('success', 'Contenu publié.');
    } catch (e) { notify('error', errorMessage(e)); }
  };

  return (
    <details className="mb-6 rounded-2xl border border-brand-100 bg-white p-4 shadow-soft">
      <summary className="cursor-pointer text-lg font-bold">Paramètres de la plateforme</summary>
      {failed && <p className="mt-3 text-red-600">{failed}</p>}
      {data && (
        <div className="mt-4 space-y-3">
          {Object.entries(data).map(([k, v]) => <Field key={k} name={k} value={v} onChange={(n) => setData({ ...data, [k]: n })} />)}
          <button type="button" onClick={save} className="w-full rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white sm:w-auto">Enregistrer et publier</button>
        </div>
      )}
    </details>
  );
}
