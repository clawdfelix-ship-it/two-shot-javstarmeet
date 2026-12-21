/* ============================================================
   /api/allowed
   女優動作組合 + 當前啟用
   ------------------------------------------------------------
   資料：
     jvm:stars   { "<id>": { id, name, token, allowed:[n..]|null, allowedStar:[n..]|null, allowed3:[n..]|null, allowedStar3:[n..]|null, ts, by } }
     jvm:active  "<id>"（當前啟用嘅女優；冇 / 唔存在＝全部開放）
     jvm:event   { mode:"single"|"double", stars:["名A","名B"], ts, by }（活動女優設定；冇＝客人唔使揀女優）

   GET
     公開（客人）：{ ok, allowed, allowedStar, allowed3, allowedStar3, event }   ← 當前啟用女優嘅組合 + 活動女優設定
     女優（?t=）  ：{ ok, canEdit, me }            ← 自己嗰組
     後台（admin） ：{ ok, canEdit, active, event, stars:[{id,name,allowed,allowedStar,allowed3,allowedStar3,count,active,link}] }

   POST
     女優本人：{ allowed:[n..], allowedStar:[n..], allowed3:[n..], allowedStar3:[n..] }  → 寫入自己嗰組
     後台：
       { action:"create", name }              → 新增女優
       { action:"rename", id, name }
       { action:"delete", id }
       { action:"activate", id }              → 啟用（客人前端即刻跟）
       { action:"deactivate" }                → 停用（回復全部開放）
       { action:"setEvent", mode, stars }     → 設定活動女優（單／雙女優 + 女優名）
       { action:"clearEvent" }                → 清除活動女優設定
       { id, allowed:[n..], allowedStar:[n..], allowed3:[n..], allowedStar3:[n..] } → 設定某女優組合
     （allowed3／allowedStar3 = 三人合照動作；編號同動作自身 1..）
   ============================================================ */
var crypto = require("crypto");

var KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
var CHECKIN_API_BASE = process.env.CHECKIN_API_BASE || "";

var KEY_STARS = "jvm:stars";
var KEY_ACTIVE = "jvm:active";
var KEY_EVENT = "jvm:event";
var KEY_CHECKIN = "jvm:checkin_event";

async function redis(command) {
  var r = await fetch(KV_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + KV_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  var data = await r.json();
  if (!r.ok || (data && data.error)) throw new Error((data && data.error) || "redis_error");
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
  a = String(a || "");
  b = String(b || "");
  if (!a || !b || a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch (e) { return false; }
}

function isAdmin(tok) { return !!tok && !!ADMIN_TOKEN && eq(tok, ADMIN_TOKEN); }

function rid() { return "s" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex"); }

/* 短 review token：rv_ + 10 個 base62 字元（約 59 bits 熵），令連結短啲 */
var B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function rtoken() {
  var b = crypto.randomBytes(10);
  var out = "rv_";
  for (var i = 0; i < 10; i++) out += B62.charAt(b[i] % 62);
  return out;
}

function cleanList(arr) {
  if (!Array.isArray(arr)) return null;
  var seen = {};
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var n = parseInt(arr[i], 10);
    if (!isFinite(n) || n < 1 || n > 999) continue;
    if (seen[n]) continue;
    seen[n] = 1;
    out.push(n);
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

/* 星星 POSE 開放清單：可以係空陣列（＝一個都唔開放），並存時用星星自身編號 1..999 */
function cleanStarList(arr) {
  if (!Array.isArray(arr)) return null;
  var seen = {};
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var n = parseInt(arr[i], 10);
    if (!isFinite(n) || n < 1 || n > 999) continue;
    if (seen[n]) continue;
    seen[n] = 1;
    out.push(n);
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

async function getStars() {
  var raw = await redis(["GET", KEY_STARS]);
  if (!raw) return {};
  try {
    var o = JSON.parse(raw);
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch (e) { return {}; }
}
async function saveStars(obj) { await redis(["SET", KEY_STARS, JSON.stringify(obj)]); }
async function getActive() {
  var v = await redis(["GET", KEY_ACTIVE]);
  return v ? String(v) : "";
}

/* 活動女優設定：{ mode:"single"|"double", stars:[名..] }；驗證唔到就當未設定 */
function cleanEvent(body) {
  if (!body || typeof body !== "object") return null;
  var mode = String(body.mode || "");
  if (mode !== "single" && mode !== "double") return null;
  var raw = Array.isArray(body.stars) ? body.stars : [];
  var names = [];
  for (var i = 0; i < raw.length && names.length < 2; i++) {
    var nm = String(raw[i] == null ? "" : raw[i]).trim().slice(0, 20);
    if (nm && names.indexOf(nm) === -1) names.push(nm);
  }
  if (mode === "single" && names.length < 1) return null;
  if (mode === "double" && names.length < 2) return null;
  return { mode: mode, stars: mode === "single" ? names.slice(0, 1) : names.slice(0, 2) };
}

async function getEvent() {
  var raw = await redis(["GET", KEY_EVENT]);
  if (!raw) return null;
  try {
    var o = JSON.parse(raw);
    if (!o || typeof o !== "object" || !Array.isArray(o.stars) || !o.stars.length) return null;
    if (o.mode !== "single" && o.mode !== "double") return null;
    return { mode: o.mode, stars: o.stars.slice(0, 2) };
  } catch (e) { return null; }
}

/* Check-in 活動代號（Two Shot 查合照券用）；只接受安全字元 */
function cleanCheckinEvent(body) {
  var k = String((body && body.event_key) || "").trim().slice(0, 40);
  return /^[a-z0-9_-]{1,40}$/.test(k) ? k : "";
}
async function getCheckinEvent() {
  var v = await redis(["GET", KEY_CHECKIN]);
  return v ? String(v) : "";
}

function findByToken(stars, tok) {
  if (!tok) return null;
  var ids = Object.keys(stars);
  for (var i = 0; i < ids.length; i++) {
    if (stars[ids[i]] && stars[ids[i]].token === tok) return stars[ids[i]];
  }
  return null;
}

function starOut(s, base, activeId) {
  var list = Array.isArray(s.allowed) ? s.allowed : null;
  return {
    id: s.id,
    name: s.name,
    allowed: list,
    allowedStar: Array.isArray(s.allowedStar) ? s.allowedStar : null,
    allowed3: Array.isArray(s.allowed3) ? s.allowed3 : null,
    allowedStar3: Array.isArray(s.allowedStar3) ? s.allowedStar3 : null,
    count: list ? list.length : null,
    active: s.id === activeId,
    link: base ? base + "/r/" + encodeURIComponent(s.token) : "",
  };
}

function allStars(stars, base, activeId) {
  return Object.keys(stars).map(function (k) { return starOut(stars[k], base, activeId); });
}

function baseUrl(req) {
  var host = req.headers["x-forwarded-host"] || req.headers.host || "";
  var proto = req.headers["x-forwarded-proto"] || "https";
  return proto + "://" + host;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!KV_URL || !KV_TOKEN) return res.status(503).json({ ok: false, error: "not_configured" });

  try {
    var tok = tokenFrom(req);
    var admin = isAdmin(tok);
    var stars = await getStars();
    var self = admin ? null : findByToken(stars, tok);

    /* ---------------- GET ---------------- */
    if (req.method === "GET") {
      var active = await getActive();
      var cur = active && stars[active] ? stars[active] : null;
      var ev = await getEvent();
      var ckEvent = await getCheckinEvent();
      var out = {
        ok: true,
        allowed: cur ? (Array.isArray(cur.allowed) ? cur.allowed : null) : null,
        allowedStar: cur ? (Array.isArray(cur.allowedStar) ? cur.allowedStar : null) : null,
        allowed3: cur ? (Array.isArray(cur.allowed3) ? cur.allowed3 : null) : null,
        allowedStar3: cur ? (Array.isArray(cur.allowedStar3) ? cur.allowedStar3 : null) : null,
        ts: cur ? (cur.ts || 0) : 0,
        canEdit: !!(admin || self),
        active: cur ? { id: cur.id, name: cur.name } : null,
        event: ev,
        checkin: { apiBase: CHECKIN_API_BASE, eventKey: ckEvent },
      };
      if (admin) {
        var base = baseUrl(req);
        out.stars = allStars(stars, base, active);
      } else if (self) {
        out.me = {
          id: self.id,
          name: self.name,
          allowed: Array.isArray(self.allowed) ? self.allowed : null,
          allowedStar: Array.isArray(self.allowedStar) ? self.allowedStar : null,
          allowed3: Array.isArray(self.allowed3) ? self.allowed3 : null,
          allowedStar3: Array.isArray(self.allowedStar3) ? self.allowedStar3 : null,
          count: Array.isArray(self.allowed) ? self.allowed.length : null,
          ts: self.ts || 0,
        };
      }
      return res.status(200).json(out);
    }

    /* ---------------- POST ---------------- */
    if (req.method === "POST") {
      var body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      var action = String(body.action || "");

      /* 女優本人：只可以改自己嗰組 */
      if (!admin && self) {
        var myList = cleanList(body.allowed);
        if (!myList || !myList.length) return res.status(400).json({ ok: false, error: "bad_list" });
        stars[self.id].allowed = myList;
        if (Array.isArray(body.allowedStar)) {
          stars[self.id].allowedStar = cleanStarList(body.allowedStar);
        }
        if (Array.isArray(body.allowed3)) {
          stars[self.id].allowed3 = cleanStarList(body.allowed3);
        }
        if (Array.isArray(body.allowedStar3)) {
          stars[self.id].allowedStar3 = cleanStarList(body.allowedStar3);
        }
        stars[self.id].ts = Date.now();
        stars[self.id].by = "review";
        await saveStars(stars);
        return res.status(200).json({
          ok: true,
          me: {
            id: self.id,
            name: self.name,
            allowed: myList,
            allowedStar: Array.isArray(stars[self.id].allowedStar) ? stars[self.id].allowedStar : null,
            allowed3: Array.isArray(stars[self.id].allowed3) ? stars[self.id].allowed3 : null,
            allowedStar3: Array.isArray(stars[self.id].allowedStar3) ? stars[self.id].allowedStar3 : null,
            count: myList.length,
            ts: stars[self.id].ts,
          },
        });
      }

      if (!admin) return res.status(401).json({ ok: false, error: "unauthorized" });

      /* ---- 以下係後台（admin）---- */
      var b = baseUrl(req);

      if (action === "create") {
        var name = String(body.name || "").trim().slice(0, 40);
        if (!name) return res.status(400).json({ ok: false, error: "bad_name" });
        var nid = rid();
        var ntk = rtoken();
        while (findByToken(stars, ntk)) ntk = rtoken();
        stars[nid] = { id: nid, name: name, token: ntk, allowed: null, ts: Date.now(), by: "admin" };
        await saveStars(stars);
        var act0 = await getActive();
        return res.status(200).json({
          ok: true,
          star: starOut(stars[nid], b, act0),
          stars: allStars(stars, b, act0),
          active: act0 && stars[act0] ? { id: stars[act0].id, name: stars[act0].name } : null,
        });
      }

      if (action === "rename") {
        var rid1 = String(body.id || "");
        if (!rid1 || !stars[rid1]) return res.status(404).json({ ok: false, error: "not_found" });
        var nname = String(body.name || "").trim().slice(0, 40);
        if (!nname) return res.status(400).json({ ok: false, error: "bad_name" });
        stars[rid1].name = nname;
        await saveStars(stars);
        var act1 = await getActive();
        return res.status(200).json({
          ok: true,
          stars: allStars(stars, b, act1),
          active: act1 && stars[act1] ? { id: stars[act1].id, name: stars[act1].name } : null,
        });
      }

      if (action === "delete") {
        var did = String(body.id || "");
        if (!did || !stars[did]) return res.status(404).json({ ok: false, error: "not_found" });
        delete stars[did];
        await saveStars(stars);
        if ((await getActive()) === did) await redis(["DEL", KEY_ACTIVE]);
        var actd = await getActive();
        return res.status(200).json({
          ok: true,
          stars: allStars(stars, b, actd),
          active: actd && stars[actd] ? { id: stars[actd].id, name: stars[actd].name } : null,
          deactivated: actd === "",
        });
      }

      if (action === "activate") {
        var aid = String(body.id || "");
        if (!aid || !stars[aid]) return res.status(404).json({ ok: false, error: "not_found" });
        await redis(["SET", KEY_ACTIVE, aid]);
        var s2 = stars[aid];
        return res.status(200).json({
          ok: true,
          allowed: Array.isArray(s2.allowed) ? s2.allowed : null,
          allowedStar: Array.isArray(s2.allowedStar) ? s2.allowedStar : null,
          allowed3: Array.isArray(s2.allowed3) ? s2.allowed3 : null,
          allowedStar3: Array.isArray(s2.allowedStar3) ? s2.allowedStar3 : null,
          active: { id: s2.id, name: s2.name },
          stars: allStars(stars, b, aid),
        });
      }

      if (action === "deactivate") {
        await redis(["DEL", KEY_ACTIVE]);
        return res.status(200).json({ ok: true, allowed: null, allowedStar: null, allowed3: null, allowedStar3: null, active: null, stars: allStars(stars, b, "") });
      }

      if (action === "setEvent") {
        var ev = cleanEvent(body);
        if (!ev) return res.status(400).json({ ok: false, error: "bad_event" });
        ev.ts = Date.now();
        ev.by = "admin";
        await redis(["SET", KEY_EVENT, JSON.stringify(ev)]);
        return res.status(200).json({ ok: true, event: { mode: ev.mode, stars: ev.stars } });
      }

      if (action === "clearEvent") {
        await redis(["DEL", KEY_EVENT]);
        return res.status(200).json({ ok: true, event: null });
      }

      if (action === "setCheckinEvent") {
        var ck = cleanCheckinEvent(body);
        if (!ck) return res.status(400).json({ ok: false, error: "bad_event_key" });
        await redis(["SET", KEY_CHECKIN, ck]);
        return res.status(200).json({ ok: true, checkin: { apiBase: CHECKIN_API_BASE, eventKey: ck } });
      }

      if (action === "clearCheckinEvent") {
        await redis(["DEL", KEY_CHECKIN]);
        return res.status(200).json({ ok: true, checkin: { apiBase: CHECKIN_API_BASE, eventKey: "" } });
      }

      if (Array.isArray(body.allowed) || Array.isArray(body.allowedStar) ||
          Array.isArray(body.allowed3) || Array.isArray(body.allowedStar3)) {
        var tid = String(body.id || "");
        if (!tid || !stars[tid]) return res.status(404).json({ ok: false, error: "not_found" });
        if (Array.isArray(body.allowed)) {
          var l2 = cleanList(body.allowed);
          if (!l2 || !l2.length) return res.status(400).json({ ok: false, error: "bad_list" });
          stars[tid].allowed = l2;
        }
        if (Array.isArray(body.allowedStar)) {
          stars[tid].allowedStar = cleanStarList(body.allowedStar);
        }
        if (Array.isArray(body.allowed3)) {
          stars[tid].allowed3 = cleanStarList(body.allowed3);
        }
        if (Array.isArray(body.allowedStar3)) {
          stars[tid].allowedStar3 = cleanStarList(body.allowedStar3);
        }
        stars[tid].ts = Date.now();
        stars[tid].by = "admin";
        await saveStars(stars);
        var act3 = await getActive();
        return res.status(200).json({
          ok: true,
          star: starOut(stars[tid], b, act3),
          stars: allStars(stars, b, act3),
          active: act3 && stars[act3] ? { id: stars[act3].id, name: stars[act3].name } : null,
        });
      }

      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ ok: false, error: "method_not_allowed" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }
};
