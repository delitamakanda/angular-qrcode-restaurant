# Mock API

`db.json` is served by `json-server` locally and by the Cloudflare Pages Function (`functions/api`) when deployed.

**Known gap:** `POST /api/orders` is validated only by the Cloudflare Function (`functions/api/_validation.ts`: 400 for an invalid body, 422 with an `errors` list for an invalid payload, totals recomputed server-side). Locally, `json-server` stores any body without validation.
