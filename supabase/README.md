# Supabase foundation

This project uses the Supabase JavaScript client with the Next.js App Router. Database access is protected by PostgreSQL Row Level Security; use a user-scoped server client for normal application operations.

## Environment variable names

Configure these names in the local development environment and in Vercel:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Put the values in the root `.env.local`. Get the Project URL and publishable key from the project's Supabase Connect dialog or API settings. The Dashboard URL is not the Project URL.

The URL and publishable key are safe for browser use only when database RLS is enabled and correctly configured. This foundation does not require a service-role or secret key. Never add a secret key to a `NEXT_PUBLIC_` variable or browser client.

## Database migration

Keep migration files versioned and apply each migration once, in order. The first migration creates the profile and story tables, profile creation trigger, timestamps, indexes, grants, and baseline RLS policies. The private-story migration removes anonymous story access, restricts story writes to owner-only private drafts, and tightens table grants without recreating tables.

If the first migration is already recorded as applied, apply only the newer private-story migration. Do not rerun an already-applied migration.

The migrations do not create authentication UI, storage buckets, story publishing, or unlisted-link access. Story access is private-only; add an explicit, reviewed migration and publishing flow before changing that.

## Next.js Auth sessions

`src/lib/supabase/client.js` creates the browser client. `src/lib/supabase/server.js` creates a request-scoped server client that reads and writes Supabase cookies. `src/proxy.js` refreshes SSR sessions using `auth.getClaims()` and forwards refreshed cookies. It does not guard routes or implement signup/login UI.

## Supabase Auth configuration

In Supabase Authentication settings:

- Set the Site URL to `https://storio-five.vercel.app`.
- Add `http://localhost:3000/auth/callback` and `https://storio-five.vercel.app/auth/callback` to the redirect URL allow-list. Add exact preview callback URLs only if preview deployments will be used.
- Enable Email sign-in and require email confirmation.
- Set a minimum password length of at least 12 characters. Enable available password-strength protections.

Signup confirmation and password reset links return through `/auth/callback`. Signup returns to the homepage; password reset uses the allow-listed `/update-password` destination. The callback validates its destination server-side before redirecting.

## Vercel environment

In the Vercel project settings, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the required Development, Preview, and Production environments. Use the same Project URL and publishable key from Supabase; do not add a secret or service-role key. Redeploy manually after changing environment settings.
