# JAVStarMeet · Photo Pose Picker

A single-page, dependency-free website that lets a customer:

1. **Pick how many photos** they want (1–12).
2. **Choose poses one by one** from a gallery of 73 poses.
3. **Draw randomly** with the 抽卡 (gacha) button — the drawn pose is added to the wishlist automatically.
4. **Review the Wishlist** and confirm it.

Static site: plain HTML / CSS / JS. No build step. Deploys to Vercel as-is.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | Dark-luxury theme (wine + champagne-gold) |
| `app.js` | Flow logic (quantity → pick → gacha → wishlist → confirm) |
| `poses.js` | Auto-generated pose manifest (73 entries) |
| `poses/thumb/*.webp` | 480px grid thumbnails |
| `poses/full/*.webp` | 1080px lightbox images |

State is saved in `localStorage`, so a refresh keeps the wishlist.

## Local preview

```bash
cd pose-picker
python3 -m http.server 8080
# open http://localhost:8080
```

## Deploy (GitHub → Vercel)

```bash
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Then in Vercel: **New Project → Import the repo → Framework Preset: Other → Deploy**.
No build command or output directory needed.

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
