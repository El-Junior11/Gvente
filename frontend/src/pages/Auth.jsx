import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import {
  Mail,
  LockKeyhole,
  UserRound,
  Phone,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';

import { api, errorMessage } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, ErrorBox, Notice, TextField } from '../components/ui.jsx';

const APP_NAME = 'Market Space';

const password = z.string()
  .min(8, '8 caractères minimum')
  .regex(/[A-Za-z]/, 'Ajoutez une lettre')
  .regex(/\d/, 'Ajoutez un chiffre');

const loginSchema = z.object({
  email: z.string().email('Adresse e-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Nom trop court'),
  email: z.string().email('Adresse e-mail invalide'),
  phone: z.string()
    .regex(/^[0-9+\-\s()]{6,30}$/, 'Numéro invalide')
    .optional()
    .or(z.literal('')),
  password,
});

function AuthLogo() {
  return (
    <div className="mb-5 flex justify-center">
      <img
        src="/images/AE.jpeg"
        alt="Logo Market Space"
        className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg"
      />
    </div>
  );
}

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center bg-gradient-to-b from-brand-50 to-transparent px-3 py-6 sm:px-4">
      <div className="card w-full max-w-md !p-5 sm:!p-6">

        <AuthLogo />

        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold tracking-tight text-brand-900 sm:text-2xl">
            {title}
          </h1>

          {subtitle && (
            <p className="mt-2 text-sm text-ink-muted">
              {subtitle}
            </p>
          )}
        </div>

        {children}

        {footer && (
          <div className="mt-5 space-y-3 border-t border-brand-100 pt-4 text-center text-sm">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function IconLabel({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon className="h-4 w-4 text-brand-700" />
      {children}
    </span>
  );
}

/**
 * Après connexion : retour à la page d'origine,
 * ou vers le paiement si une offre avait été choisie.
 */
function useAfterAuth() {
  const nav = useNavigate();
  const { state } = useLocation();

  return () => nav(
    state?.planId ? `/paiement/${state.planId}` : state?.from || '/',
    { replace: true }
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { state } = useLocation();
  const done = useAfterAuth();

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const submit = handleSubmit(async (v) => {
    setError(null);
    setSuccess(null);

    try {
      await login(v.email, v.password);

      setSuccess('Connexion réussie. Bienvenue sur Market Space !');

      setTimeout(() => {
        done();
      }, 800);

    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell
      title={`Connexion à ${APP_NAME}`}
      subtitle="Heureux de vous revoir."
      footer={
        <>
          <Link
            to="/mot-de-passe-oublie"
            className="block font-medium text-brand-700 hover:underline"
          >
            Mot de passe oublié ?
          </Link>

          <Link
            to="/inscription"
            state={state}
            className="block text-ink-muted"
          >
            Pas encore de compte ?{' '}
            <span className="font-medium text-brand-700">
              Créer un compte
            </span>
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-3">

        {error && <ErrorBox message={error} />}

        {success && (
          <Notice tone="green">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </span>
          </Notice>
        )}

        <TextField
          label={<IconLabel icon={Mail}>Adresse e-mail</IconLabel>}
          type="email"
          autoComplete="email"
          error={errors.email}
          {...register('email')}
        />

        <TextField
          label={<IconLabel icon={LockKeyhole}>Mot de passe</IconLabel>}
          type="password"
          autoComplete="current-password"
          error={errors.password}
          {...register('password')}
        />

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Se connecter
        </Button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register: signUp } = useAuth();
  const { state } = useLocation();
  const done = useAfterAuth();

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const submit = handleSubmit(async (v) => {
    setError(null);
    setSuccess(null);

    try {
      await signUp({
        ...v,
        phone: v.phone || undefined,
      });

      setSuccess(
        'Votre compte a été créé avec succès ! Bienvenue sur Market Space.'
      );

      setTimeout(() => {
        done();
      }, 1000);

    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell
      title="Créer un compte"
      subtitle={
        state?.planId
          ? 'Votre offre est mémorisée : le paiement suivra la création du compte.'
          : 'Gratuit. Vous choisirez une offre uniquement pour publier.'
      }
      footer={
        <>
          <Link
            to="/connexion"
            state={state}
            className="block text-ink-muted"
          >
            Déjà inscrit ?{' '}
            <span className="font-medium text-brand-700">
              Se connecter
            </span>
          </Link>

          <Link
            to="/legal/terms"
            className="block text-xs text-ink-muted"
          >
            En vous inscrivant, vous acceptez les conditions d'utilisation.
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-3">

        {error && <ErrorBox message={error} />}

        {success && (
          <Notice tone="green">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </span>
          </Notice>
        )}

        <TextField
          label={<IconLabel icon={UserRound}>Nom complet</IconLabel>}
          autoComplete="name"
          error={errors.name}
          {...register('name')}
        />

        <TextField
          label={<IconLabel icon={Mail}>Adresse e-mail</IconLabel>}
          type="email"
          autoComplete="email"
          error={errors.email}
          {...register('email')}
        />

        <TextField
          label={<IconLabel icon={Phone}>Téléphone (facultatif)</IconLabel>}
          type="tel"
          autoComplete="tel"
          error={errors.phone}
          {...register('phone')}
        />

        <TextField
          label={<IconLabel icon={LockKeyhole}>Mot de passe</IconLabel>}
          type="password"
          autoComplete="new-password"
          hint="8 caractères minimum, avec une lettre et un chiffre."
          error={errors.password}
          {...register('password')}
        />

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Créer mon compte
        </Button>
      </form>
    </AuthShell>
  );
}

const emailSchema = z.object({
  email: z.string().email('Adresse e-mail invalide'),
});

const resetSchema = z.object({
  token: z.string().min(10, 'Jeton invalide'),
  password,
});

export function ForgotPage() {
  const nav = useNavigate();

  const [step, setStep] = useState('email');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const f1 = useForm({
    resolver: zodResolver(emailSchema),
  });

  const f2 = useForm({
    resolver: zodResolver(resetSchema),
  });

  const send = f1.handleSubmit(async (v) => {
    setError(null);
    setSuccess(null);

    try {
      await api.post('/auth/forgot-password', v);

      setSuccess(
        'Si cette adresse est associée à un compte, un jeton de réinitialisation vient de lui être envoyé.'
      );

      setStep('reset');

    } catch (e) {
      setError(errorMessage(e));
    }
  });

  const reset = f2.handleSubmit(async (v) => {
    setError(null);
    setSuccess(null);

    try {
      await api.post('/auth/reset-password', v);

      setSuccess('Votre mot de passe a été modifié avec succès.');

      setTimeout(() => {
        nav('/connexion');
      }, 1200);

    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle={`Récupérez l'accès à votre compte ${APP_NAME}.`}
      footer={
        <Link
          to="/connexion"
          className="font-medium text-brand-700"
        >
          Retour à la connexion
        </Link>
      }
    >
      {error && <ErrorBox message={error} />}

      {success && (
        <div className="mb-3">
          <Notice tone="green">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </span>
          </Notice>
        </div>
      )}

      {step === 'email' ? (
        <form onSubmit={send} noValidate className="space-y-3">

          <p className="text-sm text-ink-muted">
            Saisissez votre adresse e-mail. Si un compte existe,
            un jeton valable 1 heure vous sera envoyé.
          </p>

          <TextField
            label={<IconLabel icon={Mail}>Adresse e-mail</IconLabel>}
            type="email"
            error={f1.formState.errors.email}
            {...f1.register('email')}
          />

          <Button
            type="submit"
            className="w-full"
            loading={f1.formState.isSubmitting}
          >
            Envoyer le jeton
          </Button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setSuccess(null);
              setStep('reset');
            }}
            className="mt-2 w-full text-center text-sm font-medium text-brand-700"
          >
            J'ai déjà un jeton
          </button>
        </form>
      ) : (
        <form onSubmit={reset} noValidate className="space-y-3">

          <TextField
            label={<IconLabel icon={KeyRound}>Jeton reçu par e-mail</IconLabel>}
            error={f2.formState.errors.token}
            {...f2.register('token')}
          />

          <TextField
            label={<IconLabel icon={LockKeyhole}>Nouveau mot de passe</IconLabel>}
            type="password"
            error={f2.formState.errors.password}
            {...f2.register('password')}
          />

          <Button
            type="submit"
            className="w-full"
            loading={f2.formState.isSubmitting}
          >
            Changer le mot de passe
          </Button>
        </form>
      )}
    </AuthShell>
  );
}