# Supabase setup for the local fixes

Start with an isolated schema. Never seed an existing business database. The SQL in this checkout models the existing dispatch schema. Production types, mandatory columns, functions, old triggers, storage rules and host configuration have not been inspected. No SQL has been applied to a shared system.

## Before changing a database

1. Back up rows, role grants, policies, functions, publications and the storage object inventory. Restore the backup to a disposable, access-controlled project and verify a restore before any rollout.
2. Run `sql/000_inventory.sql` read-only there. Compare against `tests/integration/schema.sql` and `tests/integration/catalog-schema.sql`. Those fixtures define synthetic roles and a fake JWT function and must never be installed in Supabase. Inventory existing function overloads, types, column grants, old views, business triggers and API clients. Stop on a difference and write an explicit adapter or migration. A different RPC return type can require a versioned name.
3. Confirm UUID job keys and service IDs, a unique generated booking reference, time zone aware timestamps, and a required location per new booking. Verify `preferred_time` and `additional_notes`, a nullable locality and PIN, accepted urgency and status values, and that repeat household phone numbers are allowed. Separate requests create distinct customer rows to avoid merging family members. Confirm the operator's trusted dispatch channel still works with direct public access removed.
4. Verify service/area columns, supplier display consent, `spare_parts` columns, stock units, workshop address columns and the actual bucket names. Audit legacy inventory visibility before enabling the new active flag. Existing items default active to preserve storefront availability. Confirm the service catalogue supports nullable prices. Ensure a pricing label is present or use the additive column below.
5. Keep `sohan_private` outside exposed schemas. Test the least-privilege matrix in `docs/privacy.md`. Existing non-app grants and other publications need a separate owner review.

## Version order on the disposable restore

| Order | Source | Effect |
|---|---|---|
| 1 | `sql/001_privacy.sql` | Private helpers, shared quotas and dispatch table restrictions |
| 2 | `RECEIVE_BOOKING.sql` | Atomic required writes, durable key and receipt, 30-minute recovery |
| 3 | `FIND_BOOKING_RLS_FIX.sql` | Server-only status lookup by reference and canonical phone |
| 4 | `SUPABASE_REVIEWS_SETUP.sql` | Pending legacy records, verified writes, votes, cursor and moderation |
| 5 | `sql/005_catalog.sql` | Active public reads, pricing label, staff inventory and safe supplier names |
| 5b | `SUPABASE_WORKSHOP_SETUP.sql` | Active workshops and restricted staff writes |
| 6 | `sql/006_assets.sql` | Narrow bucket listings, server upload path and quota |
| 7 | `sql/007_indexes.sql` | Optional measured partial indexes on active public rows |

Inspect existing indexes, their definitions and blocking time on the disposable restore before step 7. Compare the actual request plans and write overhead. Use `sql/007_rollback.sql` only for the indexes this release added. See [the local catalogue measurements](docs/catalog-performance.md).

The old `SUPABASE_SEED_SPARE_PARTS.sql` entry is an inventory check. `SUPABASE_SEED_SERVICES_AND_AREAS.sql` contains example rows for a throwaway schema only. Keep its service area values out of migrations. Request a PostgREST schema refresh after any approved changes. If realtime is required, publish only `public.catalog_versions` for these website updates. Do not expose inventory rows to enable notifications. Verify delete events via version increments. Without publication the UI can re-read on focus after expiry and on explicit refresh.

## Environment contract

Use `.env.example` as a list of names. Configure each environment independently before building. Set APP_URL to the exact HTTPS origin, including any non-default port. Omit the legacy NEXT_PUBLIC_SITE_URL or give it the same value. Leave ALLOW_INDEXING disabled outside a verified production build. See [metadata and cache settings](docs/delivery.md). Add only exact authorized preview origins. HTTP is allowed for loopback tests. Set the public Supabase origin and publishable key for the correct project. Put the secret service key only in the server runtime secret manager. Configure a single trusted IP header only if the proxy strips user values and always overwrites it. The fallback is one shared quota per operation. Do not place a service key in the browser, error reports or CI logs.

Staff must have `app_metadata.role = staff` assigned by a trusted Supabase administrator. User-editable profile data grants no access. A client session lasts one tab. Revoke legacy staff sessions and confirm JWT refresh and revocation procedures on role changes. For image writes, the API checks the managed Auth user before writing an immutable, normalized WebP file. Use `sql/006_asset_inventory.sql` to count older candidates and verify all references and backups before any separate cleanup through the Storage API. Avoid deleting prior working images during an edit.

## Review transition and recovery

Only completed visits are eligible in this implementation. The owner must confirm this rule, the auto-approval of new verified reviews and the cookie-based voting rule. A visit and phone are required for private access. The public feed shows an initial, service and review content. No public card links to a booking. One vote is counted per review and random first-party browser cookie for 180 days. Clearing cookies or using another device can allow another vote. This is not proof of unique people.

On a restored database with a legacy reviews table, run `sql/004_inventory.sql`. Older rows remain private pending reconciliation. For local owner-provided JSON arrays use `node scripts/review-inventory.mjs source.json mirror.json`. The dry run groups normalized references under stable pseudonyms. It reports duplicate content, conflicting variants and missing or invalid fields. Add `--export` before the file names for a private, exclusive archive under `.local-evidence`. Retain the original files unchanged. Do not commit the report or archive. A pending group is a candidate for review only. Never infer missing scores, create new customer endorsements, or auto-approve browser drafts. Reconcile each group with a completed job, exact booking UUID, current moderation and tombstones before any owner-approved import. A database record takes precedence over a local copy. A removed review stays removed.

## API transition

Clients submit same-origin JSON to `POST /api/bookings` using actions `submit`, `recover` or `lookup`. Older direct writes and public lookups are disabled. The review API supports `GET` and `POST list` with aggregate counts, services, matched, reviews and a cursor. Use `POST eligible` followed by `POST save` or `DELETE` with a command UUID and the verified version. `PATCH` votes with a public review UUID. Stale versions and expired cursors get 409. Retry timeouts with the same command and payload. `GET /api/workshops` returns active rows or an explicit failure. Snapshot uploads return 405. A staff login cannot publish arbitrary snapshots. Deploy the matching application and database contract together only after an authorized rehearsal.

## Rollback

Pause affected API operations with `sql/002_pause_bookings.sql`, `sql/004_pause_reviews.sql` or `sql/005_pause_catalog.sql` on the disposable restore first. Preserve request receipts, review versions, deletions and submitted jobs. Reapply the corrected migration in order to resume. For a schema rollback restore the backup into a new isolated instance, reconcile subsequent accepted writes by reference and command UUID, validate roles and counts, then consider an owner-authorized cutover. Never re-enable the old broad grants to restore availability. Use phone support while writes are paused.
