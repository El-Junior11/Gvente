import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, detail) { super(typeof detail === 'string' ? detail : detail.message); this.status = status; this.detail = detail; }
}
export const coded = (status, code, message) => new HttpError(status, { code, message });

export function errorHandler(logger = console) {
  return (err, req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ detail: err.detail });
    if (err instanceof ZodError) return res.status(422).json({ detail: err.issues.map((i) => ({ loc: i.path, msg: i.message })) });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ detail: 'Corps JSON invalide.' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ detail: 'Requête trop volumineuse.' });
    if (err?.name === 'MulterError') return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 422).json({ detail: err.code === 'LIMIT_FILE_SIZE' ? 'Image trop volumineuse.' : 'Fichier invalide.' });
    logger.error?.(`Erreur non gérée sur ${req.path}:`, err);
    return res.status(500).json({ detail: 'Erreur interne du serveur.' });
  };
}
