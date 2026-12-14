export function formatPrice(amount, currency = 'MGA') {
  const n = Math.round(Number(amount) * 100) / 100;
  const [i, d] = String(n).split('.');
  const s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (d ? ',' + d : '');
  return `${s} ${currency === 'MGA' ? 'Ar' : currency}`;
}
export const formatDate = (iso) => new Date(iso).toLocaleDateString('fr-FR');
export const formatDateTime = (iso) => new Date(iso).toLocaleString('fr-FR');
export const APP_NAME = import.meta.env?.VITE_APP_NAME || 'VioMarket'; // nom provisoire : modifiable ici ou via VITE_APP_NAME

const CONDITIONS = { new: 'Neuf', used: 'Occasion', not_applicable: 'Service / sans stock' };
export const conditionLabel = (c) => CONDITIONS[c] ?? c;
