# Webhooks and operating modes

Open `assets/js/config.js`. Select `demo`, `test` or `production`. For connected modes, set the matching public base URL to your n8n webhook base, such as `https://YOUR-N8N-HOST/webhook`. These bases are intentionally blank in the ZIP. Each endpoint path is appended to this base by the shared API module. A published staging workflow can use a standard webhook URL in **test** mode. Temporary test-listener URLs are suitable for an individual n8n node test.

| Method | Path after the base | What the frontend expects |
| --- | --- | --- |
| POST | `automania/enquiries` | Confirm durable storage with `{"saved":true,"submissionId":"<matching-uuid>"}`. Replaying the same payload and UUID returns its original receipt. |
| POST | `automania/studio/login` | Verify `email` and `password` on the server. Return `token`, ISO `expiresAt` and `user:{name,email}`. |
| GET | `automania/studio/records` | Return five arrays named `enquiries`, `clients`, `projects`, `documents` and `activity`. The overview counts and lists use these same arrays. |
| POST | `automania/studio/save` | Accept `collection`, `record`, `expectedVersion` and `mutationId`. Return `saved:true`, the committed record with its incremented version, and the matching activity entry. |
| POST | `automania/studio/logout` | Revoke the bearer on the server and return `{"loggedOut":true}`. |

Use `Accept: application/json` and send JSON POSTs with `Content-Type: application/json`. Records, save and logout require `Authorization: Bearer <session-token>`. Studio keeps the bearer in tab memory. An expired or denied session clears the protected register. Credentials are handled by the backend and the protected routes check authorisation on every request. CORS, the Pages route and search indexing settings each serve separate purposes.

The [backend guide](backend/README.md) includes complete request and response examples, the database field dictionary, per-field limits, session handling, rate limiting, CORS configuration, an optional acknowledgement email pattern, and staged acceptance tests. The PostgreSQL schema backs the unique submission ID, version and mutation constraints. A plain append-only sheet cannot provide those transaction guarantees by itself.
