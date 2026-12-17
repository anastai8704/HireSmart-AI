# HireSmart AI

[Architecture](docs/ARCHITECTURE.md) · [Security policy](SECURITY.md) · [Security operations](docs/SECURITY-OPERATIONS.md)

[![CI](https://github.com/anastai8704/HireSmart-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/anastai8704/HireSmart-AI/actions/workflows/ci.yml)

> **Academic Project**: Developed and presented as an academic project for **Master of Computer Applications (MCA) — Semester 3**.

**Portfolio highlight:** Full-stack recruitment platform with explainable matching, versioned resume processing, organization-scoped workspaces and automated CI. Academic team project; no live deployment is linked.

### Project Team

| Team Member | Role |
| :--- | :--- |
| **Anas Tai** | Project Lead |
| **Palak Mehta** | Developer |
| **Zaid Malek** | Developer |
| **Suraj Pandey** | Developer |

---

**AI-Powered Applicant Tracking System + Resume Analyzer**

Scores any resume against any job with an **explainable** matching engine, ranks
applicants automatically for recruiters, and tells candidates exactly what to fix.

```
Automated test suite   ·   Stack: React 19 · Node.js · Express · MongoDB · Tailwind CSS
```

---

## The problem

Recruitment platforms help employers organize applications and review candidate qualifications.

- **Candidates** apply to a hundred jobs, hear nothing back, and never learn *why*.
- **Recruiters** receive 300 resumes for one role and read them in arrival order, so
  the best candidate might be number 187.

## What this does

| For candidates | For recruiters |
|---|---|
| ATS score with a letter grade and prioritised, actionable fixes | Every applicant scored and ranked automatically |
| Personalised job recommendations ranked by real fit | A "why this score?" breakdown on every candidate |
| Pre-apply gap analysis — see missing skills *before* applying | Pipeline management with private notes |
| One-click apply and full application tracking | Funnel analytics and conversion rates |

### The design principle

> **Every number the AI produces is explainable.**

A bare "72% match" invites the question *"says who?"*. So wherever a score appears, so
does the breakdown: the four weighted components, the matched and missing skills, and
plain-English reasons.

---

## The AI, briefly

**Matching engine** (`server/services/resumeMatchingService.js`) — a weighted blend of
four independently-measured components:

| Component | Weight | Method |
|---|---|---|
| Skill match | 55% | Normalised skill matching with synonyms and stemming |
| Semantic relevance | 25% | TF-IDF vectorisation + cosine similarity |
| Experience | 15% | Years extracted from text vs. requirement |
| Education | 5% | Qualification signal detection |

Components that can't be measured are excluded and the remaining weights re-normalised,
so a job with no stated experience requirement doesn't cap everyone at 85%.

**Resume analyzer** (`server/services/resumeAnalyzerService.js`) — grades a resume
across 6 weighted ATS checks (contact parsing, section detection, skill coverage,
quantified achievements, writing quality, length) and returns prioritised fixes.

Both are **pure, dependency-free functions**: no database, no network, no API key.
They always work, and they unit-test in milliseconds.

---

## Production frontend

The React client now runs entirely on the versioned `/api/v1` contract. It uses an in-memory access token with rotating refresh/CSRF cookies, organization-aware workspaces, TanStack Query caching, accessible responsive navigation, versioned resume processing, explainable hybrid matching, structured AI copilots, application/interview workflows, notifications, analytics, and platform administration. Frontend checks are `cd client && npm run lint && npm test && npm run build`.

## Production API v1

The backend exposes a versioned `/api/v1` contract with rotating sessions, organizations and memberships, versioned resume processing, structured jobs/applications, hybrid explainable matching, interviews, notifications, analytics, audit/security events, configurable AI providers, and a separate background worker. See [docs/backend-api.md](docs/backend-api.md).

## Quick start

### Option A — Docker (one command, nothing else to install)

```bash
docker compose up --build
```

Open <http://localhost:8080>. This builds the API, the frontend and MongoDB, wires them
together and starts everything. Seed the demo data with:

```bash
docker compose exec api npm run demo
```

### Option B — Run locally

**Prerequisites:** Node.js 18+ and MongoDB (local, or a free
[Atlas](https://www.mongodb.com/atlas) cluster).

**Fastest path** — installs both apps and creates `server/.env` with a generated
secret:

```powershell
.\setup.ps1          # Windows PowerShell
```

```bash
./setup.sh           # macOS / Linux
```

Or do it manually:

```bash
# 1. Backend
cd server
cp .env.example .env          # then edit MONGO_URI and JWT_SECRET
npm install
npm run demo                  # demo dataset: company, recruiter, candidate, job, processed resume

# 2. Background worker (second terminal) — REQUIRED for local dev
cd server
npm run worker                # processes resume uploads, alert scans, recommendation refresh

# 3. API (third terminal)
cd server
npm run dev                   # → http://localhost:5000

# 4. Frontend (fourth terminal)
cd client
npm install
npm run dev                   # → http://localhost:5173
```

> **Why the worker?** By default `PROCESS_JOBS_INLINE=false`, so queued job runs (resume
> processing) run in the worker, exactly like the Docker setup. Without it, uploaded
> resumes stay in `queued` forever. (Alert scans and recommendation refreshes also run
> from the API process on a 5-minute interval either way, so a worker-less deployment
> still delivers alerts.) If you prefer a single process, set `PROCESS_JOBS_INLINE=true`
> in `server/.env` instead — then everything runs inside the API process and the worker
> terminal is not needed.

> Generate a real JWT secret with:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Demo accounts

For isolated local development only. Never seed these known demo credentials into a publicly accessible or production environment. Created by `npm run demo` (idempotent — re-running it never deletes your data):

| Role | Email | Password |
|---|---|---|
| Candidate | `candidate.demo@hiresmart.dev` | `Candidate@123` |
| Recruiter | `recruiter.demo@hiresmart.dev` | `Recruiter@123` |

For an admin account, set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in
`server/.env`, then run `npm run bootstrap:admin`.

---

> **After any `git pull` that changes `package.json`, run `npm install` again**
> (or re-run the setup script). Git does not track `node_modules`, so new
> dependencies are not downloaded automatically. Skipping this produces
> `Failed to resolve import "react-router-dom" ... Are they installed?`

### Troubleshooting

**`MongoDB Connection Failed: querySrv ECONNREFUSED _mongodb._tcp....`**

`mongodb+srv://` URIs require a DNS SRV lookup on port 53, and some networks
(corporate firewalls, restricted VMs) block it. `server/config/db.js`
repairs this automatically:

1. It first retries with public resolvers (`1.1.1.1`, `8.8.8.8`) in case the
   local resolver configuration is simply broken.
2. If DNS is blocked outright, it re-resolves the cluster over
   DNS-over-HTTPS (Cloudflare, then Google — plain HTTPS, which such
   networks almost always allow) and connects to the shard hosts directly,
   with full TLS certificate verification.

If you see `Falling back to DNS-over-HTTPS resolution...` in the log and the
connection still fails, check that HTTPS to `cloudflare-dns.com` (or
`dns.google`) works on your network and that the cluster's IP allow list
includes your machine.

To verify the recovery works on your own machine (it safely reproduces the
DNS failure against your real cluster, then proves the connection):

```bash
cd server
npm run probe               # stage 1: public-resolver retry
SCENARIO=stage3 npm run probe   # stage 2: force the DNS-over-HTTPS path
```

Exit code 0 means the connection recovered.

## Documentation

| Document | What's in it |
|---|---|
| **[docs/LEARN.md](docs/LEARN.md)** | Complete walkthrough from zero — how web apps work, every layer of this one, the AI explained, security, testing |
| **[docs/VIVA.md](docs/VIVA.md)** | Examiner and interview questions with model answers |
| **[docs/RESUME.md](docs/RESUME.md)** | Resume bullets, LinkedIn wording, STAR interview stories |
| **[docs/ci/](docs/ci/)** | GitHub Actions pipeline and how to activate it |
| **[docs/backend-api.md](docs/backend-api.md)** | Full REST API reference |

---

## Project structure

```
server/                    Backend — Node.js + Express + MongoDB
├── config/                Environment validation, database connection
├── controllers/           Business logic per endpoint
├── middleware/            Auth, error handling, uploads, logging
├── models/                Mongoose schemas
├── routes/                URL → controller mapping
├── services/              ★ AI engine, storage, email
├── validators/            Input validation
└── test/                  Unit, security and API workflow tests

client/                    Frontend — React + Vite + Tailwind CSS v4
└── src/
    ├── components/ui/     Design system (Button, Card, Modal, ScoreRing...)
    ├── components/ai/     Score visualisation
    ├── pages/             One file per screen
    ├── context/           Global auth state
    ├── hooks/             useFetch, useMutation, useDebouncedValue
    └── lib/               API client and helpers
```

---

## Commands

| Command | Directory | Purpose |
|---|---|---|
| `npm run dev` | server | API with auto-restart |
| `npm test` | server | Run backend unit and integration tests |
| `npm run demo` | server | Add the demo dataset (idempotent, non-destructive) |
| `npm run seed` | server | Legacy v0 dataset — not compatible with the current UI |
| `npm run bootstrap:admin` | server | Create the first admin |
| `npm run dev` | client | React dev server |
| `npm run build` | client | Production build |
| `npm run lint` | client | Code quality check |

---

## Security

| Defence | Against |
|---|---|
| bcrypt password hashing | Database theft exposing credentials |
| JWT with signature verification | Forged or tampered tokens |
| Server-side RBAC + ownership checks | Privilege escalation, cross-tenant data access |
| `express-mongo-sanitize` | NoSQL injection (`{"email": {"$gt": ""}}`) |
| Rate limiting | Brute-force password attacks |
| Authenticated-only file routes | Public exposure of private resumes |
| Helmet, HPP, CORS allowlist | Common HTTP-level attacks |

Route guards in React are **UX only** — all enforcement is server-side.

---

## Testing and CI

```bash
cd server && npm test
# runs unit and isolated-database integration tests
```

Unit tests cover the AI engine as pure functions. Integration tests run real HTTP
requests through Express against an in-memory MongoDB, with a safety guard that
refuses to run if the connection string ever points at production.

The active [GitHub Actions CI workflow](.github/workflows/ci.yml) runs backend tests against an isolated MongoDB service, frontend lint/tests/build and dependency audits. [View CI history](https://github.com/anastai8704/HireSmart-AI/actions/workflows/ci.yml).

---

## Academic Project & Team Information

This project was developed and submitted for **Master of Computer Applications (MCA) — Semester 3**.

| Team Member | Role | Enrollment Number |
| :--- | :--- | :--- |
| **Anas Tai** | Project Lead | 202504104610150 |
| **Palak Mehta** | Developer | 202504104610145 |
| **Zaid Malek** | Developer | 202504104610135 |
| **Suraj Pandey** | Developer | 202504104610094 |

### Application security operating notes

- Access tokens require a current, unrevoked server-side session. Refresh rotation uses an atomic update. Production requires a strong random JWT secret.
- Organization billing requires an active owner/admin membership and selected organization. Live checkout uses Razorpay's signed response and a captured payment matching the stored order, currency and amount. Simulation is non-production only; pending simulation orders may need recreating after process restarts. Monthly paid plans only; no automatic gateway fallback.
- Before deploying to an existing database, reconcile duplicate gateway order/payment identifiers and build the new unique indexes. Transactions left in processing after interruption require operator reconciliation; webhook-based reconciliation, refunds and recurring billing still require implementation. Do not treat simulated invoices as real revenue.
- AI candidate evidence is scoped to the authorized organization and external processing requires relevant consent on the reviewed candidate analysis endpoints. AI output is advisory, not a hiring decision. Resume archive metadata and storage read limits reduce parsing risk, but do not replace sandboxed parsing or external malware scanning.
- Run tests only with isolated local MongoDB. Rotate any historically exposed credentials before production use. Live services and end-to-end checkout require separate validation.
