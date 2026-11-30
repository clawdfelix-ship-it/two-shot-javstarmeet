/* ============================================================
   JAVStarMeet · 抽卡動作  —  app logic
   撳一下抽一張（SAO-MD style cutscene）· 可連抽 · 有紀錄
   ============================================================ */
(function () {
  "use strict";

  var POSES = window.LOTTERY || [];
  var TOTAL = POSES.length;
  var STORE_KEY = "javstar_lottery_v1";

  var state = { history: [] };   // 最新喺前面，存 n

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    deck: $("deck"), deckImg: $("deckImg"), deckBadge: $("deckBadge"),
    drawBtn: $("drawBtn"), drawHint: $("drawHint"),
    history: $("history"), clearHist: $("clearHist"), footTotal: $("footTotal"),
    gachaOverlay: $("gachaOverlay"), gachaImg: $("gachaImg"), gachaNum: $("gachaNum"),
    gachaResult: $("gachaResult"), gachaActions: $("gachaActions"),
    gachaKicker: $("gachaKicker"), gachaFlash: $("gachaFlash"),
    toastWrap: $("toastWrap")
  };

  /* ---- helpers ---- */
  function pad(n) { return String(n).padStart(3, "0"); }
  function pose(n) { return POSES[n - 1]; }
  function label(n) { return "LPOSE " + pad(n); }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && Array.isArray(s.history)) {
        state.history = s.history.filter(function (n) { return n >= 1 && n <= TOTAL; });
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

  /* ---- deck（首頁嗰張大卡）---- */
  function setDeck(n) {
    if (!n) return;
    el.deckImg.src = pose(n).full;
    el.deckBadge.textContent = label(n);
    el.deck.classList.add("has-img");
  }

  /* ---- 紀錄 ---- */
  function renderHistory() {
    el.history.innerHTML = "";
    if (!state.history.length) {
      var empty = document.createElement("p");
      empty.className = "lottery-empty";
      empty.textContent = "仲未抽過卡 · 撳上面「抽一張」開始啦";
      el.history.appendChild(empty);
      el.clearHist.disabled = true;
      el.drawHint.textContent = "仲未抽過";
      return;
    }
    el.clearHist.disabled = false;
    el.drawHint.textContent = "已抽 " + state.history.length + " 張";
    state.history.forEach(function (n, i) {
      var card = document.createElement("div");
      card.className = "lottery-hist-card";
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.innerHTML =
        '<img src="' + pose(n).thumb + '" loading="lazy" decoding="async" alt="' + label(n) + '">' +
        '<span class="lh-num">' + (i === 0 ? "最新 · " : "") + label(n) + "</span>";
      card.addEventListener("click", function () { setDeck(n); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDeck(n); }
      });
      el.history.appendChild(card);
    });
  }

  el.clearHist.addEventListener("click", function () {
    if (!state.history.length) return;
    state.history = [];
    save();
    renderHistory();
    el.deck.classList.remove("has-img");
    el.deckImg.removeAttribute("src");
    el.deckBadge.textContent = "LPOSE ---";
    toast("已清空抽卡紀錄");
  });

  /* ---- GACHA · SAO-MD style draw cutscene ---- */
  var GACHA = { charge: 1350, burst: 460, reveal: 560 };
  var spinning = false;

  el.drawBtn.addEventListener("click", runGacha);

  function runGacha() {
    if (spinning || !TOTAL) return;
    spinning = true;

    var ov = el.gachaOverlay;
    ov.classList.remove("phase-charge", "phase-burst", "phase-reveal");
    ov.classList.add("is-open");
    document.body.classList.add("no-scroll");
    el.drawBtn.disabled = true;

    el.gachaKicker.textContent = "DRAWING A CARD";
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

      var win = POSES[Math.floor(Math.random() * TOTAL)];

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
        el.gachaKicker.textContent = "CARD REVEALED";
        ov.classList.remove("phase-burst");
        ov.classList.add("phase-reveal");

        state.history.unshift(win.n);
        save();
        setDeck(win.n);
        renderHistory();

        setTimeout(function () { finishGacha(win); }, GACHA.reveal);
      }, GACHA.burst);
    }, GACHA.charge);
  }

  function finishGacha(win) {
    spinning = false;
    el.drawBtn.disabled = false;
    el.gachaResult.classList.add("is-win");
    el.gachaResult.textContent = "抽到 " + label(win.n) + " ✦";
    el.gachaActions.innerHTML =
      '<button class="btn btn-gacha" data-gc="again">再抽一張</button>' +
      '<button class="btn btn-primary" data-gc="close">完成</button>';
    bindGachaActions();
  }

  function closeGacha() {
    el.gachaOverlay.classList.remove("is-open", "phase-charge", "phase-burst", "phase-reveal");
    document.body.classList.remove("no-scroll");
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

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && el.gachaOverlay.classList.contains("is-open") && !spinning) closeGacha();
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

  /* ---- boot ---- */
  load();
  el.footTotal.textContent = TOTAL + " Cards";
  renderHistory();
  if (state.history.length) setDeck(state.history[0]);
})();
