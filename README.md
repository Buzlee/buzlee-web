# buzlee-web

The web app at `app.buzlee.com` (Next.js, App Router). The Expo app lives in the sibling repo `buzlee-app`, which also owns the database schema.

What it serves:

- `/flyer/[id]`, `/flyer/[id]/checkin`, `/business/[id]`: share pages that open the app or send people to a store.
- `/open`, `/auth/callback`, `.well-known/*`: app links and sign-in redirects.
- `/admin`: the admin dashboard, ported from the app's admin screens.
- `/support`, `/terms`, `/delete-account`.

## Commands

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm lint     # biome check
pnpm build
```

Local env: copy `.env.example` to `.env.local` and fill it in.

## Docs

- [docs/admin-sync.md](docs/admin-sync.md): which files are ported from `buzlee-app`, and the RPCs the dashboard calls.
- [docs/admin-v2-roadmap.md](docs/admin-v2-roadmap.md): what shipped in the admin dashboard.
- [docs/next-steps-app-buzlee-com.md](docs/next-steps-app-buzlee-com.md): env vars, share page data, deploy order.
- [AGENTS.md](AGENTS.md): rules for coding agents.

Branches: `dev`, `preview` (`preview.app.buzlee.com`), `main` (production). Push `preview` alone before `dev`; see the deploy note in the next-steps doc.
