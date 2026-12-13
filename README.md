# Fixzeo.Admin

Fixzeo staff dashboard: pros, services, SOS, multi-day jobs, searches. The site is in `ui/` (Next.js, TypeScript).

## Run it

Needs Node 22.13 or later.

This site uses no `@fixzeo/*` package yet, so `npm install` needs no token. When it first needs one
(for example `@fixzeo/shared` to show money), add it the way the apps do: copy `ui/.npmrc` from
`Fixzeo.UI`, set the `NPM_TOKEN` environment variable (a GitHub classic token with `read:packages`),
run `npm install @fixzeo/<name>`, add the package to `transpilePackages` in `ui/next.config.ts`, and
give this repo read access in the package's settings (Manage Actions access) so CI can install it.
Never put the token in a file in this repo.

```powershell
cd ui
npm install
npm run dev
```

Copy `ui/.env.example` to `ui/.env.local` and fill in the Supabase project URL and publishable key.

Checks: `npm run lint` and `npm run build` (in `ui/`).

## The other Fixzeo repos

| Repo | What it holds |
|---|---|
| `Fixzeo.UI` | customer app (Expo) |
| `Fixzeo.Provider.UI` | provider app (Expo) |
| `Fixzeo.Admin` | staff dashboard (Next.js) |
| `Fixzeo.Web` | public website (Next.js) |
| `Fixzeo.Shared` | shared packages (`@fixzeo/*`, published to GitHub Packages) |
| `Fixzeo.API` | database (Supabase migrations, tests) and the customer app's Edge Functions |
| `Fixzeo.Provider.API` | the provider app's Edge Functions |

Clone them side by side (e.g. `C:\dev\worklyf\<repo>`). `fixzeo-platform` is the old single repo,
kept for its docs and full history.
