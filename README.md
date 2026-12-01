# JAVStarMeet · Photo Pose Picker

A single-page website that lets a customer:

1. **Pick how many photos** they want (1–12).
2. **Choose poses one by one** from a gallery of 80 poses.
3. **Draw randomly** with the 抽卡 (gacha) button — the drawn pose is added to the wishlist automatically.
4. **Review the Wishlist** and confirm it.
5. **Vote ♥ on favourite poses** — a live leaderboard shows the most-loved poses.
6. **Suggest a pose** — fans can upload a reference image with an optional note. Submissions
   are **held for review** and only appear publicly after the owner approves them.

Front end: plain HTML / CSS / JS (no build step). Backend: Vercel Serverless Functions
(`api/`) + Upstash Redis (vote counts, suggestion metadata) + Vercel Blob (suggestion images).

> Without the storage env vars the site still works — voting falls back to `localStorage`
> and uploading shows a friendly "not configured" message instead of breaking.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | Dark-luxury theme (wine + champagne-gold) |
| `app.js` | Flow logic (quantity → pick → gacha → wishlist → vote → suggest → review) |
| `poses.js` | Auto-generated pose manifest (80 entries) |
| `stars.js` | Auto-generated star-pose manifest (36 entries) |
| `poses/thumb/*.webp` | 480px grid thumbnails |
| `poses/full/*.webp` | 1080px lightbox images |
| `poses/star/thumb/*.webp` | 480px star-pose thumbnails |
| `poses/star/full/*.webp` | 1080px star-pose lightbox images |
| `api/votes.js` | `GET` site-wide vote counts · `POST` ±1 vote |
| `api/suggest.js` | `GET` approved suggestions · `POST` upload image + note (pending) |
| `api/admin.js` | `GET` all suggestions · `POST` approve / reject (needs `ADMIN_TOKEN`) |
| `package.json` | Serverless dependency (`@vercel/blob`) |

Wishlist state is saved in `localStorage`, so a refresh keeps it.

## Reviewing fan suggestions (admin)

Suggestions start as **待審批 (pending)** and are hidden from the public list until approved.

1. Open the hidden admin page: `https://<your-site>/#admin`
2. Enter your `ADMIN_TOKEN` (see below) to unlock.
3. Use the tabs (待審批 / 已批准 / 已拒絕 / 全部) and click **批准** or **拒絕**.

The token is remembered in `localStorage`; click **鎖定** to sign out.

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

### Enable the backend (vote + suggest + review)

Three things are needed. Stores are injected as env vars automatically once linked:

1. **Upstash for Redis** — Vercel dashboard → *Storage* → **Create Database → Upstash for Redis**
   (free tier), then **Connect** to the project. Injects `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
2. **Vercel Blob** — *Storage* → **Create → Blob**, then **Connect**. Injects `BLOB_READ_WRITE_TOKEN`.
3. **`ADMIN_TOKEN`** — *Project → Settings → Environment Variables* → add `ADMIN_TOKEN` with a
   secret of your choice. This is the password for the `/#admin` review page.

Redeploy after adding these.

## Regenerating pose images

From the repo parent folder (where the `FINAL/` folder lives). `FINAL/POSE/POSE_*.png`
becomes the 80 general poses and `FINAL/STAR_POSE/SSR_POSE_*.png` becomes the 36 star poses:

```bash
mkdir -p pose-picker/poses/thumb pose-picker/poses/full \
         pose-picker/poses/star/thumb pose-picker/poses/star/full

# 一般動作
for f in FINAL/POSE/POSE_*.png; do
  b=${f##*/}; n=${b#POSE_}; n=${n%.png}; out=$(printf "%03d" "$((10#$n))")
  cwebp -quiet -q 78 -resize 480 0  "$f" -o "pose-picker/poses/thumb/$out.webp"
  cwebp -quiet -q 82 -resize 1080 0 "$f" -o "pose-picker/poses/full/$out.webp"
done

# 星星 POSE
for f in FINAL/STAR_POSE/SSR_POSE_*.png; do
  b=${f##*/}; n=${b#SSR_POSE_}; n=${n%.png}; out=$(printf "%03d" "$((10#$n))")
  cwebp -quiet -q 78 -resize 480 0  "$f" -o "pose-picker/poses/star/thumb/$out.webp"
  cwebp -quiet -q 82 -resize 1080 0 "$f" -o "pose-picker/poses/star/full/$out.webp"
done
```

Update the matching entry counts in `poses.js` / `stars.js` if the number of source PNGs changes.
