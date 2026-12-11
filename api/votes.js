/* ============================================================
   /api/votes
   GET  → { ok, votes: { "5": 12, "23": 4 } }   全站 ♥ 票數
   POST { n, action: "up" | "down" } → { ok, n, count }
   儲存：Upstash Redis（Vercel Marketplace「Upstash for Redis」）
   需要的環境變數（Vercel 連結 store 後自動注入）：
     KV_REST_API_URL / KV_REST_API_TOKEN        （Vercel 命名）
     或 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
   ============================================================ */

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var HASH = "jvm:votes";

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

function toMap(raw) {
  var out = {};
  if (!raw) return out;
  if (Array.isArray(raw)) {
    for (var i = 0; i < raw.length; i += 2) out[raw[i]] = Number(raw[i + 1]) || 0;
  } else if (typeof raw === "object") {
    Object.keys(raw).forEach(function (k) { out[k] = Number(raw[k]) || 0; });
  }
  return out;
}

module.exports = async function handler(req, res) {
  if (!KV_URL || !KV_TOKEN) {
    return res.status(503).json({ ok: false, error: "votes_not_configured" });
  }

  try {
    if (req.method === "GET") {
      var votes = toMap(await redis(["HGETALL", HASH]));
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, votes: votes });
    }

    if (req.method === "POST") {
      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var n = parseInt(body.n, 10);
      var up = body.action !== "down";
      if (!Number.isInteger(n) || n < 1 || n > 3999) {
        return res.status(400).json({ ok: false, error: "bad_pose" });
      }

      var count = Number(await redis(["HINCRBY", HASH, String(n), up ? 1 : -1])) || 0;
      if (count < 0) {
        await redis(["HSET", HASH, String(n), 0]);
        count = 0;
      }

      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, n: n, count: count });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
