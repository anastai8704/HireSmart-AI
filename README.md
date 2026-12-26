# HireSmart AI

[![CI](https://github.com/anastai8704/HireSmart-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/anastai8704/HireSmart-AI/actions/workflows/ci.yml)
[![Node.js Version](https://img.shields.io/badge/node-22.x-brightgreen.svg)](https://nodejs.org/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)

HireSmart AI is a MERN recruitment platform. Candidates can compare a resume with a job description and track applications. Recruiters can review applicants, schedule interviews and manage offers. Administrators can verify companies and review platform activity.

[Local setup](#6-installation--local-setup) · [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Documentation](#12-documentation-index)

---

## 1. Academic Project Information

Our team built HireSmart AI for **MCA Semester 3**. The local setup uses MongoDB, deterministic matching and simulated payments so you can try the core workflows without paid API keys.

### Project Team

| Team Member | Role | Enrollment Number |
| :--- | :--- | :--- |
| **Anas Tai** | Project Lead | 202504104610150 |
| **Palak Mehta** | Developer | 202504104610145 |
| **Zaid Malek** | Developer | 202504104610135 |
| **Suraj Pandey** | Developer | 202504104610094 |

---

## 2. Main Workspaces & Features

### Candidate Workspace
- **Personalized Dashboard:** Live application status counters, profile completion tracking, and upcoming scheduled interviews.
- **Job Discovery & Saved Jobs:** Filter published requisitions by location, salary, experience, and workplace mode (onsite, hybrid, remote).
- **Persistent Job Alerts:** Automated email and in-app alerts tailored to specific job search queries and cadences.
- **Resume Manager:** Upload, parse, and version resumes (PDF/DOCX) with SHA-256 duplicate detection and secure S3/local storage.
- **ATS Resume Analyzer:** Detailed fit analysis against job descriptions with a component score breakdown (required skills, preferred skills, experience, education, semantic similarity).
- **Career AI Copilot:** Interactive, full-page AI copilot providing resume improvement feedback, interview preparation tips, and career guidance.
- **Application Tracking:** Real-time visibility into application stages (`submitted`, `under_review`, `shortlisted`, `interview`, `offer`, `hired`).
- **Interviews & Calendar:** Access confirmed meeting links (Google Meet / manual) with time-gated candidate join controls.
- **Offers & Placement:** Review formal pre-hire compensation details, accept or decline offers, and submit post-hire joining confirmation.
- **Profile & Subscription:** Manage contact information, skills taxonomy, DPDP/GDPR consent preferences, and Candidate Plus subscription plans.

### Recruiter Workspace
- **Recruiter Dashboard & Analytics:** Hiring pipeline conversion funnels, time-to-hire metrics, requisition statuses, and team activity streams.
- **Company Profile & Verification:** Submit company registration credentials (GSTIN, CIN, domain ownership) for administrative platform verification.
- **Team Management:** Invite colleagues into role-based permissions (`owner`, `hiring_manager`, `interviewer`, `viewer`).
- **Requisitions & Job Management:** Create, edit, and publish job requisitions with compensation ranges, AI-assisted JD generation, and required skill tags.
- **Applications Pipeline:** Interactive candidate stage progression with drag-and-drop or batch status updates, private notes, and rating scorecards.
- **Candidate 360 Profile:** Complete candidate journey view including extracted resume details, portfolio links, and match scores.
- **Candidate Comparison:** Multi-applicant comparison matrix highlighting matched and missing requirements side by side.
- **Interview Scheduling:** Schedule interviews for an application and share a meeting link.
- **Offers & Hiring Management:** Draft, issue, and manage pre-hire offers with CTC, base salary, bonus, and joining dates.
- **Recruitment AI Copilot:** AI assistant providing customized interview question generation, JD optimization, and candidate summary synthesis.
- **Billing & Subscriptions:** Tiered plans (`Enterprise`, `Growth`, `Starter`, `Free`) with team seat and job quota tracking.

### Admin Workspace
- **Platform Control Center:** System-wide operations, active tenant counts, user registrations, revenue metrics, and server health.
- **Company Governance:** Review pending organization verification cases, inspect submitted legal documents, and verify or reject organizations.
- **Job Moderation:** Enforce compliance on published requisitions with an append-only moderation state machine (`approved`, `rejected`, `changes_requested`).
- **Candidate & User Directory:** Global user directory with role filtering, account status management, and audit inspection.
- **Candidate 360 Oversight:** Full audit inspection of candidate activities, applications, and security events across all tenants.
- **Placements & Employment Overview:** Track placements across companies, canonical employment statuses, and verify proof of joining.
- **Security & Fraud Detection:** Audit trails, failed authentication tracking, session revocation, and security event investigations.
- **Revenue & Transactions:** Review transactions and subscription records.
- **Subscriptions & Quota Oversight:** Manage tenant limits, upgrade overrides, and usage quota enforcement.
- **Reports & Data Exports:** Authorised CSV export engine with automated spreadsheet formula-injection sanitization.
- **Platform Settings & Configuration:** Dynamic platform setting management, feature flags, and maintenance controls.

---

## 3. System Architecture

HireSmart AI utilizes a modular monolith pattern with an asynchronous worker queue, prioritizing tenancy boundaries and security.

```mermaid
flowchart TD
    subgraph Client["Frontend Client (React 19 + Vite)"]
        UI["Tailwind CSS 4 + Headless Components"]
        TQ["TanStack Query (Cache & State)"]
        AuthCtx["Auth Context (Memory Token)"]
    end

    subgraph API["Backend API (Express 5 + Node.js)"]
        Router["/api/v1 Router"]
        AuthMiddleware["v1Auth & RBAC Middleware"]
        TenantGuard["Organization Isolation Guard"]
        Controllers["Area Controllers (Admin, Recruiter, Candidate)"]
        Services["Domain Services (Matching, Payments, AI, Verification)"]
    end

    subgraph Data["Data & Storage Layer"]
        MongoDB[("MongoDB 7/8 (Mongoose 9)")]
        LocalS3["Storage Engine (Local / AWS S3)"]
        Worker["Background Job Worker (worker.js)"]
    end

    subgraph External["External Integrations"]
        AIProvider["AI Providers (Gemini / OpenAI / Groq)"]
        RazorpayGateway["Razorpay API or local simulation"]
        SMTP["SMTP Mail Delivery (Nodemailer / Mailpit)"]
    end

    Client -- HTTPS / JSON --> Router
    Router --> AuthMiddleware
    AuthMiddleware --> TenantGuard
    TenantGuard --> Controllers
    Controllers --> Services
    Services --> MongoDB
    Services --> LocalS3
    Services --> Worker
    Services --> AIProvider
    Services --> RazorpayGateway
    Worker --> SMTP
```

---

## 4. AI Architecture & Integration

HireSmart AI implements an explainable, resilient AI pipeline designed to assist humans rather than make autonomous hiring decisions:

- **Primary & Fallback Providers:** Built on an OpenAI-compatible adapter supporting Google Gemini, Groq, OpenAI, or local endpoints with automated fallback handling.
- **Structured Outputs via Zod:** Zod schemas validate structured responses before the client displays them.
- **ATS Resume Analyzer:** Deterministic hybrid scoring combining:
  - Required skills match (weighted)
  - Preferred skills match
  - Experience years & seniority alignment
  - Education level verification
  - Semantic content similarity (vector embeddings or deterministic TF-IDF fallback)
- **Candidate Career Copilot:** Natural language coaching for resume gap identification, interview readiness, and application preparation.
- **Recruiter Recruitment Copilot:** Context-aware assistant for job requisition drafting, customized interview question kits, and candidate synthesis.
- **Privacy & Redaction:** Protected candidate personal attributes (gender, age, photo, address, contact identifiers) are excluded from AI ranking inputs to prevent bias.

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 4, TanStack Query v5, React Hook Form, Zod, Recharts, Lucide Icons |
| **Backend** | Node.js 22, Express 5, Mongoose 9, Multer, Helmet, CORS, Compression, HPP, express-mongo-sanitize |
| **Database** | MongoDB 7 in CI, Mongoose models in [server/models](server/models/) |
| **Authentication** | JWT access tokens (in-memory), rotating HTTP-only refresh cookies, double-submit CSRF tokens, bcryptjs (cost 12) |
| **AI Integration** | Modular provider orchestrator (Google Gemini, Groq, OpenAI), Zod schema validation, TF-IDF / vector embeddings |
| **Payments** | Razorpay API and local payment simulation |
| **File Storage** | AWS S3 SDK (`@aws-sdk/client-s3`) and local private disk storage with magic-number validation |
| **Document Processing** | `pdf-parse`, `mammoth` (DOCX parsing), crypto SHA-256 fingerprinting |
| **Email Delivery** | Nodemailer with SMTP queue, Mailpit (local Docker testing) |
| **Testing** | Node test runner (`node:test`), Supertest, Vitest, React Testing Library |
| **Deployment** | Docker multi-stage builds (Node API image, Nginx static web image), Docker Compose |

---

## 6. Installation & Local Setup

Use Git, a current Node.js 22.x release with npm, and a local MongoDB 7 instance on port `27017`. Run the commands from the repository root after cloning.

### Install dependencies

```bash
git clone https://github.com/anastai8704/HireSmart-AI.git
cd HireSmart-AI
npm --prefix server ci
npm --prefix client ci
```

### Configure the API

For a fresh clone, copy [server/.env.example](server/.env.example) to `server/.env`. Keep any existing local settings if you have already configured the project.

```bash
# macOS, Linux or Git Bash
cp -n server/.env.example server/.env
```

```powershell
# Windows PowerShell
if (-not (Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

Generate a random value locally and paste it into the `JWT_SECRET` entry in `server/.env`. Keep this value private.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Check the database address in the [configuration table](#7-environment-variables-reference) before starting. To process background jobs in the API during local development, set `PROCESS_JOBS_INLINE=true`. Otherwise run `npm --prefix server run worker` in a third terminal.

### Start the application

In one terminal, start the API.

```bash
npm run dev:server
```

In a second terminal, start the web client from the repository root.

```bash
npm run dev:client
```

Open [the web app](http://localhost:5173). The [API health endpoint](http://localhost:5000/health) should return `"status": "ok"`. If the API fails to start, check that MongoDB is running and that `server/.env` contains both `MONGO_URI` and `JWT_SECRET`.

---

## 7. Environment Variables Reference

The [server template](server/.env.example) lists the available settings. Keep `server/.env` out of Git.

| Variable | Local setting | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Enable local development settings |
| `PORT` | `5000` | Listen for API requests |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/hiresmart_ai` | Connect to a dedicated development database |
| `JWT_SECRET` | Generate locally | Sign access tokens |
| `CLIENT_URL`, `CORS_ORIGIN` | `http://localhost:5173` | Match the Vite client address |
| `STORAGE_PROVIDER` | `local` | Store files on disk |
| `PROCESS_JOBS_INLINE` | `true` for a two-terminal setup | Process queued work without a separate worker |
| `AI_PRIMARY_PROVIDER`, `AI_FALLBACK_PROVIDER`, `EMBEDDINGS_PROVIDER` | `deterministic` | Work without external AI services |
| `PAYMENT_MODE` | `simulation` | Simulate payments locally |

For an external AI provider, check `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` in the template. Use synthetic candidate data for development.

---

## 8. Database & Demo Data

You can start with an empty database. To try the presentation workflow, point `MONGO_URI` at a disposable local database. The demo script writes sample accounts, applications and interview records and can update existing data. Keep this database isolated from shared or production environments.

```bash
npm run seed:demo
```

If you need to create the database indexes separately, run `npm --prefix server run indexes:create` against the intended local database.

---

## 9. Security & Governance Controls

- **Authentication Safeguards:** Passwords hashed with bcrypt (cost factor 12), timing-safe comparisons for unknown emails, and brute-force IP/account rate limits.
- **Session Architecture:** 15-minute access tokens stored strictly in memory; rotating refresh tokens in `HttpOnly`, `SameSite: Lax` cookies with reuse detection that revokes entire compromised session families.
- **CSRF Defense:** Session refresh checks the `hiresmart_csrf` cookie against the request header and stored token hash.
- **Tenant Isolation:** Multi-tenant scoping enforced at route, controller, and query levels using `req.auth.organizationId`.
- **RBAC & Admin Guarding:** Admin routes check the user’s role before granting access.
- **Document & File Safety:** Magic-number MIME verification, random UUID storage filenames, and private streaming routes preventing direct public bucket exposure.
- **Audit Logging & Security Events:** Append-only logging of administrative actions, organization status changes, and sensitive candidate access.
- **Formula Injection Mitigation:** CSV exports sanitize leading formula triggers (`=`, `+`, `-`, `@`) to protect spreadsheets.

---

## 10. Testing & Verification

Install **both** sets of dependencies first. Some backend tests import frontend utilities. Run these commands from the repository root.

### Backend

Use a local MongoDB instance for testing. The suite can clear the `hiresmart_test` database. Reserve that name for disposable test data.

```bash
npm --prefix server run check
npm --prefix server run lint
npm --prefix server test
```

### Frontend

```bash
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
```

See the [CI workflow](.github/workflows/ci.yml) for the full checks, including dependency audits.

---

## 11. Project Directory Structure

```
HireSmart-AI/
├── client/                     # Frontend React SPA
│   ├── public/                 # Static assets, logos, and PWA manifests
│   ├── src/
│   │   ├── components/         # Reusable UI, admin, hiring, and AI components
│   │   ├── context/            # AuthContext and application providers
│   │   ├── hooks/              # Custom React hooks (checkout, entitlement)
│   │   ├── lib/                # API client, date formatting, and utilities
│   │   ├── pages/              # Candidate, Recruiter, Admin, and Auth screens
│   │   └── security/           # Client-side protected route boundaries
│   ├── package.json
│   └── vite.config.js
├── server/                     # Backend Express API & Worker
│   ├── config/                 # Environment validation and plan catalogs
│   ├── constants/              # System enums and fixed definitions
│   ├── controllers/            # Role-based HTTP request handlers
│   ├── middleware/             # Auth, organization check, uploads, and errors
│   ├── models/                 # Mongoose schemas and data models
│   ├── routes/                 # /api/v1 route table
│   ├── scripts/                # Seeding, backup, and migration utilities
│   ├── services/               # Matching engine, AI orchestrator, payments
│   ├── test/                   # Unit and integration test suites
│   ├── app.js                  # Express application setup
│   ├── server.js               # Server bootstrap and database connection
│   └── worker.js               # Background queue processor
├── docs/                       # Technical architecture documentation
├── .github/workflows/          # CI pipeline definitions
├── docker-compose.yml          # Container orchestration (API, Mongo, Web, Mailpit)
├── setup.ps1 / setup.sh        # Setup helper scripts
├── CONTRIBUTING.md             # Bug reports and pull requests
├── SECURITY.md                 # Private vulnerability reporting
├── LICENSE                     # ISC license
└── README.md                   # Main project documentation
```

---

## 12. Documentation Index

| To get started with | Read |
| --- | --- |
| Making a contribution | [Contributor guide](CONTRIBUTING.md) |
| Understanding the system | [Architecture](docs/ARCHITECTURE.md) and [project walkthrough](docs/LEARN.md) |
| Working with API endpoints | [Backend API](docs/backend-api.md) |
| Reporting a vulnerability | [Security policy](SECURITY.md) |
| Reviewing deployment settings | [Security operations](docs/SECURITY-OPERATIONS.md) |
| Preparing an academic demo | [Presentation guide](docs/PRESENTATION_GUIDE.md) and [viva questions](docs/VIVA.md) |

## 13. License

HireSmart AI is available under the [ISC License](LICENSE).
