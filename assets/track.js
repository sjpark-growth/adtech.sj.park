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
  var angle = pick(['for'], 'fl-for', 'a', 'default', 'default');  // ?for= coupang · naver · meta · growth · report · seo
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

  /* ---------- 지금 보는 곳 · 본 곳(깊이) · 머문 시간 ---------- */
  var cur = null, curIdx = -1, curN = 0, since = 0, seen = {}, nSeen = 0, seenK = '', secT = 0, held = false;
  var dwell = 0, visAt = D.visibilityState === 'visible' ? now() : 0, leaves = 0;
  /* (2026-12-13 · 포트폴리오 본판 8a787be 옮김) 지금 절에 머문 시간은 「그 절이 보이던 시간」만 — 탭을 숨긴 동안은 멈추고 돌아오면 이어 센다, 절이 바뀌면 0.
     예전엔 절에 들어간 뒤 지난 벽시계 시간이라 숨겨 둔 시간까지 들어갔다. 그래서 늘 psj_engaged_sec(페이지가 보이던 시간 누적) 이하다 */
  var secVis = 0, secAt = 0;
  var secSec = function () { return Math.round((secVis + (secAt ? now() - secAt : 0)) / 1000); };
  /* (2026-12-06 · 본판 aa78490(할일 T-54 ①) 옮김) 깊이 = 본 곳 수 ÷ 전체. 본 곳 = 들어간 곳(0.8초 전이라도) + 스크롤판에서 사람이 직접 굴려 지나간 절(judge).
     예전은 「가장 깊이 간 차례 + 1」 ÷ 전체라 메뉴로 「경력」에 가면 건너뛴 절까지 오르고 depth_reached 25 · 50 · 75 가 한꺼번에 찍혔다.
     위에서부터 차례로 내리면 예전 값과 같다 — 옮긴 날 전후 psj_depth · depth_reached · psj_seen 은 정의가 달라 이어 비교하지 않는다 */
  var depth = function () { return !curN ? 0 : Math.min(100, Math.round(nSeen / curN * 100)); };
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
  var see = function (id) { if (id && !seen[id]) { seen[id] = 1; nSeen++; } };
  function arm(via) {                                               // 0.8초 머물면 남긴다 — 빨리 지나친 곳(0.8초 안)은 GA4 이벤트 · Clarity 「본 곳」에 남기지 않는다
    var id = cur, idx = curIdx, n = curN;
    clearTimeout(secT); held = false;
    secT = setTimeout(function () {
      secT = 0;
      push({ event: 'psj_section', psj_section: id, psj_section_index: idx + 1, psj_section_total: n, psj_depth: depth(), psj_via: via || '', psj_view: view() });
      marksClarity(id);
    }, 800);
  }
  function enter(id, idx, n, via) {
    if (!id) return;
    if (id === cur) { if (held) arm(via); return; }                 // 옮겨 가다(navStart) 그 절에 그대로 도착 — 멈춰 둔 0.8초 판정을 다시 건다
    cur = id; curIdx = idx; curN = n; since = now();
    secVis = 0; secAt = D.visibilityState === 'visible' ? since : 0;
    // 깊이를 세는 판(보기 · 전체 수)이 바뀌면(스크롤 ↔ 장 넘김 · 창 크기로 장 수가 바뀜) 본 곳을 비우고 새로 센다 — 비운 뒤에 이 절을 넣는다
    var k = view() + ':' + n;
    if (k !== seenK) { seen = {}; nSeen = 0; seenK = k; }
    see(id);
    arm(via);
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
  function spot() {                                                 // [절 목록, 지금 차례]
    var m = marks(), line = innerHeight * 0.45, k = 0;
    for (var i = 0; i < m.length; i++) if (m[i][0].getBoundingClientRect().top <= line) k = i;
    // 페이지 끝에 닿으면 마지막 덩어리(짧은 마지막 절은 45% 줄까지 못 올라온다)
    if (innerHeight + scrollY >= D.documentElement.scrollHeight - 4) k = m.length - 1;
    return m[k] ? [m, k] : null;
  }
  var scrollT = 0, nav = 0, navFrom = -1, navSeq = 0, navMoved = 0, navQ = 0, navCap = 0, navY = null, navIn = '', navLoad = false;
  function judge() {                                                // 지금 자리 판정(스크롤판)
    var r = spot(); if (!r) return;
    var m = r[0], k = r[1], j = navFrom >= 0 ? navFrom : curIdx;
    navFrom = -1;
    // 사람이 직접 굴려 지나간 절은 본 것으로 — 250ms 사이에 건너뛴 절도(위아래 어느 쪽이든 · 같은 판일 때만).
    // 메뉴 · # 링크로 건너뛴 절은 여기 오지 않는다(아래 navStart — 도착한 절만)
    if (cur && j >= 0 && seenK === view() + ':' + m.length) for (var i = Math.min(j, k); i <= Math.max(j, k); i++) see(m[i][1]);
    enter(m[k][1], k, m.length, 'scroll');
  }
  function onScroll() {
    if (nav) { navMove(); return; }                                // 메뉴 · # 링크로 옮겨 가는 중 — 판정은 쉬고 멈춤만 본다
    if (scrollT || view() === 'deck') return;
    scrollT = setTimeout(function () { scrollT = 0; if (view() !== 'deck' && !nav) judge(); }, 250);
  }
  addEventListener('scroll', onScroll, { passive: true });
  /* (2026-12-06 · 본판 aa78490(할일 T-54 ①) 옮김) 메뉴 · 오른쪽 레일 · # 링크(바로 가기 칩 · 사례 링크 · 본문 바로가기) · 「맨 위로」로 옮겨 갈 때 —
     부드러운 스크롤(style.css html scroll-behavior · app.js goY)이 지나가는 절마다 enter 가 불려 ① 깊이가 건너뛴 절까지 오르고
     ② 긴 절을 0.8초 넘게 지나가면 본 것(psj_section · reach_*)으로 찍혔다.
     → 누른 순간부터 스크롤이 멈출 때까지 절 판정을 쉬고, 도착한 절 하나만 via 'nav'. 멈춤 = scrollend(되는 브라우저) 또는 마지막 scroll 뒤 0.2초 조용함 —
     둘 다 두 프레임 뒤 scroll 이 또 왔는지 한 번 더 본다(메인 스레드가 막혀 scroll 이 늦게 와도 중간에서 끝내지 않게).
     누른 뒤 0.3초 안에 scroll 이 없으면(이미 그 자리) 바로, 늦어도 3초. 그사이 사람이 직접 굴리면(휠 · 손가락으로 10px 넘게 끌기 · 스크롤 키) 바로 쉼을 끝내고
     평소대로 — 그 자리부터 지나간 절만 센다(다른 메뉴를 톡 누르는 손가락은 끊지 않음 — 그 누름이 새 이동). 뒤로 · 앞으로 가기(popstate)도 같은 이동.
     스크롤판만 — 장 넘김은 topics.js 가 장마다 tm:nav */
  function navStart() {
    if (view() === 'deck') return;
    if (scrollT) { clearTimeout(scrollT); scrollT = 0; if (!nav) judge(); }   // 누르기 직전에 굴린 것은 누른 자리로 먼저 판정
    nav = 1; navMoved = 0; navFrom = -1; navY = null; navSeq++; navIn = ''; navLoad = false;
    if (secT) { clearTimeout(secT); secT = 0; held = true; }       // 떠나는 절이 아직 0.8초 전이면 남기지 않는다(그 절에 그대로 도착하면 enter 가 다시 건다)
    navArm(300, 3000);
  }
  function navArm(q, cap) {                                         // 멈춤 보기 시작 — q 안에 scroll 이 없으면 끝(이미 그 자리), 늦어도 cap
    clearTimeout(navQ); navQ = setTimeout(navCheck, q);
    clearTimeout(navCap); navCap = setTimeout(navStop, cap);
  }
  function navMove() { navMoved = 1; navSeq++; clearTimeout(navQ); if (!navLoad) navQ = setTimeout(navCheck, 200); }
  function navCheck() {
    var s = navSeq;
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (nav && s === navSeq && !navLoad && !navYet()) navStop(); }); });
  }
  // # 주소로 들어올 때 — 맨 위 그대로인데 # 자리가 45% 줄 아래면 브라우저가 아직 그 자리로 굴리기 전이다(조용해도 끝내지 않고 굴러가기를 기다린다)
  function navYet() {
    if (!navIn || scrollY > 1) return false;
    var t = D.getElementById(navIn);
    return !!t && t.getBoundingClientRect().top > innerHeight * 0.45;
  }
  function navStop() {                                              // 멈춤 — 도착한 절 하나만(그 사이 절은 세지 않는다)
    if (!nav) return;
    // 탭이 숨김이면 끝내지 않는다 — 부드러운 스크롤이 숨김 동안 멈췄다가 돌아와서 이어진다(여기서 끝내면 이어지는 길을 judge 가 다 셌다).
    // 돌아오면 visibilitychange 가 멈춤 보기를 다시 건다(클릭으로 시작한 쉼도 같게)
    if (D.visibilityState === 'hidden') { clearTimeout(navCap); navCap = setTimeout(navStop, 1000); return; }
    nav = 0; navFrom = -1; navIn = ''; navLoad = false; clearTimeout(navQ); clearTimeout(navCap);
    var r = view() !== 'deck' && spot();
    if (r) enter(r[0][r[1]][1], r[1], r[0].length, 'nav');
  }
  function navBreak(e) {                                            // 사람이 직접 굴림 — 쉼을 끝내고 평소대로(이 자리부터 센다)
    if (!nav || !e.isTrusted) return;
    nav = 0; navY = null; navIn = ''; navLoad = false; clearTimeout(navQ); clearTimeout(navCap);
    var r = spot(); navFrom = r ? r[1] : -1;
    onScroll();
  }
  if ('onscrollend' in W) addEventListener('scrollend', function () { if (nav && navMoved) navCheck(); }, { passive: true });
  D.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"],.totop') : null;
    if (a && a.getAttribute('href') !== '#') navStart();
  }, true);
  addEventListener('popstate', navStart);
  addEventListener('wheel', navBreak, { passive: true, capture: true });
  addEventListener('touchstart', function (e) { navY = nav && e.touches[0] ? e.touches[0].clientY : null; }, { passive: true, capture: true });
  addEventListener('touchmove', function (e) { if (navY !== null && e.touches[0] && Math.abs(e.touches[0].clientY - navY) > 10) navBreak(e); }, { passive: true, capture: true });
  addEventListener('keydown', function (e) {
    var t = e.target || {}, tag = t.tagName || '';
    if (nav && /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/.test(e.key) && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) && !t.isContentEditable
      && !(e.key === ' ' && tag === 'BUTTON')) navBreak(e);
  }, true);
  /* # 주소로 바로 들어올 때(광고주에게 보낸 링크의 #work · #services 등, 장 넘김 꼴 #work-3 · #/work/3 은 mode-toggle.js 가 #work 로 바꾼 뒤 load 때 그 절로) —
     브라우저가 그 자리까지 부드럽게 굴러가는 길도 지나간 절로 세지 않게 처음부터 같은 쉼으로 시작한다.
     load 전에는 조용해도 끝내지 않는다(app.js 가 그리는 중 · 느린 망은 load 전에 이미 굴러가 있다 — 본판 헤드리스 느린 3G 실측). load 뒤 0.3초 안에 움직임이 없으면 바로,
     다만 맨 위 그대로인데 # 자리가 아래면 굴러가기를 기다린다(navYet — CPU 가 느리면 load 뒤 0.5 ~ 1.6초에야 시작한다, 본판 헤드리스 4배 감속 실측).
     늦어도 load 뒤 5초 — load 전에는 GTM 도 받지 않아 쉼이 길어도 잃는 전송이 없다.
     그사이 사람이 직접 굴리면(휠 · 끌기 · 스크롤 키) 위와 같이 바로 평소대로. 처음 열린 #(entry) 기록은 그대로 */
  if (location.hash.length > 1 && view() !== 'deck') {
    try { navIn = decodeURIComponent(location.hash.slice(1)); } catch (e) { navIn = location.hash.slice(1); }
    nav = 1; navMoved = 0; navFrom = -1; navSeq++;
    navLoad = D.readyState !== 'complete';
    if (!navLoad) navArm(300, 5000);
  }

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
    var t = now();                                               // 한 시각으로 — 두 시간이 반올림 경계에서 어긋나 절 시간 > 머문 시간이 되지 않게
    if (visAt) { dwell += t - visAt; visAt = 0; }
    // # 주소로 들어와 쉬는 중에 숨김 · 떠남 — 쉼은 그대로 두고(돌아와 이어지는 스크롤도 세지 않게) 지금 자리를 나간 곳으로만 남긴다.
    // 도착 판정(psj_section · Clarity 본 곳)은 하지 않는다(0.8초 규칙) — 깊이는 이 한 곳(1 ÷ 전체)
    if (nav && !cur && !navLoad) {
      var r = view() !== 'deck' && spot(); if (!r) return;
      var id = r[0][r[1]][1], n = r[0].length;
      leaves++;
      clarity('set', 'exit_section', id);
      push({ event: 'psj_leave', psj_section: id, psj_section_index: r[1] + 1, psj_section_total: n, psj_depth: Math.round(100 / n), psj_seen: 1,
        psj_engaged_sec: Math.round(dwell / 1000), psj_section_sec: 0, psj_leave_n: leaves, psj_via: leaveVia(t), psj_view: view() });
      return;
    }
    if (!cur) return;
    if (secAt) { secVis += t - secAt; secAt = 0; }             // 절 시간도 여기서 멈춤 — 돌아오면(visibilitychange) 이어 센다
    leaves++;
    // Clarity 「나간 곳」 — 숨길 때만 넣는다(Clarity 는 pagehide 때 마지막 묶음을 보내며 그때 태그도 싣는다). 탭을 오가면 값이 여럿 — 녹화 끝의 마지막 값이 진짜 나간 곳
    clarity('set', 'exit_section', cur);
    push({ event: 'psj_leave', psj_section: cur, psj_section_index: curIdx + 1, psj_section_total: curN, psj_depth: depth(), psj_seen: nSeen,
      psj_engaged_sec: Math.round(dwell / 1000), psj_section_sec: secSec(), psj_leave_n: leaves, psj_via: leaveVia(t), psj_view: view() });
  }
  // (2026-12-23 · 본판 fddaaf8 옮김) 새 탭으로 여는 링크(데모 새 창 등)를 누른 직후 숨은 것은 떠난 게 아니다 — psj_via=newtab 으로 나눈다(보통 나감은 빈 값을 분명히 실어 앞 이벤트의 nav 가 따라가지 않게)
  var newTabAt = 0, leaveVia = function (t) { return newTabAt && t - newTabAt < 1500 ? 'newtab' : ''; };
  D.addEventListener('visibilitychange', function () {
    if (D.visibilityState === 'hidden') { hidden(); newTabAt = 0; return; }
    if (!visAt) visAt = now();
    if (cur && !secAt) secAt = now();
    // 쉬는 중에 돌아옴 — 숨기 전에 걸어 둔 멈춤 확인(두 프레임)은 무르고(navSeq) 이어지는 스크롤을 처음부터 본다 · 멈추면 도착한 절 하나만
    if (nav && !navLoad) { navSeq++; navArm(300, 3000); }
  });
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
    if (el.tagName === 'A' && h && !/^#/.test(h) && (el.target === '_blank' || e.ctrlKey || e.metaKey)) newTabAt = now();
    // 사이트 안 새 탭(데모 새 창 등)으로 유입 표시 넘기기 — 보낼 때만 · (direct) 여도 덮어써 옛 값이 새 탭에 붙지 않게
    if (live && el.tagName === 'A' && el.target === '_blank' && el.host === location.host) store('localStorage', LAST, JSON.stringify({ s: src, a: angle, t: now() }));
    if (el.id === 'printBtn') return act('print_click', 'full');
    if (el.id === 'shortBtn') return act('print_click', 'short');
    if (el.id === 'demoNewTab' || (el.tagName === 'A' && el.target === '_blank' && (m = /([a-z]+)-demo\.html/.exec(h)))) return act('demo_newtab', (/([a-z]+)-demo\.html/.exec(h) || [])[1]);
    if ((m = /([a-z]+)-demo\.html/.exec(h))) return act('demo_open', m[1]);
    if (/^mailto:/i.test(h)) return act('email_click');           // 주소는 보내지 않는다
    if (/^tel:/i.test(h)) return act('phone_click');
    if (el.classList.contains('ask-copy')) return ui('ui', 'ask_copy');   // 문의 양식 복사 — 메일 주소 복사와 섞지 않는다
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
    var d = e.target; if (!d || !d.open || !d.classList || !d.classList.contains('faq') || d.hasAttribute('data-print-open')) return;   // 인쇄 때 자동으로 펼친 것은 안 셈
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
    if (view() === 'deck') deckNow('start');
    else if (navLoad) { navLoad = false; navArm(300, 5000); }        // # 주소로 들어와 쉬는 중 — 이제부터 멈춤을 본다(늦어도 5초)
    else if (!nav) onScroll();
    if (W.requestIdleCallback) requestIdleCallback(load, { timeout: 4000 }); else setTimeout(load, 1500);
  }
  if (D.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });

  // 시험 · 진단용(콘솔에서 PSJTrack.state())
  W.PSJTrack = { state: function () { return { live: live, gtm: gtm, optout: optout, page: page, view: view(), src: src, angle: angle, share: share, cur: cur, depth: depth(), seen: nSeen, nav: !!nav, entry: entry, clarity: Object.keys(tagged) }; } };
})();
