# Data handling and verification

Local design decisions require the owner's confirmation against actual business and legal retention requirements. These are engineering defaults for a disposable setup. They do not establish a live retention policy.

| Data | Purpose and access | Persistence, minimization and deletion |
|---|---|---|
| Name and phone | Customer submits to the booking transaction. Verified lookups use reference plus phone. Dispatch operator access belongs in the existing trusted channel. | Supabase customer record. No automatic household merge. Use a canonical mobile number. No name or phone in browser storage, links, reports or logs. Review for erasure after dispatch, warranty and legal needs expire. |
| Address, locality, visit preference and notes | Customer and operator need scheduling details. The optional note is for dispatch. | Job plus required location transaction. Omit notes from the status history, public reviews, model and analytics. Purge contact and location details with the matching job after a retention review. |
| Reference, UUID and history | Server issues a durable receipt. Verified customer can read actual status and customer-safe history. | Phone stays in a POST body. Compatible deep links contain only the reference and require verification. Treat browser history as sensitive. Redact query strings at the host. Session recovery UUID expires after 30 minutes. Keep database replay receipts while a retry is possible and retain tombstones when archiving. |
| Review text and votes | Verified completed visit writes through an API. Public readers receive only an initial, service and review fields. Owner can withhold a record. | Never save drafts automatically. Incomplete legacy reviews stay pending. Soft deletion, versions and invalidation prevent stale resurrection. Review and anonymize private links when deleting a job. Cookie lifetime 180 days. Vote records use review-specific pseudonyms. Retain with the review or erase on a verified request. |
| Stock and pricing | Public customers can see prices, available units, supplier display name, product and service details. Trusted staff can edit parts and workshops. | Public RPC omits supplier IDs, purchase prices and reorder levels. Staff-only fields are read on demand behind RLS. Remove obsolete catalogue records after reference review. Preserve aliases for legitimate links. |
| Uploaded photos | Managed Auth verifies staff. Server re-encodes a single bounded photo and selects its immutable path. | Public buckets are unsuitable for private documents. Obtain permission for photos. Remove identifying content before upload. New files lose metadata. Audit unreferenced versions after seven days. Confirm every reference before cleanup. |
| Assistant | Customer asks about public services, parts and coverage. Private booking access uses the separate form. | Conversation is in page memory, capped and cleared on close or reset. No local history or saved tracking credentials. Keep model inputs limited to public intent tokens. Confirm provider retention before enabling. |
| Preferences and cart | Local customer convenience. Staff access is separate. | Language and theme are optional. The versioned cart saves only IDs, quantities, a version and last update time, expiring 30 days after writing. It validates each restore and caps the cart at 100 distinct lines and 9,999 units per line. Clear from the drawer on a shared device. Old private drafts are never auto-uploaded or reused. The site offers an explicit removal action. Staff tokens use tab session storage and local sign-out. |
| Quotas and operational logs | Server tracks a shared or proxy-derived scope. Optional diagnostics for operators. | Minute buckets are lazily pruned after two minutes in batches. A daily IP-derived value is pseudonymous, not anonymous. Avoid raw header logging. Optional operation logs contain request ID, operation, duration and status only. Set short retention and restrict access. |
| Analytics | Optional aggregate usage of known routes and calls to action. | No raw route, destination, search, contact, booking, transcript or content fields. Leave tags off until consent, automatic events, container configuration and provider retention have been reviewed. |

## Verified local roles

| Operation | Anonymous | Ordinary authenticated user | Trusted staff | Service entry point |
|---|---|---|---|---|
| Active services, areas and workshops | Read | Read | Read, including inactive workshops | Public columns only |
| Inventory projection | Read | Read | Read | Explicit public RPC |
| Purchase price and reorder level | Denied | No rows | Allowed | No public response |
| Edit workshop or inventory | Denied | Denied | Allowed by trusted JWT and database policies | No public snapshot POST |
| Write public object directly | Denied | Denied | Denied | Bounded server image upload only |
| Read raw customer, dispatch, review and voter rows | Denied | Denied | Denied to browser staff | Restricted API functions |
| Request or recover job, verified tracking and reviews | Through validated API | Same | Same | Role-restricted functions with independent validation and shared quotas |

Tests use synthetic SQL roles under PGlite with a simulated managed JWT function, disposable PostgreSQL concurrency tests, HTTP contracts and a local browser. An authenticated claim left behind by a role switch cannot grant anonymous access. The test deliberately includes historical permissive policies. This does not verify the hosted project's grants, session lifetimes, RLS, publication or Storage service. A service key is powerful even when the application restricts its use. Restrict access in the secret manager, rotate on personnel changes or exposure, verify the new version in staging, then revoke the prior version. Revoke any old client sessions using the identity provider. Keep emergency recovery access separately controlled.

## Deployment evidence still needed

- Capture the host's valid certificate chain, HTTPS redirect, HSTS scope, cache configuration and proxy header handling. The application accepts HTTPS database origins and loopback HTTP. Browser headers and CSP report-only checks cannot prove the edge configuration.
- Verify Supabase API and Storage TLS, internal PostgreSQL TLS with certificate validation, encryption of volumes and buckets, key ownership, access audit, and backup encryption. Record backup region, retention, access grants, test restore and actual recovery times. All provider-side settings remain unknown.
- Review data-processing terms, deletion propagation, cookies and tag configuration. Verify redacted logs in CDN, server, provider and error tracking. Keep preview, production and local projects and credentials separate.
- No field encryption requirement was supplied. No custom encryption has been added. If required later, specify data classification and search needs before choosing managed KMS-backed envelope encryption, versioned ciphertext, separate managed keys, rotation and recovery tests. Hashing the rate scope or a vote is not encryption.

Reference guidance for operator verification includes [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [API keys](https://supabase.com/docs/guides/api/api-keys), [Next.js 15 data security](https://nextjs.org/docs/15/app/guides/data-security), [CSP](https://nextjs.org/docs/15/app/guides/content-security-policy), [OWASP file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [cryptographic storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html).
