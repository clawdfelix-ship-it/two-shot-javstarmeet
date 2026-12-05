/* ============================================================
   /api/order
   POST { items: [ { label, shot, thumb, kind } ] }
        → { ok, id, url }   產生 6 位短編號，長期保存
   GET  ?id=XXXXXX → { ok, order: { id, items, ts } }
   儲存：Upstash Redis HASH  key = jvm:orders，field = id，value = JSON
   環境變數（Vercel 連結 store 後自動注入）：
     KV_REST_API_URL / KV_REST_API_TOKEN
     或 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
   ============================================================ */

var crypto = require("crypto");

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var KEY = "jvm:orders";
var ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 去掉易混淆嘅 I L O 0 1
var ID_LEN = 6;
var MAX_ITEMS = 30;
var KINDS = { pose: 1, star: 1, any: 1, custom: 1 };
var SHOTS = { phone: 1, polaroid: 1 };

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

function makeId() {
  var s = "";
  for (var i = 0; i < ID_LEN; i++) {
    s += ALPHA[crypto.randomInt(0, ALPHA.length)];
  }
  return s;
}

function cleanStr(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}

// 只保留顯示需要嘅欄位，避免古怪／過大嘅 payload
function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  var out = [];
  for (var i = 0; i < items.length && out.length < MAX_ITEMS; i++) {
    var it = items[i] || {};
    var kind = cleanStr(it.kind, 12);
    if (!KINDS[kind]) continue;
    var shot = cleanStr(it.shot, 12);
    if (!SHOTS[shot]) shot = "";
    var label = cleanStr(it.label, 80);
    if (!label) continue;
    var thumb = cleanStr(it.thumb, 160);
    if (!/^[A-Za-z0-9._/-]+$/.test(thumb)) thumb = "";   // 只接受相對路徑
    out.push({ label: label, shot: shot, thumb: thumb, kind: kind });
  }
  return out;
}

module.exports = async function handler(req, res) {
  var configured = Boolean(KV_URL && KV_TOKEN);

  try {
    if (req.method === "GET") {
      if (!configured) return res.status(503).json({ ok: false, error: "not_configured" });
      var q = req.query || {};
      var id = cleanStr(q.id, 16).toUpperCase();
      if (!/^[A-Z0-9]{4,16}$/.test(id)) {
        return res.status(400).json({ ok: false, error: "bad_id" });
      }
      var raw = await redis(["HGET", KEY, id]);
      res.setHeader("Cache-Control", "no-store");
      if (!raw) return res.status(404).json({ ok: false, error: "not_found" });
      var order = typeof raw === "string" ? JSON.parse(raw) : raw;
      return res.status(200).json({ ok: true, order: order });
    }

    if (req.method === "POST") {
      if (!configured) return res.status(503).json({ ok: false, error: "not_configured" });

      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var items = cleanItems(body.items);
      if (!items.length) return res.status(400).json({ ok: false, error: "empty_items" });

      /* 揀一個未用過嘅短編號（最多試 6 次） */
      var id2 = "";
      for (var t = 0; t < 6; t++) {
        var cand = makeId();
        var exists = await redis(["HEXISTS", KEY, cand]);
        if (!exists) { id2 = cand; break; }
      }
      if (!id2) return res.status(500).json({ ok: false, error: "id_conflict" });

      var orderRec = { id: id2, items: items, ts: Date.now() };
      await redis(["HSET", KEY, id2, JSON.stringify(orderRec)]);

      /* 用返當前 host 砌同事可開嘅連結 */
      var proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
      var host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      var url = host ? proto + "://" + host + "/order.html?id=" + id2 : "/order.html?id=" + id2;

      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, id: id2, url: url });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
