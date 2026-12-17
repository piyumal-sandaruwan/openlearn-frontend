# OpenLearn course builder security review

## Deployment boundary

This build targets a single trusted Node host with persistent local SQLite storage. Use an actively supported Node LTS (22.12 or newer), run npm ci, npm run build and npm start. For local development use npm run dev -- --hostname 127.0.0.1. The database initializes on the first home page request.

Set OPENLEARN_ORIGIN to the exact external HTTPS origin without a trailing slash. The proxy must preserve Host, enforce TLS, reject unrecognized hosts, apply body and connection limits, and prevent direct public access to the Node port. Without a configured origin only matching loopback HTTP origins with explicit ports are accepted for API requests. Local cookies intentionally omit Secure. Use synthetic data on local HTTP. Never mix deployments in one database.

Use OPENLEARN_DATA_DIR for an absolute private persistent directory outside the project and public tree. The local default is .data. Restrict the directory to the service identity using filesystem ACLs. Protect backups and encrypt disks. Do not deploy a developer working directory or share a database between environments. No API key or signing secret is needed. Sessions use random opaque tokens. Keep runtime configuration server-side. Never prefix secrets with NEXT_PUBLIC_, place them in Next config env, or log bodies, cookies or passwords.

## Provisioning

Create the first administrator locally on the trusted host using node scripts/admin.mjs operator@example.org with the password supplied on standard input from a secure secret source. Use the same OPENLEARN_DATA_DIR as the server. This tool reads the process environment directly. It refuses to promote existing accounts. There are no default passwords. Keep administrative logins separate from student and lecturer browsing.

Except for /api/media, API operations use JSON POST to /api/<action> with the correct Origin and session cookie. The separate OpenLearn Admin app handles lecturer request reviews. Other administrative features remain API-only. Approved lecturers sign in at /sign-in?role=lecturer and use /dashboard/lecturer. The server checks the session and role on every dashboard request. The query restricts results to the current owner and groups progress before returning counts. No student roster or practice content is sent to the lecturer. Small cohorts may still reveal individual progress by inference. For a trusted administrative client, log in with email, password and role Admin. Keep the returned cookie private and call logout with an empty object when finished.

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

The lecturer editor sends the original description to prevent a stale edit from overwriting a newer change. An ownership change prevents future reads and edits. A page already open can retain its earlier snapshot until refreshed. For the original assigned catalog only the public description is editable. The dashboard reports current enrollment records and practice completion, not revenue or certificates.

Review decisions are recorded in lecturer_reviews with reviewer ID and timestamp. Declined accounts retain a blocked Pending role with a final Declined decision. Reopening a decision is outside this UI. Run scripts/create-admin.ps1 in PowerShell for interactive administrator setup. Use a separate host for the dashboard and verify identity outside the application.

Before approvals, ownership changes or paid grants, independently verify the identity and account ID against an authoritative organization record. Students can find their ID at the bottom of the dashboard. Pending lecturers see a request ID on registration. Confirm actual payment separately before granting access. Neither email nor ID proves identity or payment. The original catalog starts unassigned. Newly authored courses are owned by the authenticated lecturer. Public lecturer names are illustrative catalog data and never establish ownership. Granting access creates the enrollment. Revocation removes it and resets progress.

## Controls reviewed

- Node scrypt with random 128-bit salts, N=32768, r=8, p=3 and constant-time comparison. Up to three concurrent hashes per application instance. Registration requires 15 characters and caps input at 128 UTF-16 code units. [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- The database holds only SHA-256 digests of random 256-bit session tokens. New login invalidates earlier sessions. Idle timeout is 30 minutes and absolute expiry is eight hours. HTTPS cookies are host-only, Secure, HttpOnly and SameSite=Lax. [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Each protected operation resolves the user from the session and checks the current role and relevant resource. SQL uses bound parameters. Updates check ownership or ordered progress in the write predicate. Practice assignments are server-only. [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- Strict schemas, an 8 KiB streamed JSON limit for standard operations and a 2,100,000 byte cap for authenticated builder submissions, exact-origin checks, Fetch Metadata checks and restrictive response headers. API responses are private and uncached. [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- Persistent fixed-window limits apply to JSON API traffic (600/min), authentication (60/min total, 8 attempts per normalized email per 15 minutes including successes), and protected actions (120/min per user). Client-supplied forwarding headers are ignored.

## Remaining risks before public deployment

1. High priority — Implement verified email, account recovery, privileged MFA and independent approval records before public onboarding. Duplicate registration responses can reveal account existence. Manual verification is required for lecturer and payment decisions.
2. High priority — Install TLS and edge abuse controls. The application limits cannot prevent connection exhaustion or targeted throttling of legitimate accounts. Add per-source controls at a trusted proxy. Test production proxy and cookie behavior in staging.
3. High priority — No payment processor or verified webhook exists. The admin grant is the trust boundary. Add transaction reconciliation and audited revocation before automated paid sales.
4. Operational — Use a supported Node release, monitor login failures, add tamper-resistant privileged audit logs and a session revocation console, and define retention and backup restoration procedures. SQLite and local rate limits are unsuitable for horizontally scaled deployments.
5. Content — Public outlines, pricing and thumbnails remain visible. Revocation prevents future server access but cannot recall downloaded materials. Practice completion is self-reported and is not proof of assessment or certification. Private media delivery checks access on each new request.
6. Browser hardening — The current CSP restricts framing, objects, base URLs and form targets. Add a tested nonce-based script policy and HSTS at the production edge. The automated tests do not replace an independent deployment review.

## Lecturer course builder

Open /dashboard/lecturer/builder/new as an approved lecturer. Existing courses are under /dashboard/lecturer?view=courses. The original assigned catalog retains description-only editing. Courses authored here have a private working copy and an approved snapshot. The server adapts legacy drafts when read. Back up SQLite and media together before rollout.

Authenticated JSON POST actions use the session cookie and trusted Origin. A new draft uses an empty slug and version 0. Refresh the version after every mutation. The server checks lecturer ownership and the current version in an immediate transaction. A 409 means the client must resolve a conflict. Copy local changes before reloading. The JSON builder limit is 40 requests per lecturer per minute. The database allows 100 courses per owner and the schema allows 150 modules, 500 lessons and 2 MB serialized per draft. Enrolled courses lock the effective price and module IDs in order.

| Action | Payload | Effect |
| --- | --- | --- |
| save-draft | slug, version, draft | Private save, including revisions of published courses |
| submit | slug, version, draft | Validate, lock and queue the supplied revision |
| withdraw | slug, version | Reopen a pending submission |
| duplicate | slug, version | Create a private copy with fresh structure IDs |
| archive | slug, version | Stop discovery and enrollment while preserving enrolled access |
| restore | slug, version | Restore the last approved snapshot and discard pending edits outside review |
| delete-draft | slug, version | Delete a never-published draft |
| review-queue | page starting at 0 | Admin only. Returns up to five items containing slug, version, name and private draft |
| review-course | slug, version, decision, feedback | Admin only. Use Published or Changes Requested. Send feedback as a string, required for changes |

The separate admin app must proxy the last two actions with an authenticated admin session and preserve same-origin CSRF controls. Its interface is outside this change. Do not cache review responses or share the private draft with students. Approval reads the exact pending snapshot from storage. The old publish action is denied. Lecturer feedback persists while editing until resubmission. There is no immutable review history. Run npm run demo in the separate admin repository for a local sample administrator at http://localhost:3200.

Student actions use slug. The preview action exposes only released preview lessons to signed-in students. The content action requires enrollment and any required paid grant. The lesson-complete action adds a lesson ID in the lesson field. The assess action uses lesson to start a timed attempt and adds answers as arrays of option indexes to grade it. Answer keys and explanations stay out of student responses. Required quizzes must pass the higher of the course and quiz thresholds. Non-quiz completion is self-reported. Certificate eligibility is based on completed modules. No verified certificate issuance, proctoring, assignment collection or payment processing is included. Revocation removes lesson progress. Quiz attempt records persist across re-enrollment.

## Content and uploads

Rich text supports a small Markdown subset. The server uses sanitize-html with no allowed HTML tags. Rendering uses React text nodes and a fixed set of formatting elements. External links require HTTPS without embedded credentials. Review destinations for phishing. See [OWASP XSS prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).

The media endpoint accepts raw authenticated POST bodies with name and optional seconds query fields and requires Content-Length. GET lists owner media or streams an authorized id with range support. DELETE requires ownership and rejects saved references. Mutations check the request origin. Limits are 250 mutations and 600 reads per account per minute, 3,000 files and 50 GiB per lecturer. Uploads are streamed to UUID paths in a private media directory under OPENLEARN_DATA_DIR. The server checks names, allowed extensions, MIME types, declared and actual length, file signatures or UTF-8 and owner-scoped SHA-256 duplicates. MP4 and WebM are limited to 1 GiB each. PDF, JPEG, PNG and TXT are limited to 25 MiB each. Display durations come from the browser and are advisory. Files referenced by a free lesson are available to signed-in students even if another lesson uses the same asset.

**Before accepting untrusted production uploads**, quarantine files until scanning succeeds. Verify complete files with isolated format parsers, scan for malware, re-encode media, and use content disarm and reconstruction for PDFs. Signatures alone cannot detect malformed files or polyglots. This implementation serves accepted files immediately. Do not enable public uploads without these controls. Use isolated delivery infrastructure with private ACLs, authorization on every read and short-lived access grants. Enforce concurrent upload limits, timeouts, reserved disk quotas and orphan cleanup. Do not let a CDN cache authenticated content publicly. Test large transfers on the intended proxy. Downloads can be copied by authorized recipients. See [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

## Verification

After building, npm run test:security starts a loopback instance on port 32179 with an isolated temporary database. It simulates the external HTTPS Origin and checks cookie attributes without terminating TLS. Use a separate disposable data directory for Playwright, which registers random test accounts. Run npx playwright test --workers=1 with TEST_URL pointing to that test instance. Never point the suite at production. Run npm audit --omit=dev regularly. An advisory scan does not establish absence of vulnerabilities.

## Local passwordless demo

After npm run build, use npm run demo to start the isolated preview at http://127.0.0.1:3102/sign-in. Fixed sample Student, Lecturer and Admin identities are available to anyone with local demo access. The demo uses .data/demo, a dedicated cookie and a loopback-only origin. Shared demo activity persists across restarts. Use synthetic information only. Never publish or port-forward the demo. Stop the demo process to disable it. Regular servers reject demo login and administrative accounts always require credentials.
