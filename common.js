/* ============================================================
   PITCH DIRECT — shared behavior for every page
   • 쿠키 동의 배너 (첫 접속 시 하단 노출, localStorage 저장)
   • 쿠키 설정 모달 (푸터의 "쿠키 설정" 링크에서 언제든 변경)
   • 공용 토스트 (window.pdToast)
   No external dependencies.
   ============================================================ */
(function () {
  "use strict";

  var CONSENT_KEY = "pd_cookie_consent_v1";
  var CONSENT_VERSION = 1;

  function readConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeConsent(analytics, marketing) {
    var data = {
      version: CONSENT_VERSION,
      essential: true,
      analytics: !!analytics,
      marketing: !!marketing,
      decidedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(data));
    } catch (e) {
      /* storage unavailable (private mode etc.) — keep the choice for this page view only */
    }
    return data;
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function formatDateTime(iso) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  /* ---------- Toast ---------- */
  function toast(msg) {
    var t = document.getElementById("toast") || document.getElementById("pdToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "pdToast";
      t.className = "toast";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(function () { t.classList.remove("show"); }, 2400);
  }
  window.pdToast = toast;
  window.pdGetCookieConsent = readConsent;

  /* ---------- Cookie banner + settings modal markup ---------- */
  var BANNER_HTML =
    '<div class="cookie-banner" id="pdCookieBanner" role="region" aria-label="쿠키 사용 안내">' +
      '<div class="cookie-inner">' +
        '<div class="cookie-text">' +
          '<strong>🍪 쿠키 사용 안내</strong>' +
          '<p>PITCH DIRECT는 로그인 상태 유지·화면 설정 기억 등 서비스 제공을 위해 필수 쿠키를 사용하고, 이용 통계·마케팅에는 선택 동의를 받습니다. <a href="privacy.html#p8">개인정보처리방침</a></p>' +
        '</div>' +
        '<div class="cookie-actions">' +
          '<button type="button" class="btn btn-secondary" id="pdCookieEssentialOnly">필수만 허용</button>' +
          '<button type="button" class="btn btn-primary" id="pdCookieAcceptAll">모두 동의</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  var MODAL_HTML =
    '<div class="modal-backdrop" id="pdCookieModal" aria-hidden="true">' +
      '<div class="modal cookie-modal" role="dialog" aria-modal="true" aria-labelledby="pdCookieTitle" tabindex="-1">' +
        '<div class="modal-head">' +
          '<div>' +
            '<h2 class="modal-title" id="pdCookieTitle">쿠키 설정</h2>' +
            '<p class="modal-sub">필수 쿠키는 서비스 제공을 위해 항상 사용되며, 나머지는 직접 선택할 수 있습니다.</p>' +
          '</div>' +
          '<button type="button" class="icon-btn" data-cookie-close aria-label="닫기">✕</button>' +
        '</div>' +
        '<div class="cookie-rows">' +
          '<label class="cookie-row">' +
            '<div><strong>필수 쿠키 <span class="badge verified">항상 사용</span></strong>' +
            '<p>로그인 상태 유지, 검색·화면 설정 기억 등 서비스 기본 기능에 필요합니다.</p></div>' +
            '<input type="checkbox" id="pdCookieEssential" checked disabled aria-label="필수 쿠키 (항상 사용)">' +
          '</label>' +
          '<label class="cookie-row">' +
            '<div><strong>이용 분석 쿠키 <span class="badge neutral">선택</span></strong>' +
            '<p>어떤 기능이 많이 쓰이는지 익명 통계로 확인해 서비스를 개선합니다. 동의한 경우에만 사용합니다.</p></div>' +
            '<input type="checkbox" id="pdCookieAnalytics" aria-label="이용 분석 쿠키">' +
          '</label>' +
          '<label class="cookie-row">' +
            '<div><strong>마케팅 쿠키 <span class="badge neutral">선택</span></strong>' +
            '<p>관심 있는 대회·스카우팅 소식과 혜택 정보를 안내하는 데 사용합니다. 동의한 경우에만 사용합니다.</p></div>' +
            '<input type="checkbox" id="pdCookieMarketing" aria-label="마케팅 쿠키">' +
          '</label>' +
        '</div>' +
        '<p class="cookie-saved" id="pdCookieSaved"></p>' +
        '<p style="margin:10px 0 0;font-size:12px;"><a href="privacy.html#p8" style="color:var(--accent);">개인정보처리방침의 쿠키 안내 보기 →</a></p>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-cookie-close>닫기</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="pdCookieSave">설정 저장</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  function init() {
    if (!document.getElementById("pdCookieBanner")) {
      document.body.insertAdjacentHTML("beforeend", BANNER_HTML + MODAL_HTML);
    }

    var banner = document.getElementById("pdCookieBanner");
    var modal = document.getElementById("pdCookieModal");
    var analyticsBox = document.getElementById("pdCookieAnalytics");
    var marketingBox = document.getElementById("pdCookieMarketing");
    var savedInfo = document.getElementById("pdCookieSaved");
    var acceptAllBtn = document.getElementById("pdCookieAcceptAll");
    var essentialOnlyBtn = document.getElementById("pdCookieEssentialOnly");
    var saveBtn = document.getElementById("pdCookieSave");

    function syncBanner() {
      var consent = readConsent();
      if (consent) {
        banner.classList.remove("show");
        document.body.classList.remove("cookie-visible");
      } else {
        banner.classList.add("show");
        document.body.classList.add("cookie-visible");
      }
    }

    function syncModal() {
      var consent = readConsent();
      analyticsBox.checked = consent ? !!consent.analytics : false;
      marketingBox.checked = consent ? !!consent.marketing : false;
      if (consent) {
        savedInfo.textContent =
          "현재 설정 · 이용 분석 " + (consent.analytics ? "허용" : "사용 안 함") +
          " · 마케팅 " + (consent.marketing ? "허용" : "사용 안 함") +
          " (" + formatDateTime(consent.decidedAt) + " 저장)";
      } else {
        savedInfo.textContent = "아직 쿠키 설정을 저장하지 않았습니다. 아래에서 선택해 주세요.";
      }
    }

    function openSettings() {
      syncModal();
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
      window.setTimeout(function () {
        var target = modal.querySelector(".cookie-modal");
        if (target) target.focus();
      }, 30);
    }

    function closeSettings() {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      if (!document.querySelector(".modal-backdrop.open")) {
        document.body.classList.remove("modal-open");
      }
    }

    function persist(analytics, marketing, message) {
      writeConsent(analytics, marketing);
      syncBanner();
      if (message) toast(message);
    }

    if (acceptAllBtn) {
      acceptAllBtn.addEventListener("click", function () {
        persist(true, true, "모든 쿠키에 동의했습니다");
      });
    }
    if (essentialOnlyBtn) {
      essentialOnlyBtn.addEventListener("click", function () {
        persist(false, false, "필수 쿠키만 허용했습니다");
      });
    }
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        persist(analyticsBox.checked, marketingBox.checked, "쿠키 설정이 저장되었습니다");
        closeSettings();
      });
    }

    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeSettings();
      if (e.target.closest && e.target.closest("[data-cookie-close]")) closeSettings();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal.classList.contains("open")) closeSettings();
    });

    /* "쿠키 설정" links / buttons anywhere (footer, legal pages) */
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest ? e.target.closest("[data-cookie-settings]") : null;
      if (trigger) {
        e.preventDefault();
        openSettings();
      }
    });

    window.pdOpenCookieSettings = openSettings;

    syncBanner();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
