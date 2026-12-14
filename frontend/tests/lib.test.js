import { describe, expect, it } from 'vitest';
import { errorMessage } from '../src/lib/api.js';
import { conditionLabel, formatPrice } from '../src/lib/format.js';

describe('formatPrice', () => {
  it('formate les ariary avec séparateur de milliers', () => expect(formatPrice('850000', 'MGA')).toBe('850 000 Ar'));
  it('conserve les décimales et les autres devises', () => expect(formatPrice('12.5', 'EUR')).toBe('12,5 EUR'));
});
describe('conditionLabel', () => it('traduit les états', () => expect(conditionLabel('used')).toBe('Occasion')));
describe('errorMessage', () => {
  const axiosErr = (response) => ({ isAxiosError: true, response });
  it('réseau indisponible', () => expect(errorMessage(axiosErr(undefined))).toContain('joindre le serveur'));
  it('détail texte', () => expect(errorMessage(axiosErr({ status: 409, data: { detail: 'Déjà utilisé' } }))).toBe('Déjà utilisé'));
  it('détail structuré', () => expect(errorMessage(axiosErr({ status: 403, data: { detail: { code: 'x', message: 'Abonnement requis' } } }))).toBe('Abonnement requis'));
  it('validation', () => expect(errorMessage(axiosErr({ status: 422, data: { detail: [{ msg: 'Trop court' }] } }))).toBe('Trop court'));
});
