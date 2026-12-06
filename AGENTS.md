<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Reference Docs

- [Admin sync](docs/admin-sync.md) — ported files, web deviations, RPC and edge function list. Never push to a database from this repo; the schema lives in buzlee-app.
- [Admin roadmap](docs/admin-v2-roadmap.md) — what shipped in the admin dashboard.
- [app.buzlee.com setup and share pages](docs/next-steps-app-buzlee-com.md) — env vars, share page data path, the same-SHA preview deploy trap.
- [Agent Teams guide](docs/agent-teams.md) — how to spin up effective Claude Code agent teams (enable flag, teams vs subagents, spawn templates, Buzlee multi-repo patterns).
