/* ============================================================
   /api/suggest
   GET  → { ok, items: [ { id, url, name, note, ts } ] }
   POST { image: dataURL, name, note } → { ok, item }
   儲存：Vercel Blob（圖片）+ Upstash Redis（文字資料）
   需要的環境變數（Vercel 連結 store 後自動注入）：
     BLOB_READ_WRITE_TOKEN
     KV_REST_API_URL / KV_REST_API_TOKEN
     或 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
   ============================================================ */

var put = require("@vercel/blob").put;

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var BLOB_TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
var KEY = "jvm:suggestions";
var MAX_ITEMS = 60;
var MAX_BYTES = 2.5 * 1024 * 1024; // base64 後約 3.3MB，留安全邊際（Vercel body 上限 4.5MB）

async function redis(command) {
  var r = await fetch(KV_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + KV_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });
  var data = await r.json();
  if (!r.ok || (data && data.error)) {
    throw new Error((data && data.error) || "redis_error");
  }
  return data ? data.result : null;
}

module.exports = async function handler(req, res) {
  var configured = Boolean(KV_URL && KV_TOKEN);

  try {
    if (req.method === "GET") {
      if (!configured) return res.status(503).json({ ok: false, error: "not_configured" });
      var raw = (await redis(["LRANGE", KEY, 0, MAX_ITEMS - 1])) || [];
      var items = raw.map(function (s) {
        try { return JSON.parse(s); } catch (e) { return null; }
      }).filter(Boolean);
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, items: items });
    }

    if (req.method === "POST") {
      if (!BLOB_TOKEN) return res.status(503).json({ ok: false, error: "upload_not_configured" });
      if (!configured) return res.status(503).json({ ok: false, error: "not_configured" });

      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(body.image || ""));
      if (!m) return res.status(400).json({ ok: false, error: "bad_image" });

      var buf = Buffer.from(m[2].replace(/\s/g, ""), "base64");
      if (!buf.length || buf.length > MAX_BYTES) {
        return res.status(413).json({ ok: false, error: "image_too_large" });
      }

      var contentType = m[1];
      var ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      var note = String(body.note || "").trim().slice(0, 300);
      var name = String(body.name || "").trim().slice(0, 40);
      var id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);

      var blob = await put("suggestions/" + id + "." + ext, buf, {
        access: "public",
        contentType: contentType,
      });

      var item = { id: id, url: blob.url, name: name, note: note, ts: Date.now() };
      await redis(["LPUSH", KEY, JSON.stringify(item)]);
      await redis(["LTRIM", KEY, 0, MAX_ITEMS - 1]);

      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, item: item });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
