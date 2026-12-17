# OpenLearn Phase 05 security review

## Deployment boundary

This build targets a single trusted Node host with persistent local SQLite storage. Use an actively supported Node LTS, run npm ci, npm run build and npm start. For local development use npm run dev -- --hostname 127.0.0.1. The database initializes on the first home page request.

Set OPENLEARN_ORIGIN to the exact external HTTPS origin without a trailing slash. The proxy must preserve Host, enforce TLS, reject unrecognized hosts, apply body and connection limits, and prevent direct public access to the Node port. Without a configured origin only matching loopback HTTP origins with explicit ports are accepted for API requests. Local cookies intentionally omit Secure. Use synthetic data on local HTTP. Never mix deployments in one database.

Use OPENLEARN_DATA_DIR for an absolute private persistent directory outside the project and public tree. The local default is .data. Restrict the directory to the service identity using filesystem ACLs. Protect backups and encrypt disks. Do not deploy a developer working directory or share a database between environments. No API key or signing secret is needed. Sessions use random opaque tokens. Keep runtime configuration server-side. Never prefix secrets with NEXT_PUBLIC_, place them in Next config env, or log bodies, cookies or passwords.

## Provisioning

Create the first administrator locally on the trusted host using node scripts/admin.mjs operator@example.org with the password supplied on standard input from a secure secret source. Use the same OPENLEARN_DATA_DIR as the server. This tool reads the process environment directly. It refuses to promote existing accounts. There are no default passwords. Keep administrative logins separate from student and lecturer browsing.

All API operations use JSON POST to /api/<action> with the correct Origin and session cookie. The separate OpenLearn Admin app handles lecturer request reviews. Other administrative features remain API-only. Approved lecturers sign in at /sign-in?role=lecturer and use /dashboard/lecturer. The server checks the session and role on every dashboard request. The query restricts results to the current owner and groups progress before returning counts. No student roster or practice content is sent to the lecturer. Small cohorts may still reveal individual progress by inference. For a trusted administrative client, log in with email, password and role Admin. Keep the returned cookie private and call logout with an empty object when finished.

| Action | Permission | JSON fields |
| --- | --- | --- |
| register | Public | name, email, password, role Student or Lecturer |
| login | Public | email, password, role Student, Lecturer or Admin |
| logout | Current session | Empty object |
| requests | Admin | status (Pending, Approved or Declined), search, page (zero based) |
| approve or decline | Admin, pending lecturer only | email, accountId |
| assign | Admin, approved lecturer only | email, accountId, slug |
| grant | Admin, paid course and student only | email, accountId, slug |
| revoke | Admin, student only | email, accountId, slug |
| edit | Owning lecturer only | slug, description, optional expected previous description |
| enroll | Student, free course only | slug |
| content | Enrolled student with paid grant where required | slug |
| complete | Same access as content, next practice module only | slug, index starting at 0 |

The lecturer editor sends the original description to prevent a stale edit from overwriting a newer change. An ownership change prevents future reads and edits. A page already open can retain its earlier snapshot until refreshed. Only the public description is editable. The dashboard reports current enrollment records and practice completion, not revenue or certificates.

Review decisions are recorded in lecturer_reviews with reviewer ID and timestamp. Declined accounts retain a blocked Pending role with a final Declined decision. Reopening a decision is outside this UI. Run scripts/create-admin.ps1 in PowerShell for interactive administrator setup. Use a separate host for the dashboard and verify identity outside the application.

Before approvals, ownership changes or paid grants, independently verify the identity and account ID against an authoritative organization record. Students can find their ID at the bottom of the dashboard. Pending lecturers see a request ID on registration. Confirm actual payment separately before granting access. Neither email nor ID proves identity or payment. Course ownership starts unassigned. Public lecturer names are illustrative catalog data and never establish ownership. Granting access creates the enrollment. Revocation removes it and resets progress.

## Controls reviewed

- Node scrypt with random 128-bit salts, N=32768, r=8, p=3 and constant-time comparison. Up to three concurrent hashes per application instance. Registration requires 15 characters and caps input at 128 UTF-16 code units. [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- The database holds only SHA-256 digests of random 256-bit session tokens. New login invalidates earlier sessions. Idle timeout is 30 minutes and absolute expiry is eight hours. HTTPS cookies are host-only, Secure, HttpOnly and SameSite=Lax. [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Each protected operation resolves the user from the session and checks the current role and relevant resource. SQL uses bound parameters. Updates check ownership or ordered progress in the write predicate. Practice assignments are server-only. [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- Strict schemas, an 8 KiB streamed JSON limit, exact-origin checks, Fetch Metadata checks and restrictive response headers. API responses are private and uncached. [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- Persistent fixed-window limits apply to all API traffic (600/min), authentication (60/min total, 8 attempts per normalized email per 15 minutes including successes), and protected actions (120/min per user). Client-supplied forwarding headers are ignored.

## Remaining risks before public deployment

1. High priority — Implement verified email, account recovery, privileged MFA and independent approval records before public onboarding. Duplicate registration responses can reveal account existence. Manual verification is required for lecturer and payment decisions.
2. High priority — Install TLS and edge abuse controls. The application limits cannot prevent connection exhaustion or targeted throttling of legitimate accounts. Add per-source controls at a trusted proxy. Test production proxy and cookie behavior in staging.
3. High priority — No payment processor or verified webhook exists. The admin grant is the trust boundary. Add transaction reconciliation and audited revocation before automated paid sales.
4. Operational — Use a supported Node release, monitor login failures, add tamper-resistant privileged audit logs and a session revocation console, and define retention and backup restoration procedures. SQLite and local rate limits are unsuitable for horizontally scaled deployments.
5. Content — Public outlines, pricing and thumbnails remain visible. Revocation prevents future server access but cannot recall downloaded materials. Practice completion is self-reported and is not proof of assessment or certification. Future videos require equivalent authorization and private delivery.
6. Browser hardening — The current CSP restricts framing, objects, base URLs and form targets. Add a tested nonce-based script policy and HSTS at the production edge. The automated tests do not replace an independent deployment review.

## Verification

After building, npm run test:security starts a loopback instance on port 32179 with an isolated temporary database. It simulates the external HTTPS Origin and checks cookie attributes without terminating TLS. Use a separate disposable data directory for Playwright, which registers random test accounts. Run npx playwright test --workers=1 with TEST_URL pointing to that test instance. Never point the suite at production. Run npm audit --omit=dev regularly. An advisory scan does not establish absence of vulnerabilities.
