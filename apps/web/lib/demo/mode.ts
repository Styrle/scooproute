/**
 * App mode, from the `APP_MODE` environment variable.
 *
 * `demo` runs the app as a clickable prototype — even from a production
 * deployment. Route guards accept a role cookie instead of a session, and every
 * read is served from fixtures, so a developer or stakeholder can open the
 * vendor and customer surfaces without an account, an auth provider, or a
 * database. `live` (the default, and anything other than `demo`) is the normal
 * product path: nothing in it changes.
 *
 * Set it in the root `.env` for local dev and in `apps/web/wrangler.jsonc` under
 * `vars` for the deployed Worker. Read through a function rather than a
 * module-scope constant so flipping the var takes effect without a rebuild, and
 * deliberately server-side only (no `NEXT_PUBLIC_` prefix): nothing in the
 * browser needs to know, so the mode can't be flipped from a stale bundle.
 */
export type AppMode = 'demo' | 'live';

export function appMode(): AppMode {
  return process.env.APP_MODE === 'demo' ? 'demo' : 'live';
}

export function isDemoMode(): boolean {
  return appMode() === 'demo';
}
