import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import {
  Eye,
  Heart,
  ImagePlus,
  Layers,
  Package,
  Plus,
  Trash2,
  Tag,
  DollarSign,
  MapPin,
  PackageCheck,
  Star,
  FileText,
  Settings,
  Hash,
  Image,
  MessageCircle,
  CalendarDays,
  BarChart3,
} from 'lucide-react';

import {
  api,
  errorCode,
  errorMessage,
  imageUrl,
} from '../lib/api.js';

import {
  formatDate,
  formatPrice,
} from '../lib/format.js';

import {
  Async,
  Badge,
  Button,
  Chips,
  Empty,
  ErrorBox,
  Field,
  Notice,
  PageTitle,
  Stat,
  StatusBadge,
  TextField,
  confirmAction,
  useFetch,
} from '../components/ui.jsx';


const PAGE_WIDTH =
  'container-page !max-w-none w-full px-4 sm:px-6 lg:px-8 py-6';


function LabelIcon({ icon: Icon, children }) {
  return (
    <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
      <Icon className="h-4 w-4 text-brand-700" />
      {children}
    </span>
  );
}


/* =========================================================
   DASHBOARD VENDEUR
========================================================= */

export function DashboardPage() {
  const state = useFetch(async () =>
    (await api.get('/seller/dashboard')).data
  );

  return (
    <div className={PAGE_WIDTH}>
      <PageTitle
        title="Espace vendeur"
        subtitle="Votre abonnement, vos annonces et vos statistiques."
      />

      <Async state={state}>
        {(d) => (
          <div className="space-y-6">

            {d.subscription ? (
              <div className="card !p-4 border-brand-300 bg-gradient-to-br from-brand-50 to-white">

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <div>
                    <p className="text-base font-bold">
                      Offre {d.subscription.plan.name}{' '}
                      <Badge tone="green">Active</Badge>
                    </p>

                    <p className="mt-1 text-xs text-ink-muted">
                      <CalendarDays className="mr-1 inline h-3.5 w-3.5" />
                      Du {formatDate(d.subscription.starts_at)} au{' '}
                      {formatDate(d.subscription.expires_at)}
                      {' · '}
                      {d.subscription.days_left} jour(s) restant(s)
                    </p>
                  </div>

                  <Link
                    to={`/paiement/${d.subscription.plan.id}`}
                    className="btn btn-outline"
                  >
                    Renouveler
                  </Link>

                </div>

                {d.expiry_warning && (
                  <div className="mt-3">
                    <Notice>
                      Votre abonnement expire bientôt. Renouvelez pour ne pas
                      perdre la visibilité de vos annonces.
                    </Notice>
                  </div>
                )}

              </div>
            ) : (

              <div className="card !p-4">
                <p className="text-base font-bold">
                  Aucun abonnement actif
                </p>

                <p className="mb-3 text-sm text-ink-muted">
                  Vos données sont conservées. Choisissez une offre pour
                  publier et réactiver vos annonces.
                </p>

                <Link to="/offres" className="btn btn-primary">
                  Voir les offres
                </Link>
              </div>

            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

              <Stat
                icon={Package}
                label={`Annonces actives / ${d.listing_limit}`}
                value={d.active_listings}
              />

              <Stat
                icon={Eye}
                label="Consultations"
                value={d.total_views}
              />

              <Stat
                icon={Heart}
                label="Favoris reçus"
                value={d.favorites_received}
              />

              <Stat
                icon={Layers}
                label="Annonces au total"
                value={d.total_listings}
              />

            </div>

            <div className="flex flex-wrap gap-2">

              {d.is_subscriber ? (
                <Link
                  to="/vendre/annonces/nouvelle"
                  className="btn btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Nouvelle annonce
                </Link>
              ) : (
                <Button disabled>
                  <Plus className="h-4 w-4" />
                  Nouvelle annonce
                </Button>
              )}

              <Link
                to="/vendre/annonces"
                className="btn btn-outline"
              >
                Mes annonces
              </Link>

              <Link
                to="/vendre/messages"
                className="btn btn-outline"
              >
                Messages reçus
              </Link>

              <Link
                to="/paiements"
                className="btn btn-outline"
              >
                Historique des paiements
              </Link>

            </div>

            {d.top_products.length > 0 && (
              <div>
                <h2 className="mb-3 flex items-center gap-2 font-semibold">
                  <BarChart3 className="h-5 w-5 text-brand-700" />
                  Annonces les plus vues
                </h2>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {d.top_products.map((t) => (
                    <div
                      key={t.id}
                      className="card flex justify-between !p-3"
                    >
                      <span className="truncate">{t.title}</span>

                      <span className="font-bold text-brand-700">
                        {t.views}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </Async>
    </div>
  );
}


/* =========================================================
   MES ANNONCES
========================================================= */

export function MyProductsPage() {
  const state = useFetch(async () =>
    (
      await api.get('/seller/products', {
        params: { page_size: 50 },
      })
    ).data
  );

  const [error, setError] = useState(null);

  const act = async (fn) => {
    setError(null);

    try {
      await fn();
      state.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className={PAGE_WIDTH}>
      <PageTitle title="Mes annonces">
        <Link
          to="/vendre/annonces/nouvelle"
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" />
          Nouvelle annonce
        </Link>
      </PageTitle>

      {error && <ErrorBox message={error} />}

      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty
              title="Aucune annonce"
              hint="Publiez votre première annonce."
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">

              {pg.items.map((p) => (
                <div
                  key={p.id}
                  className="card flex flex-col gap-3 !p-4 sm:flex-row sm:items-center"
                >

                  <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg bg-brand-50 sm:h-24 sm:w-32">
                    {p.images[0] && (
                      <img
                        src={imageUrl(p.images[0].path)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">

                    <Link
                      to={`/annonce/${p.id}`}
                      className="block truncate font-semibold hover:text-brand-700"
                    >
                      {p.title}
                    </Link>

                    <p className="font-bold text-brand-700">
                      {formatPrice(p.price, p.currency)}
                    </p>

                    <p className="text-xs text-ink-muted">
                      {p.views} vue(s) · {p.images.length} photo(s)
                    </p>

                  </div>

                  <div className="flex flex-wrap items-center gap-2">

                    <StatusBadge status={p.status} />

                    <Link
                      to={`/vendre/annonces/${p.id}/modifier`}
                      className="btn btn-outline"
                    >
                      Modifier
                    </Link>

                    {p.status === 'active' && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          act(() =>
                            api.patch(`/seller/products/${p.id}`, {
                              status: 'inactive',
                            })
                          )
                        }
                      >
                        Désactiver
                      </Button>
                    )}

                    {['inactive', 'suspended'].includes(p.status) && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          act(() =>
                            api.patch(`/seller/products/${p.id}`, {
                              status: 'active',
                            })
                          )
                        }
                      >
                        Activer
                      </Button>
                    )}

                    <Button
                      variant="danger"
                      aria-label="Supprimer"
                      onClick={async () => {
                        if (
                          await confirmAction(
                            'Supprimer cette annonce ? Cette action est définitive.'
                          )
                        ) {
                          await act(() =>
                            api.delete(`/seller/products/${p.id}`)
                          );
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>

                  </div>
                </div>
              ))}

            </div>
          )
        }
      </Async>
    </div>
  );
}


/* =========================================================
   VALIDATION FORMULAIRE
========================================================= */

const schema = z.object({
  title: z.string().min(3, '3 caractères minimum').max(160),

  description: z.string().min(10, '10 caractères minimum'),

  price: z.string().regex(
    /^\d+([.,]\d{1,2})?$/,
    'Prix invalide'
  ),

  category_id: z.number({
    invalid_type_error: 'Choisissez une catégorie',
    required_error: 'Choisissez une catégorie',
  }),

  condition: z.enum([
    'new',
    'used',
    'not_applicable',
  ]),

  location: z.string().min(2, 'Localisation requise'),

  track_stock: z.boolean(),

  quantity: z.string().regex(/^\d*$/, 'Nombre entier').optional(),

  is_featured: z.boolean(),
});


const CONDS = [
  { label: 'Neuf', value: 'new' },
  { label: 'Occasion', value: 'used' },
  { label: 'Service / sans stock', value: 'not_applicable' },
];


/* =========================================================
   PAGE CREATION / MODIFICATION
========================================================= */

export function ProductFormPage() {
  const { id } = useParams();

  const cats = useFetch(async () =>
    (await api.get('/categories')).data
  );

  const existing = useFetch(
    async () => (id ? (await api.get(`/products/${id}`)).data : null),
    [id]
  );

  return (
    <div className={PAGE_WIDTH}>

      <PageTitle
        title={id ? "Modifier l'annonce" : 'Nouvelle annonce'}
      />

      <Async state={cats}>
        {(c) =>
          existing.loading ? null : existing.error ? (
            <ErrorBox message={existing.error} />
          ) : (
            <ProductForm
              categories={c}
              product={existing.data}
            />
          )
        }
      </Async>

    </div>
  );
}


/* =========================================================
   FORMULAIRE PRODUIT
========================================================= */

function ProductForm({ categories, product }) {
  const nav = useNavigate();

  const fileRef = useRef(null);

  const [current, setCurrent] = useState(product);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [wasCreated, setWasCreated] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),

    defaultValues: {
      title: product?.title ?? '',
      description: product?.description ?? '',
      price: product ? String(Number(product.price)) : '',
      category_id: product?.category.id,
      condition: product?.condition ?? 'used',
      location: product?.location ?? '',
      track_stock: product?.track_stock ?? false,
      quantity:
        product?.quantity != null
          ? String(product.quantity)
          : '',
      is_featured: product?.is_featured ?? false,
    },
  });

  const track = watch('track_stock');

  /* Enregistrement annonce */

  const submit = handleSubmit(async (v) => {
    setError(null);
    setSaved(false);

    const body = {
      ...v,
      price: v.price.replace(',', '.'),
      quantity:
        v.track_stock && v.quantity
          ? Number(v.quantity)
          : null,
    };

    try {
      const isNew = !current;

      const { data } = current
        ? await api.patch(
            `/seller/products/${current.id}`,
            body
          )
        : await api.post('/seller/products', body);

      setCurrent(data);
      setWasCreated(isNew);
      setSaved(true);

    } catch (e) {
      setError(errorMessage(e));

      if (errorCode(e) === 'subscription_required') {
        nav('/offres');
      }
    }
  });


  /* Ajout photo */

  const addPhoto = async (e) => {
    const file = e.target.files?.[0];

    e.target.value = '';

    if (!file || !current) return;

    if (current.images.length >= 8) {
      setError('Vous ne pouvez pas ajouter plus de 8 photos.');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const form = new FormData();

      form.append('file', file);

      const { data } = await api.post(
        `/seller/products/${current.id}/images`,
        form,
        { timeout: 60000 }
      );

      setCurrent(data);

    } catch (er) {
      setError(errorMessage(er));

    } finally {
      setUploading(false);
    }
  };


  /* Suppression photo */

  const removePhoto = async (imgId) => {
    if (!(await confirmAction('Supprimer cette photo ?'))) {
      return;
    }

    setError(null);

    try {
      await api.delete(
        `/seller/products/${current.id}/images/${imgId}`
      );

      setCurrent((previous) => ({
        ...previous,
        images: previous.images.filter(
          (i) => i.id !== imgId
        ),
      }));

    } catch (er) {
      setError(errorMessage(er));
    }
  };


  return (
    <div className="w-full space-y-5">

      {error && <ErrorBox message={error} />}

      {saved && (
        <Notice tone="green">
          {wasCreated
            ? "Annonce publiée avec succès."
            : "Annonce modifiée avec succès."}
          {' '}
          Vous pouvez ajouter des photos ci-dessous.
        </Notice>
      )}


      {/* FORMULAIRE PRINCIPAL */}

      <form
        onSubmit={submit}
        className="card !p-4 sm:!p-6 lg:!p-8"
        noValidate
      >

        <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">

          {/* TITRE */}

          <div className="md:col-span-2">
            <TextField
              label={
                <LabelIcon icon={Tag}>
                  Titre de l'annonce
                </LabelIcon>
              }
              error={errors.title}
              {...register('title')}
            />
          </div>


          {/* DESCRIPTION */}

          <div className="md:col-span-2">
            <TextField
              label={
                <LabelIcon icon={FileText}>
                  Description détaillée
                </LabelIcon>
              }
              multiline
              error={errors.description}
              {...register('description')}
            />
          </div>


          {/* PRIX */}

          <TextField
            label={
              <LabelIcon icon={DollarSign}>
                Prix (Ar)
              </LabelIcon>
            }
            inputMode="decimal"
            error={errors.price}
            {...register('price')}
          />


          {/* CATEGORIE */}

          <Field
            label={
              <LabelIcon icon={Layers}>
                Catégorie
              </LabelIcon>
            }
            error={errors.category_id?.message}
          >
            <Controller
              control={control}
              name="category_id"
              render={({ field }) => (
                <Chips
                  options={categories.map((c) => ({
                    label: c.name,
                    value: c.id,
                  }))}
                  value={field.value ?? null}
                  onChange={(v) =>
                    field.onChange(v ?? undefined)
                  }
                />
              )}
            />
          </Field>


          {/* ETAT */}

          <Field
            label={
              <LabelIcon icon={PackageCheck}>
                État du produit
              </LabelIcon>
            }
          >
            <Controller
              control={control}
              name="condition"
              render={({ field }) => (
                <Chips
                  options={CONDS}
                  value={field.value}
                  onChange={(v) =>
                    field.onChange(v ?? 'used')
                  }
                />
              )}
            />
          </Field>


          {/* LOCALISATION */}

          <TextField
            label={
              <LabelIcon icon={MapPin}>
                Localisation
              </LabelIcon>
            }
            error={errors.location}
            {...register('location')}
          />


          {/* STOCK */}

          <div className="flex flex-col justify-center gap-3 rounded-xl border border-line p-4">

            <LabelIcon icon={Package}>
              Gestion du stock
            </LabelIcon>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-700"
                {...register('track_stock')}
              />

              Suivre un stock physique
            </label>

            <p className="text-xs text-ink-muted">
              À désactiver pour les services et produits sans stock.
            </p>

          </div>


          {/* QUANTITE */}

          {track && (
            <TextField
              label={
                <LabelIcon icon={Hash}>
                  Quantité disponible
                </LabelIcon>
              }
              inputMode="numeric"
              error={errors.quantity}
              {...register('quantity')}
            />
          )}


          {/* MISE EN AVANT */}

          <div className="flex flex-col justify-center rounded-xl border border-line p-4">

            <LabelIcon icon={Star}>
              Mise en avant
            </LabelIcon>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-700"
                {...register('is_featured')}
              />

              Mettre en avant (selon votre offre)
            </label>

          </div>

        </div>


        {/* BOUTON ENREGISTRER */}

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-line pt-5">

          <Button
            type="submit"
            loading={isSubmitting}
          >
            {current
              ? 'Enregistrer les modifications'
              : "Publier l'annonce"}
          </Button>

        </div>

      </form>


      {/* =================================================
         GESTION DES PHOTOS
      ================================================= */}

      {current && (
        <div className="card !p-4 sm:!p-6">

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

            <h2 className="flex items-center gap-2 font-semibold">
              <Image className="h-5 w-5 text-brand-700" />
              Photos de l'annonce
            </h2>

            <Badge tone="blue">
              {current.images.length}/8 photos
            </Badge>

          </div>


          {/* APERCU PHOTOS */}

          {current.images.length > 0 ? (
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">

              {current.images.map((im) => (
                <div
                  key={im.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-brand-50"
                >

                  <img
                    src={imageUrl(im.path)}
                    alt="Photo de l'annonce"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />

                  <button
                    type="button"
                    onClick={() => removePhoto(im.id)}
                    aria-label="Supprimer la photo"
                    className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                </div>
              ))}

            </div>
          ) : (
            <div className="mb-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-brand-50/40 px-4 py-10 text-center">

              <ImagePlus className="mb-3 h-10 w-10 text-ink-muted" />

              <p className="font-medium">
                Aucune photo ajoutée
              </p>

              <p className="mt-1 text-xs text-ink-muted">
                Ajoutez des photos pour présenter votre produit.
              </p>

            </div>
          )}


          {/* INPUT FICHIER */}

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={addPhoto}
          />


          {/* BOUTONS */}

          <div className="flex flex-wrap items-center gap-3">

            <Button
              type="button"
              variant="outline"
              loading={uploading}
              disabled={uploading || current.images.length >= 8}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              Ajouter une photo
            </Button>

            {current.images.length >= 8 && (
              <p className="text-xs text-ink-muted">
                Limite de 8 photos atteinte.
              </p>
            )}

            <Link
              to="/vendre/annonces"
              className="btn btn-ghost"
            >
              Terminer
            </Link>

          </div>

          <p className="mt-3 text-xs text-ink-muted">
            Formats acceptés : JPEG, PNG et WebP. Maximum 8 photos.
          </p>

        </div>
      )}

    </div>
  );
}


/* =========================================================
   MESSAGES RECUS
========================================================= */

export function MessagesPage() {
  const state = useFetch(async () =>
    (await api.get('/seller/messages')).data
  );

  return (
    <div className={PAGE_WIDTH}>

      <PageTitle title="Messages reçus" />

      <Async state={state}>
        {(pg) =>
          pg.items.length === 0 ? (
            <Empty
              title="Aucun message"
              hint="Les demandes de contact des acheteurs apparaîtront ici."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">

              {pg.items.map((m) => (
                <Link
                  key={m.id}
                  to={`/annonce/${m.product_id}`}
                  className="card block !p-4 transition hover:shadow-lift"
                >

                  <p className="flex items-center gap-2 font-semibold">
                    <MessageCircle className="h-4 w-4 text-brand-700" />
                    {m.sender_name} · {m.product_title}
                  </p>

                  <p className="my-2 text-sm">
                    {m.message}
                  </p>

                  <p className="text-xs text-ink-muted">
                    {m.sender_email} · {formatDate(m.created_at)}
                  </p>

                </Link>
              ))}

            </div>
          )
        }
      </Async>

    </div>
  );
}