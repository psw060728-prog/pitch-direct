/* ============================================================
   PITCH DIRECT — index page behavior
   · 스카우터 DB 검색 / 필터
   · 선수 프로필 모달 + 인증 스카우터 직통 연락 잠금/해제
   · 지도자·스카우터 인증 신청 (KFA 자격증 / 에이전트 등록증 / 명함 첨부 → 관리자 승인 대기 → 데모 승인)
   · AI 자동 하이라이트 생성기 + 선수 등록 (필수 동의 체크, joinKFA 본인 확인 증빙)
   · 스카우터 열람 알림 무료 / PRO 체험
   · 스카우터 직접 제안
   No external dependencies. All data stays in this browser's localStorage.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Storage keys & constants ---------- */
  var KEYS = {
    auth: "pd_scout_auth_v1",
    pro: "pd_pro_v1",
    customPlayers: "pd_players_custom_v1",
    viewAlerts: "pd_view_alerts_v1",
    proposals: "pd_proposals_v1",
    quota: "pd_quota_v1"
  };
  var FREE_QUOTA = 2;
  var CONSENT_VERSION = "2026-12-18";
  var DEMO_SCOUT_TEAM = "K리그2 A구단 스카우팅팀 (데모)";
  var DEMO_APPROVED_TEAM = "데모 체험 계정 (K리그2 · 대학팀)";

  var POS_LABELS = { FW: "윙어 · 스트라이커", MF: "미드필더", DF: "수비수", GK: "골키퍼" };

  /* ---------- Helpers ---------- */
  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage unavailable — demo state simply won't persist */
    }
  }

  function esc(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function fmtDateTime(iso) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function fmtSize(bytes) {
    if (typeof bytes !== "number" || bytes <= 0) return "크기 정보 없음";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }
  function isValidPhone(v) {
    return /^01[016789]-?\d{3,4}-?\d{4}$/.test(v);
  }
  function scrollToId(id) {
    var el = document.getElementById(id);
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function toast(msg) {
    if (typeof window.pdToast === "function") window.pdToast(msg);
  }

  /* ---------- Demo scoutter database (fictional, demo phone numbers) ---------- */
  var DEMO_PLAYERS = [
    {
      id: "p_demo_01", name: "강도윤", pos: "FW", posLabel: "윙어 · RW/LW",
      birth: "2006년생", foot: "양발", team: "대학부 2학년",
      height: "178cm", metric: "33.4 km/h", record: "18경기 7G 5A",
      tags: ["1:1 돌파", "컷백", "양발", "고속 스프린트"],
      clipTitle: "측면 1:1 돌파 · 컷백 하이라이트", dur: "01:42",
      phone: "010-0000-0001",
      note: "샘플 프로필입니다. 측면 1:1 돌파와 컷백 크로스 위주로 AI가 자동 편집한 하이라이트.",
      path: "M58 128 C 112 62, 188 108, 252 56", start: [58, 128], end: [252, 56]
    },
    {
      id: "p_demo_02", name: "김민호", pos: "MF", posLabel: "중앙 미드필더 · CM/CDM",
      birth: "2005년생", foot: "왼발", team: "대학부 3학년",
      height: "181cm", metric: "31.2 km/h", record: "22경기 3G 9A",
      tags: ["빌드업", "왼발", "롱패스", "탈압박"],
      clipTitle: "전진 패스 · 탈압박 모음", dur: "02:15",
      phone: "010-0000-0002",
      note: "샘플 프로필입니다. 중원 빌드업과 왼발 롱패스 전환 위주로 AI가 자동 편집한 하이라이트.",
      path: "M70 94 C 122 42, 198 132, 246 84", start: [70, 94], end: [246, 84]
    },
    {
      id: "p_demo_03", name: "이준서", pos: "DF", posLabel: "센터백 · CB",
      birth: "2006년생", foot: "오른발", team: "대학부 2학년",
      height: "186cm", metric: "31.8 km/h", record: "20경기 클린시트 9",
      tags: ["공중볼", "대인방어", "뒷공간 커버"],
      clipTitle: "공중볼 경합 · 수비 커버", dur: "01:58",
      phone: "010-0000-0003",
      note: "샘플 프로필입니다. 공중볼 경합과 뒷공간 커버 장면 위주의 하이라이트.",
      path: "M92 52 C 140 108, 206 96, 238 124", start: [92, 52], end: [238, 124]
    },
    {
      id: "p_demo_04", name: "정태윤", pos: "GK", posLabel: "골키퍼 · GK",
      birth: "2005년생", foot: "오른발", team: "대학부 3학년",
      height: "189cm", metric: "선방률 79%", record: "19경기 PK 3선방",
      tags: ["1대1 선방", "빌드업 킥", "반사신경"],
      clipTitle: "1대1 선방 · 빌드업 킥", dur: "01:36",
      phone: "010-0000-0004",
      note: "샘플 프로필입니다. 1대1 선방과 빌드업 킥 위주의 하이라이트.",
      path: "M68 62 C 102 86, 122 112, 150 138", start: [68, 62], end: [150, 138]
    },
    {
      id: "p_demo_05", name: "최현우", pos: "FW", posLabel: "스트라이커 · ST",
      birth: "2007년생", foot: "오른발", team: "고등부 3학년",
      height: "184cm", metric: "32.1 km/h", record: "16경기 11G 3A",
      tags: ["박스 안 위치선정", "헤딩", "원터치 슈팅"],
      clipTitle: "박스 안 슈팅 · 헤딩 모음", dur: "01:24",
      phone: "010-0000-0005",
      note: "샘플 프로필입니다. 박스 안 위치선정과 원터치 슈팅, 헤딩 장면 위주의 하이라이트.",
      path: "M120 140 C 156 108, 208 88, 252 66", start: [120, 140], end: [252, 66]
    },
    {
      id: "p_demo_06", name: "한지오", pos: "MF", posLabel: "윙어 · LW/RW",
      birth: "2007년생", foot: "왼발", team: "고등부 3학년",
      height: "175cm", metric: "33.9 km/h", record: "17경기 4G 8A",
      tags: ["왼발 크로스", "역습", "드리블"],
      clipTitle: "역습 스프린트 · 왼발 크로스", dur: "01:31",
      phone: "010-0000-0006",
      note: "샘플 프로필입니다. 역습 스프린트와 왼발 크로스 위주의 하이라이트.",
      path: "M74 130 C 118 92, 176 58, 250 70", start: [74, 130], end: [250, 70]
    }
  ];

  var DEFAULT_ALERTS = [
    { scout: "K리그2 A구단 스카우팅팀", detail: "‘측면 1:1 돌파’ 구간 3회 반복 재생 · 프로필 저장", time: "14분 전" },
    { scout: "수도권 대학부 B팀 코치", detail: "하이라이트 전체 시청 완료 (100%)", time: "1시간 전" },
    { scout: "K3리그 C팀 에이전트", detail: "직통 연락처 열람 · 제안 메시지 발송", time: "오늘 19:40" }
  ];

  var DEFAULT_PROPOSALS = [
    {
      to: "강도윤", from: "K리그2 A구단 스카우팅팀",
      msg: "측면 1:1 돌파 영상 잘 봤습니다. 1월 중순 연습경기 테스트 가능하실까요?",
      time: "오늘 21:10", phone: "010-0000-0100"
    }
  ];

  /* ---------- State ---------- */
  var currentPos = "ALL";
  var activePlayerId = null;
  var lastFocusedPlayer = null;
  var lastFocusedAuth = null;
  var aiBusy = false;

  /* ============================================================
     Scout verification state
     ============================================================ */
  function getAuth() {
    var a = load(KEYS.auth, null);
    if (a && typeof a === "object" && a.status) return a;
    /* First visit: an approved demo scout account so every feature can be tried immediately. */
    return { status: "approved", team: DEMO_SCOUT_TEAM, role: "데모 체험 계정", docs: [], demo: true };
  }
  function setAuth(auth) { save(KEYS.auth, auth); }
  function isVerified() { return getAuth().status === "approved"; }

  function isPro() { return load(KEYS.pro, false) === true; }
  function getCustomPlayers() {
    var list = load(KEYS.customPlayers, []);
    return Array.isArray(list) ? list : [];
  }
  function getAllPlayers() { return getCustomPlayers().concat(DEMO_PLAYERS); }
  function findPlayer(id) {
    var all = getAllPlayers();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) return all[i]; }
    return null;
  }
  function getUsedQuota() {
    var n = load(KEYS.quota, 0);
    return typeof n === "number" && n >= 0 ? n : 0;
  }
  function getViewAlerts() {
    var a = load(KEYS.viewAlerts, null);
    if (a === null) return DEFAULT_ALERTS.slice();
    return Array.isArray(a) ? a : [];
  }
  function getProposals() {
    var p = load(KEYS.proposals, null);
    if (p === null) return DEFAULT_PROPOSALS.slice();
    return Array.isArray(p) ? p : [];
  }

  /* ============================================================
     Pitch thumbnail SVG (generated, no external images)
     ============================================================ */
  function pitchSvg(p) {
    var path = p.path || "M58 128 C 112 66, 188 104, 252 58";
    var sx = (p.start && p.start[0]) || 58, sy = (p.start && p.start[1]) || 128;
    var ex = (p.end && p.end[0]) || 252, ey = (p.end && p.end[1]) || 58;
    return '<svg class="pitch-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="320" height="180" fill="#0E2117"/>' +
      '<g fill="#ffffff" opacity=".025">' +
        '<rect x="0" width="40" height="180"/><rect x="80" width="40" height="180"/>' +
        '<rect x="160" width="40" height="180"/><rect x="240" width="40" height="180"/>' +
      '</g>' +
      '<rect x="14" y="14" width="292" height="152" rx="3" fill="none" stroke="#2A5540" stroke-width="2"/>' +
      '<line x1="160" y1="14" x2="160" y2="166" stroke="#2A5540" stroke-width="2"/>' +
      '<circle cx="160" cy="90" r="26" fill="none" stroke="#2A5540" stroke-width="2"/>' +
      '<rect x="14" y="52" width="40" height="76" fill="none" stroke="#2A5540" stroke-width="2"/>' +
      '<rect x="266" y="52" width="40" height="76" fill="none" stroke="#2A5540" stroke-width="2"/>' +
      '<path d="' + path + '" fill="none" stroke="#34E87A" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"/>' +
      '<circle cx="' + sx + '" cy="' + sy + '" r="5" fill="#F2F7F4"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="8" fill="none" stroke="#34E87A" stroke-width="2"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="3.5" fill="#34E87A"/>' +
    '</svg>';
  }

  /* ============================================================
     Scout banner + verification actions
     ============================================================ */
  function renderScoutBanner() {
    var badge = document.getElementById("scoutBadge");
    var desc = document.getElementById("scoutDesc");
    var actions = document.getElementById("scoutActions");
    if (!badge || !desc || !actions) return;
    var auth = getAuth();

    if (auth.status === "approved") {
      badge.className = "badge verified";
      badge.textContent = "✓ 인증 스카우터 · " + (auth.team || DEMO_SCOUT_TEAM);
      desc.textContent = "학교 미경유 직통 연락 가능 · 검색 필터 적용 중";
      actions.innerHTML =
        '<button class="btn btn-outline btn-sm" type="button" data-action="demo-reset">데모: 미인증 방문자로 전환</button>';
    } else if (auth.status === "pending") {
      badge.className = "badge unverified";
      badge.textContent = "⏳ 관리자 승인 대기 중";
      desc.textContent = "제출한 증빙을 관리자가 확인하고 있습니다. 승인 전까지 연락처는 잠겨 있습니다.";
      actions.innerHTML =
        '<button class="btn btn-primary btn-sm" type="button" data-action="auth-open">신청 현황 보기</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="demo-approve">관리자 승인 시뮬레이션 (데모)</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="demo-reset">데모 초기화</button>';
    } else {
      badge.className = "badge unverified";
      badge.textContent = "미인증 일반 방문자";
      desc.textContent = "일반인에게는 선수 번호와 직통 연락이 잠겨 있습니다. 인증 후 바로 확인할 수 있어요.";
      actions.innerHTML =
        '<button class="btn btn-primary btn-sm" type="button" data-action="auth-open">인증 신청하기</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="demo-approve">데모: 승인된 스카우터로 전환</button>';
    }
  }

  function approveDemo() {
    var auth = getAuth();
    var fromPending = auth.status === "pending";
    var next = {
      status: "approved",
      team: auth.team || DEMO_APPROVED_TEAM,
      role: auth.role || "데모 관리자 승인",
      docs: auth.docs || [],
      submittedAt: auth.submittedAt || null,
      approvedAt: new Date().toISOString(),
      demo: !fromPending
    };
    setAuth(next);
    renderScoutBanner();
    renderPlayers();
    if (document.getElementById("authModal").classList.contains("open")) renderAuthBody();
    if (activePlayerId) {
      var p = findPlayer(activePlayerId);
      if (p) renderPlayerModal(p);
    }
    toast("관리자 승인 완료! 이제 선수 직통 연락처를 열람할 수 있습니다");
  }

  function resetDemo() {
    setAuth({ status: "none", team: "", role: "", docs: [], submittedAt: null, approvedAt: null });
    renderScoutBanner();
    renderPlayers();
    if (document.getElementById("authModal").classList.contains("open")) renderAuthBody();
    if (activePlayerId) {
      var p = findPlayer(activePlayerId);
      if (p) renderPlayerModal(p);
    }
    toast("데모: 미인증 방문자 상태로 전환했습니다");
  }

  /* ============================================================
     Auth modal (지도자·스카우터 인증 신청)
     ============================================================ */
  function openAuthModal() {
    var modal = document.getElementById("authModal");
    lastFocusedAuth = document.activeElement;
    renderAuthBody();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    window.setTimeout(function () {
      var card = document.getElementById("authModalCard");
      if (card) { try { card.focus(); } catch (e) {} }
    }, 30);
  }

  function closeAuthModal() {
    var modal = document.getElementById("authModal");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal-backdrop.open")) document.body.classList.remove("modal-open");
    if (lastFocusedAuth && lastFocusedAuth.focus) { try { lastFocusedAuth.focus(); } catch (e) {} }
    lastFocusedAuth = null;
  }

  function renderAuthBody() {
    var body = document.getElementById("authBody");
    if (!body) return;
    var auth = getAuth();

    if (auth.status === "approved") {
      var docsList = (auth.docs || []).map(function (d) { return esc(d.type) + " — " + esc(d.name); }).join("<br>");
      body.innerHTML =
        '<div class="auth-status-card approved">' +
          '<div class="auth-status-head"><h3>✓ 인증 완료</h3><span class="badge verified">인증 스카우터</span></div>' +
          '<dl class="auth-meta">' +
            '<div><dt>소속 팀명</dt><dd>' + esc(auth.team) + '</dd></div>' +
            '<div><dt>신청 유형</dt><dd>' + esc(auth.role || "-") + '</dd></div>' +
            (auth.approvedAt ? '<div><dt>승인 시각</dt><dd>' + esc(fmtDateTime(auth.approvedAt)) + '</dd></div>' : '') +
            (docsList ? '<div><dt>제출 증빙</dt><dd>' + docsList + '</dd></div>' : '') +
          '</dl>' +
          '<p>이제 스카우터 DB에서 선수를 눌러 직통 연락처를 확인하고 트라이아웃·미팅 제안을 보낼 수 있습니다.' +
            (auth.demo ? ' (데모용 체험 계정입니다.)' : '') + '</p>' +
        '</div>' +
        '<div class="auth-actions">' +
          '<button class="btn btn-outline btn-sm" type="button" data-action="demo-reset">데모: 미인증으로 전환</button>' +
          '<button class="btn btn-primary btn-sm" type="button" data-auth-close>확인</button>' +
        '</div>';
      return;
    }

    if (auth.status === "pending") {
      var pendingDocs = (auth.docs || []).length
        ? (auth.docs || []).map(function (d) {
            return '<li>' + esc(d.type) + ' — ' + esc(d.name) + (d.size ? " (" + esc(fmtSize(d.size)) + ")" : "") + '</li>';
          }).join("")
        : '<li>첨부한 증빙 없음 (데모 제출)</li>';
      body.innerHTML =
        '<div class="auth-status-card pending">' +
          '<div class="auth-status-head"><h3>⏳ 관리자 승인 대기 중</h3><span class="badge unverified">심사 대기</span></div>' +
          '<dl class="auth-meta">' +
            '<div><dt>소속 팀명</dt><dd>' + esc(auth.team || "-") + '</dd></div>' +
            '<div><dt>신청 유형</dt><dd>' + esc(auth.role || "-") + '</dd></div>' +
            '<div><dt>제출 시각</dt><dd>' + esc(fmtDateTime(auth.submittedAt)) + '</dd></div>' +
            '<div><dt>제출 증빙</dt><dd><ul style="margin:0;padding-left:18px;">' + pendingDocs + '</ul></dd></div>' +
          '</dl>' +
          '<p>제출한 증빙을 관리자가 확인한 뒤 승인합니다. 실제 서비스에서는 영업일 기준 1~2일 내 처리되며, 승인 전까지 선수 직통 연락처는 잠겨 있습니다.</p>' +
          '<p>제출한 증빙 서류는 인증 확인 직후 또는 탈퇴 시 지체 없이 파기됩니다. (<a href="privacy.html" target="_blank" rel="noopener" style="color:var(--accent);">개인정보처리방침</a>)</p>' +
        '</div>' +
        '<div class="auth-actions">' +
          '<button class="btn btn-outline btn-sm" type="button" data-action="demo-reset">신청 취소 (데모)</button>' +
          '<button class="btn btn-primary btn-sm" type="button" data-action="demo-approve">관리자 승인 시뮬레이션 (데모)</button>' +
          '<button class="btn btn-secondary btn-sm" type="button" data-auth-close>닫기</button>' +
        '</div>';
      return;
    }

    /* status === "none" → application form */
    body.innerHTML =
      '<div class="auth-status-card">' +
        '<div class="auth-status-head"><h3>미인증 상태</h3><span class="badge unverified">연락처 잠금</span></div>' +
        '<p>아래 정보와 증빙 서류를 제출하면 관리자 확인 후 인증 스카우터로 승인됩니다. 승인되면 모든 선수의 직통 연락처를 열람하고 제안을 보낼 수 있습니다.</p>' +
      '</div>' +
      '<form id="authForm" novalidate style="margin-top:12px;">' +
        '<div class="field" id="authFieldTeam">' +
          '<label for="authTeam">소속 팀명 / 구단·기관명 <span aria-hidden="true" style="color:var(--warn)">*</span></label>' +
          '<input id="authTeam" type="text" placeholder="예: ○○대학교 축구부 / K리그2 ○○구단 / ○○스포츠에이전시" maxlength="60">' +
          '<p class="field-error">소속 팀명을 입력해 주세요.</p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="authRole">신청 유형</label>' +
          '<select id="authRole">' +
            '<option value="구단·학교 지도자">구단 · 학교 지도자</option>' +
            '<option value="에이전트">에이전트</option>' +
            '<option value="기타">기타 (클럽 코치 등)</option>' +
          '</select>' +
        '</div>' +
        '<p class="field-label" style="margin:8px 0 8px;">증빙 서류 첨부 <span style="color:var(--warn)">*</span> <span class="muted-text">— 아래 중 1개 이상</span></p>' +
        '<div class="auth-doc-field">' +
          '<div class="auth-doc-head"><label for="authDocLicense" style="cursor:pointer;">KFA 지도자 자격증</label><span class="req">첨부 권장</span></div>' +
          '<input id="authDocLicense" class="file-input" type="file" accept="image/*,application/pdf">' +
          '<p class="file-name empty" id="authDocLicenseName">선택된 파일 없음</p>' +
        '</div>' +
        '<div class="auth-doc-field">' +
          '<div class="auth-doc-head"><label for="authDocAgent" style="cursor:pointer;">에이전트 등록증</label><span class="opt">해당 시 첨부</span></div>' +
          '<input id="authDocAgent" class="file-input" type="file" accept="image/*,application/pdf">' +
          '<p class="file-name empty" id="authDocAgentName">선택된 파일 없음</p>' +
        '</div>' +
        '<div class="auth-doc-field">' +
          '<div class="auth-doc-head"><label for="authDocCard" style="cursor:pointer;">구단 · 학교 명함 사진</label><span class="opt">해당 시 첨부</span></div>' +
          '<input id="authDocCard" class="file-input" type="file" accept="image/*,application/pdf">' +
          '<p class="file-name empty" id="authDocCardName">선택된 파일 없음</p>' +
        '</div>' +
        '<p class="auth-note">제출한 증빙 서류(자격증·등록증·명함)는 인증 확인 직후 또는 탈퇴 시 지체 없이 파기됩니다. 허위 증빙 제출 시 인증이 즉시 취소되고 이용이 제한될 수 있습니다. 자세한 내용은 <a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>을 확인하세요.</p>' +
        '<p class="auth-error" id="authError" role="alert"></p>' +
        '<div class="auth-actions">' +
          '<button class="btn btn-secondary btn-sm" type="button" data-auth-close>취소</button>' +
          '<button class="btn btn-primary btn-sm" type="submit">인증 신청 제출</button>' +
        '</div>' +
      '</form>';
  }

  function collectAuthDocs() {
    var defs = [
      { id: "authDocLicense", label: "KFA 지도자 자격증" },
      { id: "authDocAgent", label: "에이전트 등록증" },
      { id: "authDocCard", label: "구단·학교 명함" }
    ];
    var out = [];
    defs.forEach(function (d) {
      var input = document.getElementById(d.id);
      if (input && input.files && input.files[0]) {
        out.push({ type: d.label, name: input.files[0].name, size: input.files[0].size });
      }
    });
    return out;
  }

  function handleAuthSubmit() {
    var teamInput = document.getElementById("authTeam");
    var roleInput = document.getElementById("authRole");
    var errorEl = document.getElementById("authError");
    if (!teamInput) return;

    var team = teamInput.value.trim();
    var docs = collectAuthDocs();

    if (!team) {
      setFieldError("authFieldTeam", "소속 팀명을 입력해 주세요.");
      teamInput.focus();
      return;
    }
    setFieldError("authFieldTeam", "");

    if (!docs.length) {
      if (errorEl) {
        errorEl.textContent = "증빙 서류를 1개 이상 첨부해 주세요. (KFA 지도자 자격증 · 에이전트 등록증 · 구단·학교 명함 중 하나 이상)";
        errorEl.classList.add("show");
      }
      return;
    }
    if (errorEl) { errorEl.classList.remove("show"); errorEl.textContent = ""; }

    setAuth({
      status: "pending",
      team: team,
      role: roleInput ? roleInput.value : "구단·학교 지도자",
      docs: docs,
      submittedAt: new Date().toISOString(),
      approvedAt: null,
      demo: false
    });
    renderScoutBanner();
    renderAuthBody();
    toast("인증 신청이 접수되었습니다. 관리자 승인 대기 중입니다");
    var card = document.getElementById("authModalCard");
    if (card) card.scrollTop = 0;
  }

  /* ============================================================
     Player DB rendering
     ============================================================ */
  function renderPlayers() {
    var grid = document.getElementById("playerGrid");
    var countEl = document.getElementById("resultCount");
    if (!grid) return;

    var qInput = document.getElementById("qInput");
    var footEl = document.getElementById("footFilter");
    var birthEl = document.getElementById("birthFilter");
    var q = (qInput && qInput.value ? qInput.value : "").trim().toLowerCase();
    var foot = footEl ? footEl.value : "ALL";
    var birth = birthEl ? birthEl.value : "ALL";

    var all = getAllPlayers();
    var list = all.filter(function (p) {
      if (currentPos !== "ALL" && p.pos !== currentPos) return false;
      if (foot !== "ALL" && p.foot !== foot) return false;
      if (birth !== "ALL" && p.birth !== birth) return false;
      if (q) {
        var hay = [p.name, p.posLabel, p.clipTitle, p.team, (p.tags || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.innerHTML = "검색 결과 <strong>" + list.length + "명</strong> / 전체 " + all.length + "명";
    }

    if (!list.length) {
      grid.innerHTML = '<div class="panel" style="grid-column:1/-1;text-align:center;color:var(--muted);">조건에 맞는 선수가 없습니다. 검색어나 필터를 조정해 보세요.</div>';
      return;
    }

    var verified = isVerified();
    grid.innerHTML = list.map(function (p) {
      var tagsHtml = (p.tags || []).map(function (t) {
        return '<span class="tag">#' + esc(t) + '</span>';
      }).join("");
      return '<article class="card" tabindex="0" role="button" aria-label="' + esc(p.name + " 선수 프로필 보기") + '" data-player-id="' + esc(p.id) + '">' +
        '<div class="card-head">' +
          '<div>' +
            '<h3 class="player-name">' + esc(p.name) + (p.custom ? ' <span class="badge verified">내 등록</span>' : '') + '</h3>' +
            '<div class="player-sub">' + esc(p.birth + " · " + p.foot + " · " + p.team) + '</div>' +
          '</div>' +
          '<span class="pos-pill">' + esc(p.pos) + '</span>' +
        '</div>' +
        '<div class="tags-row">' + tagsHtml + '</div>' +
        '<div class="thumb">' + pitchSvg(p) +
          '<div class="thumb-overlay">' +
            '<div class="thumb-top">' +
              '<span class="badge ' + (verified ? "verified" : "neutral") + '">' + (verified ? "인증 스카우터 열람 가능" : "연락처 잠금 · 인증 필요") + '</span>' +
              '<span>' + esc(p.dur) + '</span>' +
            '</div>' +
            '<div class="thumb-bottom">' +
              '<span>' + esc(p.clipTitle) + '</span>' +
              '<span class="play-dot" aria-hidden="true">▶</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="stats-row">' +
          '<div class="stat-box"><div class="stat-val">' + esc(p.height || "-") + '</div><div class="stat-lbl">신장</div></div>' +
          '<div class="stat-box"><div class="stat-val">' + esc(p.metric || "-") + '</div><div class="stat-lbl">지표</div></div>' +
          '<div class="stat-box"><div class="stat-val">' + esc(p.record || "-") + '</div><div class="stat-lbl">기록</div></div>' +
        '</div>' +
      '</article>';
    }).join("");
  }

  function setPos(pos) {
    currentPos = pos;
    var chips = document.querySelectorAll("#posFilters .chip");
    Array.prototype.forEach.call(chips, function (btn) {
      var on = btn.getAttribute("data-pos") === pos;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    renderPlayers();
  }

  /* ============================================================
     Player modal
     ============================================================ */
  function renderContactBox(p) {
    var box = document.getElementById("mContactBox");
    if (!box) return;
    var auth = getAuth();

    if (auth.status === "approved") {
      var phone = String(p.phone || "");
      var telHref = "tel:" + phone.replace(/[^0-9+]/g, "");
      var demoPhone = phone.indexOf("010-0000-") === 0;
      box.innerHTML =
        '<div class="contact-head"><h3>직통 연락처 (인증 열람)</h3><span class="badge verified">✓ 인증 스카우터</span></div>' +
        '<p class="contact-line">전화번호: <strong>' + esc(phone) + '</strong>' + (demoPhone ? ' <span class="badge neutral">데모 번호</span>' : '') + '</p>' +
        '<a class="phone-link" href="' + esc(telHref) + '">📞 선수에게 바로 전화 연결</a>' +
        '<button class="secondary-btn" type="button" style="margin-top:8px;" data-action="send-proposal" data-player-name="' + esc(p.name) + '">트라이아웃 / 미팅 제안 메시지 남기기</button>' +
        '<p class="privacy-hint">연락처는 선수의 공개 동의와 스카우터 인증 확인 후에만 표시됩니다. 연락처 무단 수집·저장·스팸 발송은 이용약관 제7조에 따라 이용 제한 및 법적 책임이 따릅니다.</p>';
      return;
    }

    if (auth.status === "pending") {
      box.innerHTML =
        '<div class="contact-head"><h3>직통 연락처 잠금</h3><span class="badge unverified">⏳ 관리자 승인 대기 중</span></div>' +
        '<p class="contact-line">제출한 증빙을 관리자가 확인하고 있습니다. 승인이 완료되면 이 화면에서 바로 연락처가 열립니다.</p>' +
        '<button class="primary-btn" type="button" style="margin-top:10px;" data-action="auth-open">신청 현황 · 승인 시뮬레이션 보기</button>' +
        '<p class="privacy-hint">인증 증빙은 확인 직후 또는 탈퇴 시 파기됩니다.</p>';
      return;
    }

    box.innerHTML =
      '<div class="contact-head"><h3>직통 연락처 잠금</h3><span class="badge unverified">인증 스카우터 전용</span></div>' +
      '<p class="contact-line">일반 방문자나 지인에게는 선수 연락처가 보이지 않습니다. KFA 지도자 자격증 · 에이전트 등록증 · 구단·학교 명함으로 소속을 증빙하고 인증을 받으면 바로 확인할 수 있어요.</p>' +
      '<button class="primary-btn" type="button" style="margin-top:10px;" data-action="auth-open">지도자 · 스카우터 인증 신청</button>' +
      '<button class="secondary-btn" type="button" style="margin-top:8px;" data-action="demo-approve">데모: 승인된 스카우터로 전환</button>';
  }

  function renderPlayerModal(p) {
    var nameEl = document.getElementById("mName");
    var subEl = document.getElementById("mSub");
    var thumbEl = document.getElementById("mThumb");
    var noteEl = document.getElementById("mNote");
    var tagsEl = document.getElementById("mTags");
    var statsEl = document.getElementById("mStats");
    if (!nameEl || !thumbEl) return;

    nameEl.textContent = p.name + " · " + p.posLabel;
    subEl.textContent = p.birth + " · " + p.foot + " · " + p.team + (p.custom ? " · 내가 등록한 프로필" : " · 샘플 프로필");
    noteEl.textContent = p.note || "";
    tagsEl.innerHTML = (p.tags || []).map(function (t) {
      return '<span class="tag">#' + esc(t) + '</span>';
    }).join("");
    statsEl.innerHTML =
      '<div class="stat-box"><div class="stat-val">' + esc(p.height || "-") + '</div><div class="stat-lbl">신장</div></div>' +
      '<div class="stat-box"><div class="stat-val">' + esc(p.metric || "-") + '</div><div class="stat-lbl">지표</div></div>' +
      '<div class="stat-box"><div class="stat-val">' + esc(p.record || "-") + '</div><div class="stat-lbl">기록</div></div>';
    thumbEl.innerHTML = pitchSvg(p) +
      '<div class="thumb-overlay">' +
        '<div class="thumb-top"><span class="badge verified">AI 자동 편집 하이라이트</span><span>' + esc(p.dur) + '</span></div>' +
        '<div class="thumb-bottom"><span>' + esc(p.clipTitle) + '</span><span class="play-dot" aria-hidden="true">▶</span></div>' +
      '</div>';

    renderContactBox(p);
  }

  function openPlayer(id, logView) {
    var p = findPlayer(id);
    if (!p) return;
    if (logView === undefined) logView = true;

    var backdrop = document.getElementById("modalBackdrop");
    var wasClosed = !backdrop.classList.contains("open");
    activePlayerId = id;

    if (logView && isVerified()) {
      pushViewAlert({
        scout: getAuth().team || DEMO_SCOUT_TEAM,
        detail: "‘" + p.name + "’ 프로필 · ‘" + p.clipTitle + "’ 열람",
        time: "방금 전"
      });
    }

    renderPlayerModal(p);

    if (wasClosed) lastFocusedPlayer = document.activeElement;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    window.setTimeout(function () {
      var card = document.getElementById("playerModal");
      if (card) { try { card.focus(); } catch (e) {} }
    }, 30);
  }

  function closePlayerModal() {
    var backdrop = document.getElementById("modalBackdrop");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    activePlayerId = null;
    if (!document.querySelector(".modal-backdrop.open")) document.body.classList.remove("modal-open");
    if (lastFocusedPlayer && lastFocusedPlayer.focus) { try { lastFocusedPlayer.focus(); } catch (e) {} }
    lastFocusedPlayer = null;
  }

  /* ============================================================
     View alerts (무료 / PRO) & proposals
     ============================================================ */
  function pushViewAlert(alert) {
    var list = getViewAlerts();
    list.unshift(alert);
    save(KEYS.viewAlerts, list.slice(0, 8));
    renderAlerts();
  }

  function renderAlerts() {
    var el = document.getElementById("alertList");
    var btn = document.getElementById("proToggleBtn");
    var label = document.getElementById("proBtnLabel");
    if (!el) return;
    var pro = isPro();
    if (btn) btn.setAttribute("aria-pressed", pro ? "true" : "false");
    if (label) label.textContent = pro ? "PRO 체험 끄기" : "PRO 체험 켜기";

    var list = getViewAlerts();
    if (!list.length) {
      el.innerHTML = '<div class="alert-item" style="color:var(--muted);">아직 열람 기록이 없습니다. 스카우터가 하이라이트를 보면 여기에 표시됩니다.</div>';
      return;
    }

    var html = list.map(function (a) {
      if (pro) {
        return '<div class="alert-item">' +
          '<div class="alert-meta"><strong>' + esc(a.scout) + '</strong><span>' + esc(a.time) + '</span></div>' +
          '<div class="alert-detail">' + esc(a.detail) + '</div>' +
        '</div>';
      }
      return '<div class="alert-item">' +
        '<div class="alert-meta"><strong>○○○ 구단 스카우터</strong><span>' + esc(a.time) + '</span></div>' +
        '<div class="alert-detail blurred" aria-hidden="true">' + esc(a.detail) + '</div>' +
      '</div>';
    }).join("");

    if (pro) {
      html += '<p class="quota-note">PRO 체험 모드 — 실제 서비스에서는 구독 중인 회원에게 스카우터 이름·구간·횟수가 실시간으로 표시됩니다. (데모)</p>';
    } else {
      html += '<div class="alert-item" style="border-color:rgba(124,92,255,.4);background:rgba(124,92,255,.08);">' +
        '<div class="alert-meta"><strong>무료 버전</strong><span>누가 봤는지만 표시</span></div>' +
        '<div class="alert-detail" style="color:var(--muted);">어느 팀 스카우터가 어느 구간을 몇 번 봤는지, 직통 연락처까지 열람했는지는 PRO에서 확인할 수 있어요.</div>' +
        '<div class="alert-actions"><button class="btn btn-pro btn-sm btn-block" type="button" data-try-pro>PRO(월 9,900원) 잠금 해제 체험하기</button></div>' +
      '</div>';
    }
    el.innerHTML = html;
  }

  function renderProposals() {
    var el = document.getElementById("proposalList");
    if (!el) return;
    var list = getProposals();
    if (!list.length) {
      el.innerHTML = '<div class="alert-item" style="color:var(--muted);">아직 받은 제안이 없습니다.</div>';
      return;
    }
    el.innerHTML = list.map(function (item) {
      var tel = item.phone ? "tel:" + String(item.phone).replace(/[^0-9+]/g, "") : "";
      return '<div class="alert-item">' +
        '<div class="alert-meta"><span>' + esc(item.from) + ' → ' + esc(item.to) + '</span><span>' + esc(item.time) + '</span></div>' +
        '<div class="alert-detail">' + esc(item.msg) + '</div>' +
        (tel ? '<div class="alert-actions"><a class="btn btn-outline btn-xs" href="' + esc(tel) + '">📞 통화로 답장 (데모)</a></div>' : '') +
      '</div>';
    }).join("");
  }

  function sendProposal(name) {
    if (!name) return;
    var list = getProposals();
    list.unshift({
      to: name,
      from: getAuth().team || DEMO_SCOUT_TEAM,
      msg: "하이라이트 인상 깊게 봤습니다. 이번 주 중 통화 가능하신가요?",
      time: "방금 전",
      phone: "010-0000-0100"
    });
    save(KEYS.proposals, list.slice(0, 12));
    renderProposals();
    toast(name + " 선수에게 직접 제안을 보냈습니다");
  }

  function renderQuota() {
    var badge = document.getElementById("quotaBadge");
    if (!badge) return;
    if (isPro()) {
      badge.className = "badge pro";
      badge.textContent = "PRO · 무제한";
      return;
    }
    var remaining = Math.max(0, FREE_QUOTA - getUsedQuota());
    if (remaining > 0) {
      badge.className = "badge verified";
      badge.textContent = "무료 " + remaining + "회 남음 / " + FREE_QUOTA + "회";
    } else {
      badge.className = "badge danger";
      badge.textContent = "무료 " + FREE_QUOTA + "회 사용 완료 · PRO 필요";
    }
  }

  /* ============================================================
     Role / view switching
     ============================================================ */
  function markNav(name) {
    var links = document.querySelectorAll(".main-nav a[data-nav]");
    Array.prototype.forEach.call(links, function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === name);
    });
  }

  function setRole(role, opts) {
    opts = opts || {};
    var isPlayer = role === "player";
    var tabScout = document.getElementById("tabScout");
    var tabPlayer = document.getElementById("tabPlayer");
    var scoutView = document.getElementById("scout");
    var playerView = document.getElementById("player");
    if (!tabScout || !tabPlayer || !scoutView || !playerView) return;

    tabScout.classList.toggle("active", !isPlayer);
    tabPlayer.classList.toggle("active", isPlayer);
    tabScout.setAttribute("aria-selected", String(!isPlayer));
    tabPlayer.setAttribute("aria-selected", String(isPlayer));
    scoutView.hidden = isPlayer;
    playerView.hidden = !isPlayer;

    var hint = document.getElementById("viewHint");
    if (hint) {
      hint.textContent = isPlayer
        ? "경기 영상을 올려 AI 하이라이트를 만들고, 스카우터 열람 알림을 확인하세요."
        : "포지션 · 생년 · 주발 · 플레이 태그로 선수를 한눈에 찾으세요.";
    }

    if (isPlayer) {
      renderAlerts();
      renderProposals();
      renderQuota();
    }
    renderScoutBanner();
    renderPlayers();

    if (opts.hash !== false) {
      try { history.replaceState(null, "", "#" + role); } catch (e) {}
    }
    if (opts.scroll) scrollToId("database");
  }

  /* ============================================================
     Registration form (AI highlight → DB)
     ============================================================ */
  function setFieldError(fieldId, message) {
    var field = document.getElementById(fieldId);
    if (!field) return;
    var errorEl = field.querySelector(".field-error");
    if (message) {
      field.classList.add("has-error");
      if (errorEl) errorEl.textContent = message;
    } else {
      field.classList.remove("has-error");
    }
  }

  function clearFormErrors() {
    ["fieldName", "fieldBirth", "fieldPos", "fieldFoot", "fieldPhone"].forEach(function (id) {
      setFieldError(id, "");
    });
    var box = document.getElementById("consentBox");
    if (box) box.classList.remove("has-error");
    var err = document.getElementById("consentError");
    if (err) { err.classList.remove("show"); err.textContent = ""; }
  }

  function setClipState(el, on) {
    el.classList.toggle("selected", on);
    el.setAttribute("aria-pressed", String(on));
    var badge = el.querySelector(".badge");
    if (badge) {
      badge.className = "badge " + (on ? "verified" : "unverified");
      badge.textContent = on ? "선택됨" : "터치해 추가";
    }
  }

  function setFileName(id, file) {
    var el = document.getElementById(id);
    if (!el) return;
    if (file) {
      el.textContent = "선택됨: " + file.name + " (" + fmtSize(file.size) + ")";
      el.classList.remove("empty");
    } else {
      el.textContent = "선택된 파일 없음";
      el.classList.add("empty");
    }
  }

  function onRawFiles(input) {
    var files = Array.prototype.slice.call(input.files || []);
    if (!files.length) return;
    var picker = document.getElementById("clipPicker");
    files.forEach(function (f) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "clip-item selected";
      btn.setAttribute("aria-pressed", "true");
      btn.setAttribute("data-uploaded", "1");
      btn.setAttribute("data-clip", f.name + " (내 기기 원본)");
      btn.innerHTML = '<span class="clip-name">🎥 ' + esc(f.name) + ' <span class="muted-text">(내 기기 원본)</span></span><span class="badge verified">선택됨</span>';
      picker.insertBefore(btn, picker.firstChild);
    });
    toast("원본 영상 " + files.length + "개가 클립 목록에 추가되었습니다");
    input.value = "";
  }

  function handleRegister() {
    if (aiBusy) return;
    clearFormErrors();

    var name = document.getElementById("inName").value.trim();
    var birth = document.getElementById("inBirth").value;
    var pos = document.getElementById("inPos").value;
    var foot = document.getElementById("inFoot").value;
    var height = document.getElementById("inHeight").value.trim();
    var teamInput = document.getElementById("inTeam").value.trim();
    var phone = document.getElementById("inPhone").value.trim();
    var tagsRaw = document.getElementById("inTags").value;
    var note = document.getElementById("inNote").value.trim();
    var verifyInput = document.getElementById("inVerifyDoc");
    var verifyFile = verifyInput && verifyInput.files && verifyInput.files[0] ? verifyInput.files[0] : null;

    var selectedClipEls = document.querySelectorAll("#clipPicker .clip-item.selected");
    var selectedClips = Array.prototype.map.call(selectedClipEls, function (el) {
      return el.getAttribute("data-clip");
    });

    var firstInvalid = null;
    var generalProblem = "";

    if (!selectedClips.length) {
      generalProblem = "하이라이트로 만들 원본 클립을 1개 이상 선택해 주세요";
    }
    if (!name) {
      setFieldError("fieldName", "선수 이름을 입력해 주세요.");
      firstInvalid = firstInvalid || "inName";
    }
    if (!birth) {
      setFieldError("fieldBirth", "생년을 선택해 주세요.");
      firstInvalid = firstInvalid || "inBirth";
    }
    if (!pos) {
      setFieldError("fieldPos", "포지션을 선택해 주세요.");
      firstInvalid = firstInvalid || "inPos";
    }
    if (!foot) {
      setFieldError("fieldFoot", "주발을 선택해 주세요.");
      firstInvalid = firstInvalid || "inFoot";
    }
    if (!phone) {
      setFieldError("fieldPhone", "직통 연락처(전화번호)를 입력해 주세요.");
      firstInvalid = firstInvalid || "inPhone";
    } else if (!isValidPhone(phone)) {
      setFieldError("fieldPhone", "전화번호 형식을 확인해 주세요. (예: 010-0000-0000)");
      firstInvalid = firstInvalid || "inPhone";
    }

    var agreeTerms = document.getElementById("agreeTerms").checked;
    var agreeContact = document.getElementById("agreeContact").checked;
    var agreeMarketing = document.getElementById("agreeMarketing").checked;

    if (!agreeTerms || !agreeContact) {
      var missing = [];
      if (!agreeTerms) missing.push("[필수] 이용약관 및 개인정보처리방침 동의");
      if (!agreeContact) missing.push("[필수] 인증된 스카우터·에이전트에게 내 직통 연락처 공개 동의");
      var box = document.getElementById("consentBox");
      var err = document.getElementById("consentError");
      if (box) box.classList.add("has-error");
      if (err) {
        err.textContent = "등록하려면 아래 필수 동의 항목에 체크해 주세요. — " + missing.join(" / ");
        err.classList.add("show");
      }
      if (!firstInvalid) firstInvalid = agreeTerms ? "agreeContact" : "agreeTerms";
    }

    if (firstInvalid) {
      var target = document.getElementById(firstInvalid);
      if (target) {
        target.focus();
        if (target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      toast(generalProblem || "필수 항목을 확인해 주세요");
      return;
    }
    if (generalProblem) {
      toast(generalProblem);
      return;
    }

    if (!isPro() && getUsedQuota() >= FREE_QUOTA) {
      toast("무료 AI 편집 " + FREE_QUOTA + "회를 모두 사용했어요. PRO에서 무제한으로 이용하세요");
      scrollToId("pricing");
      return;
    }

    aiBusy = true;
    var btn = document.getElementById("aiBuildBtn");
    var progressBox = document.getElementById("aiProgress");
    var stepText = document.getElementById("aiStepText");
    var bar = document.getElementById("aiBar");
    btn.disabled = true;
    btn.textContent = "AI 편집 중...";
    progressBox.classList.add("show");
    bar.style.width = "18%";
    stepText.textContent = "1/3 · 선택된 " + selectedClips.length + "개 클립에서 핵심 플레이 구간을 추출 중...";
    if (progressBox.scrollIntoView) progressBox.scrollIntoView({ behavior: "smooth", block: "center" });

    window.setTimeout(function () {
      bar.style.width = "62%";
      stepText.textContent = "2/3 · 루즈한 시간 컷팅 & 플레이 태그 자막 입히는 중...";
    }, 700);

    window.setTimeout(function () {
      bar.style.width = "100%";
      stepText.textContent = "3/3 · AI 하이라이트 완성! 스카우터 DB에 비공개 등록 완료";

      finishRegistration({
        name: name, birth: birth, pos: pos, foot: foot, height: height,
        teamInput: teamInput, phone: phone, tagsRaw: tagsRaw, note: note,
        selectedClips: selectedClips, verifyFile: verifyFile, agreeMarketing: agreeMarketing
      });

      window.setTimeout(function () {
        progressBox.classList.remove("show");
        bar.style.width = "0%";
        btn.disabled = false;
        btn.textContent = "AI 자동 하이라이트 편집 & DB 등록";
        aiBusy = false;
      }, 800);
    }, 1500);
  }

  function finishRegistration(d) {
    var tags = d.tagsRaw.split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8);
    if (!tags.length) tags = ["AI 하이라이트"];

    var player = {
      id: "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: d.name,
      pos: d.pos,
      posLabel: POS_LABELS[d.pos] || d.pos,
      birth: d.birth,
      foot: d.foot,
      team: (d.teamInput ? d.teamInput + " · " : "") + "선수 직접 등록",
      height: d.height || "-",
      metric: "AI 편집 완료",
      record: "신규 등록",
      tags: tags,
      clipTitle: "AI 자동편집 (" + d.selectedClips.length + "클립 결합 하이라이트)",
      dur: "01:28",
      phone: d.phone,
      note: d.note || (d.selectedClips.length + "개 경기 원본에서 AI가 핵심 장면만 자동 편집한 하이라이트입니다."),
      custom: true,
      verifyDocName: d.verifyFile ? d.verifyFile.name : "",
      consent: {
        terms: true,
        privacy: true,
        contactShare: true,
        marketing: !!d.agreeMarketing,
        version: CONSENT_VERSION,
        agreedAt: new Date().toISOString()
      },
      createdAt: new Date().toISOString(),
      path: "M58 128 C 112 62, 188 108, 252 56",
      start: [58, 128],
      end: [252, 56]
    };

    var list = getCustomPlayers();
    list.unshift(player);
    save(KEYS.customPlayers, list);
    if (!isPro()) save(KEYS.quota, getUsedQuota() + 1);

    resetRegistrationForm();
    renderQuota();
    setRole("scout", { scroll: false });
    markNav("scout");
    scrollToId("database");
    toast("AI 하이라이트 생성 및 스카우터 DB 등록 완료!");

    window.setTimeout(function () {
      openPlayer(player.id, false);
    }, 550);
  }

  function resetRegistrationForm() {
    ["inName", "inHeight", "inTeam", "inPhone", "inTags", "inNote"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    ["inBirth", "inPos", "inFoot"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = "";
    });
    ["agreeTerms", "agreeContact", "agreeMarketing"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.checked = false;
    });
    var doc = document.getElementById("inVerifyDoc");
    if (doc) { doc.value = ""; setFileName("inVerifyDocName", null); }

    var picker = document.getElementById("clipPicker");
    if (picker) {
      Array.prototype.slice.call(picker.querySelectorAll('.clip-item[data-uploaded="1"]')).forEach(function (el) { el.remove(); });
      var items = picker.querySelectorAll(".clip-item");
      Array.prototype.forEach.call(items, function (el, idx) { setClipState(el, idx < 2); });
    }
    clearFormErrors();
  }

  /* ============================================================
     Global event wiring
     ============================================================ */
  function init() {
    /* Search / filter controls */
    var qInput = document.getElementById("qInput");
    var footFilter = document.getElementById("footFilter");
    var birthFilter = document.getElementById("birthFilter");
    if (qInput) qInput.addEventListener("input", renderPlayers);
    if (footFilter) footFilter.addEventListener("change", renderPlayers);
    if (birthFilter) birthFilter.addEventListener("change", renderPlayers);

    var grid = document.getElementById("playerGrid");
    if (grid) {
      grid.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        var card = e.target.closest ? e.target.closest(".card") : null;
        if (!card) return;
        e.preventDefault();
        openPlayer(card.getAttribute("data-player-id"));
      });
    }

    var proToggleBtn = document.getElementById("proToggleBtn");
    if (proToggleBtn) {
      proToggleBtn.addEventListener("click", function () {
        var next = !isPro();
        save(KEYS.pro, next);
        renderAlerts();
        renderQuota();
        toast(next ? "PRO 체험 모드 ON — 상세 열람 알림이 열렸습니다" : "무료 버전으로 전환했습니다");
      });
    }

    var aiBuildBtn = document.getElementById("aiBuildBtn");
    if (aiBuildBtn) aiBuildBtn.addEventListener("click", handleRegister);

    /* File inputs (delegated change) */
    document.addEventListener("change", function (e) {
      var input = e.target;
      if (!input || input.type !== "file") return;
      if (input.id === "inVerifyDoc") {
        setFileName("inVerifyDocName", input.files && input.files[0] ? input.files[0] : null);
      } else if (input.id === "rawFiles") {
        onRawFiles(input);
      } else if (input.id === "authDocLicense" || input.id === "authDocAgent" || input.id === "authDocCard") {
        setFileName(input.id + "Name", input.files && input.files[0] ? input.files[0] : null);
      }
    });

    /* Auth form submit (delegated — the modal body is re-rendered) */
    document.addEventListener("submit", function (e) {
      if (e.target && e.target.id === "authForm") {
        e.preventDefault();
        handleAuthSubmit();
      }
    });

    /* Delegated clicks */
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      var roleBtn = t.closest("[data-role]");
      if (roleBtn) {
        var r = roleBtn.getAttribute("data-role");
        setRole(r, { scroll: false });
        markNav(r);
        return;
      }

      var navLink = t.closest("[data-nav]");
      if (navLink) {
        var n = navLink.getAttribute("data-nav");
        markNav(n);
        if (n === "scout" || n === "player") {
          e.preventDefault();
          setRole(n, { scroll: true });
        }
        return;
      }

      if (t.closest("[data-goto-player]")) {
        setRole("player", { scroll: true });
        markNav("player");
        return;
      }

      if (t.closest("[data-try-pro]")) {
        save(KEYS.pro, true);
        renderAlerts();
        renderQuota();
        setRole("player", { scroll: false });
        markNav("player");
        scrollToId("alertsPanel");
        toast("데모: PRO 기능을 체험 중입니다");
        return;
      }

      var actionEl = t.closest("[data-action]");
      if (actionEl) {
        var act = actionEl.getAttribute("data-action");
        if (act === "auth-open") { openAuthModal(); return; }
        if (act === "demo-approve") { approveDemo(); return; }
        if (act === "demo-reset") { resetDemo(); return; }
        if (act === "send-proposal") { sendProposal(actionEl.getAttribute("data-player-name") || ""); return; }
      }

      var clip = t.closest("#clipPicker .clip-item");
      if (clip) {
        setClipState(clip, !clip.classList.contains("selected"));
        return;
      }

      var chip = t.closest("#posFilters .chip");
      if (chip) {
        setPos(chip.getAttribute("data-pos"));
        return;
      }

      var card = t.closest("#playerGrid .card");
      if (card) {
        openPlayer(card.getAttribute("data-player-id"));
        return;
      }

      if (t.closest("#modalClose")) { closePlayerModal(); return; }
      if (t.closest("#authClose") || t.closest("[data-auth-close]")) { closeAuthModal(); return; }
      if (t.id === "modalBackdrop") { closePlayerModal(); return; }
      if (t.id === "authModal") { closeAuthModal(); return; }
    });

    /* Escape closes the top-most custom modal */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var authModal = document.getElementById("authModal");
      var playerBackdrop = document.getElementById("modalBackdrop");
      if (authModal && authModal.classList.contains("open")) { closeAuthModal(); return; }
      if (playerBackdrop && playerBackdrop.classList.contains("open")) closePlayerModal();
    });

    /* Deep links (#scout / #player) */
    function applyHash() {
      var h = (location.hash || "").replace("#", "");
      if (h === "player" || h === "scout") {
        setRole(h, { hash: false, scroll: false });
        markNav(h);
        scrollToId("database");
      }
    }
    window.addEventListener("hashchange", function () {
      var h = (location.hash || "").replace("#", "");
      if (h === "player" || h === "scout") {
        applyHash();
      } else if (h === "pricing" || h === "trust" || h === "faq") {
        markNav(h);
      }
    });

    /* Initial paint */
    var startRole = location.hash === "#player" ? "player" : "scout";
    setRole(startRole, { hash: false, scroll: false });
    markNav(startRole);
    if (location.hash === "#player" || location.hash === "#scout") {
      window.setTimeout(function () { scrollToId("database"); }, 0);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
