/* ============================================================
   /api/suggest
   GET  → { ok, items: [ { id, url, name, note, ts } ] }  只回「已批准」
   POST { image: dataURL, name, note } → { ok, item }      新提交 = 待審批
   儲存：Vercel Blob（圖片）+ Upstash Redis HASH（文字資料）
   HASH key = jvm:suggestions，field = id，value = JSON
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

// HGETALL 可能回 [f, v, f, v, ...] 或 { f: v }
function parseItems(raw) {
  var out = [];
  if (Array.isArray(raw)) {
    for (var i = 0; i + 1 < raw.length; i += 2) {
      try { out.push(JSON.parse(raw[i + 1])); } catch (e) {}
    }
  } else if (raw && typeof raw === "object") {
    Object.keys(raw).forEach(function (k) {
      try { out.push(JSON.parse(raw[k])); } catch (e) {}
    });
  }
  return out;
}

function isApproved(it) { return !it.status || it.status === "approved"; }

// 只保留最新 MAX_ITEMS 條「非待審批」；待審批一律保留（等緊人手審）
async function trim() {
  var all = parseItems(await redis(["HGETALL", KEY]));
  if (all.length <= MAX_ITEMS) return;
  var pending = all.filter(function (it) { return it.status === "pending"; });
  var rest = all.filter(function (it) { return it.status !== "pending"; })
    .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); })
    .slice(0, Math.max(0, MAX_ITEMS - pending.length));
  var keep = {};
  pending.concat(rest).forEach(function (it) { keep[it.id] = 1; });
  var drop = all.filter(function (it) { return !keep[it.id]; }).map(function (it) { return it.id; });
  if (drop.length) await redis(["HDEL", KEY].concat(drop));
}

module.exports = async function handler(req, res) {
  var configured = Boolean(KV_URL && KV_TOKEN);

  try {
    if (req.method === "GET") {
      if (!configured) return res.status(503).json({ ok: false, error: "not_configured" });
      var items = parseItems(await redis(["HGETALL", KEY]))
        .filter(isApproved)
        .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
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

      var item = { id: id, url: blob.url, name: name, note: note, ts: Date.now(), status: "pending" };
      await redis(["HSET", KEY, id, JSON.stringify(item)]);
      await trim();

      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, item: item });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
