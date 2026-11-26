# Connect enquiries and Automania Studio

The static website works in demo mode as delivered. The included n8n workflow and PostgreSQL schema provide the live service for storing enquiries, staff access, record changes and the Studio overview. They contain no client records or configured credentials.

| File | Purpose |
| --- | --- |
| `automania-n8n.json` | Import one workflow containing five webhook triggers, a request validator, a parameterised database operation and two response paths. |
| `schema.sql` | Install the private schema, record store, operator and session functions, uniqueness constraints and runtime privileges. |
| `provision-staff.py` | Create a staff account or rotate its password using an operator connection and a hidden prompt. |
| `acceptance.sql` | Exercise the database contract with fictional records inside a transaction that rolls back. |

## Establish the test environment

1. Create a dedicated PostgreSQL 14+ database or Supabase project for testing. Use UTF-8, TLS and an owner able to install `pgcrypto` and create a group role. Apply `schema.sql` as that owner. The install creates a private schema named `automania_private`. Keep it outside Supabase’s exposed Data API schemas.
2. Create a dedicated database login with membership in the existing `automania_api` group. For example, use the SQL below, then set its database password through your provider’s credential manager or the `psql` command `\password automania_n8n`. The group can invoke only the workflow entry function within the private schema. Verify that the dedicated login can connect.
3. On a trusted operator machine, set the PostgreSQL connection host, port, database, operator user and trusted CA through libpq settings or a service file. Use your database password manager or `.pgpass` with restricted permissions. Run `python provision-staff.py` in an environment with `psycopg` 3 installed. It prompts for the staff email, name and Studio password. Re-running it for an existing email rotates the password, enables the account and revokes its sessions. This optional operator dependency is separate from the build-free website.
4. In n8n, import `automania-n8n.json` from file. Attach a PostgreSQL credential for the **test runtime login** to the node named **Automania database**. Use TLS with certificate verification. For Supabase, copy the connection details from **Connect**. Use the direct connection where IPv6 is available, or the session pooler on port 5432 on an IPv4-only host. For that pooler, use your dedicated login with the project reference in the username as directed by Supabase. Keep operator credentials in your administration environment.
5. Set **Allowed Origins (CORS)** on **all five** Webhook nodes to the exact browser origin for the test frontend. Also set the same origin in the database as shown below. The initial value is `https://automania.cloud`. Origins contain the scheme, host and any nondefault port. A GitHub repository path is never part of an origin. For multi-origin staging, set exact comma-separated origins in n8n and individual array elements in the database. A server-side origin check rejects an explicitly unrecognised Origin. Bearer authentication controls protected routes, including for clients that omit the Origin header.
6. Keep successful, failed and manual execution payload storage and progress saving disabled in workflow settings as supplied. Keep pin data empty. If you operate the proxy, n8n or PostgreSQL, exclude request bodies, authorization headers, bind-parameter values and returned tokens from logs, tracing, replay and error integrations. Use a private n8n project, HTTPS and restricted credentials.
7. For a full staged browser test, publish this workflow in a dedicated staging n8n environment backed by the test database. In `assets/js/config.js`, use **test** mode and set `bases.test` to that deployment’s HTTPS webhook base. The five shared relative path values are already provided. The multi-route Studio needs its five triggers available together. A temporary `/webhook-test/` listener is useful for checking one route while the n8n editor is listening. A published staging workflow can use regular `/webhook/` URLs even though the website is in test mode.
8. Exercise the acceptance checks below. Once they pass, repeat the installation with separate production credentials, staff accounts, database, HTTPS origin and published workflow. Set `bases.production` to the production HTTPS webhook base and set `mode` to `production`. On a shared n8n instance, prefix each of the five staging workflow paths with `staging/`, then append `/staging` to `bases.test`. The shared relative path values can stay the same. Take the test workspace offline or keep it private when finished.

```sql
-- Run once as a database administrator.
CREATE ROLE automania_n8n LOGIN;
GRANT automania_api TO automania_n8n;

-- Example for local testing on an isolated test database.
UPDATE automania_private.settings
SET allowed_origins = ARRAY['http://localhost:8000']
WHERE singleton;
```

Keep the public enquiry trigger unauthenticated to accept website leads. n8n validates each JSON submission, and a single database transaction inserts the enquiry and its activity before returning a receipt. For staff sign-in, a bcrypt cost-12 digest is verified on the server. Passwords are limited to 72 UTF-8 bytes. Each successful login issues a cryptographically random 256-bit bearer with a two-hour absolute expiry. The database stores its SHA-256 digest. Every protected operation checks the token, its expiry and the staff account. Disabling the account or removing its server session revokes access.

## Browser and proxy behaviour

Use an HTTPS production frontend and HTTPS webhook endpoint. Configure the gateway for `GET`, `POST` and `OPTIONS`, the `Authorization` and `Content-Type` request headers, and the exact allowed origin. Use one layer to emit CORS headers so the browser sees a single `Access-Control-Allow-Origin` value. n8n's Webhook CORS option covers actual cross-origin requests. Test preflight separately on your installed gateway/n8n version. Apply `Cache-Control: no-store` to data and session responses and bypass CDN caching on these paths.

The database enforces six sign-in attempts per email per 10 minutes, 60 sign-in attempts per minute across accounts, five new enquiries per email per 15 minutes and 100 new enquiries per minute across the service. Windows are fixed. Adjust these ceilings for the expected workload. The workflow bounds JSON to 384 KiB and checks field types before PostgreSQL. Set a comparable maximum request body and connection/timeout limits at the edge. Where the provider supports it, apply per-IP rate limiting there using its trusted client address.

## HTTP contract

The path suffixes below follow the default import. Successful responses and errors are JSON objects. Each error has an `error` string.

| Method | Suffix | Request | Successful reply |
| --- | --- | --- | --- |
| POST | `automania/enquiries` | Public enquiry JSON | `201` for a new save or `200` for an identical replay, `{"saved":true,"submissionId":"<uuid>"}` |
| POST | `automania/studio/login` | `{"email":"<staff email>","password":"<staff password>"}` | `200`, `{"token":"<opaque bearer>","expiresAt":"<ISO timestamp>","user":{"name":"…","email":"…"}}` |
| GET | `automania/studio/records` | `Authorization: Bearer <token>` | `200`, `{"enquiries":[],"clients":[],"projects":[],"documents":[],"activity":[]}` populated from stored records |
| POST | `automania/studio/save` | Bearer and `{"collection":"clients","record":{…},"expectedVersion":0,"mutationId":"<uuid>"}` | `200`, `{"saved":true,"record":{…},"activity":{…}}` |
| POST | `automania/studio/logout` | Bearer, optionally `{}` | `200`, `{"loggedOut":true}` after revocation |

Send `Content-Type: application/json` on submissions, sign-in and changes. Send the bearer through the `Authorization` header. Status codes include `401` for invalid or expired sessions, `403` for a disallowed browser origin, `404` for a missing target, `409` for revision/duplicate-key conflicts, `413` for oversized bodies, `415` for unsupported content types, `422` for invalid data, `429` for rate limits and `503` for database or connection failures.

### Enquiry body

```json
{
  "submissionId": "1dc6540c-74ec-4c07-a9bb-15643c5a3e2c",
  "fullName": "Example Person",
  "businessName": "Example Business",
  "email": "enquiries@example.invalid",
  "phone": "",
  "industry": "Professional consulting",
  "service": "Business Automation",
  "challenge": "The same booking is typed into two registers.",
  "currentSystems": "Shared spreadsheet",
  "preferredContact": "Email",
  "budget": "",
  "additional": "",
  "consent": true,
  "consentVersion": "2026-11-25"
}
```

Each enquiry keeps its public `submissionId` as its record ID. Full name (100), business name (160), email (254), challenge (3,000), contact preference and current affirmative consent are required. Phone (40) is required for `Phone` or `WhatsApp`. Industry and service each allow 120 characters. The limits for current systems, budget and additional information are 2,000, 100 and 3,000. Keep the same UUID and payload on a retry. Two simultaneous requests for that UUID share one insert. Changing a registered submission’s payload returns `409`. Its original public receipt remains valid after staff change its status.

### Record and document fields

| Collection | Saved fields and rules |
| --- | --- |
| Common | UUID `id`, positive integer `version`, server-owned ISO `createdAt` and `updatedAt`. New writes use `expectedVersion: 0`. A subsequent write must match the latest version. |
| `enquiries` | Public body and `status`. Initial status is `New`. Staff can update only status to `New`, `In review`, `Contacted` or `Closed`. |
| `clients` | `name` (160, required), `contact` (100), `email` (254), `phone` (40), `notes` (3,000). |
| `projects` | `name` (160), existing `clientId`, `status` (`Planned`, `Active`, `On hold`, `Complete`), `deliverables` and `actions` (3,000 each), and up to 50 milestones. Each milestone has a distinct UUID `id`, required `title` (200), optional `due` date and `status` of `Open` or `Done`. |
| `documents` | UUID `id`, `type`, `reference` (80, case-insensitively unique within type), optional existing `clientId`, recipient text snapshot, `recipientDetails`, date, status, subject and integer `totalCents`. `projectId` can link to an existing project belonging to the selected client. |
| `activity` | Server-generated UUID `id`, `collection`, `recordId`, `clientId` (empty when unlinked), `description` and ISO `createdAt`. A public enquiry insert or committed change creates one entry. A replay returns the original event. |

Financial amounts are integer ZAR cents. Tax rates use integer basis points. The validator rebuilds final values from editable inputs and checks the frontend’s quoted total. Each document or statement permits 100 rows. Valid statuses are `Draft`, `Issued` and `Void`. Invoices also allow `Paid`. Quotations, proposals, agreements and handovers also allow `Accepted`.

| Document types | Contents |
| --- | --- |
| `quotation`, `pro-forma`, `invoice` | Each `items` row contains `description`, `quantity`, `unitCents` and calculated `lineCents`. Quantities allow three decimal places from 0.001 to 10,000. Unit price allows 0–100,000,000 cents. Rounded lines sum to `subtotalCents`. `taxBasisPoints` (0–10,000) applies once with half-up rounding. `taxCents` and `totalCents` are calculated. `dueDate` and `notes` are optional. Invoices also store `paidCents` and `balanceCents`. `Paid` requires the entire nonzero amount to be settled. |
| `receipt` | `paymentFor`, `paymentMethod`, optional `paymentReference`, `amountCents`, `notes`. Total equals amount received. |
| `statement` | Signed `openingCents`, optional `periodStart`, `entries` with date, description and one positive debit or credit amount. Entries sort by date. Total equals opening plus debits less credits. An opening-only statement can have an empty `entries` array. Opening, individual entries and absolute closing balance have a 10,000,000,000,000-cent limit. |
| `letter` | Subject, `sections.salutation`, required `sections.body`, `sections.closing`. |
| `proposal` | Subject, `sections.summary` (required), `scope`, `deliverables`, `delivery`, `commercial`, `nextStep`. |
| `agreement` | Subject, `sections.parties` (required), `scope`, `responsibilities`, `commercial`, `duration`, `approval`. |
| `handover` | Subject, `sections.summary` (required), `deliverables`, `ownership`, `openItems`, `acceptance`. |

A change ID identifies one normalized change by one staff account. The transaction checks the current revision, writes the record, appends activity and retains its reply together. Retrying that change returns the original reply. Altering its normalized payload or saving a stale revision returns `409`. After a conflict, preserve the user’s input, fetch the latest version and reconcile the edit before sending a new change ID.

## Establish the live cutover

Export an encrypted backup from any existing owner workspace before replacing its site. Keep it in private, owner-controlled storage. The prior owner's vault and browser-local records have a separate data format. Start the new database empty. If the owner elects to migrate private records, open the prior workspace with their authorization and map clients first, then projects, documents and activity. Preserve client links, dates, references and integer cents. Keep historical samples in the demo environment. Reconcile counts and issued totals with the owner before retiring the prior workspace. Keep migration materials and credentials off the public branch.

The included SQL store provides transactions, uniqueness and version checks. A sheet can receive reports or an enquiry mirror after a committed save. If acknowledgement email is added later, enqueue one job per saved `submissionId` and record successful delivery separately. The supplied workflow confirms the database commit.

## Operations and acceptance

The stored functions use a fixed PostgreSQL search path, and the n8n login has no direct business-table grants. Keep the runtime role out of anonymous/authenticated grants. Restrict workflow editing because editors can use the bound credential. Disable departed staff and revoke their sessions transactionally. Schedule expiry cleanup. Set enquiry, document, mutation receipt and backup retention according to business purpose. A mutation receipt can contain an earlier version of a record. Include those receipts, notes, activity descriptions, backups and any optional mailer records when handling an authorised correction or erasure.

```sql
-- Run under a trusted maintenance role at a suitable interval.
DELETE FROM automania_private.sessions WHERE expires_at <= now();
DELETE FROM automania_private.rate_buckets WHERE expires_at <= now();
```

The snapshot endpoint returns the full record set. Introduce filtered, paginated endpoints and server-calculated overview totals together if the dataset grows beyond a comfortable single response. Use staging to measure response size and elapsed time against the actual deployment.

| Staging acceptance check | Expected evidence |
| --- | --- |
| Install the schema and run `psql -v ON_ERROR_STOP=1 -f acceptance.sql` as operator | The script opens a test transaction, checks the database contract and privileges, and rolls back. |
| Test from the allowed frontend and an unrelated origin | Allowed preflight accepts the intended method and request headers. POST/GET returns one correct origin and JSON. The unrelated origin cannot read records or submit an accepted cross-origin request. |
| Submit an enquiry, retry its ID, then change content with that ID | A new response, replayed response and `409`. One enquiry and one creation activity appear in Studio. |
| Sign in, create a client and project, update a milestone, issue an invoice and add a part payment | Lists and overview totals agree after refresh. Document balance equals total less paid amount. |
| Save one mutation twice, then submit independent edits from the same starting version | The retry reproduces the original reply. Exactly one of the independent edits increments that revision. |
| Expire or revoke a staging session, then exercise records, save and logout | Protected paths return `401`. Successful logout invalidates the bearer immediately. |
| Suspend the staging database connection during a write, restore it and retry | The page retains the draft and confirms only a matching committed response. The stable ID prevents duplicate records. |
| Inspect workflow settings, retained executions, gateway logs and database grants | Payloads and authorization headers stay out of telemetry. The runtime login can invoke only the intended entry function within the private schema. |

The shipped workflow structure and its embedded input/financial validator were inspected and exercised locally. n8n import, PostgreSQL execution, provider TLS/preflight, live submissions and staff sessions require the isolated installation and checks above. No live provider received enquiry or staff information during preparation.

## Reference documentation

Provider instructions are available in [n8n Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/), [Respond to Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/), [n8n PostgreSQL query parameters](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.postgres/), [n8n workflow settings](https://docs.n8n.io/workflows/settings/), [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres) and [PostgreSQL pgcrypto](https://www.postgresql.org/docs/current/pgcrypto.html).
