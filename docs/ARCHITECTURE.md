# HireSmart AI — System architecture

Academic MERN recruitment platform. This diagram describes the checked-in implementation, not a deployed production environment.

## Component view

```mermaid
flowchart TD
    U["Candidate / Recruiter / Platform admin"] --> UI["React + Vite"]
    UI --> API["Express REST API /api/v1"]
    API --> AUTH["JWT, active sessions, RBAC"]
    AUTH --> DOMAIN["Jobs, applications, organizations"]
    AUTH --> BILL["Subscription billing"]
    AUTH --> RES["Resume upload and versioning"]
    DOMAIN --> DB[("MongoDB")]
    BILL --> DB
    BILL --> PAY["Razorpay / local simulation"]
    RES --> STORE["Local storage / optional S3"]
    RES --> QUEUE[("MongoDB job queue")]
    QUEUE --> WORK["Node background worker"]
    WORK --> STORE
    WORK --> AI["Resume analysis and AI orchestration"]
    API --> AI
    AI --> DB
    AI -. "When configured and authorized" .-> LLM["External AI provider"]
    WORK --> MAIL["Email / local Mailpit"]
```

## Resume-processing flow

```mermaid
sequenceDiagram
    actor Candidate
    participant API as Express API
    participant Store as Resume storage
    participant DB as MongoDB
    participant Worker as Background worker
    Candidate->>API: Authenticated resume upload
    API->>API: Validate type and archive metadata
    API->>Store: Store accepted file
    API->>DB: Create resume version and job
    API-->>Candidate: Processing status
    Worker->>DB: Claim queued job
    Worker->>Store: Read bounded file
    Worker->>Worker: Scan and parse resume
    Worker->>DB: Save analysis and status
    Candidate->>API: Request owned resume version
    API-->>Candidate: Authorized result
```

## Delivery and deployment

The [Docker Compose file](../docker-compose.yml) defines local frontend (Nginx), API, worker, MongoDB and Mailpit services. The [CI workflow](../.github/workflows/ci.yml) validates backend tests, frontend tests, production build and dependency audits. The optional external AI and payment integrations need separate credentials and live integration validation.

## Security boundaries

- Server-side sessions, role checks and organization-scoped data access.
- Candidate resume data requires access authorization; external processing must honor applicable consent.
- Subscription verification uses stored order details and captured payment checks.
- Production requires separately configured secrets, malware scanner, monitoring, payment reconciliation and backup/recovery planning.

See [API reference](backend-api.md) and [security policy](../SECURITY.md). These diagrams are source-derived documentation; they do not imply exhaustive security or deployment verification.
