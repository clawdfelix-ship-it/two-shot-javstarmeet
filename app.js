/* ============================================================
   JAVStarMeet · Photo Pose Picker  —  app logic
   Flow: ① 定數量 → ② 逐張揀 / 抽卡 → ③ 確認 Wishlist
   ============================================================ */
(function () {
  "use strict";

  var POSES = window.POSES || [];
  var TOTAL = POSES.length;
  var MAX_QTY = 12;
  var STORE_KEY = "javstar_pose_picker_v1";

  var state = { count: 0, picked: [] };

  /* ---- element refs ---- */
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    wishBtn: $("wishBtn"), wishCount: $("wishCount"),
    qtyChips: $("qtyChips"), startBtn: $("startBtn"), qtyHint: $("qtyHint"),
    pickSection: $("pickSection"), poseGrid: $("poseGrid"),
    pickedNum: $("pickedNum"), targetNum: $("targetNum"), progressFill: $("progressFill"),
    clearBtn: $("clearBtn"), gachaBtn: $("gachaBtn"), doneBtn: $("doneBtn"),
    drawer: $("drawer"), drawerSub: $("drawerSub"), wishList: $("wishList"), drawerDoneBtn: $("drawerDoneBtn"),
    gachaOverlay: $("gachaOverlay"),
    gachaImg: $("gachaImg"), gachaNum: $("gachaNum"), gachaResult: $("gachaResult"), gachaActions: $("gachaActions"),
    gachaKicker: $("gachaKicker"), gachaFlash: $("gachaFlash"),
    lightbox: $("lightbox"), lbImg: $("lbImg"), lbCap: $("lbCap"), lbPrev: $("lbPrev"), lbNext: $("lbNext"), lbClose: $("lbClose"),
    wishPage: $("wishPage"), wpGrid: $("wpGrid"), wpCount: $("wpCount"),
    wpBack: $("wpBack"), wpCopy: $("wpCopy"), wpConfirm: $("wpConfirm"),
    toastWrap: $("toastWrap")
  };
  var steps = Array.prototype.slice.call(document.querySelectorAll(".step"));

  /* ---- helpers ---- */
  function pad(n) { return String(n).padStart(3, "0"); }
  function pose(n) { return POSES[n - 1]; }
  function isPicked(n) { return state.picked.indexOf(n) !== -1; }
  function label(n) { return "POSE " + pad(n); }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && typeof s.count === "number" && Array.isArray(s.picked)) {
        state.count = Math.min(Math.max(0, s.count), MAX_QTY);
        state.picked = s.picked.filter(function (n) { return n >= 1 && n <= TOTAL; });
      }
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

  /* ---- STEP 1 : quantity ---- */
  function buildChips() {
    for (var i = 1; i <= MAX_QTY; i++) {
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
    if (state.picked.length > v) {
      state.picked = state.picked.slice(0, v);
      toast("數量改細，已自動移除多出嘅動作", "warn");
    }
    Array.prototype.forEach.call(el.qtyChips.children, function (c) {
      c.classList.toggle("is-on", parseInt(c.dataset.q, 10) === v);
    });
    el.startBtn.disabled = !v;
    el.qtyHint.textContent = v ? ("已選 " + v + " 張") : "先揀一個數量";
    el.targetNum.textContent = v;
    syncAll();
    save();
  }

  el.startBtn.addEventListener("click", function () {
    el.pickSection.classList.remove("is-hidden");
    el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
    toast("開始揀動作啦！撳卡片加入 Wishlist", "gold");
  });

  /* ---- STEP 2 : pose grid ---- */
  var ZOOM_SVG = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';

  function buildGrid() {
    var frag = document.createDocumentFragment();
    POSES.forEach(function (p) {
      var card = document.createElement("div");
      card.className = "card";
      card.dataset.n = p.n;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-pressed", "false");
      card.innerHTML =
        '<img src="' + p.thumb + '" loading="lazy" decoding="async" alt="' + label(p.n) + '">' +
        '<span class="card-check">\u2713</span>' +
        '<span class="card-zoom" role="button" tabindex="0" aria-label="睇大圖">' + ZOOM_SVG + "</span>" +
        '<span class="card-tag">' + label(p.n) + "</span>";

      card.addEventListener("click", function () { togglePick(p.n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePick(p.n); }
      });
      var zoom = card.querySelector(".card-zoom");
      zoom.addEventListener("click", function (e) { e.stopPropagation(); openLightbox(p.n); });
      zoom.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); openLightbox(p.n); }
      });
      frag.appendChild(card);
    });
    el.poseGrid.appendChild(frag);
  }

  function cardOf(n) { return el.poseGrid.querySelector('.card[data-n="' + n + '"]'); }

  function togglePick(n) {
    if (isPicked(n)) {
      state.picked = state.picked.filter(function (x) { return x !== n; });
    } else if (state.count === 0) {
      toast("先喺上面揀返數量先", "warn");
      return;
    } else if (state.picked.length >= state.count) {
      toast("Wishlist 已滿（" + state.count + "/" + state.count + "），想換就取消其中一個", "warn");
      return;
    } else {
      state.picked.push(n);
    }
    paintCard(n);
    if (state.picked.length === state.count && state.count > 0) {
      toast("已揀齊 " + state.count + " 張！可以確認 Wishlist", "gold");
    }
    syncAll();
    save();
  }

  function paintCard(n) {
    var c = cardOf(n);
    if (!c) return;
    var on = isPicked(n);
    c.classList.toggle("is-picked", on);
    c.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function flashCard(n) {
    var c = cardOf(n);
    if (!c) return;
    c.classList.remove("is-flash");
    void c.offsetWidth;
    c.classList.add("is-flash");
    c.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  el.clearBtn.addEventListener("click", function () {
    if (!state.picked.length) return;
    state.picked = [];
    POSES.forEach(function (p) { paintCard(p.n); });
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

    renderWishlist();
    syncStepper();
  }

  function syncStepper() {
    var full = state.count > 0 && state.picked.length === state.count;
    var active = 1;
    if (state.count > 0) active = full ? 3 : 2;
    if (currentView === "wishlist") active = 3;
    steps.forEach(function (s, i) {
      var idx = i + 1;
      s.classList.toggle("is-active", idx === active);
      s.classList.toggle("is-done", idx < active);
    });
  }

  function renderWishlist() {
    el.wishList.innerHTML = "";
    if (!state.picked.length) {
      var empty = document.createElement("li");
      empty.className = "wish-empty";
      empty.textContent = "Wishlist 空空如也 · 去揀返幾個動作啦";
      el.wishList.appendChild(empty);
      return;
    }
    state.picked.forEach(function (n, i) {
      var p = pose(n);
      var li = document.createElement("li");
      li.className = "wish-item";
      li.innerHTML =
        '<img src="' + p.thumb + '" alt="' + label(n) + '">' +
        '<span class="wi-info"><strong>' + label(n) + "</strong><small>第 " + (i + 1) + " 張</small></span>" +
        '<button class="wi-del" type="button" aria-label="移除">\u2715</button>';
      li.querySelector(".wi-del").addEventListener("click", function () {
        state.picked = state.picked.filter(function (x) { return x !== n; });
        paintCard(n);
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

    var spinTimer = setInterval(function () {
      el.gachaImg.src = POSES[Math.floor(Math.random() * TOTAL)].thumb;
    }, 70);

    setTimeout(function () {
      clearInterval(spinTimer);

      var pool = POSES.filter(function (p) { return !isPicked(p.n); });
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

        state.picked.push(win.n);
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
  var lbCurrent = 1;
  function openLightbox(n) {
    lbCurrent = n;
    el.lbImg.src = pose(n).full;
    el.lbCap.textContent = label(n);
    el.lightbox.classList.add("is-open");
    document.body.classList.add("no-scroll");
  }
  function closeLightbox() { el.lightbox.classList.remove("is-open"); document.body.classList.remove("no-scroll"); }
  function stepLb(d) {
    lbCurrent = ((lbCurrent - 1 + d + TOTAL) % TOTAL) + 1;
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

  /* ---- WISHLIST PAGE (step 3) ---- */
  var currentView = "pick";

  function showView(view) {
    currentView = view;
    var onWish = view === "wishlist";
    document.body.classList.toggle("view-wishlist", onWish);
    el.wishPage.classList.toggle("is-hidden", !onWish);
    if (onWish) {
      renderWishPage();
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    syncStepper();
  }

  function openWishPage() {
    if (!state.count || state.picked.length !== state.count) {
      toast("要揀齊 " + (state.count || 0) + " 張先可以睇 Wishlist", "warn");
      return;
    }
    closeDrawer();
    showView("wishlist");
    if (location.hash !== "#wishlist") history.pushState({ view: "wishlist" }, "", "#wishlist");
  }

  function renderWishPage() {
    var list = state.picked.slice().sort(function (a, b) { return a - b; });
    el.wpCount.textContent = list.length;
    el.wpConfirm.disabled = false;
    el.wpConfirm.textContent = "確認清單";
    el.wpGrid.innerHTML = "";
    if (!list.length) {
      var empty = document.createElement("p");
      empty.className = "wish-page-empty";
      empty.textContent = "Wishlist 空空如也 · 返去揀返幾個動作啦";
      el.wpGrid.appendChild(empty);
      return;
    }
    list.forEach(function (n) {
      var p = pose(n);
      var card = document.createElement("div");
      card.className = "wp-card";
      card.innerHTML =
        '<img src="' + p.full + '" loading="lazy" decoding="async" alt="' + label(n) + '">' +
        '<span class="wp-num">' + label(n) + "</span>" +
        '<button class="wp-del" type="button" aria-label="移除">\u2715</button>';
      card.querySelector(".wp-del").addEventListener("click", function () {
        state.picked = state.picked.filter(function (x) { return x !== n; });
        paintCard(n);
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

  el.doneBtn.addEventListener("click", openWishPage);
  el.drawerDoneBtn.addEventListener("click", openWishPage);

  el.wpBack.addEventListener("click", function () {
    showView("pick");
    el.pickSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  window.addEventListener("popstate", function (e) {
    showView(e.state && e.state.view === "wishlist" ? "wishlist" : "pick");
  });

  el.wpCopy.addEventListener("click", function () {
    var list = state.picked.slice().sort(function (a, b) { return a - b; });
    var text = "JAVStarMeet 合照動作 Wishlist（共 " + list.length + " 張）\n" +
      list.map(function (n) { return "\u2022 " + label(n); }).join("\n");
    var done = function () { toast("已複製清單 \u2713", "gold"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  });

  el.wpConfirm.addEventListener("click", function () {
    el.wpConfirm.disabled = true;
    el.wpConfirm.textContent = "已確認 \u2713";
    toast("Wishlist 已確認 \u2713 記得交俾職員", "gold");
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

  /* ---- boot ---- */
  load();
  buildChips();
  buildGrid();
  if (state.count) {
    Array.prototype.forEach.call(el.qtyChips.children, function (c) {
      c.classList.toggle("is-on", parseInt(c.dataset.q, 10) === state.count);
    });
    el.startBtn.disabled = false;
    el.qtyHint.textContent = "已選 " + state.count + " 張";
    el.pickSection.classList.remove("is-hidden");
  }
  POSES.forEach(function (p) { if (isPicked(p.n)) paintCard(p.n); });
  syncAll();

  if (location.hash === "#wishlist" && state.count && state.picked.length === state.count) {
    showView("wishlist");
  }
})();
