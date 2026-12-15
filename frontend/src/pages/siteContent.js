import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const CATEGORY_VISUALS = [
  {
    name: 'Matériaux des Sports',
    description: 'Découvrez les équipements sportifs.',
    image: '/images/categories/AF.jpeg',
    search: 'ballon',
  },
  {
    name: 'Parfums',
    description: 'Trouvez votre parfum préféré.',
    image: '/images/categories/AM.jpeg',
    search: 'parfum',
  },
  {
    name: 'Informatique',
    description: 'Ordinateurs et équipements informatiques.',
    image: '/images/categories/AN.jpeg',
    search: 'ordinateur',
  },
  {
    name: 'Téléphones',
    description: 'Découvrez les téléphones disponibles.',
    image: '/images/categories/AZ.jpeg',
    search: 'telephone',
  },
  {
    name: 'Huile de coco',
    description: 'Découvrez notre huile de coco naturelle.',
    image: '/images/categories/huile-de-coco.png',
    search: 'huile coco',
  },
  {
    name: 'Huile de tournesol',
    description: 'Découvrez notre huile de tournesol.',
    image: '/images/categories/huile-de-tournesol.png',
    search: 'huile tournesol',
  },
  {
    name: 'Huile d’olive',
    description: 'Découvrez notre huile d’olive.',
    image: '/images/categories/huile-d-olive.png',
    search: 'huile olive',
  },
  {
    name: 'Huile de ricin',
    description: 'Découvrez notre huile de ricin naturelle.',
    image: '/images/categories/huile-de-ricin.png',
    search: 'huile ricin',
  },
  {
    name: 'Huile de neem',
    description: 'Découvrez notre huile de neem.',
    image: '/images/categories/huile-de-neem.png',
    search: 'huile neem',
  },
  {
    name: 'Huile d’arachide',
    description: 'Découvrez notre huile d’arachide.',
    image: '/images/categories/huile-d-arachide.png',
    search: 'huile arachide',
  },
    {
    name: 'Huile de sésame',
    description: 'Découvrez notre huile de sésame naturelle.',
    image: '/images/categories/huile-de-sesame.png',
    search: 'huile sesame',
  },
  {
    name: 'Huile d’avocat',
    description: 'Découvrez notre huile d’avocat.',
    image: '/images/categories/huile-d-avocat.png',
    search: 'huile avocat',
  },
];
const PROMOTIONAL_VISUALS = [
  {
    title: 'Le monde de l’informatique',
    description: 'Découvrez les équipements et accessoires informatiques.',
    image: '/images/categories/AP.jpeg',
    search: 'ordinateur',
  },
  {
    title: 'Des surprises à découvrir',
    description: 'Explorez de nouvelles opportunités et de bonnes affaires.',
    image: '/images/categories/AV.jpeg',
    search: '',
  },
  {
    title: 'Une multitude de produits',
    description: 'Parcourez les annonces et trouvez ce que vous recherchez.',
    image: '/images/categories/AX.jpeg',
    search: '',
  },
];
const FAQ = [
  [
    'Dois-je payer pour consulter les annonces ?',
    "Non. Parcourir, rechercher et ajouter des favoris est gratuit. Seule la publication d'annonces nécessite un abonnement.",
  ],
  [
    'Quand mon abonnement devient-il actif ?',
    "Dès que le prestataire de paiement confirme la transaction côté serveur. Un simple retour sur la page de succès ne suffit pas.",
  ],
  [
    "Que deviennent mes annonces à l'expiration ?",
    'Elles ne sont jamais supprimées. Selon la politique de la plateforme, elles sont masquées puis réactivées au renouvellement.',
  ],
  [
    'Quels produits puis-je vendre ?',
    'Tout produit légal : informatique, téléphones, vêtements, meubles, véhicules, alimentation, équipements professionnels…',
  ],
];
const LEGAL = {
  terms: [
    "Conditions d'utilisation",
    "Texte type à faire valider par un juriste avant toute mise en production.\n\n1. VioMarket met en relation vendeurs et acheteurs ; elle n'est pas partie aux ventes.\n2. Le vendeur est responsable de la légalité et de l'exactitude de ses annonces.\n3. L'abonnement donne accès à la publication selon les limites de l'offre ; il n'est actif qu'après confirmation du paiement.\n4. Les annonces non conformes peuvent être modérées ou désactivées.\n5. À l'expiration, les données sont conservées ; la publication est suspendue jusqu'au renouvellement.",
  ],
  privacy: [
    'Politique de confidentialité',
    "Texte type à faire valider avant toute mise en production.\n\nNous collectons : nom, e-mail, téléphone (facultatif), annonces, historique de paiements (jamais de numéro de carte). Les mots de passe sont hachés. Vos données servent uniquement au fonctionnement du service. Vous pouvez demander l'accès, la rectification ou la suppression de vos données via l'adresse de contact.",
  ],
};

export const DEFAULTS = {
  t: {
  "mention": "— petites annonces",
  "titre_principal": "Vendez tout, partout, à votre rythme.",
  "texte_principal": "Choisissez une offre, publiez vos annonces et touchez des acheteurs près de chez vous.",
  "champ_recherche": "Rechercher un produit…",
  "bouton_commencer": "Commencer",
  "bouton_connexion": "Se connecter",
  "titre_univers": "Explorez nos univers",
  "texte_univers": "Découvrez différentes catégories de produits disponibles sur VioMarket.",
  "titre_categories": "Toutes les catégories",
  "titre_recentes": "Annonces récentes",
  "titre_decouvrir": "À découvrir sur VioMarket",
  "texte_decouvrir": "Quelques inspirations pour commencer votre exploration.",
  "titre_fonctionnement": "Comment ça marche",
  "titre_offres": "Nos offres",
  "titre_faq": "Questions fréquentes",
  "titre_page_offres": "Choisissez votre offre",
  "texte_page_offres": "Consulter les annonces reste gratuit : l'abonnement sert uniquement à publier. Les prix sont des valeurs de démonstration modifiables par l'administrateur."
},
  hero: '/images/categories/AI.jpeg',
  categories: CATEGORY_VISUALS,
  promos: PROMOTIONAL_VISUALS,
  steps: [["Choisissez l’offre", "adaptée à votre activité."], ["Créez votre compte", "ou connectez-vous."], ["Payez en sécurité", "l'abonnement s'active après confirmation du paiement."], ["Publiez", "et gérez vos annonces depuis votre espace."]],
  faq: FAQ,
  legal: LEGAL,
};

export const merge = (d, v) => {
  if (Array.isArray(d) || typeof d !== 'object') return v ?? d;
  return Object.fromEntries(Object.keys(d).map((k) => [k, merge(d[k], v?.[k])]));
};

/* "db:12" = image envoyée par l'admin ; sinon fichier statique */
export const img = (v) => (v?.startsWith('db:') ? `${api.defaults.baseURL}/site/images/${v.slice(3)}` : v);

export function useSiteContent() {
  const [content, setContent] = useState(DEFAULTS);
  useEffect(() => {
    api.get('/site').then((r) => setContent(merge(DEFAULTS, r.data))).catch(() => {});
  }, []);
  return content;
}
