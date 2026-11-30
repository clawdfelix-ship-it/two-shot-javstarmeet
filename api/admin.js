/* ============================================================
   /api/admin  — 粉絲建議審批
   GET  → { ok, items: [ ...全部（含 pending / approved / rejected） ] }
   POST { id, action: "approve" | "reject" } → { ok, item }
   認證：Authorization: Bearer <ADMIN_TOKEN>（或 x-admin-token header）
   需要的環境變數：
     ADMIN_TOKEN（你自訂嘅管理密碼）
     KV_REST_API_URL / KV_REST_API_TOKEN
     或 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
   ============================================================ */

var crypto = require("crypto");

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var ADMIN_TOKEN = process.env.ADMIN_TOKEN;
var KEY = "jvm:suggestions";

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

function tokenFrom(req) {
  var h = req.headers["authorization"] || "";
  if (h.indexOf("Bearer ") === 0) return h.slice(7).trim();
  return String(req.headers["x-admin-token"] || "").trim();
}

function tokenOk(given) {
  var a = Buffer.from(String(given));
  var b = Buffer.from(String(ADMIN_TOKEN));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!ADMIN_TOKEN) return res.status(503).json({ ok: false, error: "admin_not_configured" });
  if (!KV_URL || !KV_TOKEN) return res.status(503).json({ ok: false, error: "not_configured" });
  if (!tokenOk(tokenFrom(req))) return res.status(401).json({ ok: false, error: "unauthorized" });

  try {
    if (req.method === "GET") {
      var items = parseItems(await redis(["HGETALL", KEY]))
        .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
      return res.status(200).json({ ok: true, items: items });
    }

    if (req.method === "POST") {
      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var id = String(body.id || "").trim();
      var action = body.action;
      if (!id) return res.status(400).json({ ok: false, error: "bad_id" });
      if (action !== "approve" && action !== "reject") {
        return res.status(400).json({ ok: false, error: "bad_action" });
      }

      var cur = await redis(["HGET", KEY, id]);
      if (!cur) return res.status(404).json({ ok: false, error: "not_found" });

      var item = JSON.parse(cur);
      item.status = action === "approve" ? "approved" : "rejected";
      item.reviewedTs = Date.now();
      await redis(["HSET", KEY, id, JSON.stringify(item)]);

      return res.status(200).json({ ok: true, item: item });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
