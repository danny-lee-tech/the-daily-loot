# Post feedback (Pages Function + KV)

Each post ends with emoji reaction counters (`Interesting`, `Worked for me`, `Didn't work for me`). The UI calls a Cloudflare Pages Function at `/api/feedback`, which stores totals in Workers KV.

The Function expects a KV binding named **`FEEDBACK`**. Create the namespace with Wrangler, then declare the binding in `wrangler.toml` (Pages treats that file as the source of truth once it includes `pages_build_output_dir`).

## Prerequisites

- A Cloudflare account with this site deployed on **Cloudflare Pages**
- Node.js available locally (this repo already uses npm)
- Wrangler authenticated to that account

```bash
npx wrangler login
npx wrangler whoami
```

## 1. Create the KV namespace with Wrangler

From the repo root:

```bash
npx wrangler kv namespace create feedback
npx wrangler kv namespace create feedback --preview
```

Created namespaces:

| Namespace | Id |
| --- | --- |
| `feedback` | `b2048d172ca4411c87287b1424731954` |
| `feedback_preview` | `145b44a018a745c18659d02d2332d0c0` |

Confirm:

```bash
npx wrangler kv namespace list
```

## 2. Bind KV with `wrangler.toml`

There is no separate “bind” CLI command. Add the namespace ids to `wrangler.toml` so Pages attaches them on deploy.

If the project already existed in the dashboard, pull its current settings first:

```bash
npx wrangler pages download config the-daily-loot
```

Then declare the binding (already present in this repo):

```toml
name = "the-daily-loot"
pages_build_output_dir = "dist"
compatibility_date = "2025-08-07"

[[kv_namespaces]]
binding = "FEEDBACK"
id = "b2048d172ca4411c87287b1424731954"
preview_id = "145b44a018a745c18659d02d2332d0c0"

[[env.preview.kv_namespaces]]
binding = "FEEDBACK"
id = "145b44a018a745c18659d02d2332d0c0"
```

- Top-level `[[kv_namespaces]]` → production (and local via `wrangler pages dev`)
- `[[env.preview.kv_namespaces]]` → Pages preview/PR deployments

After this file is committed, prefer editing bindings here instead of the dashboard so the two do not drift.

## 3. Redeploy

Push `wrangler.toml` (and the Function code) to the production branch, or trigger a Pages redeploy. The `FEEDBACK` binding is applied on that deployment.

After deploy, open any post, scroll to **Was this useful?**, and cast a reaction. Counts should persist across refreshes.

## Local development notes

- `npm run dev` (`astro dev`) serves the static site only. `/api/feedback` will not exist there, so the feedback UI shows an unavailable state.
- To exercise the Function locally:

  ```bash
  npm run build
  npx wrangler pages dev dist
  ```

  The `FEEDBACK` binding comes from `wrangler.toml`. By default Wrangler uses local KV simulation unless you opt into remote bindings.

## API summary

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/feedback?slug=<slug>` | Read counts for a post |
| `POST` | `/api/feedback` | Cast, switch, or clear a vote |

`POST` body:

```json
{
  "slug": "petsmart",
  "reaction": "worked",
  "previous": null
}
```

Valid `reaction` values: `interesting`, `worked`, `didnt_work`. Send the same reaction again (client clears it) or pass `reaction: null` with `previous` set to remove a vote.

Related code:

- `wrangler.toml` — Pages project + `FEEDBACK` KV binding
- `functions/api/feedback.ts` — Pages Function
- `src/components/PostFeedback.tsx` — post UI
- `src/lib/feedback.ts` — shared reaction ids and vote math
