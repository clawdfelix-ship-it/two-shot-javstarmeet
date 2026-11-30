/* ============================================================
   /api/allowed  — 動作開放清單（女優審批）
   GET  → { ok, allowed: [1,2,3] | null, ts, canEdit }
        allowed = null 表示「未設限制，全部開放」
        ?t=<token> 或 Authorization: Bearer <token> → 驗證通過時 canEdit = true
   POST { allowed: [..] } 或 { reset: true } → { ok, allowed, ts }
        需要 REVIEW_TOKEN 或 ADMIN_TOKEN
   儲存：Upstash Redis（Vercel Marketplace「Upstash for Redis」）
   需要的環境變數：
     REVIEW_TOKEN（女優審批連結用）
     ADMIN_TOKEN（後台管理密碼）
     KV_REST_API_URL / KV_REST_API_TOKEN
     或 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
   ============================================================ */

var crypto = require("crypto");

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
var REVIEW_TOKEN = process.env.REVIEW_TOKEN || "";
var KEY = "jvm:allowed";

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

function tokenFrom(req) {
  var h = req.headers["authorization"] || "";
  if (h.indexOf("Bearer ") === 0) return h.slice(7).trim();
  var x = String(req.headers["x-review-token"] || "").trim();
  if (x) return x;
  return String((req.query && req.query.t) || "").trim();
}

function eq(a, b) {
  a = Buffer.from(String(a));
  b = Buffer.from(String(b));
  if (!a.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function canEdit(given) {
  if (!given) return false;
  return (!!ADMIN_TOKEN && eq(given, ADMIN_TOKEN)) || (!!REVIEW_TOKEN && eq(given, REVIEW_TOKEN));
}

/* 只接受 1–999 嘅整數，去重、排序 */
function cleanList(arr) {
  if (!Array.isArray(arr)) return null;
  var seen = {};
  var out = [];
  arr.forEach(function (v) {
    var n = parseInt(v, 10);
    if (!Number.isInteger(n) || n < 1 || n > 999) return;
    if (seen[n]) return;
    seen[n] = 1;
    out.push(n);
  });
  out.sort(function (a, b) { return a - b; });
  return out;
}

function parseStored(raw) {
  if (!raw) return null;
  try {
    var o = JSON.parse(raw);
    if (!o || !Array.isArray(o.n)) return null;
    return { n: o.n, ts: o.ts || 0, by: o.by || "" };
  } catch (e) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!KV_URL || !KV_TOKEN) return res.status(503).json({ ok: false, error: "not_configured" });

  try {
    var edit = canEdit(tokenFrom(req));

    if (req.method === "GET") {
      var cur = parseStored(await redis(["GET", KEY]));
      var out = {
        ok: true,
        allowed: cur ? cur.n : null,
        ts: cur ? cur.ts : 0,
        canEdit: edit,
      };
      /* 後台要求時，回傳女優審批連結（帶 REVIEW_TOKEN） */
      if (edit && String((req.query && req.query.link) || "") === "1") {
        var host = req.headers["x-forwarded-host"] || req.headers.host || "";
        var proto = req.headers["x-forwarded-proto"] || "https";
        out.link = REVIEW_TOKEN
          ? proto + "://" + host + "/review.html?t=" + encodeURIComponent(REVIEW_TOKEN)
          : "";
      }
      return res.status(200).json(out);
    }

    if (req.method === "POST") {
      if (!edit) return res.status(401).json({ ok: false, error: "unauthorized" });

      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var payload;
      if (body.reset === true) {
        await redis(["DEL", KEY]);
        return res.status(200).json({ ok: true, allowed: null, ts: 0 });
      }

      var list = cleanList(body.allowed);
      if (!list) return res.status(400).json({ ok: false, error: "bad_list" });

      var by = eq(tokenFrom(req), ADMIN_TOKEN) ? "admin" : "review";
      var rec = { n: list, ts: Date.now(), by: by };
      await redis(["SET", KEY, JSON.stringify(rec)]);
      return res.status(200).json({ ok: true, allowed: rec.n, ts: rec.ts, by: by });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
