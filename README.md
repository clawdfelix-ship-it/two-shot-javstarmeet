# JAVStarMeet · Photo Pose Picker

A single-page website that lets a customer:

1. **Pick how many photos** they want (1–12).
2. **Choose poses one by one** from a gallery of 73 poses.
3. **Draw randomly** with the 抽卡 (gacha) button — the drawn pose is added to the wishlist automatically.
4. **Review the Wishlist** and confirm it.
5. **Vote ♥ on favourite poses** — a live leaderboard shows the most-loved poses.
6. **Suggest a pose** — fans can upload a reference image with an optional note.

Front end: plain HTML / CSS / JS (no build step). Backend: Vercel Serverless Functions
(`api/`) + Upstash Redis (vote counts, suggestion metadata) + Vercel Blob (suggestion images).

> Without the storage env vars the site still works — voting falls back to `localStorage`
> and uploading shows a friendly "not configured" message instead of breaking.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | Dark-luxury theme (wine + champagne-gold) |
| `app.js` | Flow logic (quantity → pick → gacha → wishlist → vote → suggest) |
| `poses.js` | Auto-generated pose manifest (73 entries) |
| `poses/thumb/*.webp` | 480px grid thumbnails |
| `poses/full/*.webp` | 1080px lightbox images |
| `api/votes.js` | `GET` site-wide vote counts · `POST` ±1 vote |
| `api/suggest.js` | `GET` suggestions · `POST` upload image + note |
| `package.json` | Serverless dependency (`@vercel/blob`) |

Wishlist state is saved in `localStorage`, so a refresh keeps it.

## Local preview

```bash
cd pose-picker
python3 -m http.server 8080
# open http://localhost:8080
```

> `python3 -m http.server` only serves the static front end — `api/*` will 404, so voting
> falls back to local mode. To run the functions locally, use `vercel dev` after linking
> the storage (below).

## Deploy (GitHub → Vercel)

```bash
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Then in Vercel: **New Project → Import the repo → Framework Preset: Other → Deploy**.
No build command or output directory needed — Vercel auto-detects `api/` as Serverless Functions.

### Enable the backend (vote + suggest)

Two stores are required, both injected as env vars automatically once linked:

1. **Upstash for Redis** — Vercel dashboard → *Storage* → **Create Database → Upstash for Redis**
   (free tier), then **Connect** to the project. Injects `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
2. **Vercel Blob** — *Storage* → **Create → Blob**, then **Connect**. Injects `BLOB_READ_WRITE_TOKEN`.

Redeploy after connecting the stores.

## Regenerating pose images

From the repo parent folder (where `Final_Pose/` lives):

```bash
mkdir -p pose-picker/poses/thumb pose-picker/poses/full
for f in Final_Pose/POSE_*.png; do
  b=${f##*/}; n=${b#POSE_}; n=${n%.png}; out=$(printf "%03d" "$((10#$n))")
  cwebp -quiet -q 78 -resize 480 0 "$f"  -o "pose-picker/poses/thumb/$out.webp"
  cwebp -quiet -q 82 -resize 1080 0 "$f" -o "pose-picker/poses/full/$out.webp"
done
```
