/* track.js — 프리랜서판 방문 흐름 · 이탈 분석 (2026-11-29 본인 「프리랜서 대시보드도 클래리티, ga4, gtm 등 세팅해줘」). CLAUDE.md 1절 · 8절
   포트폴리오 본판(sjpark-growth.github.io — 저장소 박성준_웹이력서_배포 assets/track.js, 11-29 판)을 옮겨 이 페이지의 절 · 단추에 맞춘 것.
   · 사이트는 dataLayer 에만 이벤트를 넣는다. 어디로 보낼지(GA4 · Clarity)는 GTM 에서 정한다 — 본판과 **다른** 컨테이너 · GA4 속성 · Clarity 프로젝트
     (같은 주소 sjpark-growth.github.io 라 한 컨테이너를 쓰면 채용용 포트폴리오 숫자와 광고주 방문이 섞인다)
   · GTM 은 ① GTM_ID 가 있고 ② 공개 주소(sjpark-growth.github.io/adtech.sj.park/)이고 ③ 본인 · 자동 점검 · 추적 거부가 아닐 때만, 페이지가 다 뜬 뒤 한가할 때 받는다
     → 첫 화면 요청 · 용량은 그대로. GTM_ID 가 비어 있거나 로컬 · 워크트리 · 아티팩트에서는 외부 요청 0(점검.js 「외부 요청 0」 그대로)
   · 본인 방문 빼기: 주소에 ?notrack 을 한 번 붙여 열면 이 브라우저는 계속 빠진다(?notrack=0 이면 다시 셈).
     저장 칸 psj-notrack 은 포트폴리오와 **같은 출처라 함께 쓴다** — 어느 쪽에서 한 번 빼면 두 사이트 모두 빠진다
   · 유입 표시 칸(탭 · 새 탭 이어 가기)은 fl- 로 따로 둔다 — 같은 탭에서 포트폴리오 → 프리랜서판으로 넘어와도 포트폴리오 유입 표시가 붙지 않게
   · 개인 정보는 보내지 않는다 — 메일 · 전화 글자, 입력값 없음. 유입 표시(?src= · utm_source)는 영문 · 숫자 · _ - 40자만
   · 인쇄 · PDF 에는 아무것도 더하지 않는다(안내 문구는 인쇄에서 숨김) */
(function () {
  'use strict';
  // 프리랜서판 GTM 컨테이너(2026-11-29 · 계정 sjpark-growth · 컨테이너 adtech.sj.park — 본판 GTM-P9NRDTDV 와 다름).
  // 그 안에서 GA4 G-B028G4PGGM(속성 sjpark-growth freelance) · Clarity zl7194ebwo 로 보낸다. 비우면('') GTM 을 받지 않는다
  var GTM_ID = 'GTM-5B373SWM';
  var HOST = /^sjpark-growth\.github\.io$/, BASE = /^\/adtech\.sj\.park(\/|$)/;   // 같은 호스트의 포트폴리오(/)에서는 돌지 않게 경로도 본다
  var W = window, D = document, root = D.documentElement;
  var T = W.PSJ_TRACK_TEST || null;                  // 헤드리스 시험용(페이지보다 먼저 넣는다) — { gtm: 'GTM-TEST' }
  var gtm = (T && T.gtm) || GTM_ID;
  var now = function () { return Date.now(); };
  var arg = function (name, qs) {                                  // qs 를 주면 그 쿼리(같은 출처 referrer)에서 읽는다
    var m = new RegExp('[?&]' + name + '(?:=([^&#]*))?(?:&|#|$)').exec(qs === undefined ? location.search : qs);
    if (!m) return null; try { return m[1] === undefined ? '' : decodeURIComponent(m[1]); } catch (e) { return ''; }
  };
  var store = function (s, k, v) {
    try { var o = W[s]; if (v === undefined) return o.getItem(k); if (v === null) o.removeItem(k); else o.setItem(k, v); } catch (e) {}
    return null;
  };
  var clean = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40); };

  /* ---------- 보낼지 판정 ---------- */
  var nt = arg('notrack'); if (nt !== null) store('localStorage', 'psj-notrack', nt === '0' ? null : '1');
  var optout = store('localStorage', 'psj-notrack') === '1' || navigator.doNotTrack === '1' || W.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  // 자동 점검 · 봇 빼기 — 새 헤드리스 크롬은 webdriver 가 false 로 나와(본판 11-25 실측) 이름(UA)도 본다
  var bot = navigator.webdriver === true || /HeadlessChrome|Lighthouse|PageSpeed|bot\b|crawl|spider|slurp/i.test(navigator.userAgent || '');
  var live = !!gtm && /^GTM-[A-Z0-9]+$/.test(gtm) && !optout && (T ? true : HOST.test(location.hostname) && BASE.test(location.pathname) && !bot);
  var LAST = 'fl-src-last', LAST_MS = 30 * 60 * 1000;             // 사이트 안에서 연 새 탭(데모 새 창 · EN)에 유입 표시를 넘기는 칸
  if (nt !== null || optout) store('localStorage', LAST, null);    // 본인 · 추적 거부 브라우저에는 남기지 않는다

  /* ---------- 맥락(모든 이벤트에 같이 실림 — GTM 데이터 영역 변수) ---------- */
  var path = location.pathname;
  var page = /en\.html$/.test(path) ? 'en' : /(^|\/)(index\.html)?$/.test(path) ? 'home' : 'other';
  /* 유입 표시(src · angle) 정하는 차례 — ① 주소(?src · utm_source · for) ② 이 탭(sessionStorage) ③ 같은 출처의 이 사이트 안에서 넘어온 주소(referrer · 저장 안 함)
     ④ 보낼 때(live) · 이 사이트 안에서 왔을 때만 — 사이트 안 새 탭 링크를 누를 때 남긴 fl-src-last(30분 안 · 이어받으면 이 탭에도 저장) ⑤ (direct) · default */
  var refQS = '', sameRef = false;
  try { var rf = D.referrer ? new URL(D.referrer) : null; if (rf && rf.host === location.host && BASE.test(rf.pathname)) { sameRef = true; refQS = rf.search; } } catch (e) {}
  var last = null;
  if (live && sameRef) {
    try { last = JSON.parse(store('localStorage', LAST) || 'null'); } catch (e) { last = null; }
    if (last && !(now() - (+last.t || 0) < LAST_MS)) { store('localStorage', LAST, null); last = null; }
  }
  var pick = function (names, sKey, lastKey, special, dflt) {
    var v = clean(arg(names[0]) || (names[1] ? arg(names[1]) : ''));
    if (v) { store('sessionStorage', sKey, v); return v; }
    v = store('sessionStorage', sKey); if (v) return v;
    v = clean(arg(names[0], refQS) || (names[1] ? arg(names[1], refQS) : '')); if (v) return v;
    v = last && last[lastKey] !== special ? clean(last[lastKey]) : '';
    if (v) { store('sessionStorage', sKey, v); return v; }
    return dflt;
  };
  var src = pick(['src', 'utm_source'], 'fl-src', 's', '(direct)', '(direct)');
  var angle = pick(['for'], 'fl-for', 'a', 'default', 'default');  // ?for= coupang · naver · growth · report
  var share = root.classList.contains('share-view') ? 'on' : 'off';
  var view = function () { return page !== 'home' ? 'page' : root.classList.contains('tabmode') ? 'deck' : 'scroll'; };

  var dl = W.dataLayer = W.dataLayer || [];
  if (live) dl.push({ 'gtm.start': now(), event: 'gtm.js' });     // 표준 GTM 조각과 같은 순서(먼저 시작 표시 → 스크립트는 나중에)
  // (2026-11-30 · 본판 23850fa 와 같음) 클릭 값(psj_click · psj_target)은 그 클릭 이벤트에만 싣는다 — GTM 데이터 영역은 앞서 넣은 값을 기억해,
  // 비우지 않으면 클릭 뒤의 절 보기 · 떠남 이벤트에도 마지막 클릭 값이 실렸다(본판 헤드리스 실측 3건)
  var push = function (o) {
    if (o.event && o.event !== 'psj_click' && !('psj_click' in o)) { o.psj_click = undefined; o.psj_target = undefined; }
    dl.push(o);
  };
  // Clarity — GTM 의 Clarity 태그(공식 조각)가 같은 대기열(window.clarity.q)을 이어받는다
  var clarity = function () {
    if (!live) return;
    W.clarity = W.clarity || function () { (W.clarity.q = W.clarity.q || []).push(arguments); };
    try { W.clarity.apply(null, arguments); } catch (e) {}
  };
  /* Clarity 태그는 같은 이름으로 다시 넣으면 값이 덮이지 않고 **쌓인다**(본판 문서 tools/analytics/GTM_설정.md 11절).
     그래서 태그는 「한 번만 넣는 것」(page · angle · share · src · entry) · 「쌓여서 뜻이 되는 것」(view = 써 본 보기, section = 본 곳,
     depth_reached = 지난 깊이 구간 25 · 50 · 75 · 100) · 「떠날 때만 넣는 것」(exit_section)으로 나눈다 */
  // 처음 열린 주소의 # — 절로 바로 들어온 링크. 허용 목록 밖(사람 이름 · 번호 같은 임의 값)은 other
  var ENTRY_OK = /^(top|main|intro|summary|beliefs|work|perf|services|dash|process|career|pillars|growth|archive|contact)(-\d{1,2})?$/;
  var rawEntry = clean((/^#([A-Za-z0-9_-]+)/.exec(location.hash || '') || [])[1]);
  var entry = rawEntry ? (ENTRY_OK.test(rawEntry) ? rawEntry : 'other') : 'top';
  var tagged = {};                                                  // 이미 넣은 「태그=값」 · 도달 이벤트(한 번씩만)
  var ctx = function () { return { psj_page: page, psj_view: view(), psj_angle: angle, psj_share: share, psj_src: src }; };
  var setCtx = function () {
    var c = ctx(); push(Object.assign({ event: 'psj_ctx', psj_entry: page === 'home' ? entry : '(na)' }, c));
    Object.keys(c).forEach(function (k) { clarity('set', k.replace('psj_', ''), c[k]); });
    clarity('set', 'entry', entry);
    tagged['view=' + c.psj_view] = 1;                               // 처음 보기 — 「장 → 스크롤」로 돌아올 때 scroll 이 두 번 쌓이지 않게
  };
  setCtx();

  /* ---------- 지금 보는 곳 · 가장 깊이 본 곳 · 머문 시간 ---------- */
  var cur = null, curIdx = -1, curN = 0, since = 0, maxIdx = -1, maxN = 0, seen = {}, nSeen = 0, secT = 0;
  var dwell = 0, visAt = D.visibilityState === 'visible' ? now() : 0, leaves = 0;
  var depth = function () { return maxN ? Math.round((maxIdx + 1) / maxN * 100) : 0; };
  // Clarity — 본 곳 · 깊이 구간 · 도달 이벤트(퍼널 단계)는 한 번씩만. 도달 이벤트는 첫 페이지(home)만:
  // 광고 개선 사례(work) → 서비스 메뉴(services) → 문의(contact — 스크롤판 마지막 절 · 장 넘김 마지막 주제)
  var MILE = { work: 'reach_work', services: 'reach_services', contact: 'reach_contact' };
  var once = function (k, v) { if (tagged[k + '=' + v]) return; tagged[k + '=' + v] = 1; clarity('set', k, v); };
  function marksClarity(id) {
    var base = id.replace(/-\d+$/, '');                            // 장 넘김 work-3 → work (장 번호는 exit_section 과 GA4 에)
    once('section', base);
    for (var b = 25, d = depth(); b <= 100; b += 25) if (d >= b) once('depth_reached', String(b));
    if (page === 'home' && MILE[base] && !tagged['ev=' + base]) { tagged['ev=' + base] = 1; clarity('event', MILE[base]); }
  }
  function enter(id, idx, n, via) {
    if (!id || id === cur) return;
    cur = id; curIdx = idx; curN = n; since = now();
    if (!seen[id]) { seen[id] = 1; nSeen++; }
    if (n !== maxN) { maxN = n; maxIdx = -1; }                     // 장 넘김 ↔ 스크롤로 바뀌면 전체 수가 달라져 깊이를 새로 센다
    if (idx > maxIdx) maxIdx = idx;
    clearTimeout(secT);                                             // 빨리 지나친 곳(0.8초 안)은 GA4 이벤트 · Clarity 「본 곳」에 남기지 않는다
    secT = setTimeout(function () {
      push({ event: 'psj_section', psj_section: id, psj_section_index: idx + 1, psj_section_total: n, psj_depth: depth(), psj_via: via || '', psj_view: view() });
      marksClarity(id);
    }, 800);
  }

  // 스크롤로 볼 때 — 화면 위에서 45% 줄을 지난 마지막 덩어리. 절 순서 = index.html(숨긴 절 #archive 는 저절로 빠진다).
  // 절 id 를 바꾸면 여기 · ENTRY_OK · MILE · index.html TOPICS_CONFIG 를 같이
  var LIST = {
    home: [['.hero', 'intro'], ['#summary'], ['#beliefs'], ['#work'], ['#perf'], ['#services'], ['#dash'], ['#process'], ['#career'], ['#pillars'], ['#growth'], ['#archive'], ['#contact']],
    en: null, other: null
  };
  function marks() {
    if (page === 'home') return LIST.home.map(function (x) { var n = D.querySelector(x[0]); return n && n.offsetParent !== null ? [n, x[1] || x[0].slice(1)] : null; }).filter(Boolean);
    if (page === 'en') return [[D.querySelector('main') || D.body, 'top']].concat([].map.call(D.querySelectorAll('h2[id]'), function (h) { return [h, h.id]; }));
    return [[D.body, 'top']];
  }
  var scrollT = 0;
  function onScroll() {
    if (scrollT || view() === 'deck') return;
    scrollT = setTimeout(function () {
      scrollT = 0; if (view() === 'deck') return;
      var m = marks(), line = innerHeight * 0.45, k = 0;
      for (var i = 0; i < m.length; i++) if (m[i][0].getBoundingClientRect().top <= line) k = i;
      // 페이지 끝에 닿으면 마지막 덩어리(짧은 마지막 절은 45% 줄까지 못 올라온다)
      if (innerHeight + scrollY >= D.documentElement.scrollHeight - 4) k = m.length - 1;
      if (m[k]) enter(m[k][1], k, m.length, 'scroll');
    }, 250);
  }
  addEventListener('scroll', onScroll, { passive: true });

  // 장으로 볼 때 — topics.js 가 넘길 때마다 tm:nav, 켤 때 tm:ready (주소 #work · #work-3)
  function deckNow(via) {
    var I = W.TopicsDeck && W.TopicsDeck.info && W.TopicsDeck.info(); if (!I) return;
    var m = /^#([a-z]+)/.exec(location.hash || ''), id = (m ? m[1] : 'intro') + (I.pages > 1 ? '-' + (I.pg + 1) : '');
    enter(id, I.at, I.total, via);
  }
  D.addEventListener('tm:ready', function () { setTimeout(function () { deckNow('start'); }, 0); });
  D.addEventListener('tm:nav', function (e) { deckNow(e.detail && e.detail.via); });
  D.addEventListener('psj:view', function (e) {
    var v = e.detail === 'deck' ? 'deck' : 'scroll';
    push(Object.assign({ event: 'psj_view_change' }, ctx(), { psj_view: v })); once('view', v);   // view 가 쌓여 「deck 을 써 본 세션」
    if (v === 'deck') clarity('event', 'view_deck');                // 스크롤로 되돌리기는 GA4(psj_view_change)에만 — Clarity 이벤트 수 아끼기
    cur = null; setTimeout(function () { if (v === 'deck') deckNow('toggle'); else onScroll(); }, 50);
  });

  /* ---------- 떠날 때(탭 숨김 · 닫기) — 마지막으로 본 곳 · 깊이 · 머문 시간 ---------- */
  function hidden() {
    if (visAt) { dwell += now() - visAt; visAt = 0; }
    if (!cur) return;
    leaves++;
    // Clarity 「나간 곳」 — 숨길 때만 넣는다(Clarity 는 pagehide 때 마지막 묶음을 보내며 그때 태그도 싣는다). 탭을 오가면 값이 여럿 — 녹화 끝의 마지막 값이 진짜 나간 곳
    clarity('set', 'exit_section', cur);
    push({ event: 'psj_leave', psj_section: cur, psj_section_index: curIdx + 1, psj_section_total: curN, psj_depth: depth(), psj_seen: nSeen,
      psj_engaged_sec: Math.round(dwell / 1000), psj_section_sec: Math.round((now() - since) / 1000), psj_leave_n: leaves, psj_view: view() });
  }
  D.addEventListener('visibilitychange', function () { if (D.visibilityState === 'hidden') hidden(); else if (!visAt) visAt = now(); });
  addEventListener('pagehide', function () { if (D.visibilityState !== 'hidden') hidden(); });

  /* ---------- 누른 것 ---------- */
  // 핵심 행동(문의 · 데모) — Clarity 녹화 우선(upgrade) + 태그 action 으로 쌓음
  var KEY = /^(email_(click|copy)|phone_click|demo_(open|newtab))$/;
  var act = function (type, target) {
    push({ event: 'psj_click', psj_click: type, psj_target: target || '', psj_section: cur || '', psj_view: view() });
    if (type === 'print_click') return;                             // Clarity 에는 beforeprint 의 print 하나로(단추 · Ctrl+P 둘 다) — GA4 는 둘 다
    clarity('event', type);
    if (KEY.test(type)) { once('action', type); clarity('upgrade', type); }
  };
  D.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('a,button'); if (!el) return;
    var h = el.getAttribute('href') || '', m;
    // 사이트 안 새 탭(데모 새 창 등)으로 유입 표시 넘기기 — 보낼 때만 · (direct) 여도 덮어써 옛 값이 새 탭에 붙지 않게
    if (live && el.tagName === 'A' && el.target === '_blank' && el.host === location.host) store('localStorage', LAST, JSON.stringify({ s: src, a: angle, t: now() }));
    if (el.id === 'printBtn') return act('print_click', 'full');
    if (el.id === 'shortBtn') return act('print_click', 'short');
    if (el.id === 'demoNewTab' || (el.tagName === 'A' && el.target === '_blank' && (m = /([a-z]+)-demo\.html/.exec(h)))) return act('demo_newtab', (/([a-z]+)-demo\.html/.exec(h) || [])[1]);
    if ((m = /([a-z]+)-demo\.html/.exec(h))) return act('demo_open', m[1]);
    if (/^mailto:/i.test(h)) return act('email_click');           // 주소는 보내지 않는다
    if (/^tel:/i.test(h)) return act('phone_click');
    if (el.hasAttribute('data-copy')) return act('email_copy');
    if (el.id === 'enBtn' || /(^|\/)en\.html/.test(h)) return act('en_open');
    if (page !== 'home' && (/^\.\/(\?[^#]*)?$/.test(h) || /(^|\/)index\.html/.test(h))) return act('home_open');   // en → 첫 페이지
    if (el.host && el.host !== location.host && /^https?:/i.test(el.href || '')) return act('outbound', el.hostname);
    // 화면 안 이동(#링크 — 상단 메뉴 · 레일 · 바로 가기)과 화면 제어 단추 — 어떤 장치가 실제로 쓰이는지. Clarity 는 이벤트를 늘리지 않고 태그(nav · ui)로만
    if (el.tagName === 'A' && /^#[A-Za-z]/.test(h)) return ui('nav', h.slice(1));
    // (2026-11-30 · 본판 23850fa 와 같음) 테마 창(app.js wireChrome — 11-29 다크 기본) 안 고르기 — theme_dark · theme_light · theme_system. 창 열기는 아래 theme
    if (el.tagName === 'BUTTON' && el.hasAttribute('data-t') && el.closest('#themePop')) return ui('ui', 'theme_' + el.getAttribute('data-t'));
    var u = el.tagName !== 'BUTTON' ? '' : el.id === 'themeBtn' ? 'theme' : el.id === 'labelBtn' ? 'perf_labels' : el.id === 'tableBtn' ? 'perf_table'
      : el.getAttribute('data-view') ? 'perf_view_' + el.getAttribute('data-view') : el.id === 'toolMoreBtn' ? 'tools_more'
      : el.classList.contains('how-tg') ? 'how_toggle' : el.classList.contains('tip-chip') ? 'tip_chip' : el.classList.contains('sk-more') ? 'skills_more'
      : el.classList.contains('pbtn') || el.classList.contains('bigplay') ? 'motion_play' : el.classList.contains('pg-help') ? 'guide' : '';
    if (u) ui('ui', u);
  }, true);
  // (2026-11-30 · 본판 23850fa 와 같음) 테마 창 「바탕 밝기」 막대 — 손을 뗄 때(change) 한 번: dim_0 어둡게 · dim_1 기본 · dim_2 밝게 · dim_3 더 밝게
  D.addEventListener('change', function (e) { var t = e.target; if (t && t.id === 'tpDim') ui('ui', 'dim_' + t.value); }, true);
  function ui(type, target) {
    target = clean(target); if (!target) return;
    push({ event: 'psj_click', psj_click: type, psj_target: target, psj_section: cur || '', psj_view: view() });
    once(type, target);
  }
  // 자주 묻는 질문 — <details class="faq"> 를 펼칠 때(몇 번째 질문인지 faq_1 …, 접을 때는 안 셈)
  D.addEventListener('toggle', function (e) {
    var d = e.target; if (!d || !d.open || !d.classList || !d.classList.contains('faq')) return;
    var all = D.querySelectorAll('details.faq'); ui('ui', 'faq_' + ([].indexOf.call(all, d) + 1));
  }, true);
  // 대시보드 데모 크게 보기(모달 — app.js openDemo, 링크가 아니라 단추 · 그림에서 연다)
  var modal = D.getElementById('demoModal');
  if (modal && W.MutationObserver) new MutationObserver(function () {
    if (modal.hidden) return;
    setTimeout(function () { var f = D.getElementById('demoFrame'), s = f && (f.getAttribute('src') || ''); act('demo_open', (/([a-z]+)-demo\.html/.exec(s) || [])[1] || 'dashboard'); }, 0);
  }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('beforeprint', function () { push({ event: 'psj_print', psj_section: cur || '', psj_view: view() }); clarity('event', 'print'); });

  /* ---------- 안내 문구(보낼 때만 · 화면에서만) ---------- */
  function note() {
    if (!live) return;
    var st = D.createElement('style');
    st.textContent = '.trk-note{font-size:12px;line-height:1.5;color:var(--ink-3,#5d6b80);margin:6px 0 0}.trk-note a{color:inherit;text-decoration:underline;text-underline-offset:2px}@media print{.trk-note{display:none!important}}';
    D.head.appendChild(st);
    var en = page === 'en', p = D.createElement(en ? 'span' : 'p'); p.className = 'trk-note';
    // 받는 곳(Google · Microsoft) · 화면 재생 · 쿠키를 밝히고 두 회사 개인정보 안내로 잇는다 — innerHTML 없이 조립
    var a = function (label, href) { var l = D.createElement('a'); l.href = href; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = label; return l; };
    var t = function (s) { return D.createTextNode(s); };
    var MS = 'https://www.microsoft.com/privacy/privacystatement', GG = 'https://policies.google.com/technologies/partner-sites';
    (en ? [t('This site uses Google Analytics and Microsoft Clarity to collect visit data (sections viewed, clicks, session replay; uses cookies) to improve the page; Google and Microsoft receive this data. Privacy: '),
      a('Microsoft', MS), t(' · '), a('Google', GG), t(' · Opt out: add ?notrack to the address.')]
      : [t('읽기 쉽게 고치려고 Google 애널리틱스 · Microsoft Clarity 로 방문 기록(본 화면 · 누른 곳 · 화면 재생, 쿠키 사용)을 모으며 Google · Microsoft 가 이를 받습니다. 개인정보 안내: '),
      a('Microsoft', MS), t(' · '), a('Google', GG), t(' · 빼려면 주소 끝에 ?notrack')]).forEach(function (n) { p.appendChild(n); });
    var host = en ? D.querySelector('.en-foot') : D.querySelector('.foot .shell') || D.body;
    if (en && host) { host.appendChild(D.createElement('br')); p.style.display = 'inline-block'; }
    (host || D.body).appendChild(p);
  }

  /* ---------- GTM 받기 — 페이지가 다 뜬 뒤 한가할 때 ---------- */
  function load() {
    if (!live || load.done) return; load.done = true;
    var s = D.createElement('script'); s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm);
    D.head.appendChild(s);
  }
  function boot() {
    note();
    if (view() === 'deck') deckNow('start'); else onScroll();
    if (W.requestIdleCallback) requestIdleCallback(load, { timeout: 4000 }); else setTimeout(load, 1500);
  }
  if (D.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });

  // 시험 · 진단용(콘솔에서 PSJTrack.state())
  W.PSJTrack = { state: function () { return { live: live, gtm: gtm, optout: optout, page: page, view: view(), src: src, angle: angle, share: share, cur: cur, depth: depth(), seen: nSeen, entry: entry, clarity: Object.keys(tagged) }; } };
})();
