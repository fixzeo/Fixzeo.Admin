# Fixzeo.Admin

Fixzeo staff dashboard: pros, services, SOS, multi-day jobs, searches. The site is in `ui/` (Next.js, TypeScript).

## Run it

Needs Node 22.13 or later.

The `@fixzeo/*` packages come from GitHub Packages (organisation `fixzeo`). Before `npm install`,
set the `NPM_TOKEN` environment variable to a GitHub personal access token (classic) with the
`read:packages` scope. `ui/.npmrc` reads it; CI and EAS builds use a secret with the same name.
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
