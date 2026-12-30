/* ============================================================
   JAVStarMeet · Photo Pose Picker  —  app logic
   Flow: ① 定數量 → ② 逐張揀 / 抽卡 → ③ 逐張揀影法 → ④ 確認 Wishlist
   ============================================================ */
(function () {
  "use strict";

  var POSES = window.POSES || [];
  var TOTAL = POSES.length;
  var STARS = window.STAR_POSES || [];      // 星星 POSE（獨立編號 1..STAR_TOTAL）
  var STAR_TOTAL = STARS.length;
  var STAR_BASE = 1000;                     // 星星 POSE 內部編號 = STAR_BASE + 索引（避免同 1–80 撞）
  var POSES_3P = window.POSES_3P || [];     // 三人合照動作（獨立編號 1..P3_TOTAL）
  var P3_TOTAL = POSES_3P.length;
  var STAR_3P = window.STAR_POSES_3P || []; // 三人星星 POSE（SSR，獨立編號 1..P3_STAR_TOTAL）
  var STAR_3P_TOTAL = STAR_3P.length;
  var P3_BASE = 2000;                       // 三人動作內部編號 = P3_BASE + 索引（2001..）
  var P3_STAR_BASE = 3000;                  // 三人星星內部編號 = P3_STAR_BASE + 索引（3001..）
  var MAX_QTY = 12;
  var PREVIEW_PHONE = "95713359";   // 未買合照券示範號碼：唔查 DB，開放任揀數量
  var SKIP_PHONE = "0";             // 跳過電話驗證嘅哨兵值（純數字方便持久化；唔會同真實號碼撞）
  var STORE_KEY = "javstar_pose_picker_v1";

  var state = { count: 0, picked: [], shot: {}, star: {}, custom: [], custom3: [], seq: 1, phone: "", allowance: 0 };
  var checkinConfig = { apiBase: "", eventKey: "" };
  var MAX_CUSTOM = 6;            // 每個自訂清單（二人／三人）各 6 個
  var ANY_N = 0;                 // 「女優隨意」專用編號（唔屬於 1–80）
  var CUSTOM_N = -1;             // 「自訂動作」專用編號
  var P3_ANY_N = -2;             // 「三人隨意」專用編號
  var P3_CUSTOM_N = -3;          // 「三人自訂動作」專用編號

  /* ---- element refs ---- */
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    brandHome: $("brandHome"),
    wishBtn: $("wishBtn"), wishCount: $("wishCount"),
    qtyChips: $("qtyChips"), startBtn: $("startBtn"), qtyHint: $("qtyHint"), qtySection: $("qtySection"),
    phoneSection: $("phoneSection"), phoneInput: $("phoneInput"), phoneBtn: $("phoneBtn"), phoneSkip: $("phoneSkip"), phoneHint: $("phoneHint"),
    pickSection: $("pickSection"), poseGrid: $("poseGrid"), sortBar: $("sortBar"),
    approveNote: $("approveNote"),
    starZone: $("starZone"), starGrid: $("starGrid"), starZoneNote: $("starZoneNote"),
    p3Zone: $("p3Zone"), p3Grid: $("p3Grid"), p3Count: $("p3Count"),
    p3StarZone: $("p3StarZone"), p3StarGrid: $("p3StarGrid"), p3StarZoneNote: $("p3StarZoneNote"),
    rankToggle: $("rankToggle"),
    pickedNum: $("pickedNum"), targetNum: $("targetNum"), progressFill: $("progressFill"),
    clearBtn: $("clearBtn"), gachaBtn: $("gachaBtn"), doneBtn: $("doneBtn"),
    drawer: $("drawer"), drawerSub: $("drawerSub"), wishList: $("wishList"), drawerDoneBtn: $("drawerDoneBtn"),
    gachaOverlay: $("gachaOverlay"),
    gachaImg: $("gachaImg"), gachaNum: $("gachaNum"), gachaResult: $("gachaResult"), gachaActions: $("gachaActions"),
    gachaKicker: $("gachaKicker"), gachaFlash: $("gachaFlash"),
    lightbox: $("lightbox"), lbImg: $("lbImg"), lbCap: $("lbCap"), lbPrev: $("lbPrev"), lbNext: $("lbNext"), lbClose: $("lbClose"),
    shotPage: $("shotPage"), shotGrid: $("shotGrid"), shotHint: $("shotHint"),
    shBack: $("shBack"), shConfirm: $("shConfirm"),
    wishPage: $("wishPage"), wpGrid: $("wpGrid"), wpCount: $("wpCount"), wpSummary: $("wpSummary"),
    wpBack: $("wpBack"), wpCopy: $("wpCopy"), wpQr: $("wpQr"), wpConfirm: $("wpConfirm"),
    popularBtn: $("popularBtn"), suggestBtn: $("suggestBtn"),
    popularPage: $("popularPage"), popGrid: $("popGrid"), popTotal: $("popTotal"), popBack: $("popBack"),
    suggestPage: $("suggestPage"), sugBack: $("sugBack"),
    adminPage: $("adminPage"), adminLock: $("adminLock"), adminToken: $("adminToken"),
    adminUnlock: $("adminUnlock"), adminLockMsg: $("adminLockMsg"), adminBody: $("adminBody"),
    adminTabs: $("adminTabs"), adminList: $("adminList"), adminLockBtn: $("adminLockBtn"), adminBack: $("adminBack"),
    rvLink: $("rvLink"), rvLinkCopy: $("rvLinkCopy"), alGrid: $("alGrid"), alNum: $("alNum"),
    alAll: $("alAll"), alNone: $("alNone"), alSave: $("alSave"), alActivate: $("alActivate"),
    alActiveNote: $("alActiveNote"), stSel: $("stSel"), stNew: $("stNew"),
    stRename: $("stRename"), stDel: $("stDel"),
    alStarGrid: $("alStarGrid"), alStarNum: $("alStarNum"), alStarAll: $("alStarAll"), alStarNone: $("alStarNone"),
    alP3Grid: $("alP3Grid"), alP3Num: $("alP3Num"), alP3All: $("alP3All"), alP3None: $("alP3None"),
    alP3StarGrid: $("alP3StarGrid"), alP3StarNum: $("alP3StarNum"), alP3StarAll: $("alP3StarAll"), alP3StarNone: $("alP3StarNone"),
    evMode: $("evMode"), evNameA: $("evNameA"), evNameB: $("evNameB"),
    evSave: $("evSave"), evClear: $("evClear"), evNote: $("evNote"),
    wpNote: $("wpNote"), anyCard: null, customAddCard: null, p3AnyCard: null, p3CustomAddCard: null,
    customModal: $("customModal"), cmTitle: $("cmTitle"), cmClose: $("cmClose"), cmDrop: $("cmDrop"), cmFile: $("cmFile"),
    cmPreview: $("cmPreview"), cmDropText: $("cmDropText"), cmNote: $("cmNote"),
    cmSave: $("cmSave"), cmCancel: $("cmCancel"),
    syncModal: $("syncModal"), syncId: $("syncId"), syncClose: $("syncClose"),
    stepModal: $("stepModal"), stepTag: $("stepTag"), stepTitle: $("stepTitle"),
    stepMsg: $("stepMsg"), stepStay: $("stepStay"), stepGo: $("stepGo"),
    noticeModal: $("noticeModal"), noticeOk: $("noticeOk"), noticeCancel: $("noticeCancel"),
    gridEnd: $("gridEnd"), footPoses: $("footPoses"),
    toastWrap: $("toastWrap")
  };
  var steps = Array.prototype.slice.call(document.querySelectorAll(".step"));

  /* ---- helpers ---- */
  function pad(n) { return String(n).padStart(3, "0"); }
  function isAny(n) { return n === ANY_N; }
  function isCustom(n) { return n === CUSTOM_N; }
  function isP3Any(n) { return n === P3_ANY_N; }
  function isP3Custom(n) { return n === P3_CUSTOM_N; }
  function isStar(n) { return n >= STAR_BASE && n < P3_BASE; }   // 二人星星（1000..1999）
  function starIdx(n) { return n - STAR_BASE; }
  function starPose(n) { return STARS[starIdx(n) - 1]; }
  function isP3(n) { return n >= P3_BASE && n < P3_STAR_BASE; }  // 三人動作（2000..2999）
  function p3Idx(n) { return n - P3_BASE; }
  function p3Pose(n) { return POSES_3P[p3Idx(n) - 1]; }
  function isP3Star(n) { return n >= P3_STAR_BASE; }             // 三人星星（3000+）
  function p3StarIdx(n) { return n - P3_STAR_BASE; }
  function p3StarPose(n) { return STAR_3P[p3StarIdx(n) - 1]; }
  function pose(n) {
    if (isAny(n)) return null;
    if (isP3Star(n)) return p3StarPose(n);
    if (isP3(n)) return p3Pose(n);
    if (isStar(n)) return starPose(n);
    return POSES[n - 1];
  }
  function nextKey() { return state.seq++; }

  /* ---- GA4 事件追蹤（未載入 gtag 時自動略過） ---- */
  function track(name, params) {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    } catch (e) {}
  }
  function trackPoseId(n) {
    if (isAny(n)) return "any";
    if (isCustom(n)) return "custom";
    if (isP3Any(n)) return "p3any";
    if (isP3Custom(n)) return "p3custom";
    if (isP3Star(n)) return "p3star_" + pad(p3StarIdx(n));
    if (isP3(n)) return "p3_" + pad(p3Idx(n));
    if (isStar(n)) return "star_" + pad(starIdx(n));
    return pad(n);
  }
  function countOf(n) { return state.picked.filter(function (it) { return it.n === n; }).length; }
  function isPicked(n) { return countOf(n) > 0; }
  function label(n) {
    if (isAny(n)) return "女優隨意";
    if (isP3Any(n)) return "三人隨意";
    if (isP3Custom(n)) return "三人自訂動作";
    if (isP3Star(n)) return "三人星星 " + pad(p3StarIdx(n));
    if (isP3(n)) return "三人 POSE " + pad(p3Idx(n));
    if (isStar(n)) return "星星 POSE " + pad(starIdx(n));
    return "POSE " + pad(n);
  }
  function mediaHtml(n, full) {
    if (isAny(n) || isP3Any(n)) return '<span class="pose-any-art" aria-hidden="true">?</span>';
    var p = pose(n);
    return '<img src="' + (full ? p.full : p.thumb) + '" loading="lazy" decoding="async" alt="' + label(n) + '">';
  }

  /* ---- 動作開放清單（女優審批）：allowedSet = null 表示未設限制＝全部開放 ---- */
  var API_ALLOWED = "api/allowed";
  var allowedSet = null;
  function isAllowed(n) { return allowedSet === null || allowedSet.indexOf(n) !== -1; }
  function visPoses() {
    return POSES.filter(function (p) { return isAllowed(p.n); });
  }
  /* 星星 POSE 開放清單（同女優組合一齊審批）：null = 全部開放 */
  var starAllowedSet = null;
  function isStarAllowed(i) { return starAllowedSet === null || starAllowedSet.indexOf(i) !== -1; }
  function visStars() {
    return STARS.filter(function (p) { return isStarAllowed(p.n); });
  }
  /* 三人合照動作開放清單（女優組合一齊審批）：null = 全部開放 */
  var allowed3Set = null;
  function isP3Allowed(i) { return allowed3Set === null || allowed3Set.indexOf(i) !== -1; }
  function visP3() {
    return POSES_3P.filter(function (p) { return isP3Allowed(p.n); });
  }
  /* 三人星星 POSE 開放清單：null = 全部開放 */
  var star3AllowedSet = null;
  function isP3StarAllowed(i) { return star3AllowedSet === null || star3AllowedSet.indexOf(i) !== -1; }
  function visP3Stars() {
    return STAR_3P.filter(function (p) { return isP3StarAllowed(p.n); });
  }

  /* ---- 活動女優設定（Admin 設定「單女優 / 雙女優」＋女優名）---- */
  var eventCfg = null;   // { mode:"single"|"double", stars:[名..] } 或 null
  function evStars() { return eventCfg && Array.isArray(eventCfg.stars) ? eventCfg.stars : []; }
  function evMode() { return eventCfg ? eventCfg.mode : ""; }
  function hasEvent() { return evStars().length > 0; }
  function isSingleEvent() { return evMode() === "single" && evStars().length >= 1; }
  function isP3Item(n) { return isP3(n) || isP3Star(n) || isP3Any(n) || isP3Custom(n); }
  /* 某張相嘅合照女優：單女優自動帶出；三人自動兩位；雙女優嘅二人相由客人揀 */
  function starFor(it) {
    var names = evStars();
    if (!names.length) return "";
    if (isP3Item(it.n)) return names.length >= 2 ? (names[0] + " + " + names[1]) : names[0];
    if (isSingleEvent()) return names[0];
    var pick = state.star[it.k];
    return (pick === names[0] || pick === names[1]) ? pick : "";
  }
  function dropP3Picks() {
    var changed = false;
    state.picked = state.picked.filter(function (it) {
      if (!isP3Item(it.n)) return true;
      changed = true;
      delete state.shot[it.k];
      delete state.star[it.k];
      return false;
    });
    return changed;
  }
  function applyEvent(ev) {
    eventCfg = (ev && Array.isArray(ev.stars) && ev.stars.length)
      ? { mode: ev.mode === "double" ? "double" : "single", stars: ev.stars.slice(0, 2) }
      : null;
    var hideP3 = isSingleEvent();
    if (el.p3Zone) el.p3Zone.classList.toggle("is-hidden", hideP3);
    if (el.p3StarZone) el.p3StarZone.classList.toggle("is-hidden", hideP3);
    if (hideP3) dropP3Picks();
    if (currentView === "shot") renderShotPage();
    syncAll();
    save();
  }

  /* ---- 自訂動作：state.custom（二人）／state.custom3（三人）係「相片庫」，state.picked 用 CUSTOM_N／P3_CUSTOM_N 引用 ---- */
  function customByKey(k) {
    for (var i = 0; i < state.custom.length; i++) {
      if (state.custom[i].k === k) return state.custom[i];
    }
    return null;
  }
  function custom3ByKey(k) {
    for (var i = 0; i < state.custom3.length; i++) {
      if (state.custom3[i].k === k) return state.custom3[i];
    }
    return null;
  }
  function isCustomPicked(k) {
    return state.picked.some(function (it) { return it.k === k; });
  }
  function itemLabel(it) {
    if (isCustom(it.n)) {
      var c = customByKey(it.k);
      return (c && c.note) ? c.note : "自訂動作";
    }
    if (isP3Custom(it.n)) {
      var c3 = custom3ByKey(it.k);
      return (c3 && c3.note) ? c3.note : "三人自訂動作";
    }
    return label(it.n);
  }
  function itemMedia(it, full) {
    if (isCustom(it.n) || isP3Custom(it.n)) {
      var c = isP3Custom(it.n) ? custom3ByKey(it.k) : customByKey(it.k);
      if (!c) return "";
      var cap = c.note ? c.note : (isP3Custom(it.n) ? "三人自訂動作" : "自訂動作");
      return '<img src="' + c.img + '" loading="lazy" decoding="async" alt="' + escapeHtml(cap) + '">';
    }
    return mediaHtml(it.n, full);
  }

  /* ---- 影法：手機 / 拍立得 ---- */
  var SHOT_LABEL = { phone: "手機", polaroid: "拍立得" };
  var SHOT_SVG = {
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 5.5h3"/></svg>',
    polaroid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><rect x="6.5" y="6.5" width="11" height="9"/><path d="M6.5 18.2h11"/></svg>'
  };
  function shotOf(k) { return state.shot[k] || ""; }
  function shotsReady() {
    return state.count > 0 && state.picked.length === state.count &&
      state.picked.every(function (it) { return !!state.shot[it.k]; });
  }
  /* 合照女優：單女優自動帶出（永遠 ready）；雙女優要每張二人相揀咗先 */
  function starsReady() {
    if (!hasEvent()) return true;
    return state.picked.every(function (it) { return !!starFor(it); });
  }
  function allReady() { return shotsReady() && starsReady(); }
  /* ---- 清單排序：手機先，再拍立得；同一組內按動作編號 ---- */
  var SHOT_ORDER = { phone: 0, polaroid: 1 };
  function sortedPicked() {
    return state.picked.slice().sort(function (a, b) {
      var ra = SHOT_ORDER[shotOf(a.k)]; ra = ra === undefined ? 2 : ra;
      var rb = SHOT_ORDER[shotOf(b.k)]; rb = rb === undefined ? 2 : rb;
      return ra !== rb ? ra - rb : a.n - b.n;
    });
  }

  /* ---- picked 操作（女優隨意可以重複） ---- */
  function addPick(n) {
    if (state.count === 0) { toast("先喺上面揀返數量先", "warn"); return false; }
    if (state.picked.length >= state.count) {
      toast("Wishlist 已滿（" + state.count + "/" + state.count + "），想換就取消其中一個", "warn");
      return false;
    }
    state.picked.push({ k: nextKey(), n: n });
    track("add_wishlist", { pose_id: trackPoseId(n) });
    return true;
  }
  function removePick(k) {
    state.picked = state.picked.filter(function (it) { return it.k !== k; });
    delete state.shot[k];
    delete state.star[k];
    step3Prompted = false;
    step4Prompted = false;
  }
  function removeOneOf(n) {
    for (var i = state.picked.length - 1; i >= 0; i--) {
      if (state.picked[i].n === n) { delete state.shot[state.picked[i].k]; delete state.star[state.picked[i].k]; state.picked.splice(i, 1); step3Prompted = false; step4Prompted = false; return; }
    }
  }
  /* 由相片庫徹底刪除一個自訂動作（同時移出 Wishlist） */
  function removeCustomByKey(k) {
    state.custom = state.custom.filter(function (c) { return c.k !== k; });
    removePick(k);
  }
  /* 由三人相片庫徹底刪除一個自訂動作（同時移出 Wishlist） */
  function removeCustom3ByKey(k) {
    state.custom3 = state.custom3.filter(function (c) { return c.k !== k; });
    removePick(k);
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object") return;
      if (typeof s.count === "number") state.count = Math.min(Math.max(0, s.count), MAX_QTY);
      if (typeof s.seq === "number" && s.seq > 0) state.seq = s.seq;
      if (typeof s.phone === "string") state.phone = s.phone.replace(/\D/g, "").slice(0, 20);
      if (typeof s.allowance === "number" && s.allowance >= 0) state.allowance = Math.min(s.allowance, 999);

      /* 自訂動作相片庫（要先載入，揀選清單先可以對返 key） */
      if (Array.isArray(s.custom)) {
        state.custom = s.custom.filter(function (c) {
          return c && typeof c.img === "string" && c.img.indexOf("data:image/") === 0;
        }).slice(0, MAX_CUSTOM);
        state.custom.forEach(function (c) { if (typeof c.k !== "number") c.k = nextKey(); });
      }
      /* 三人自訂動作相片庫 */
      if (Array.isArray(s.custom3)) {
        state.custom3 = s.custom3.filter(function (c) {
          return c && typeof c.img === "string" && c.img.indexOf("data:image/") === 0;
        }).slice(0, MAX_CUSTOM);
        state.custom3.forEach(function (c) { if (typeof c.k !== "number") c.k = nextKey(); });
      }

      var sh = s.shot && typeof s.shot === "object" ? s.shot : {};
      var sk = s.star && typeof s.star === "object" ? s.star : {};
      state.picked = [];
      state.shot = {};
      state.star = {};
      var maxK = 0;
      if (Array.isArray(s.picked)) s.picked.forEach(function (raw) {
        // 兼容舊格式（純數字 + shot 以數字為 key）同新格式 { k, n }
        var isObj = raw && typeof raw === "object";
        var n = isObj ? raw.n : raw;
        if (!(isAny(n) || isCustom(n) || isP3Any(n) || isP3Custom(n) || isStar(n) || isP3(n) || isP3Star(n) || (n >= 1 && n <= TOTAL))) return;
        if (state.count === 0 || state.picked.length >= state.count) return;
        var k = (isObj && typeof raw.k === "number") ? raw.k : nextKey();
        if (isCustom(n) && !customByKey(k)) return;   // 相片已經冇咗
        if (isP3Custom(n) && !custom3ByKey(k)) return; // 三人相片已經冇咗
        if (k > maxK) maxK = k;
        state.picked.push({ k: k, n: n });
        var m = sh[isObj ? k : n];
        if (SHOT_LABEL[m] !== undefined) state.shot[k] = m;
        var sv = sk[isObj ? k : n];
        if (typeof sv === "string" && sv) state.star[k] = sv;
      });
      if (maxK >= state.seq) state.seq = maxK + 1;
    } catch (e) {}
  }

  function toast(msg, type) {
    var t = document.createElement("div");
    t.className = "toast" + (type ? " is-" + type : "");
    t.textContent = msg;
    el.toastWrap.appendChild(t);
    setTimeout(function () {
      t.classList.add("is-out");
      setTimeout(function () { t.remove(); }, 320);
    }, 2600);
  }

  /* ---- STEP 0 : phone verify ---- */
  function applyCheckin(cfg) {
    if (!cfg || typeof cfg !== "object") return;
    if (typeof cfg.apiBase === "string") checkinConfig.apiBase = cfg.apiBase.replace(/\/+$/, "");
    if (typeof cfg.eventKey === "string") checkinConfig.eventKey = cfg.eventKey;
  }

  /* 已驗證 → 顯示「定數量」步驟，chips 上限 = min(合照券張數, MAX_QTY) */
  function applyVerifiedUI() {
    var max = Math.min(state.allowance, MAX_QTY);
    buildChips(max);
    if (state.count > max) state.count = 0;
    Array.prototype.forEach.call(el.qtyChips.children, function (c) {
      c.classList.toggle("is-on", parseInt(c.dataset.q, 10) === state.count);
    });
    if (el.phoneSection) el.phoneSection.classList.add("is-hidden");
    if (el.qtySection) el.qtySection.classList.remove("is-hidden");
    if (state.count) {
      el.startBtn.disabled = false;
      el.qtyHint.textContent = "已選 " + state.count + " 張";
      el.pickSection.classList.remove("is-hidden");
    }
    if (el.phoneHint) {
      el.phoneHint.textContent = (state.phone === PREVIEW_PHONE)
        ? "示範模式 · 可任揀數量"
        : (state.phone === SKIP_PHONE)
          ? "已跳過驗證 · 可任揀數量"
          : "你有 " + state.allowance + " 張合照券";
    }
  }

  /* 未驗證 → 只顯示電話格；已驗證 → 顯示數量格 */
  function updatePhoneGate() {
    if (state.allowance > 0 && state.phone) {
      applyVerifiedUI();
    } else {
      if (el.phoneSection) el.phoneSection.classList.remove("is-hidden");
      if (el.qtySection) el.qtySection.classList.add("is-hidden");
    }
  }

  function verifyPhone() {
    var digits = (el.phoneInput.value || "").replace(/\D/g, "");
    if (digits.length < 6) {
      if (el.phoneHint) el.phoneHint.textContent = "請輸入有效嘅電話號碼";
      return;
    }
    /* 示範號碼：未買券都睇得到動作，任揀數量（唔查 DB） */
    if (digits === PREVIEW_PHONE) {
      state.phone = digits;
      state.allowance = MAX_QTY;
      applyVerifiedUI();
      save();
      if (el.qtySection) el.qtySection.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (!checkinConfig.eventKey) {
      if (el.phoneHint) el.phoneHint.textContent = "未設定活動，請搵職員";
      return;
    }
    if (el.phoneBtn) el.phoneBtn.disabled = true;
    if (el.phoneHint) el.phoneHint.textContent = "查核中…";
    var url =
      (checkinConfig.apiBase || "") +
      "/api/javstar/pose-allowance?event=" +
      encodeURIComponent(checkinConfig.eventKey) +
      "&phone=" +
      encodeURIComponent(digits);
    fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (el.phoneBtn) el.phoneBtn.disabled = false;
        if (!d || !d.ok) {
          if (el.phoneHint) el.phoneHint.textContent = (d && d.error) || "查核失敗，請再試";
          return;
        }
        var n = parseInt(d.photo_tickets, 10) || 0;
        if (n <= 0) {
          if (el.phoneHint) el.phoneHint.textContent = "搵唔到你嘅合照券，請搵職員確認";
          return;
        }
        state.phone = digits;
        state.allowance = n;
        applyVerifiedUI();
        save();
        if (el.qtySection) el.qtySection.scrollIntoView({ behavior: "smooth", block: "start" });
      })
      .catch(function () {
        if (el.phoneBtn) el.phoneBtn.disabled = false;
        if (el.phoneHint) el.phoneHint.textContent = "連線失敗，請再試";
      });
  }

  /* 跳過電話輸入：唔查 DB，開放任揀數量（同示範號碼嘅待遇一樣）。 */
  function skipPhone() {
    state.phone = SKIP_PHONE;
    state.allowance = MAX_QTY;
    applyVerifiedUI();
    save();
    if (el.qtySection) el.qtySection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (el.phoneBtn) el.phoneBtn.addEventListener("click", verifyPhone);
  if (el.phoneSkip) el.phoneSkip.addEventListener("click", skipPhone);
  if (el.phoneInput) {
    el.phoneInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); verifyPhone(); }
    });
  }

  /* ---- STEP 1 : quantity ---- */
  function buildChips(max) {
    max = Math.max(1, Math.min(MAX_QTY, max || MAX_QTY));
    el.qtyChips.innerHTML = "";
    for (var i = 1; i <= max; i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.q = i;
      b.innerHTML = i + (i === 3 ? "<small>推薦</small>" : "");
      b.addEventListener("click", function () { setCount(parseInt(this.dataset.q, 10)); });
      el.qtyChips.appendChild(b);
    }
  }

  function setCount(v) {
    state.count = v;
    step3Prompted = false;
    step4Prompted = false;
    if (state.picked.length > v) {
      state.picked.slice(v).forEach(function (it) { delete state.shot[it.k]; delete state.star[it.k]; });
      state.picked = state.picked.slice(0, v);
      toast("數量改細，已自動移除多出嘅動作", "warn");
    }
    if (enforceStarLimit()) toast("數量改細，已移除超出上限嘅星星 POSE", "warn");
    Array.prototype.forEach.call(el.qtyChips.children, function (c) {
      c.classList.toggle("is-on", parseInt(c.dataset.q, 10) === v);
    });
    el.startBtn.disabled = !v;
    el.qtyHint.textContent = v ? ("已選 " + v + " 張") : "先揀一個數量";
    el.targetNum.textContent = v;
    syncAll();
    save();
  }

  /* ---- 步驟提示彈窗：每步完成即提示下一步 ---- */
  var stepGoAction = null;
  var step3Prompted = false, step4Prompted = false;

  function openStepModal(step, title, msg, goLabel, onGo) {
    if (!el.stepModal) return;
    el.stepTag.textContent = "STEP " + step;
    el.stepTitle.textContent = title;
    el.stepMsg.textContent = msg;
    el.stepGo.textContent = goLabel || "下一步";
    stepGoAction = typeof onGo === "function" ? onGo : null;
    el.stepModal.classList.add("is-open");
    document.body.classList.add("no-scroll");
    if (el.stepGo) el.stepGo.focus();
  }
  function closeStepModal() {
    if (!el.stepModal) return;
    el.stepModal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    stepGoAction = null;
  }
  /* 揀齊動作 → 提示去 STEP 3（只提示一次） */
  function maybePromptStep3() {
    if (step3Prompted) return;
    if (!state.count || state.picked.length !== state.count) return;
    step3Prompted = true;
    openStepModal(3, "動作揀齊喇",
      "已揀齊 " + state.count + " 張動作。下一步逐張揀「手機」或「拍立得」。",
      "去揀影法", openShotPage);
  }
  /* 揀齊影法 → 提示去 STEP 4（只提示一次，且只喺揀影法頁） */
  function maybePromptStep4() {
    if (!allReady()) { step4Prompted = false; return; }
    if (step4Prompted || currentView !== "shot") return;
    step4Prompted = true;
    openStepModal(4, "影法都揀好晒",
      "下一步核對清單，確認之後就會同步俾同事。",
      "睇清單", openWishPage);
  }
  if (el.stepGo) {
    el.stepGo.addEventListener("click", function () {
      var fn = stepGoAction;
      closeStepModal();
      if (fn) fn();
    });
    el.stepStay.addEventListener("click", closeStepModal);
    el.stepModal.addEventListener("click", function (e) { if (e.target === el.stepModal) closeStepModal(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.stepModal.classList.contains("is-open")) closeStepModal();
    });
  }

  /* ---- 最後確認免責提示（撳「我明白」先繼續） ---- */
  var noticeOkAction = null;
  function openNoticeModal(onOk) {
    if (!el.noticeModal) return;
    noticeOkAction = typeof onOk === "function" ? onOk : null;
    el.noticeModal.classList.add("is-open");
    document.body.classList.add("no-scroll");
    if (el.noticeOk) el.noticeOk.focus();
  }
  function closeNoticeModal() {
    if (!el.noticeModal) return;
    el.noticeModal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    noticeOkAction = null;
  }
  if (el.noticeOk) {
    el.noticeOk.addEventListener("click", function () {
      var fn = noticeOkAction;
      closeNoticeModal();
      if (fn) fn();
    });
    el.noticeCancel.addEventListener("click", closeNoticeModal);
    el.noticeModal.addEventListener("click", function (e) { if (e.target === el.noticeModal) closeNoticeModal(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.noticeModal.classList.contains("is-open")) closeNoticeModal();
    });
  }

  el.startBtn.addEventListener("click", function () {
    el.pickSection.classList.remove("is-hidden");
    track("start_picking", { count: state.count });
    openStepModal(2, "點揀動作？",
      "撳動作卡片就可以加入清單。揀夠 " + state.count + " 張就可以去下一步揀影法。",
      "開始揀", function () {
        if (state.count >= 3 && el.starZone) {
          el.starZone.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
  });

  /* ---- GA4 : 首次捲到星星區 ---- */
  if (el.starZone && "IntersectionObserver" in window) {
    var starSeen = false;
    var starObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !starSeen) {
          starSeen = true;
          track("view_star_zone", { count: state.count });
          starObs.disconnect();
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -30% 0px" });
    starObs.observe(el.starZone);
  }

  /* ---- STEP 2 : pose grid ---- */
  var ZOOM_SVG = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';
  var HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13a4.9 4.9 0 0 1 7-6.9l.4.4.4-.4a4.9 4.9 0 0 1 7 6.9Z"/></svg>';
  var LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  var WARN_HTML = '<span class="card-warn">圖片只供參考，請勿接觸女優</span>';

  function buildGrid() {
    var cards = [];
    visPoses().forEach(function (p) {
      var card = document.createElement("div");
      card.className = "card";
      card.dataset.n = p.n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-pressed", "false");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(p.n) + '">' +
        '<span class="card-check">\u2713</span>' +
        WARN_HTML +
        '<button class="card-zoom" type="button" aria-label="睇大圖">' + ZOOM_SVG + "</button>" +
        '<span class="card-foot">' +
          '<span class="card-tag"><em>POSE</em><b>' + pad(p.n) + "</b></span>" +
          '<button class="card-vote" type="button" aria-label="投一票" aria-pressed="false">' + HEART_SVG + "<b>0</b></button>" +
        "</span>";

      card.addEventListener("click", function () { togglePick(p.n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePick(p.n); }
      });
      var zoom = card.querySelector(".card-zoom");
      zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(p.n); });
      zoom.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); openLightbox(p.n); }
      });
      var voteBtn = card.querySelector(".card-vote");
      voteBtn.addEventListener("click", function (e) { e.stopPropagation(); castVote(p.n); });
      voteBtn.addEventListener("keydown", function (e) { e.stopPropagation(); });
      cards.push(card);
    });
    /* 排序：POSE 按編號順序；「女優隨意」同「＋加自訂動作」放最後 */
    cards.push(buildAnyCard());
    cards.push(buildCustomAddCard());
    var frag = document.createDocumentFragment();
    cards.forEach(function (c) { frag.appendChild(c); });
    el.poseGrid.appendChild(frag);
  }

  function gridFor(n) {
    if (isP3Star(n)) return el.p3StarGrid;
    if (isP3(n) || isP3Any(n) || isP3Custom(n)) return el.p3Grid;
    if (isStar(n)) return el.starGrid;
    return el.poseGrid;
  }
  function cardOf(n) {
    var g = gridFor(n);
    return g ? g.querySelector('.card[data-n="' + n + '"]') : null;
  }

  /* ---- 排序：順序（編號）/ 受歡迎（票數）；「女優隨意」同「自訂動作」固定最後 ---- */
  var sortMode = "order";
  function applySort() {
    var grid = el.poseGrid;
    if (!grid) return;
    var poses = [], others = [];
    Array.prototype.forEach.call(grid.children, function (c) {
      var n = c.dataset ? parseInt(c.dataset.n, 10) : NaN;
      if (c.classList.contains("card") && !isNaN(n) && !isAny(n) && !c.classList.contains("card-custom")) {
        poses.push(c);
      } else {
        others.push(c);
      }
    });
    poses.sort(function (a, b) {
      var na = parseInt(a.dataset.n, 10), nb = parseInt(b.dataset.n, 10);
      if (sortMode === "popular") {
        var d = votesOf(nb) - votesOf(na);
        if (d) return d;
      }
      return na - nb;
    });
    var frag = document.createDocumentFragment();
    poses.forEach(function (c) { frag.appendChild(c); });
    others.forEach(function (c) { frag.appendChild(c); });
    grid.appendChild(frag);
  }

  function paintSortBar() {
    if (!el.sortBar) return;
    Array.prototype.forEach.call(el.sortBar.querySelectorAll(".sort-btn"), function (b) {
      var on = b.dataset.sort === sortMode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  if (el.sortBar) {
    Array.prototype.forEach.call(el.sortBar.querySelectorAll(".sort-btn"), function (btn) {
      btn.addEventListener("click", function () {
        sortMode = btn.dataset.sort === "popular" ? "popular" : "order";
        paintSortBar();
        applySort();
      });
    });
  }

  /* 「女優隨意」獨立卡：同 POSE 卡一樣，可重複揀（上限 = 總數量） */
  function buildAnyCard() {
    var card = document.createElement("div");
    card.className = "card card-any";
    card.dataset.n = ANY_N;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", "false");
    card.innerHTML =
      '<span class="pose-any-art" aria-hidden="true">?</span>' +
      '<span class="card-check">\u2713</span>' +
      '<span class="card-count" hidden>\u00d71</span>' +
      '<span class="card-foot">' +
        '<span class="card-tag"><em>女優</em><b>隨意</b></span>' +
      "</span>";
    card.addEventListener("click", pickAny);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickAny(); }
    });
    el.anyCard = card;
    return card;
  }

  function pickAny() {
    if (!addPick(ANY_N)) return;
    paintAnyCard();
    if (state.picked.length === state.count && state.count > 0) {
      maybePromptStep3();
    } else {
      toast("已加「女優隨意」（×" + countOf(ANY_N) + "）", "gold");
    }
    syncAll();
    save();
  }

  function togglePick(n) {
    if (isP3Item(n) && isSingleEvent()) {
      toast("單女優活動冇三人合照", "warn");
      return;
    }
    if (isPicked(n)) {
      removeOneOf(n);
    } else if (!addPick(n)) {
      return;
    }
    paintCard(n);
    maybePromptStep3();
    syncAll();
    save();
  }

  function paintCard(n) {
    if (isAny(n)) { paintAnyCard(); return; }
    if (isP3Any(n)) { paintP3AnyCard(); return; }
    if (isP3Custom(n)) { paintCustom3Cards(); return; }
    if (isStar(n) || isP3Star(n)) { paintStarCard(n); return; }
    var c = cardOf(n);
    if (!c) return;
    var on = isPicked(n);
    c.classList.toggle("is-picked", on);
    c.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function paintAnyCard() {
    if (!el.anyCard) return;
    var num = countOf(ANY_N);
    el.anyCard.classList.toggle("is-picked", num > 0);
    el.anyCard.setAttribute("aria-pressed", num > 0 ? "true" : "false");
    var badge = el.anyCard.querySelector(".card-count");
    if (badge) {
      badge.textContent = "\u00d7" + num;
      badge.hidden = num < 2;
    }
  }

  /* 「三人隨意」獨立卡：同「女優隨意」一樣，可重複揀（上限 = 總數量） */
  function buildP3AnyCard() {
    var card = document.createElement("div");
    card.className = "card card-any card-p3-any";
    card.dataset.n = P3_ANY_N;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", "false");
    card.innerHTML =
      '<span class="pose-any-art" aria-hidden="true">?</span>' +
      '<span class="card-check">\u2713</span>' +
      '<span class="card-count" hidden>\u00d71</span>' +
      '<span class="card-foot">' +
        '<span class="card-tag"><em>三人</em><b>隨意</b></span>' +
      "</span>";
    card.addEventListener("click", pickP3Any);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickP3Any(); }
    });
    el.p3AnyCard = card;
    return card;
  }

  function pickP3Any() {
    if (!addPick(P3_ANY_N)) return;
    paintP3AnyCard();
    if (state.picked.length === state.count && state.count > 0) {
      maybePromptStep3();
    } else {
      toast("已加「三人隨意」（×" + countOf(P3_ANY_N) + "）", "gold");
    }
    syncAll();
    save();
  }

  function paintP3AnyCard() {
    if (!el.p3AnyCard) return;
    var num = countOf(P3_ANY_N);
    el.p3AnyCard.classList.toggle("is-picked", num > 0);
    el.p3AnyCard.setAttribute("aria-pressed", num > 0 ? "true" : "false");
    var badge = el.p3AnyCard.querySelector(".card-count");
    if (badge) {
      badge.textContent = "\u00d7" + num;
      badge.hidden = num < 2;
    }
  }

  function flashCard(n) {
    var c = cardOf(n);
    if (!c) return;
    c.classList.remove("is-flash");
    void c.offsetWidth;
    c.classList.add("is-flash");
    c.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ---- 星星 POSE · 需解鎖區 ----
     解鎖門檻跟「目標張數」(state.count)：>=5 任意揀；3–4 只可揀 1 個；<3 全鎖
     二人星星同三人星星合共一齊計（合共最多 1 張） */
  function starPickLimit() {
    if (state.count >= 5) return Infinity;   // 任意揀
    if (state.count >= 3) return 1;          // 只可揀 1 個
    return 0;                                // 未解鎖
  }
  function isStarKind(n) { return isStar(n) || isP3Star(n); }
  function starPickCount() {
    return state.picked.filter(function (it) { return isStarKind(it.n); }).length;
  }
  function isStarSelectable(n) {
    var lim = starPickLimit();
    if (lim === 0) return false;
    if (isPicked(n)) return true;            // 已揀咗嘅一定可以取消
    return starPickCount() < lim;
  }
  /* 張數改細／開放清單收窄後，移除超出上限嘅星星 POSE（二人＋三人合共） */
  function enforceStarLimit() {
    var lim = starPickLimit();
    if (lim === Infinity) return false;
    var keys = state.picked.filter(function (it) { return isStarKind(it.n); })
      .map(function (it) { return it.k; });
    if (keys.length <= lim) return false;
    var drop = keys.slice(lim);
    drop.forEach(function (k) { delete state.shot[k]; delete state.star[k]; });
    state.picked = state.picked.filter(function (it) { return drop.indexOf(it.k) === -1; });
    return true;
  }

  function paintStarCard(n) {
    var c = cardOf(n);
    if (!c) return;
    var on = isPicked(n);
    var locked = !isStarSelectable(n);
    c.classList.toggle("is-picked", on);
    c.classList.toggle("is-locked", locked);
    c.setAttribute("aria-pressed", on ? "true" : "false");
    c.setAttribute("tabindex", locked ? "-1" : "0");
  }

  function buildStarGrid() {
    if (!el.starGrid) return;
    el.starGrid.innerHTML = "";
    var frag = document.createDocumentFragment();
    visStars().forEach(function (p) {
      var n = STAR_BASE + p.n;
      var card = document.createElement("div");
      card.className = "card card-star";
      card.dataset.n = n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-pressed", "false");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(n) + '">' +
        '<span class="card-check">\u2713</span>' +
        '<span class="card-lock" aria-hidden="true">' + LOCK_SVG + "</span>" +
        WARN_HTML +
        '<button class="card-zoom" type="button" aria-label="睇大圖">' + ZOOM_SVG + "</button>" +
        '<span class="card-foot">' +
          '<span class="card-tag"><em>\u2605</em><b>' + pad(p.n) + "</b></span>" +
        "</span>";
      card.addEventListener("click", function () { toggleStarPick(n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleStarPick(n); }
      });
      var zoom = card.querySelector(".card-zoom");
      zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(n); });
      zoom.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); openLightbox(n); }
      });
      frag.appendChild(card);
    });
    el.starGrid.appendChild(frag);
    paintStarZone();
  }

  /* ---- 三人合照 · 動作格 ---- */
  function buildP3Grid() {
    if (!el.p3Grid) return;
    el.p3Grid.innerHTML = "";
    var frag = document.createDocumentFragment();
    visP3().forEach(function (p) {
      var n = P3_BASE + p.n;
      var card = document.createElement("div");
      card.className = "card card-p3";
      card.dataset.n = n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-pressed", "false");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(n) + '">' +
        '<span class="card-check">\u2713</span>' +
        WARN_HTML +
        '<button class="card-zoom" type="button" aria-label="睇大圖">' + ZOOM_SVG + "</button>" +
        '<span class="card-foot">' +
          '<span class="card-tag"><em>三人</em><b>' + pad(p.n) + "</b></span>" +
          '<button class="card-vote" type="button" aria-label="投一票" aria-pressed="false">' + HEART_SVG + "<b>0</b></button>" +
        "</span>";
      card.addEventListener("click", function () { togglePick(n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePick(n); }
      });
      var zoom = card.querySelector(".card-zoom");
      zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(n); });
      zoom.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); openLightbox(n); }
      });
      var voteBtn = card.querySelector(".card-vote");
      voteBtn.addEventListener("click", function (e) { e.stopPropagation(); castVote(n); });
      voteBtn.addEventListener("keydown", function (e) { e.stopPropagation(); });
      frag.appendChild(card);
    });
    el.p3Grid.appendChild(frag);
    /* 「三人隨意」同「＋加三人自訂動作」放最後（同二人區一致） */
    el.p3Grid.appendChild(buildP3AnyCard());
    el.p3Grid.appendChild(buildP3CustomAddCard());
    if (el.p3Count) el.p3Count.textContent = visP3().length;
    visP3().forEach(function (p) { if (isPicked(P3_BASE + p.n)) paintCard(P3_BASE + p.n); });
  }

  /* ---- 三人合照 · 星星格（同星星 POSE 一樣要解鎖） ---- */
  function buildP3StarGrid() {
    if (!el.p3StarGrid) return;
    el.p3StarGrid.innerHTML = "";
    var frag = document.createDocumentFragment();
    visP3Stars().forEach(function (p) {
      var n = P3_STAR_BASE + p.n;
      var card = document.createElement("div");
      card.className = "card card-star";
      card.dataset.n = n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-pressed", "false");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(n) + '">' +
        '<span class="card-check">\u2713</span>' +
        '<span class="card-lock" aria-hidden="true">' + LOCK_SVG + "</span>" +
        WARN_HTML +
        '<button class="card-zoom" type="button" aria-label="睇大圖">' + ZOOM_SVG + "</button>" +
        '<span class="card-foot">' +
          '<span class="card-tag"><em>\u2605三人</em><b>' + pad(p.n) + "</b></span>" +
        "</span>";
      card.addEventListener("click", function () { toggleStarPick(n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleStarPick(n); }
      });
      var zoom = card.querySelector(".card-zoom");
      zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(n); });
      zoom.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); openLightbox(n); }
      });
      frag.appendChild(card);
    });
    el.p3StarGrid.appendChild(frag);
    paintStarZone();
  }

  function starNoteHtml(lim) {
    if (lim === 0) {
      return '揀滿 <span class="hl">3 張</span>先解鎖到星星 POSE（二人＋三人合共最多 1 張）；揀到 <span class="hl">5 張或以上</span>就任意揀。';
    }
    if (lim === Infinity) {
      return '已全面解鎖：星星 POSE <span class="hl">任意揀</span>（每個佔一張相）。';
    }
    return '已解鎖：二人＋三人星星 POSE 合共最多 <span class="hl">1 張</span>。揀到 <span class="hl">5 張或以上</span>就任意揀。';
  }
  function paintStarZone() {
    var lim = starPickLimit();
    if (el.starZone) {
      el.starZone.classList.toggle("is-locked", lim === 0);
      if (el.starZoneNote) el.starZoneNote.innerHTML = starNoteHtml(lim);
      Array.prototype.forEach.call(el.starGrid.children, function (c) {
        paintStarCard(parseInt(c.dataset.n, 10));
      });
    }
    if (el.p3StarZone) {
      el.p3StarZone.classList.toggle("is-locked", lim === 0);
      if (el.p3StarZoneNote) el.p3StarZoneNote.innerHTML = starNoteHtml(lim);
      Array.prototype.forEach.call(el.p3StarGrid.children, function (c) {
        paintStarCard(parseInt(c.dataset.n, 10));
      });
    }
  }

  function toggleStarPick(n) {
    if (isPicked(n)) {
      removeOneOf(n);
    } else if (starPickLimit() === 0) {
      toast("揀滿 3 張先解鎖到星星 POSE", "warn");
      return;
    } else if (!isStarSelectable(n)) {
      toast("揀 3–4 張只可以揀 1 個星星 POSE（二人＋三人合共），揀到 5 張或以上就任意揀", "warn");
      return;
    } else if (!addPick(n)) {
      return;
    }
    paintStarZone();
    maybePromptStep3();
    syncAll();
    save();
  }

  el.clearBtn.addEventListener("click", function () {
    if (!state.picked.length) return;
    state.picked = [];
    state.shot = {};
    state.star = {};
    step3Prompted = false;
    step4Prompted = false;
    POSES.forEach(function (p) { paintCard(p.n); });
    POSES_3P.forEach(function (p) { paintCard(P3_BASE + p.n); });
    syncAll();
    save();
    toast("已清空 Wishlist");
  });

  /* ---- progress / stepper / wishlist sync ---- */
  function syncAll() {
    var picked = state.picked;
    el.pickedNum.textContent = picked.length;
    el.targetNum.textContent = state.count || 0;
    var pct = state.count ? Math.min(100, (picked.length / state.count) * 100) : 0;
    el.progressFill.style.right = (100 - pct) + "%";

    var full = state.count > 0 && picked.length === state.count;
    el.doneBtn.disabled = !full;
    el.drawerDoneBtn.disabled = !full;

    el.wishCount.textContent = picked.length;
    el.wishBtn.classList.remove("is-hot");
    void el.wishBtn.offsetWidth;
    if (picked.length) el.wishBtn.classList.add("is-hot");

    if (state.count > 0 && !picked.length) {
      el.drawerSub.textContent = "仲未揀任何動作（目標 " + state.count + " 張）";
    } else if (state.count > 0) {
      el.drawerSub.textContent = "已揀 " + picked.length + " / " + state.count + " 張";
    } else {
      el.drawerSub.textContent = "仲未揀任何動作";
    }

    paintAnyCard();
    paintCustomCards();
    paintP3AnyCard();
    paintCustom3Cards();
    paintStarZone();
    renderWishlist();
    syncShot();
    syncStepper();
    paintCounts();
  }

  /* 動態數目：格尾標示實際動作數（跟女優開放清單）、footer 顯示總數 */
  function paintCounts() {
    if (el.gridEnd) el.gridEnd.textContent = "- 全部 " + visPoses().length + " 個動作（編號未必連續）-";
    if (el.footPoses) el.footPoses.textContent = TOTAL + " Poses";
  }

  function syncStepper() {
    var full = state.count > 0 && state.picked.length === state.count;
    var active = 1;
    if (state.count > 0) active = 2;
    if (full) active = 3;
    if (allReady()) active = 4;
    if (currentView === "shot") active = 3;
    if (currentView === "wishlist") active = 4;
    var reach = { 1: true, 2: state.count > 0, 3: full, 4: allReady() };
    steps.forEach(function (s, i) {
      var idx = i + 1;
      s.classList.toggle("is-active", idx === active);
      s.classList.toggle("is-done", idx < active);
      s.classList.toggle("is-reachable", !!reach[idx]);
    });
  }

  /* 撳頂部步驟可以直接跳去嗰步（未做到嘅步驟會提示） */
  function goStep(n) {
    if (n === 1) {
      closeDrawer();
      showView("pick");
      if (el.qtySection) el.qtySection.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (n === 2) {
      if (!state.count) { toast("先喺上面揀你想影幾多張", "warn"); return; }
      el.pickSection.classList.remove("is-hidden");
      closeDrawer();
      showView("pick");
      el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (n === 3) {
      if (!state.count || state.picked.length !== state.count) { toast("要揀齊動作先可以揀影法", "warn"); return; }
      openShotPage();
    } else if (n === 4) {
      if (!allReady()) { toast("仲有動作未揀影法", "warn"); return; }
      openWishPage();
    }
  }
  Array.prototype.forEach.call(steps, function (s) {
    s.addEventListener("click", function () { goStep(parseInt(s.dataset.stepNum, 10)); });
  });

  function renderWishlist() {
    el.wishList.innerHTML = "";
    if (!state.picked.length) {
      var empty = document.createElement("li");
      empty.className = "wish-empty";
      empty.textContent = "Wishlist 空空如也 · 去揀返幾個動作啦";
      el.wishList.appendChild(empty);
      return;
    }
    state.picked.forEach(function (it, i) {
      var n = it.n, k = it.k;
      var li = document.createElement("li");
      li.className = "wish-item" + (isAny(n) || isP3Any(n) ? " is-any" : "") + (isCustom(n) || isP3Custom(n) ? " is-custom" : "");
      li.innerHTML =
        itemMedia(it, false) +
        '<span class="wi-info"><strong>' + escapeHtml(itemLabel(it)) + "</strong><small>第 " + (i + 1) + " 張" +
          (shotOf(k) ? " · " + SHOT_LABEL[shotOf(k)] : "") + "</small></span>" +
        '<button class="wi-del" type="button" aria-label="移除">\u2715</button>';
      li.querySelector(".wi-del").addEventListener("click", function () {
        removePick(k);
        paintCard(n);
        paintCustomCards();
        syncAll();
        save();
      });
      el.wishList.appendChild(li);
    });
  }

  /* ---- drawer ---- */
  function openDrawer() { el.drawer.classList.add("is-open"); document.body.classList.add("no-scroll"); }
  function closeDrawer() { el.drawer.classList.remove("is-open"); document.body.classList.remove("no-scroll"); }
  el.wishBtn.addEventListener("click", openDrawer);
  Array.prototype.forEach.call(document.querySelectorAll("[data-close-drawer]"), function (b) {
    b.addEventListener("click", closeDrawer);
  });

  /* ---- GACHA · SAO-MD style draw cutscene ---- */
  var GACHA = { charge: 1350, burst: 460, reveal: 560 };
  var spinning = false;
  var lastWin = 0;

  el.gachaBtn.addEventListener("click", function () {
    if (state.count === 0) { toast("先喺上面揀返數量先", "warn"); return; }
    if (state.picked.length >= state.count) { toast("Wishlist 已滿，冇位抽卡喇", "warn"); return; }
    runGacha();
  });

  function runGacha() {
    if (spinning) return;
    spinning = true;

    var ov = el.gachaOverlay;
    ov.classList.remove("phase-charge", "phase-burst", "phase-reveal");
    ov.classList.add("is-open");
    document.body.classList.add("no-scroll");

    el.gachaKicker.textContent = "DRAWING A POSE";
    el.gachaResult.classList.remove("is-win");
    el.gachaResult.textContent = "抽卡中…";
    el.gachaActions.innerHTML = "";
    el.gachaNum.textContent = "···";
    void ov.offsetWidth;                 // 強制 reflow，令動畫重新開始
    ov.classList.add("phase-charge");

    var spinList = visPoses();
    var spinTimer = setInterval(function () {
      if (!spinList.length) return;
      el.gachaImg.src = spinList[Math.floor(Math.random() * spinList.length)].thumb;
    }, 70);

    setTimeout(function () {
      clearInterval(spinTimer);

      var pool = visPoses().filter(function (p) { return !isPicked(p.n); });
      if (!pool.length) { spinning = false; finishGacha(null); return; }
      var win = pool[Math.floor(Math.random() * pool.length)];
      lastWin = win.n;

      /* ② 爆閃 */
      ov.classList.remove("phase-charge");
      ov.classList.add("phase-burst");
      el.gachaFlash.classList.remove("is-fire");
      void el.gachaFlash.offsetWidth;
      el.gachaFlash.classList.add("is-fire");

      /* ③ 揭曉 */
      setTimeout(function () {
        el.gachaImg.src = win.full;
        el.gachaNum.textContent = label(win.n);
        el.gachaKicker.textContent = "POSE REVEALED";
        ov.classList.remove("phase-burst");
        ov.classList.add("phase-reveal");

        state.picked.push({ k: nextKey(), n: win.n });
        paintCard(win.n);
        syncAll();
        save();

        setTimeout(function () { finishGacha(win); }, GACHA.reveal);
      }, GACHA.burst);
    }, GACHA.charge);
  }

  function finishGacha(win) {
    spinning = false;
    if (!win) {
      el.gachaResult.textContent = "冇晒未揀嘅動作喇";
      el.gachaActions.innerHTML = '<button class="btn btn-primary" data-gc="close">完成</button>';
      bindGachaActions();
      return;
    }
    el.gachaResult.classList.add("is-win");
    el.gachaResult.textContent = "抽中 " + label(win.n) + " · 已自動加入 Wishlist \u2713";
    var room = state.picked.length < state.count;
    el.gachaActions.innerHTML =
      (room ? '<button class="btn btn-gacha" data-gc="again">再抽一次</button>' : "") +
      '<button class="btn btn-primary" data-gc="close">' + (room ? "收下並繼續" : "完成揀動作") + "</button>";
    bindGachaActions();
  }

  function closeGacha() {
    el.gachaOverlay.classList.remove("is-open", "phase-charge", "phase-burst", "phase-reveal");
    document.body.classList.remove("no-scroll");
    if (lastWin) { flashCard(lastWin); lastWin = 0; }
  }

  function bindGachaActions() {
    Array.prototype.forEach.call(el.gachaActions.querySelectorAll("[data-gc]"), function (b) {
      b.addEventListener("click", function () {
        if (this.dataset.gc === "again") runGacha();
        else closeGacha();
      });
    });
  }

  el.gachaOverlay.addEventListener("click", function (e) {
    if (e.target === el.gachaOverlay && !spinning) closeGacha();
  });

  /* ---- LIGHTBOX ---- */
  var LIGHTBOX_CUSTOM = 0;          // 自訂動作預覽用（唔參與 POSE 上下張）
  var lbCurrent = 1;
  function openLightbox(n) {
    if (isAny(n) || isP3Any(n)) return;
    lbCurrent = n;
    el.lbImg.src = pose(n).full;
    el.lbCap.textContent = label(n);
    el.lightbox.classList.add("is-open");
    document.body.classList.add("no-scroll");
  }
  function closeLightbox() { el.lightbox.classList.remove("is-open"); document.body.classList.remove("no-scroll"); }
  function stepLb(d) {
    if (lbCurrent === LIGHTBOX_CUSTOM) return;
    var vis;
    if (isP3Star(lbCurrent)) vis = STAR_3P.map(function (p) { return P3_STAR_BASE + p.n; });
    else if (isP3(lbCurrent)) vis = POSES_3P.map(function (p) { return P3_BASE + p.n; });
    else if (isStar(lbCurrent)) vis = visStars().map(function (p) { return STAR_BASE + p.n; });
    else vis = visPoses().map(function (p) { return p.n; });
    if (!vis.length) return;
    var idx = vis.indexOf(lbCurrent);
    if (idx === -1) idx = 0;
    idx = (idx + d + vis.length) % vis.length;
    lbCurrent = vis[idx];
    el.lbImg.src = pose(lbCurrent).full;
    el.lbCap.textContent = label(lbCurrent);
  }
  el.lbClose.addEventListener("click", closeLightbox);
  el.lbPrev.addEventListener("click", function (e) { e.stopPropagation(); stepLb(-1); });
  el.lbNext.addEventListener("click", function (e) { e.stopPropagation(); stepLb(1); });
  el.lightbox.addEventListener("click", function (e) { if (e.target === el.lightbox) closeLightbox(); });

  document.addEventListener("keydown", function (e) {
    if (!el.lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLb(-1);
    if (e.key === "ArrowRight") stepLb(1);
  });

  /* ---- PAGE VIEWS : pick / wishlist / popular / suggest / admin ---- */
  var VIEWS = ["pick", "shot", "wishlist", "popular", "suggest", "admin"];
  var currentView = "pick";

  function showView(view) {
    if (VIEWS.indexOf(view) === -1) view = "pick";
    currentView = view;
    VIEWS.forEach(function (v) {
      document.body.classList.toggle("view-" + v, v === view && v !== "pick");
    });
    el.shotPage.classList.toggle("is-hidden", view !== "shot");
    el.wishPage.classList.toggle("is-hidden", view !== "wishlist");
    el.popularPage.classList.toggle("is-hidden", view !== "popular");
    el.suggestPage.classList.toggle("is-hidden", view !== "suggest");
    el.adminPage.classList.toggle("is-hidden", view !== "admin");
    if (view === "shot") renderShotPage();
    if (view === "wishlist") renderWishPage();
    if (view === "popular") renderPopular();
    if (view === "admin") renderAdmin();
    if (view !== "pick") window.scrollTo({ top: 0, behavior: "auto" });
    syncStepper();
  }

  function goPage(view, hash) {
    closeDrawer();
    showView(view);
    if (hash && location.hash !== hash) history.pushState({ view: view }, "", hash);
  }

  el.brandHome.addEventListener("click", function () {
    closeDrawer();
    showView("pick");
    if (location.hash) history.pushState({ view: "pick" }, "", location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  el.popularBtn.addEventListener("click", function () { goPage("popular", "#popular"); });
  el.suggestBtn.addEventListener("click", function () { goPage("suggest", "#suggest"); });
  var tgCta = document.querySelector(".tg-cta");
  if (tgCta) tgCta.addEventListener("click", function () { track("submit_suggestion"); });
  el.popBack.addEventListener("click", function () { showView("pick"); });
  el.sugBack.addEventListener("click", function () { showView("pick"); });
  el.adminBack.addEventListener("click", function () { showView("pick"); });

  function openShotPage() {
    if (!state.count || state.picked.length !== state.count) {
      toast("要揀齊 " + (state.count || 0) + " 張先可以揀影法", "warn");
      return;
    }
    closeDrawer();
    showView("shot");
    if (location.hash !== "#shot") history.pushState({ view: "shot" }, "", "#shot");
  }

  function openWishPage() {
    if (!allReady()) {
      toast("仲有動作未揀影法或合照女優", "warn");
      openShotPage();
      return;
    }
    closeDrawer();
    showView("wishlist");
    if (location.hash !== "#wishlist") history.pushState({ view: "wishlist" }, "", "#wishlist");
  }

  function renderWishPage() {
    var list = sortedPicked();
    el.wpCount.textContent = list.length;
    el.wpConfirm.disabled = false;
    el.wpConfirm.textContent = "確認並同步";
    el.wpGrid.innerHTML = "";
    el.wpNote.classList.toggle("is-hidden", !state.picked.some(function (it) { return isCustom(it.n) || isP3Custom(it.n); }));

    /* 清單摘要：手機 / 拍立得各幾張 */
    var nPhone = 0, nPolaroid = 0;
    list.forEach(function (it) {
      var m = shotOf(it.k);
      if (m === "phone") nPhone++; else if (m === "polaroid") nPolaroid++;
    });
    if (el.wpSummary) {
      el.wpSummary.textContent = list.length
        ? ("共 " + list.length + " 張 · 手機 " + nPhone + " 張 · 拍立得 " + nPolaroid + " 張")
        : "";
      el.wpSummary.classList.toggle("is-hidden", !list.length);
    }
    /* 「再看清單編號」：只有同上次已同步嘅清單一樣先顯示（避免開新清單編號） */
    if (el.wpQr) {
      var reusable = !!(lastOrder.id && lastOrder.sig === orderSig(orderItems()));
      el.wpQr.classList.toggle("is-hidden", !reusable);
    }

    if (!list.length) {
      var empty = document.createElement("p");
      empty.className = "wish-page-empty";
      empty.textContent = "Wishlist 空空如也 · 返去揀返幾個動作啦";
      el.wpGrid.appendChild(empty);
      return;
    }
    list.forEach(function (it) {
      var n = it.n, k = it.k;
      var card = document.createElement("div");
      card.className = "wp-card" + (isAny(n) || isP3Any(n) ? " is-any" : "") + (isCustom(n) || isP3Custom(n) ? " is-custom" : "");
      var m = shotOf(k);
      var noImg = isAny(n) || isP3Any(n);
      card.innerHTML =
        itemMedia(it, true) +
        (noImg ? "" : WARN_HTML) +
        (m ? '<span class="wp-shot is-' + m + '">' + SHOT_SVG[m] + SHOT_LABEL[m] + "</span>" : "") +
        '<span class="wp-num">' + escapeHtml(itemLabel(it)) + "</span>" +
        '<button class="wp-del" type="button" aria-label="移除">\u2715</button>';
      card.querySelector(".wp-del").addEventListener("click", function () {
        removePick(k);
        paintCard(n);
        paintCustomCards();
        syncAll();
        save();
        renderWishPage();
        if (state.picked.length < state.count) {
          toast("已移除一個動作，返去補揀", "warn");
          showView("pick");
          el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      el.wpGrid.appendChild(card);
    });
  }

  /* ---- STEP 3 : 影法（手機 / 拍立得） ---- */
  function renderShotPage() {
    var list = state.picked.slice().sort(function (a, b) { return a.n - b.n; });
    el.shotGrid.innerHTML = "";
    if (!list.length) {
      var empty = document.createElement("p");
      empty.className = "wish-page-empty";
      empty.textContent = "仲未揀任何動作 · 返去揀返幾個先";
      el.shotGrid.appendChild(empty);
      syncShot();
      return;
    }
    list.forEach(function (it) {
      var n = it.n, k = it.k;
      var cur = shotOf(k);
      var done = !!cur && (!hasEvent() || !!starFor(it));
      var card = document.createElement("div");
      card.className = "shot-card" + (done ? " is-done" : "") + (isAny(n) || isP3Any(n) ? " is-any" : "") + (isCustom(n) || isP3Custom(n) ? " is-custom" : "");
      card.dataset.n = n;
      card.dataset.k = k;
      card.innerHTML =
        '<div class="shot-media">' +
          itemMedia(it, false) +
          WARN_HTML +
        "</div>" +
        '<div class="shot-body">' +
          '<span class="shot-num">' + escapeHtml(itemLabel(it)) + "</span>" +
          '<div class="shot-opts" role="group" aria-label="' + escapeHtml(itemLabel(it)) + '嘅拍攝方式">' +
            '<button class="shot-opt' + (cur === "phone" ? " is-on" : "") + '" data-m="phone" type="button" aria-pressed="' +
              (cur === "phone") + '">' + SHOT_SVG.phone + "手機</button>" +
            '<button class="shot-opt' + (cur === "polaroid" ? " is-on" : "") + '" data-m="polaroid" type="button" aria-pressed="' +
              (cur === "polaroid") + '">' + SHOT_SVG.polaroid + "拍立得</button>" +
          "</div>" +
          starOptsHtml(it) +
        "</div>";
      var media = card.querySelector("img");
      if (media) media.addEventListener("click", function () {
        if (isCustom(n) || isP3Custom(n)) openCustomPreviewByKey(k); else openLightbox(n);
      });
      Array.prototype.forEach.call(card.querySelectorAll(".shot-opt"), function (b) {
        b.addEventListener("click", function () { setShot(k, b.dataset.m); });
      });
      Array.prototype.forEach.call(card.querySelectorAll(".star-opt"), function (b) {
        b.addEventListener("click", function () { setStar(k, parseInt(b.dataset.si, 10)); });
      });
      el.shotGrid.appendChild(card);
    });
    syncShot();
  }

  /* 合照女優選擇：單女優自動帶出；三人自動兩位；雙女優嘅二人相先要揀 */
  function starOptsHtml(it) {
    if (!hasEvent()) return "";
    var names = evStars();
    if (isP3Item(it.n) || isSingleEvent()) {
      var who = (isP3Item(it.n) && names.length >= 2) ? (names[0] + " + " + names[1]) : names[0];
      return '<div class="shot-star is-auto">合照女優 · <b>' + escapeHtml(who) + "</b></div>";
    }
    var cur = starFor(it);
    var btns = names.map(function (name, i) {
      return '<button class="star-opt' + (cur === name ? " is-on" : "") + '" data-si="' + i +
        '" type="button" aria-pressed="' + (cur === name) + '">' + escapeHtml(name) + "</button>";
    }).join("");
    return '<div class="shot-star"><span class="star-pick-label">同邊位合照？</span>' +
      '<div class="star-opts" role="group" aria-label="合照女優">' + btns + "</div></div>";
  }

  function pickByKey(k) {
    for (var i = 0; i < state.picked.length; i++) { if (state.picked[i].k === k) return state.picked[i]; }
    return null;
  }

  function setStar(k, i) {
    var name = evStars()[i];
    if (typeof name !== "string" || !name) return;
    state.star[k] = name;
    var card = el.shotGrid.querySelector('.shot-card[data-k="' + k + '"]');
    if (card) {
      Array.prototype.forEach.call(card.querySelectorAll(".star-opt"), function (b) {
        var on = parseInt(b.dataset.si, 10) === i;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var it = pickByKey(k);
      if (it) card.classList.toggle("is-done", !!shotOf(k) && !!starFor(it));
    }
    save();
    syncShot();
    syncStepper();
  }

  function setShot(k, m) {
    if (SHOT_LABEL[m] === undefined) return;
    state.shot[k] = m;
    var card = el.shotGrid.querySelector('.shot-card[data-k="' + k + '"]');
    if (card) {
      var it = pickByKey(k);
      card.classList.toggle("is-done", !hasEvent() || (it ? !!starFor(it) : false));
      Array.prototype.forEach.call(card.querySelectorAll(".shot-opt"), function (b) {
        var on = b.dataset.m === m;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    save();
    syncShot();
    syncStepper();
  }

  function syncShot() {
    if (!el.shConfirm) return;
    var leftShot = state.picked.filter(function (it) { return !state.shot[it.k]; }).length;
    var leftStar = hasEvent() ? state.picked.filter(function (it) { return !starFor(it); }).length : 0;
    el.shConfirm.disabled = !allReady();
    var parts = [];
    if (leftShot) parts.push("仲有 " + leftShot + " 張未揀影法");
    if (leftStar) parts.push("仲有 " + leftStar + " 張未揀合照女優");
    el.shotHint.textContent = !state.picked.length ? "未揀任何動作"
      : (parts.length ? parts.join("，") : "全部揀好 \u2713");
    el.shotHint.classList.toggle("is-ok", !!state.picked.length && !parts.length);
    maybePromptStep4();
  }

  el.doneBtn.addEventListener("click", openShotPage);
  el.drawerDoneBtn.addEventListener("click", openShotPage);
  el.shConfirm.addEventListener("click", openWishPage);
  el.shBack.addEventListener("click", function () {
    showView("pick");
    el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  el.wpBack.addEventListener("click", function () {
    showView("pick");
    el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  window.addEventListener("popstate", function (e) {
    var v = e.state && e.state.view;
    showView(VIEWS.indexOf(v) !== -1 ? v : "pick");
  });

  function viewFromHash() {
    var h = location.hash;
    if (h === "#shot" && state.count && state.picked.length === state.count) return "shot";
    if (h === "#wishlist" && allReady()) return "wishlist";
    if (h === "#popular") return "popular";
    if (h === "#suggest") return "suggest";
    if (h === "#admin") return "admin";
    return "pick";
  }

  window.addEventListener("hashchange", function () {
    var v = viewFromHash();
    if (v !== currentView) showView(v);
  });

  el.wpCopy.addEventListener("click", function () {
    var list = sortedPicked();
    var seen = {};
    var lines = list.map(function (it) {
      var m = shotOf(it.k);
      var dup = !isCustom(it.n) && !isP3Custom(it.n) && countOf(it.n) > 1;
      var tag = "";
      if (dup) { seen[it.n] = (seen[it.n] || 0) + 1; tag = " (" + seen[it.n] + ")"; }
      var nm = (isCustom(it.n) || isP3Custom(it.n)) ? "自訂動作 · " + itemLabel(it) : label(it.n);
      return "\u2022 " + nm + tag + (m ? " · " + SHOT_LABEL[m] : "");
    });
    var text = "JAVStarMeet 合照動作 Wishlist（共 " + list.length + " 張）\n" +
      lines.join("\n");
    var done = function () { toast("已複製清單 \u2713", "gold"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  });

  /* ---- 同步俾同事：確認清單 → 上傳 → 顯示清單編號 ---- */
  var API_ORDER = "api/order";
  var LAST_ORDER_KEY = "javstar_last_order_v1";
  var lastOrder = { url: "", id: "", sig: "" };

  function orderSig(items) {
    /* 簽名只用輕量指紋（唔存整張圖），避免 localStorage 爆滿 */
    try {
      return JSON.stringify(items.map(function (o) {
        return [o.kind, o.label, o.shot, o.star || "", o.thumb ? (o.thumb.length + ":" + o.thumb.slice(0, 24)) : ""];
      }));
    } catch (e) { return ""; }
  }
  function loadLastOrder() {
    try {
      var s = JSON.parse(localStorage.getItem(LAST_ORDER_KEY) || "null");
      if (s && typeof s === "object" && s.url) {
        lastOrder = { url: String(s.url), id: String(s.id || ""), sig: String(s.sig || "") };
      }
    } catch (e) {}
  }
  function saveLastOrder() {
    try { localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(lastOrder)); } catch (e) {}
  }

  function orderItems() {
    return sortedPicked().map(function (it) {
      var o = { label: itemLabel(it), shot: shotOf(it.k) || "", kind: "pose", thumb: "", star: starFor(it) };
      if (isAny(it.n)) {
        o.kind = "any";
      } else if (isP3Any(it.n)) {
        o.kind = "p3any";
      } else if (isCustom(it.n)) {
        o.kind = "custom";
        var c = customByKey(it.k);
        if (c && c.img) o.thumb = c.img;   // 自訂動作嘅相一齊同步俾同事
      } else if (isP3Custom(it.n)) {
        o.kind = "p3custom";
        var c3 = custom3ByKey(it.k);
        if (c3 && c3.img) o.thumb = c3.img;   // 三人自訂動作嘅相一齊同步俾同事
      } else {
        o.kind = isP3Star(it.n) ? "p3star"
          : (isStar(it.n) ? "star" : (isP3(it.n) ? "p3" : "pose"));
        var p = pose(it.n);
        if (p && p.thumb) o.thumb = p.thumb;
      }
      return o;
    });
  }

  function closeSyncModal() {
    if (!el.syncModal) return;
    el.syncModal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
  }

  function openSyncModal(id) {
    if (!el.syncModal) return;
    el.syncId.textContent = id || "\u2014";
    el.syncModal.classList.add("is-open");
    document.body.classList.add("no-scroll");
  }

  el.syncClose.addEventListener("click", closeSyncModal);
  el.syncModal.addEventListener("click", function (e) {
    if (e.target === el.syncModal) closeSyncModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && el.syncModal.classList.contains("is-open")) closeSyncModal();
  });

  function syncOrder(items) {
    el.wpConfirm.disabled = true;
    el.wpConfirm.textContent = "同步緊…";
    fetch(API_ORDER, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.id) throw new Error((d && d.error) || "sync_failed");
        el.wpConfirm.textContent = "已確認 \u2713";
        lastOrder = { url: d.url || "", id: d.id || "", sig: orderSig(items) };
        saveLastOrder();
        openSyncModal(d.id);
        toast("Wishlist 已同步俾同事 \u2713", "gold");
      })
      .catch(function () {
        el.wpConfirm.disabled = false;
        el.wpConfirm.textContent = "確認並同步";
        toast("同步失敗，請再試一次", "warn");
      });
  }

  el.wpConfirm.addEventListener("click", function () {
    var items = orderItems();
    if (!items.length) { toast("清單空空如也", "warn"); return; }
    /* 同上次已同步嘅清單一模一樣 → 直接再顯示同一個編號，唔會出新編號 */
    if (lastOrder.id && lastOrder.sig === orderSig(items)) {
      openSyncModal(lastOrder.id);
      toast("呢張清單已經同步過，編號不變", "gold");
      return;
    }
    /* 最後確認：先彈免責提示，撳「我明白」先同步並顯示清單編號 */
    track("confirm_notice");
    openNoticeModal(function () { syncOrder(items); });
  });

  if (el.wpQr) el.wpQr.addEventListener("click", function () {
    if (lastOrder.id) openSyncModal(lastOrder.id);
  });

  function fallbackCopy(text, cb) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { toast("複製失敗，請手動記錄", "warn"); }
    ta.remove();
  }

  /* ============================================================
     FEATURE 1 · 人氣投票 ♥（Vercel Function + Upstash Redis）
     ============================================================ */
  var API_VOTES = "api/votes";
  var VOTE_KEY = "javstar_votes_v1";
  var vote = { counts: {}, mine: {} };

  function loadVoteLocal() {
    try {
      var s = JSON.parse(localStorage.getItem(VOTE_KEY) || "null");
      if (s && typeof s === "object") {
        vote.mine = s.mine && typeof s.mine === "object" ? s.mine : {};
        vote.counts = s.counts && typeof s.counts === "object" ? s.counts : {};
      }
    } catch (e) {}
  }
  function saveVoteLocal() {
    try { localStorage.setItem(VOTE_KEY, JSON.stringify(vote)); } catch (e) {}
  }
  function votesOf(n) { return Number(vote.counts[n]) || 0; }

  function paintVote(n) {
    var c = cardOf(n);
    if (!c) return;
    var b = c.querySelector(".card-vote");
    if (!b) return;
    b.classList.toggle("is-on", !!vote.mine[n]);
    b.setAttribute("aria-pressed", vote.mine[n] ? "true" : "false");
    b.querySelector("b").textContent = votesOf(n);
  }
  function paintAllVotes() {
    POSES.forEach(function (p) { paintVote(p.n); });
    POSES_3P.forEach(function (p) { paintVote(P3_BASE + p.n); });
    renderPopular();
  }

  function castVote(n) {
    var up = !vote.mine[n];
    if (up) vote.mine[n] = true; else delete vote.mine[n];
    vote.counts[n] = Math.max(0, votesOf(n) + (up ? 1 : -1));
    saveVoteLocal();
    paintVote(n);
    renderPopular();

    fetch(API_VOTES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ n: n, action: up ? "up" : "down" })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && typeof d.count === "number") {
        vote.counts[n] = d.count;
        saveVoteLocal();
        paintVote(n);
        renderPopular();
      } else if (d && d.error) {
        toast(d.error === "votes_not_configured" ? "投票功能仲未開放（未連接資料庫）" : "投票失敗，請再試一次", "warn");
      }
    }).catch(function () {
      toast("投票未能同步到伺服器，已先記錄喺本機", "warn");
    });
  }

  function refreshVotes() {
    fetch(API_VOTES, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("http_" + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.votes) return;
        Object.keys(d.votes).forEach(function (k) { vote.counts[k] = Number(d.votes[k]) || 0; });
        saveVoteLocal();
        paintAllVotes();
        applySort();
      })
      .catch(function () {});
  }

  var rankMode = "2p";   // 人氣榜：二人 / 三人 各自獨立計
  function rankSource() {
    return rankMode === "3p"
      ? POSES_3P.map(function (p) { return P3_BASE + p.n; })
      : POSES.map(function (p) { return p.n; });
  }
  function paintRankToggle() {
    if (!el.rankToggle) return;
    Array.prototype.forEach.call(el.rankToggle.querySelectorAll(".rank-tab"), function (b) {
      var on = b.dataset.rank === rankMode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function renderPopular() {
    if (!el.popGrid) return;
    var src = rankSource();
    var ranked = src.map(function (n) { return { n: n, c: votesOf(n) }; })
      .sort(function (a, b) { return b.c - a.c || a.n - b.n; })
      .slice(0, 12);
    el.popTotal.textContent = src.reduce(function (sum, n) { return sum + votesOf(n); }, 0);
    paintRankToggle();

    el.popGrid.innerHTML = "";
    if (!ranked.length || !ranked.some(function (r) { return r.c > 0; })) {
      var empty = document.createElement("p");
      empty.className = "rank-empty";
      empty.textContent = "仲未有人投票 · 撳吓卡片上嘅 ♥ 支持下啦";
      el.popGrid.appendChild(empty);
      return;
    }

    ranked.forEach(function (r, i) {
      var p = pose(r.n);
      var card = document.createElement("div");
      card.className = "rank-card" + (i === 0 ? " is-top" : "");
      card.dataset.n = r.n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(r.n) + '">' +
        '<span class="rank-badge">' + (i + 1) + "</span>" +
        '<div class="rank-foot">' +
          '<span class="rank-num">' + label(r.n) + "</span>" +
          '<button class="card-vote' + (vote.mine[r.n] ? " is-on" : "") + '" type="button" aria-label="投一票">' +
            HEART_SVG + "<b>" + r.c + "</b></button>" +
        "</div>";
      card.addEventListener("click", function () { openLightbox(r.n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(r.n); }
      });
      var vb = card.querySelector(".card-vote");
      vb.addEventListener("click", function (e) { e.stopPropagation(); castVote(r.n); });
      vb.addEventListener("keydown", function (e) { e.stopPropagation(); });
      el.popGrid.appendChild(card);
    });
  }
  if (el.rankToggle) {
    Array.prototype.forEach.call(el.rankToggle.querySelectorAll(".rank-tab"), function (btn) {
      btn.addEventListener("click", function () {
        rankMode = btn.dataset.rank === "3p" ? "3p" : "2p";
        renderPopular();
      });
    });
  }

  /* ============================================================
     FEATURE 2 · 自訂動作（只存喺客戶手機 localStorage，唔會上傳）
     ============================================================ */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function compressImage(file, maxSize, quality) {
    maxSize = maxSize || 1080;
    quality = quality || 0.82;
    return new Promise(function (resolve, reject) {
      var img = document.createElement("img");
      var url = URL.createObjectURL(file);
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var scale = Math.min(1, maxSize / Math.max(w, h));
          var cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round(w * scale));
          cv.height = Math.max(1, Math.round(h * scale));
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL("image/jpeg", quality));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("load_failed")); };
      img.src = url;
    });
  }

  var cmPreviewUrl = "";
  var cmBusy = false;
  var customTarget = "p2";   // 上傳目標：p2 = 二人自訂、p3 = 三人自訂

  /* 「＋ 加自訂動作」卡：同 POSE 卡一樣放喺格入面（撳 → 開上傳 modal） */
  function buildCustomAddCard() {
    var card = document.createElement("button");
    card.type = "button";
    card.className = "card card-add";
    card.innerHTML =
      '<span class="card-add-plus" aria-hidden="true">\uff0b</span>' +
      '<span class="card-add-label">\u52a0\u81ea\u8a02\u52d5\u4f5c</span>' +
      "<small>\u4e0a\u50b3\u53c3\u8003\u76f8 \u00b7 \u53ea\u5b58\u55ba\u4f60\u90e8\u624b\u6a5f</small>";
    card.addEventListener("click", function () {
      if (state.custom.length >= MAX_CUSTOM) {
        toast("\u6700\u591a\u52a0 " + MAX_CUSTOM + " \u500b\u81ea\u8a02\u52d5\u4f5c", "warn");
        return;
      }
      if (state.count === 0) { toast("\u5148\u55ba\u4e0a\u9762\u63c0\u8fd4\u6578\u91cf\u5148", "warn"); return; }
      if (state.picked.length >= state.count) {
        toast("Wishlist \u5df2\u6eff\uff08" + state.count + "/" + state.count + "\uff09\uff0c\u60f3\u63db\u5c31\u53d6\u6d88\u5176\u4e2d\u4e00\u500b", "warn");
        return;
      }
      openCustomModal("p2");
    });
    el.customAddCard = card;
    return card;
  }

  /* 已上傳嘅自訂動作：同 POSE 卡一樣（撳卡 = 加入／移出 Wishlist，✕ = 刪除相片） */
  function buildCustomCard(c, i) {
    var cap = c.note ? c.note : "\u81ea\u8a02\u52d5\u4f5c " + (i + 1);
    var on = isCustomPicked(c.k);
    var card = document.createElement("div");
    card.className = "card card-custom" + (on ? " is-picked" : "");
    card.dataset.k = c.k;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", on ? "true" : "false");
    card.innerHTML =
      '<img src="' + c.img + '" loading="lazy" decoding="async" alt="' + escapeHtml(cap) + '">' +
      '<span class="card-check">\u2713</span>' +
      '<button class="card-del" type="button" aria-label="\u522a\u9664\u81ea\u8a02\u52d5\u4f5c">\u2715</button>' +
      WARN_HTML +
      '<span class="card-foot">' +
        '<span class="card-tag"><em>\u81ea\u8a02</em><b>' + escapeHtml(cap) + "</b></span>" +
      "</span>";
    card.addEventListener("click", function () { toggleCustom(c.k); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleCustom(c.k); }
    });
    card.querySelector(".card-del").addEventListener("click", function (e) {
      e.stopPropagation();
      removeCustomByKey(c.k);
      save();
      renderCustomGrid();
      syncAll();
      if (el.wishPage && !el.wishPage.classList.contains("is-hidden")) renderWishPage();
      toast("\u5df2\u522a\u9664\u81ea\u8a02\u52d5\u4f5c", "warn");
    });
    return card;
  }

  function paintCustomCards() {
    Array.prototype.forEach.call(el.poseGrid.querySelectorAll(".card-custom"), function (card) {
      var on = isCustomPicked(parseInt(card.dataset.k, 10));
      card.classList.toggle("is-picked", on);
      card.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  /* 撳自訂卡 = 加入／移出 Wishlist（同 POSE 卡一致） */
  function toggleCustom(k) {
    if (isCustomPicked(k)) {
      removePick(k);
      paintCustomCards();
      syncAll();
      save();
      return;
    }
    if (state.count === 0) { toast("\u5148\u55ba\u4e0a\u9762\u63c0\u8fd4\u6578\u91cf\u5148", "warn"); return; }
    if (state.picked.length >= state.count) {
      toast("Wishlist \u5df2\u6eff\uff08" + state.count + "/" + state.count + "\uff09\uff0c\u60f3\u63db\u5c31\u53d6\u6d88\u5176\u4e2d\u4e00\u500b", "warn");
      return;
    }
    state.picked.push({ k: k, n: CUSTOM_N });
    paintCustomCards();
    if (state.picked.length === state.count) toast("\u5df2\u63c0\u9f4a " + state.count + " \u5f35\uff01\u53ef\u4ee5\u63c0\u5f71\u6cd5", "gold");
    syncAll();
    save();
  }

  function renderCustomGrid() {
    if (!el.poseGrid) return;
    Array.prototype.forEach.call(el.poseGrid.querySelectorAll(".card-custom"), function (c) { c.remove(); });
    var ref = el.customAddCard ? el.customAddCard.nextSibling : null;
    state.custom.forEach(function (c, i) {
      el.poseGrid.insertBefore(buildCustomCard(c, i), ref);
    });
  }

  /* ---- 三人自訂動作：獨立相片庫 state.custom3（唔同二人共用） ---- */
  function buildP3CustomAddCard() {
    var card = document.createElement("button");
    card.type = "button";
    card.className = "card card-add";
    card.innerHTML =
      '<span class="card-add-plus" aria-hidden="true">\uff0b</span>' +
      '<span class="card-add-label">\u52a0\u4e09\u4eba\u81ea\u8a02\u52d5\u4f5c</span>' +
      "<small>\u4e0a\u50b3\u53c3\u8003\u76f8 \u00b7 \u53ea\u5b58\u55ba\u4f60\u90e8\u624b\u6a5f</small>";
    card.addEventListener("click", function () {
      if (state.custom3.length >= MAX_CUSTOM) {
        toast("\u6700\u591a\u52a0 " + MAX_CUSTOM + " \u500b\u4e09\u4eba\u81ea\u8a02\u52d5\u4f5c", "warn");
        return;
      }
      if (state.count === 0) { toast("\u5148\u55ba\u4e0a\u9762\u63c0\u8fd4\u6578\u91cf\u5148", "warn"); return; }
      if (state.picked.length >= state.count) {
        toast("Wishlist \u5df2\u6eff\uff08" + state.count + "/" + state.count + "\uff09\uff0c\u60f3\u63db\u5c31\u53d6\u6d88\u5176\u4e2d\u4e00\u500b", "warn");
        return;
      }
      openCustomModal("p3");
    });
    el.p3CustomAddCard = card;
    return card;
  }

  function buildP3CustomCard(c, i) {
    var cap = c.note ? c.note : "\u4e09\u4eba\u81ea\u8a02\u52d5\u4f5c " + (i + 1);
    var on = isCustomPicked(c.k);
    var card = document.createElement("div");
    card.className = "card card-custom card-custom3" + (on ? " is-picked" : "");
    card.dataset.k = c.k;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", on ? "true" : "false");
    card.innerHTML =
      '<img src="' + c.img + '" loading="lazy" decoding="async" alt="' + escapeHtml(cap) + '">' +
      '<span class="card-check">\u2713</span>' +
      '<button class="card-del" type="button" aria-label="\u522a\u9664\u4e09\u4eba\u81ea\u8a02\u52d5\u4f5c">\u2715</button>' +
      WARN_HTML +
      '<span class="card-foot">' +
        '<span class="card-tag"><em>\u4e09\u4eba\u81ea\u8a02</em><b>' + escapeHtml(cap) + "</b></span>" +
      "</span>";
    card.addEventListener("click", function () { toggleP3Custom(c.k); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleP3Custom(c.k); }
    });
    card.querySelector(".card-del").addEventListener("click", function (e) {
      e.stopPropagation();
      removeCustom3ByKey(c.k);
      save();
      renderCustom3Grid();
      syncAll();
      if (el.wishPage && !el.wishPage.classList.contains("is-hidden")) renderWishPage();
      toast("\u5df2\u522a\u9664\u4e09\u4eba\u81ea\u8a02\u52d5\u4f5c", "warn");
    });
    return card;
  }

  function paintCustom3Cards() {
    if (!el.p3Grid) return;
    Array.prototype.forEach.call(el.p3Grid.querySelectorAll(".card-custom"), function (card) {
      var on = isCustomPicked(parseInt(card.dataset.k, 10));
      card.classList.toggle("is-picked", on);
      card.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function toggleP3Custom(k) {
    if (isCustomPicked(k)) {
      removePick(k);
      paintCustom3Cards();
      syncAll();
      save();
      return;
    }
    if (state.count === 0) { toast("\u5148\u55ba\u4e0a\u9762\u63c0\u8fd4\u6578\u91cf\u5148", "warn"); return; }
    if (state.picked.length >= state.count) {
      toast("Wishlist \u5df2\u6eff\uff08" + state.count + "/" + state.count + "\uff09\uff0c\u60f3\u63db\u5c31\u53d6\u6d88\u5176\u4e2d\u4e00\u500b", "warn");
      return;
    }
    state.picked.push({ k: k, n: P3_CUSTOM_N });
    paintCustom3Cards();
    if (state.picked.length === state.count) toast("\u5df2\u63c0\u9f4a " + state.count + " \u5f35\uff01\u53ef\u4ee5\u63c0\u5f71\u6cd5", "gold");
    syncAll();
    save();
  }

  function renderCustom3Grid() {
    if (!el.p3Grid) return;
    Array.prototype.forEach.call(el.p3Grid.querySelectorAll(".card-custom"), function (c) { c.remove(); });
    var ref = el.p3CustomAddCard ? el.p3CustomAddCard.nextSibling : null;
    state.custom3.forEach(function (c, i) {
      el.p3Grid.insertBefore(buildP3CustomCard(c, i), ref);
    });
  }

  /* 自訂動作大圖預覽（用同一個 lightbox，唔可以左右跳 POSE） */
  function openCustomPreviewByKey(k) {
    var c = customByKey(k) || custom3ByKey(k);
    if (!c) return;
    lbCurrent = LIGHTBOX_CUSTOM;
    el.lbImg.src = c.img;
    el.lbCap.textContent = c.note ? c.note : "\u81ea\u8a02\u52d5\u4f5c";
    el.lightbox.classList.add("is-open");
    document.body.classList.add("no-scroll");
  }

  function openCustomModal(target) {
    customTarget = target === "p3" ? "p3" : "p2";
    if (el.cmTitle) el.cmTitle.textContent = customTarget === "p3" ? "加三人自訂動作" : "加自訂動作";
    el.customModal.classList.add("is-open");
    document.body.classList.add("no-scroll");
  }
  function closeCustomModal() {
    el.customModal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    el.cmFile.value = "";
    el.cmNote.value = "";
    el.cmPreview.classList.remove("has-img");
    el.cmPreview.style.backgroundImage = "";
    if (cmPreviewUrl) { URL.revokeObjectURL(cmPreviewUrl); cmPreviewUrl = ""; }
    el.cmDropText.querySelector("b").textContent = "撳呢度上傳參考相";
    el.cmDropText.querySelector("small").textContent = "JPG / PNG / WEBP · 只存喺你部手機";
  }

  el.cmClose.addEventListener("click", closeCustomModal);
  el.cmCancel.addEventListener("click", closeCustomModal);
  el.customModal.addEventListener("click", function (e) {
    if (e.target === el.customModal) closeCustomModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && el.customModal.classList.contains("is-open")) closeCustomModal();
  });

  el.cmFile.addEventListener("change", function () {
    var f = el.cmFile.files && el.cmFile.files[0];
    if (!f) return;
    if (cmPreviewUrl) URL.revokeObjectURL(cmPreviewUrl);
    cmPreviewUrl = URL.createObjectURL(f);
    el.cmPreview.style.backgroundImage = 'url("' + cmPreviewUrl + '")';
    el.cmPreview.classList.add("has-img");
    el.cmDropText.querySelector("b").textContent = "已揀：" + f.name;
    el.cmDropText.querySelector("small").textContent = "可以再撳一次換圖";
  });

  el.cmSave.addEventListener("click", function () {
    if (cmBusy) return;
    var f = el.cmFile.files && el.cmFile.files[0];
    if (!f) { toast("請先揀一張參考相", "warn"); return; }
    if (f.type && f.type.indexOf("image/") !== 0) { toast("只可以上傳圖片檔", "warn"); return; }
    if (f.size > 12 * 1024 * 1024) { toast("圖片太大（上限 12MB）", "warn"); return; }

    cmBusy = true;
    el.cmSave.disabled = true;
    el.cmSave.textContent = "處理緊…";
    compressImage(f, 900, 0.72).then(function (dataUrl) {
      var k = nextKey();
      var isP3 = customTarget === "p3";
      var store = isP3 ? state.custom3 : state.custom;
      var n = isP3 ? P3_CUSTOM_N : CUSTOM_N;
      store.push({ k: k, img: dataUrl, note: el.cmNote.value.trim() });
      /* 同 POSE 一樣：上傳即自動加入 Wishlist（佔張數） */
      var added = false;
      if (state.count > 0 && state.picked.length < state.count) {
        state.picked.push({ k: k, n: n });
        added = true;
      }
      if (!save()) {
        store.pop();
        if (added) state.picked.pop();
        toast("手機儲存空間不足，請先移除舊嘅自訂動作", "warn");
        return;
      }
      if (isP3) {
        renderCustom3Grid();
        paintCustom3Cards();
      } else {
        renderCustomGrid();
        paintCustomCards();
      }
      syncAll();
      closeCustomModal();
      if (added) {
        toast("已加入 Wishlist \u2713 記住揀影法", "gold");
      } else {
        toast("已加入自訂動作 \u2713 Wishlist 已滿，可取消其他再揀", "warn");
      }
    }).catch(function () {
      toast("圖片處理失敗，請換一張再試", "warn");
    }).then(function () {
      cmBusy = false;
      el.cmSave.disabled = false;
      el.cmSave.textContent = "加入 Wishlist";
    });
  });

  /* ============================================================
     FEATURE 3 · 粉絲建議審批（隱藏頁 #admin · 需要 ADMIN_TOKEN）
     ============================================================ */
  var API_ADMIN = "api/admin";
  var ADMIN_KEY = "javstar_admin_token";
  var adminToken = "";
  var adminItems = [];
  var adminFilter = "pending";
  var adminBusy = false;

  try { adminToken = localStorage.getItem(ADMIN_KEY) || ""; } catch (e) {}

  var STATUS_TEXT = { pending: "待審批", approved: "已批准", rejected: "已拒絕" };

  function adminHeaders(extra) {
    var h = { Accept: "application/json" };
    if (adminToken) h.Authorization = "Bearer " + adminToken;
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function adminMsg(text, isErr) {
    el.adminLockMsg.textContent = text;
    el.adminLockMsg.classList.toggle("is-err", !!isErr);
  }

  function renderAdmin() {
    var unlocked = !!adminToken;
    el.adminLock.classList.toggle("is-hidden", unlocked);
    el.adminBody.classList.toggle("is-hidden", !unlocked);
    if (unlocked) refreshAdmin();
  }

  function lockAdmin(msg, isErr) {
    adminToken = "";
    el.adminToken.value = "";
    try { localStorage.removeItem(ADMIN_KEY); } catch (e) {}
    el.adminLock.classList.remove("is-hidden");
    el.adminBody.classList.add("is-hidden");
    adminMsg(msg || "已鎖定，請重新輸入密碼", isErr);
  }

  function refreshAdmin() {
    adminMsg("載入緊…", false);
    loadAdmin().then(function (res) {
      if (res === true) {
        renderAdminList();
        loadAllowAdmin();
        adminMsg("", false);
      } else {
        var err = res && res.error;
        if (err === "unauthorized" || String(err).indexOf("http_401") === 0) {
          lockAdmin("登入已過期，請重新輸入密碼", true);
        } else {
          adminMsg(adminErrMsg(err), true);
          el.adminLock.classList.remove("is-hidden");
          el.adminBody.classList.add("is-hidden");
        }
      }
    });
  }

  function renderAdminList() {
    var list = adminItems.filter(function (it) {
      return adminFilter === "all" || (it.status || "pending") === adminFilter;
    });
    var counts = { pending: 0, approved: 0, rejected: 0 };
    adminItems.forEach(function (it) { counts[it.status || "pending"] = (counts[it.status || "pending"] || 0) + 1; });
    Array.prototype.forEach.call(el.adminTabs.children, function (t) {
      var f = t.dataset.f;
      t.classList.toggle("is-on", f === adminFilter);
      t.textContent = { pending: "待審批", approved: "已批准", rejected: "已拒絕", all: "全部" }[f] +
        (f === "all" ? " " + adminItems.length : " " + (counts[f] || 0));
    });

    el.adminList.innerHTML = "";
    if (!list.length) {
      var empty = document.createElement("p");
      empty.className = "sug-empty";
      empty.textContent = adminFilter === "pending" ? "暫時冇待審批嘅建議" : "呢個分類暫時冇建議";
      el.adminList.appendChild(empty);
      return;
    }

    list.forEach(function (it) {
      var st = it.status || "pending";
      var card = document.createElement("div");
      card.className = "sug-item";
      card.innerHTML =
        '<img src="' + it.url + '" loading="lazy" decoding="async" alt="建議參考圖">' +
        '<div class="sug-item-body">' +
          "<strong>" + escapeHtml(it.name || "匿名粉絲") + "</strong>" +
          (it.note ? "<p>" + escapeHtml(it.note) + "</p>" : "") +
          '<span class="admin-status is-' + st + '">' + STATUS_TEXT[st] + "</span>" +
          '<div class="admin-actions">' +
            '<button class="btn btn-ghost btn-mini admin-act is-ok" type="button" data-act="approve">批准</button>' +
            '<button class="btn btn-ghost btn-mini admin-act is-no" type="button" data-act="reject">拒絕</button>' +
          "</div>" +
        "</div>";
      var acts = card.querySelectorAll(".admin-act");
      acts[0].addEventListener("click", function () { reviewSuggestion(it.id, "approve", acts); });
      acts[1].addEventListener("click", function () { reviewSuggestion(it.id, "reject", acts); });
      el.adminList.appendChild(card);
    });
  }

  function loadAdmin() {
    adminMsg("載入緊…", false);
    return fetch(API_ADMIN, { headers: adminHeaders() })
      .then(function (r) {
        return r.json().then(
          function (d) { return { status: r.status, d: d }; },
          function () { return { status: r.status, d: null }; }
        );
      })
      .then(function (o) {
        if (o.d && o.d.ok && Array.isArray(o.d.items)) {
          adminItems = o.d.items;
          adminMsg("", false);
          return true;
        }
        return { error: (o.d && o.d.error) || "http_" + o.status };
      })
      .catch(function () { return { error: "network" }; });
  }

  function adminErrMsg(code) {
    if (code === "unauthorized" || String(code).indexOf("http_401") === 0) return "密碼唔啱，請再試";
    if (code === "admin_not_configured") return "未設定 ADMIN_TOKEN（請喺 Vercel 加環境變數）";
    if (code === "not_configured") return "未連接資料庫，暫時未能審批";
    if (code === "server_error") return "伺服器出錯，請遲啲再試";
    return "連線失敗，請檢查網絡後再試";
  }

  function unlockAdmin() {
    var t = el.adminToken.value.trim();
    if (!t) { adminMsg("請輸入管理密碼", true); return; }
    adminToken = t;
    adminMsg("驗證緊…", false);
    loadAdmin().then(function (res) {
      if (res === true) {
        try { localStorage.setItem(ADMIN_KEY, adminToken); } catch (e) {}
        el.adminLock.classList.add("is-hidden");
        el.adminBody.classList.remove("is-hidden");
        renderAdminList();
        loadAllowAdmin();
        adminMsg("", false);
      } else {
        adminToken = "";
        adminMsg(adminErrMsg(res && res.error), true);
      }
    });
  }

  function reviewSuggestion(id, action, btns) {
    if (adminBusy) return;
    adminBusy = true;
    btns.forEach(function (b) { b.disabled = true; });
    fetch(API_ADMIN, {
      method: "POST",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: id, action: action })
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (o) {
        if (o.d && o.d.ok && o.d.item) {
          adminItems = adminItems.map(function (it) { return it.id === o.d.item.id ? o.d.item : it; });
          renderAdminList();
          toast(action === "approve" ? "已批准 \u2713 會公開展示" : "已拒絕", "gold");
        } else if (o.status === 401) {
          lockAdmin("登入已過期，請重新輸入密碼", true);
        } else {
          renderAdminList();
          toast(adminErrMsg(o.d && o.d.error), "warn");
        }
      })
      .catch(function () { renderAdminList(); toast("連線失敗，請再試", "warn"); })
      .then(function () { adminBusy = false; });
  }

  el.adminUnlock.addEventListener("click", unlockAdmin);
  el.adminToken.addEventListener("keydown", function (e) { if (e.key === "Enter") unlockAdmin(); });
  el.adminLockBtn.addEventListener("click", function () { lockAdmin(); });
  Array.prototype.forEach.call(el.adminTabs.children, function (t) {
    t.addEventListener("click", function () { adminFilter = t.dataset.f; renderAdminList(); });
  });

  /* ---- 女優動作組合：後台管理多位女優，每位一組；撳「啟用」後客人前端即刻跟 ---- */
  var starsList = [];        // [{ id, name, allowed, count, active, link }]
  var curStarId = "";        // 正在編輯嘅女優 id
  var activeStar = null;     // { id, name } 或 null（未啟用＝全部開放）
  var alSet = null;          // 正在編輯嘅組合（null = 未設定＝全部開放）
  var alStarSet = null;      // 正在編輯嘅星星組合（null = 未設定＝全部開放）
  var alSet3 = null;         // 正在編輯嘅三人動作組合（null = 未設定＝全部開放）
  var alStarSet3 = null;     // 正在編輯嘅三人星星組合（null = 未設定＝全部開放）
  var alBusy = false;

  function starById(id) {
    for (var i = 0; i < starsList.length; i++) { if (starsList[i].id === id) return starsList[i]; }
    return null;
  }
  function isAlOpen(n) { return alSet === null || alSet.indexOf(n) !== -1; }
  function alList() {
    return POSES.filter(function (p) { return isAlOpen(p.n); })
      .map(function (p) { return p.n; });
  }

  function paintAlNum() {
    if (!el.alNum) return;
    var s = starById(curStarId);
    if (!s) { el.alNum.textContent = "未有女優，請先新增"; return; }
    el.alNum.textContent = s.name + "：" + alList().length + " / " + TOTAL + " 個動作" +
      (alSet === null ? "（未設定＝全部開放）" : "");
  }
  function paintAlActive() {
    if (el.alActiveNote) {
      el.alActiveNote.textContent = activeStar
        ? ("目前啟用中：" + activeStar.name + "（客人嗰邊只見到佢嘅組合）")
        : "目前未啟用任何女優（客人嗰邊見到全部動作）";
    }
    if (el.alActivate) {
      var isCur = !!(curStarId && activeStar && activeStar.id === curStarId);
      el.alActivate.textContent = isCur ? "停用呢個組合" : "啟用呢個組合";
      el.alActivate.disabled = !curStarId;
    }
  }
  function paintStarSel() {
    if (!el.stSel) return;
    el.stSel.innerHTML = "";
    if (!starsList.length) {
      el.stSel.disabled = true;
      var o0 = document.createElement("option");
      o0.value = "";
      o0.textContent = "（未有女優，請先新增）";
      el.stSel.appendChild(o0);
      curStarId = "";
      return;
    }
    el.stSel.disabled = false;
    starsList.forEach(function (s) {
      var o = document.createElement("option");
      o.value = s.id;
      o.textContent = s.name + (s.active ? "　● 啟用中" : "");
      el.stSel.appendChild(o);
    });
    if (!starById(curStarId)) {
      curStarId = (activeStar && starById(activeStar.id)) ? activeStar.id : starsList[0].id;
    }
    el.stSel.value = curStarId;
  }
  function paintRstar() {
    if (!el.rvLink) return;
    var s = starById(curStarId);
    el.rvLink.value = s && s.link ? s.link : "";
  }
  function paintAlAll() { renderAlGrid(); renderAlStarGrid(); renderAlP3Grid(); renderAlP3StarGrid(); paintAlNum(); paintStarSel(); paintRstar(); paintAlActive(); }

  function renderAlGrid() {
    if (!el.alGrid) return;
    el.alGrid.innerHTML = "";
    var frag = document.createDocumentFragment();
    POSES.forEach(function (p) {
      var on = isAlOpen(p.n);
      var c = document.createElement("button");
      c.type = "button";
      c.className = "al-card" + (on ? " is-on" : "");
      c.dataset.n = p.n;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.setAttribute("aria-label", "POSE " + pad(p.n));
      c.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="POSE ' + pad(p.n) + '">' +
        '<span class="al-check">\u2713</span>' +
        '<span class="al-tag">' + pad(p.n) + "</span>";
      c.addEventListener("click", function () { alToggle(parseInt(this.dataset.n, 10)); });
      frag.appendChild(c);
    });
    el.alGrid.appendChild(frag);
    paintAlNum();
  }
  function alToggle(n) {
    var cur = alList();
    var i = cur.indexOf(n);
    if (i === -1) cur.push(n); else cur.splice(i, 1);
    cur.sort(function (a, b) { return a - b; });
    alSet = cur;
    var c = el.alGrid.querySelector('.al-card[data-n="' + n + '"]');
    if (c) {
      c.classList.toggle("is-on", isAlOpen(n));
      c.setAttribute("aria-pressed", isAlOpen(n) ? "true" : "false");
    }
    paintAlNum();
  }

  /* ---- 後台：星星 POSE 開放清單 ---- */
  function isAlStarOpen(i) { return alStarSet === null || alStarSet.indexOf(i) !== -1; }
  function alStarList() {
    return STARS.filter(function (p) { return isAlStarOpen(p.n); })
      .map(function (p) { return p.n; });
  }
  function paintAlStarNum() {
    if (!el.alStarNum) return;
    var s = starById(curStarId);
    if (!s) { el.alStarNum.textContent = "未有女優，請先新增"; return; }
    el.alStarNum.textContent = "星星 POSE：" + alStarList().length + " / " + STAR_TOTAL + " 個" +
      (alStarSet === null ? "（未設定＝全部開放）" : "");
  }
  function renderAlStarGrid() {
    if (!el.alStarGrid) return;
    el.alStarGrid.innerHTML = "";
    var frag = document.createDocumentFragment();
    STARS.forEach(function (p) {
      var on = isAlStarOpen(p.n);
      var c = document.createElement("button");
      c.type = "button";
      c.className = "al-card" + (on ? " is-on" : "");
      c.dataset.sn = p.n;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.setAttribute("aria-label", "星星 POSE " + pad(p.n));
      c.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="星星 POSE ' + pad(p.n) + '">' +
        '<span class="al-check">\u2713</span>' +
        '<span class="al-tag">\u2605' + pad(p.n) + "</span>";
      c.addEventListener("click", function () { alStarToggle(parseInt(this.dataset.sn, 10)); });
      frag.appendChild(c);
    });
    el.alStarGrid.appendChild(frag);
    paintAlStarNum();
  }
  function alStarToggle(i) {
    var cur = alStarList();
    var idx = cur.indexOf(i);
    if (idx === -1) cur.push(i); else cur.splice(idx, 1);
    cur.sort(function (a, b) { return a - b; });
    alStarSet = cur;
    var c = el.alStarGrid.querySelector('.al-card[data-sn="' + i + '"]');
    if (c) {
      c.classList.toggle("is-on", isAlStarOpen(i));
      c.setAttribute("aria-pressed", isAlStarOpen(i) ? "true" : "false");
    }
    paintAlStarNum();
  }

  /* ---- 後台：三人合照動作開放清單 ---- */
  function isAlP3Open(n) { return alSet3 === null || alSet3.indexOf(n) !== -1; }
  function alP3List() {
    return POSES_3P.filter(function (p) { return isAlP3Open(p.n); })
      .map(function (p) { return p.n; });
  }
  function paintAlP3Num() {
    if (!el.alP3Num) return;
    var s = starById(curStarId);
    if (!s) { el.alP3Num.textContent = "未有女優，請先新增"; return; }
    el.alP3Num.textContent = "三人動作：" + alP3List().length + " / " + P3_TOTAL + " 個" +
      (alSet3 === null ? "（未設定＝全部開放）" : "");
  }
  function renderAlP3Grid() {
    if (!el.alP3Grid) return;
    el.alP3Grid.innerHTML = "";
    var frag = document.createDocumentFragment();
    POSES_3P.forEach(function (p) {
      var on = isAlP3Open(p.n);
      var c = document.createElement("button");
      c.type = "button";
      c.className = "al-card" + (on ? " is-on" : "");
      c.dataset.p3 = p.n;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.setAttribute("aria-label", "三人 POSE " + pad(p.n));
      c.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="三人 POSE ' + pad(p.n) + '">' +
        '<span class="al-check">\u2713</span>' +
        '<span class="al-tag">3P' + pad(p.n) + "</span>";
      c.addEventListener("click", function () { alP3Toggle(parseInt(this.dataset.p3, 10)); });
      frag.appendChild(c);
    });
    el.alP3Grid.appendChild(frag);
    paintAlP3Num();
  }
  function alP3Toggle(n) {
    var cur = alP3List();
    var i = cur.indexOf(n);
    if (i === -1) cur.push(n); else cur.splice(i, 1);
    cur.sort(function (a, b) { return a - b; });
    alSet3 = cur;
    var c = el.alP3Grid.querySelector('.al-card[data-p3="' + n + '"]');
    if (c) {
      c.classList.toggle("is-on", isAlP3Open(n));
      c.setAttribute("aria-pressed", isAlP3Open(n) ? "true" : "false");
    }
    paintAlP3Num();
  }

  /* ---- 後台：三人星星 POSE 開放清單 ---- */
  function isAlP3StarOpen(i) { return alStarSet3 === null || alStarSet3.indexOf(i) !== -1; }
  function alP3StarList() {
    return STAR_3P.filter(function (p) { return isAlP3StarOpen(p.n); })
      .map(function (p) { return p.n; });
  }
  function paintAlP3StarNum() {
    if (!el.alP3StarNum) return;
    var s = starById(curStarId);
    if (!s) { el.alP3StarNum.textContent = "未有女優，請先新增"; return; }
    el.alP3StarNum.textContent = "三人星星：" + alP3StarList().length + " / " + STAR_3P_TOTAL + " 個" +
      (alStarSet3 === null ? "（未設定＝全部開放）" : "");
  }
  function renderAlP3StarGrid() {
    if (!el.alP3StarGrid) return;
    el.alP3StarGrid.innerHTML = "";
    var frag = document.createDocumentFragment();
    STAR_3P.forEach(function (p) {
      var on = isAlP3StarOpen(p.n);
      var c = document.createElement("button");
      c.type = "button";
      c.className = "al-card" + (on ? " is-on" : "");
      c.dataset.p3s = p.n;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.setAttribute("aria-label", "三人星星 POSE " + pad(p.n));
      c.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="三人星星 POSE ' + pad(p.n) + '">' +
        '<span class="al-check">\u2713</span>' +
        '<span class="al-tag">3\u2605' + pad(p.n) + "</span>";
      c.addEventListener("click", function () { alP3StarToggle(parseInt(this.dataset.p3s, 10)); });
      frag.appendChild(c);
    });
    el.alP3StarGrid.appendChild(frag);
    paintAlP3StarNum();
  }
  function alP3StarToggle(i) {
    var cur = alP3StarList();
    var idx = cur.indexOf(i);
    if (idx === -1) cur.push(i); else cur.splice(idx, 1);
    cur.sort(function (a, b) { return a - b; });
    alStarSet3 = cur;
    var c = el.alP3StarGrid.querySelector('.al-card[data-p3s="' + i + '"]');
    if (c) {
      c.classList.toggle("is-on", isAlP3StarOpen(i));
      c.setAttribute("aria-pressed", isAlP3StarOpen(i) ? "true" : "false");
    }
    paintAlP3StarNum();
  }

  function loadAllowAdmin() {
    fetch(API_ALLOWED + "?link=1", { headers: adminHeaders() })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (o) {
        if (o.d && o.d.ok) {
          starsList = Array.isArray(o.d.stars) ? o.d.stars : [];
          activeStar = o.d.active || null;
          if (!starById(curStarId)) {
            curStarId = (activeStar && starById(activeStar.id)) ? activeStar.id : (starsList[0] ? starsList[0].id : "");
          }
          var s = starById(curStarId);
          alSet = s && Array.isArray(s.allowed) ? s.allowed.slice() : null;
          alStarSet = s && Array.isArray(s.allowedStar) ? s.allowedStar.slice() : null;
          alSet3 = s && Array.isArray(s.allowed3) ? s.allowed3.slice() : null;
          alStarSet3 = s && Array.isArray(s.allowedStar3) ? s.allowedStar3.slice() : null;
          paintAlAll();
          paintEventForm(o.d.event);
        } else if (o.status === 401) {
          lockAdmin("登入已過期，請重新輸入密碼", true);
        } else if (o.status === 503) {
          if (el.alNum) el.alNum.textContent = "未連接資料庫，暫時未能設定";
        }
      })
      .catch(function () {});
  }

  function apiAl(payload) {
    return fetch(API_ALLOWED, {
      method: "POST",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); });
  }
  function alErr(o) {
    if (o.status === 401) { lockAdmin("登入已過期，請重新輸入密碼", true); return; }
    if (o.status === 503) { toast("未連接資料庫，暫時未能儲存", "warn"); return; }
    var e = o.d && o.d.error;
    if (e === "bad_list") { toast("至少要開放 1 個動作", "warn"); return; }
    if (e === "bad_name") { toast("名唔可以空白", "warn"); return; }
    if (e === "not_found") { toast("搵唔到呢位女優", "warn"); return; }
    if (e === "bad_event") { toast("活動女優設定唔完整（單女優要 1 位、雙女優要 2 位）", "warn"); return; }
    toast("操作失敗，請再試", "warn");
  }
  function alRun(fn) {
    if (alBusy) return;
    alBusy = true;
    fn().catch(function () { toast("連線失敗，請再試", "warn"); })
      .then(function () { alBusy = false; });
  }
  function adoptStars(o) {
    if (o.d && Array.isArray(o.d.stars)) starsList = o.d.stars;
    if (o.d && ("active" in o.d)) activeStar = o.d.active || null;
  }

  /* 活動女優設定（單／雙女優）-------------------------------- */
  function evStarsFromForm() {
    var mode = el.evMode ? el.evMode.value : "single";
    var a = el.evNameA ? String(el.evNameA.value || "").trim().slice(0, 20) : "";
    var b = el.evNameB ? String(el.evNameB.value || "").trim().slice(0, 20) : "";
    var names = [];
    if (a) names.push(a);
    if (mode === "double" && b && b !== a) names.push(b);
    return { mode: mode, stars: names };
  }
  function syncEventForm() {
    var dbl = !!(el.evMode && el.evMode.value === "double");
    if (el.evNameB) el.evNameB.classList.toggle("is-hidden", !dbl);
    if (el.evNote) {
      el.evNote.textContent = dbl
        ? "雙女優活動：客人喺影法頁每張二人合照揀同邊位；三人合照自動當兩位一齊。"
        : "單女優活動：影法頁自動帶出女優，唔會顯示三人合照區。";
    }
  }
  function paintEventForm(ev) {
    if (el.evMode) el.evMode.value = ev && ev.mode === "double" ? "double" : "single";
    var names = ev && Array.isArray(ev.stars) ? ev.stars : [];
    if (el.evNameA) el.evNameA.value = names[0] || "";
    if (el.evNameB) el.evNameB.value = names[1] || "";
    syncEventForm();
  }

  if (el.evMode) el.evMode.addEventListener("change", syncEventForm);

  if (el.evSave) el.evSave.addEventListener("click", function () {
    var cfg = evStarsFromForm();
    if (!cfg.stars.length) { toast("請填女優名", "warn"); return; }
    if (cfg.mode === "double" && cfg.stars.length < 2) { toast("雙女優活動要填兩位女優名", "warn"); return; }
    alRun(function () {
      return apiAl({ action: "setEvent", mode: cfg.mode, stars: cfg.stars }).then(function (o) {
        if (o.d && o.d.ok) {
          applyEvent(o.d.event);
          paintEventForm(o.d.event);
          toast("已設定活動女優 \u2713", "gold");
        } else alErr(o);
      });
    });
  });

  if (el.evClear) el.evClear.addEventListener("click", function () {
    alRun(function () {
      return apiAl({ action: "clearEvent" }).then(function (o) {
        if (o.d && o.d.ok) {
          applyEvent(null);
          paintEventForm(null);
          toast("已清除活動女優設定", "gold");
        } else alErr(o);
      });
    });
  });

  if (el.stSel) el.stSel.addEventListener("change", function () {
    curStarId = el.stSel.value;
    var s = starById(curStarId);
    alSet = s && Array.isArray(s.allowed) ? s.allowed.slice() : null;
    alStarSet = s && Array.isArray(s.allowedStar) ? s.allowedStar.slice() : null;
    alSet3 = s && Array.isArray(s.allowed3) ? s.allowed3.slice() : null;
    alStarSet3 = s && Array.isArray(s.allowedStar3) ? s.allowedStar3.slice() : null;
    renderAlGrid(); renderAlStarGrid(); renderAlP3Grid(); renderAlP3StarGrid(); paintAlNum(); paintRstar(); paintAlActive();
  });

  if (el.stNew) el.stNew.addEventListener("click", function () {
    var name = window.prompt("新增女優 — 輸入女優名：");
    if (name === null) return;
    name = String(name).trim();
    if (!name) { toast("名唔可以空白", "warn"); return; }
    alRun(function () {
      return apiAl({ action: "create", name: name }).then(function (o) {
        if (o.d && o.d.ok) {
          adoptStars(o);
          if (o.d.star) curStarId = o.d.star.id;
          var s = starById(curStarId);
          alSet = s && Array.isArray(s.allowed) ? s.allowed.slice() : null;
          alStarSet = s && Array.isArray(s.allowedStar) ? s.allowedStar.slice() : null;
          alSet3 = s && Array.isArray(s.allowed3) ? s.allowed3.slice() : null;
          alStarSet3 = s && Array.isArray(s.allowedStar3) ? s.allowedStar3.slice() : null;
          paintAlAll();
          toast("已新增女優：" + name + " \u2713 記得複製連結俾佢", "gold");
        } else alErr(o);
      });
    });
  });

  if (el.stRename) el.stRename.addEventListener("click", function () {
    var s = starById(curStarId);
    if (!s) { toast("請先新增女優", "warn"); return; }
    var name = window.prompt("改名 — 輸入新名：", s.name);
    if (name === null) return;
    name = String(name).trim();
    if (!name) { toast("名唔可以空白", "warn"); return; }
    alRun(function () {
      return apiAl({ action: "rename", id: s.id, name: name }).then(function (o) {
        if (o.d && o.d.ok) { adoptStars(o); paintAlAll(); toast("已改名 \u2713", "gold"); }
        else alErr(o);
      });
    });
  });

  if (el.stDel) el.stDel.addEventListener("click", function () {
    var s = starById(curStarId);
    if (!s) { toast("請先新增女優", "warn"); return; }
    if (!window.confirm("確定刪除「" + s.name + "」？佢條連結會即刻失效。")) return;
    alRun(function () {
      return apiAl({ action: "delete", id: s.id }).then(function (o) {
        if (o.d && o.d.ok) {
          adoptStars(o);
          curStarId = "";
          if (activeStar && activeStar.id === s.id) applyAllowed(null, null, null, null);
          setApproveNote(!!o.d.active);
          paintAlAll();
          toast("已刪除「" + s.name + "」", "gold");
        } else alErr(o);
      });
    });
  });

  if (el.alSave) el.alSave.addEventListener("click", function () {
    var s = starById(curStarId);
    if (!s) { toast("請先新增女優", "warn"); return; }
    var list = alList();
    if (!list.length) { toast("至少要開放 1 個動作", "warn"); return; }
    var slist = alStarList();
    var list3 = alP3List();
    var slist3 = alP3StarList();
    alRun(function () {
      return apiAl({ id: s.id, allowed: list, allowedStar: slist, allowed3: list3, allowedStar3: slist3 }).then(function (o) {
        if (o.d && o.d.ok) {
          adoptStars(o);
          alSet = list.slice();
          alStarSet = slist.slice();
          alSet3 = list3.slice();
          alStarSet3 = slist3.slice();
          paintAlAll();
          if (activeStar && activeStar.id === s.id) applyAllowed(alSet, alStarSet, alSet3, alStarSet3);
          setApproveNote(!!o.d.active);
          toast("已儲存「" + s.name + "」嘅組合 \u2713", "gold");
        } else alErr(o);
      });
    });
  });

  if (el.alActivate) el.alActivate.addEventListener("click", function () {
    var s = starById(curStarId);
    if (!s) { toast("請先新增女優", "warn"); return; }
    var isCur = !!(activeStar && activeStar.id === s.id);
    alRun(function () {
      return apiAl(isCur ? { action: "deactivate" } : { action: "activate", id: s.id }).then(function (o) {
        if (o.d && o.d.ok) {
          adoptStars(o);
          applyAllowed(o.d.allowed, o.d.allowedStar, o.d.allowed3, o.d.allowedStar3);
          setApproveNote(!!o.d.active);
          paintAlAll();
          toast(isCur ? "已停用（客人見到全部動作）" : ("已啟用「" + s.name + "」\u2713 客人嗰邊已更新"), "gold");
        } else alErr(o);
      });
    });
  });

  if (el.alAll) el.alAll.addEventListener("click", function () { alSet = null; renderAlGrid(); });
  if (el.alNone) el.alNone.addEventListener("click", function () { alSet = []; renderAlGrid(); });
  if (el.alStarAll) el.alStarAll.addEventListener("click", function () { alStarSet = null; renderAlStarGrid(); });
  if (el.alStarNone) el.alStarNone.addEventListener("click", function () { alStarSet = []; renderAlStarGrid(); });
  if (el.alP3All) el.alP3All.addEventListener("click", function () { alSet3 = null; renderAlP3Grid(); });
  if (el.alP3None) el.alP3None.addEventListener("click", function () { alSet3 = []; renderAlP3Grid(); });
  if (el.alP3StarAll) el.alP3StarAll.addEventListener("click", function () { alStarSet3 = null; renderAlP3StarGrid(); });
  if (el.alP3StarNone) el.alP3StarNone.addEventListener("click", function () { alStarSet3 = []; renderAlP3StarGrid(); });

  if (el.rvLinkCopy) el.rvLinkCopy.addEventListener("click", function () {
    var v = el.rvLink ? el.rvLink.value : "";
    if (!v) { toast("先新增女優先有連結", "warn"); return; }
    var done = function () { toast("已複製女優連結 \u2713", "gold"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(done, function () { el.rvLink.select(); });
    } else {
      el.rvLink.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
    }
  });

  /* ============================================================
     圖片保護 · 禁止右鍵另存 / 拖曳 / 長按下載
     ============================================================ */
  document.addEventListener("contextmenu", function (e) {
    if (e.target && e.target.tagName === "IMG") {
      e.preventDefault();
      toast("圖片只供參考，唔可以下載", "warn");
    }
  }, false);

  document.addEventListener("dragstart", function (e) {
    if (e.target && e.target.tagName === "IMG") e.preventDefault();
  }, false);

  /* ============================================================
     動作開放清單（女優審批）· 套用到揀相頁
     ============================================================ */
  function rebuildGrid() {
    el.poseGrid.innerHTML = "";
    el.anyCard = null;
    el.customAddCard = null;
    el.p3AnyCard = null;
    el.p3CustomAddCard = null;
    buildGrid();
    renderCustomGrid();
    applySort();
    visPoses().forEach(function (p) { paintCard(p.n); });
    paintAnyCard();
    paintCustomCards();
    buildStarGrid();
    buildP3Grid();
    renderCustom3Grid();
    paintP3AnyCard();
    paintCustom3Cards();
    buildP3StarGrid();
  }

  function applyAllowed(list, starList, list3, starList3) {
    allowedSet = Array.isArray(list) ? list.slice() : null;
    starAllowedSet = Array.isArray(starList) ? starList.slice() : null;
    allowed3Set = Array.isArray(list3) ? list3.slice() : null;
    star3AllowedSet = Array.isArray(starList3) ? starList3.slice() : null;

    /* 已揀但已經唔再開放嘅動作，要移出 Wishlist（自訂／女優隨意唔受影響） */
    var keep = state.picked.filter(function (it) {
      if (isCustom(it.n) || isP3Custom(it.n) || isAny(it.n) || isP3Any(it.n)) return true;
      if (isP3Star(it.n)) return isP3StarAllowed(p3StarIdx(it.n));
      if (isP3(it.n)) return isP3Allowed(p3Idx(it.n));
      if (isStar(it.n)) return isStarAllowed(starIdx(it.n));
      return isAllowed(it.n);
    });
    if (keep.length !== state.picked.length) {
      state.picked.forEach(function (it) {
        if (keep.indexOf(it) === -1) delete state.shot[it.k];
      });
      state.picked = keep;
    }

    // 已驗證嘅客人：chips 上限受合照券配額限制；否則只受可見動作數限制。
    var capN = (state.allowance > 0 && state.phone) ? Math.min(state.allowance, MAX_QTY) : MAX_QTY;
    var maxN = Math.min(capN, visPoses().length);
    if (state.count > maxN) {
      state.count = maxN;
      if (state.picked.length > maxN) {
        state.picked.slice(maxN).forEach(function (it) { delete state.shot[it.k]; });
        state.picked = state.picked.slice(0, maxN);
      }
    }
    enforceStarLimit();
    buildChips(maxN);
    Array.prototype.forEach.call(el.qtyChips.children, function (c) {
      c.classList.toggle("is-on", parseInt(c.dataset.q, 10) === state.count);
    });
    el.startBtn.disabled = !state.count;
    el.qtyHint.textContent = state.count ? ("已選 " + state.count + " 張") : "先揀一個數量";

    rebuildGrid();
    syncAll();
    save();
  }

  /* 女優已啟用 → 前端顯示「以下動作已經審批，活動當日可用」 */
  function setApproveNote(on) {
    if (el.approveNote) el.approveNote.classList.toggle("is-hidden", !on);
  }

  function loadAllowed() {
    return fetch(API_ALLOWED)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok) {
          applyAllowed(d.allowed, d.allowedStar, d.allowed3, d.allowedStar3);
          applyEvent(d.event);
          setApproveNote(!!d.active);
          applyCheckin(d.checkin);
          updatePhoneGate();
        }
      })
      .catch(function () { updatePhoneGate(); });
  }

  /* ---- 公佈倒數彈窗（#revealGate）---- */
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function startRevealGate() {
    if (!document.documentElement.classList.contains("gate-on")) return;
    var at = (function () {
      var m = document.querySelector('meta[name="reveal-at"]');
      var t = m ? Date.parse(m.content) : NaN;
      return isNaN(t) ? 0 : t;
    })();
    var box = {
      d: $("cdD"), h: $("cdH"), m: $("cdM"), s: $("cdS")
    };
    var close = function () {
      document.documentElement.classList.remove("gate-on");
      var g = $("revealGate");
      if (g) g.parentNode.removeChild(g);
    };
    var tick = function () {
      var left = at - Date.now();
      if (!at || left <= 0) { close(); return true; }
      var d = Math.floor(left / 86400000);
      var h = Math.floor(left / 3600000) % 24;
      var m = Math.floor(left / 60000) % 60;
      var s = Math.floor(left / 1000) % 60;
      if (box.d) box.d.textContent = d;
      if (box.h) box.h.textContent = pad2(h);
      if (box.m) box.m.textContent = pad2(m);
      if (box.s) box.s.textContent = pad2(s);
      return false;
    };
    if (tick()) return;
    var timer = setInterval(function () { if (tick()) clearInterval(timer); }, 1000);
  }

  /* ---- boot ---- */
  load();
  /* 2026-12-26：暫時唔再要求入電話 —— 一入網站就開放任揀（上限 MAX_QTY），
     唔理券數。想回復電話驗證：刪咗呢段，同埋移除 index.html
     #phoneSection 嘅 is-hidden 即可。 */
  state.phone = SKIP_PHONE;
  state.allowance = MAX_QTY;
  loadVoteLocal();
  loadLastOrder();
  buildGrid();
  renderCustomGrid();
  applySort();
  buildStarGrid();
  buildP3Grid();
  renderCustom3Grid();
  buildP3StarGrid();
  POSES.forEach(function (p) { if (isPicked(p.n)) paintCard(p.n); });
  POSES_3P.forEach(function (p) { if (isPicked(P3_BASE + p.n)) paintCard(P3_BASE + p.n); });
  syncAll();
  paintAllVotes();
  refreshVotes();
  loadAllowed();
  startRevealGate();

  var bootView = viewFromHash();
  if (bootView !== "pick") {
    showView(bootView);
  } else if (!document.documentElement.classList.contains("gate-on")) {
    if (state.allowance > 0 && state.phone) {
      openStepModal(1, "先揀你想影幾多張",
        "揀好張數，就可以逐張揀動作。",
        "揀張數", function () {
          if (el.qtySection) el.qtySection.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    } else {
      openStepModal(1, "先輸入電話號碼",
        "我哋會對返你買咗幾多張合照券，決定你可揀幾多張。未買券可填 95713359 睇示範。",
        "去輸入", function () {
          if (el.phoneSection) el.phoneSection.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }
  }
})();
