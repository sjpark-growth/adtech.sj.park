/* =========================================================================
   화면 렌더링 · 차트 · 인터랙션
   콘텐츠는 data.js, 시계열은 series.js, 모션 영상은 motion.js
   ========================================================================= */
(function () {
  'use strict';
  const R = window.RESUME, S = window.SERIES;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const mLabel = m => `${m.slice(2, 4)}.${+m.slice(5)}`;
  const nf = (v, d = 0) => v == null ? '–' : v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const tenureIdx = S.months.indexOf(S.tenureStart);
  const lastIdx = S.months.length - 1;
  const LAST = mLabel(S.months[lastIdx]);   // 차트 끝 달 라벨(「26.11」) — 기준 달이 바뀌어도 손으로 고치지 않게 (2026-11-21)
  const N = S.months.length;

  /* 휴대폰처럼 손가락으로 누르는 기기 — 전화 버튼 동작을 가른다 */
  const TOUCH = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try { const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl);   // 빈 칸을 먼저 두고 글자만 바꿔야 읽기 프로그램이 놓치지 않는다
  let toastT = 0, toastC = 0;
  function toast(msg) {
    clearTimeout(toastT); clearTimeout(toastC); toastEl.textContent = '';
    requestAnimationFrame(() => { toastEl.textContent = msg; toastEl.classList.add('on'); });
    toastT = setTimeout(() => { toastEl.classList.remove('on'); toastC = setTimeout(() => { toastEl.textContent = ''; }, 300); }, 2600);
  }
  function flashBtn(b) {
    const em = b.querySelector('.cta-act em'); if (!em) return;
    const old = em.dataset.old || em.textContent; em.dataset.old = old;
    b.classList.add('done'); em.textContent = '복사됨 ✓';
    setTimeout(() => { b.classList.remove('done'); em.textContent = old; }, 1800);
  }
  const ICON = {
    mail: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="3" width="13" height="10" rx="1.5"/><path d="m2 4 6 5 6-5"/></svg>',
    phone: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 1.8h2.2l1.1 3-1.5 1a8 8 0 0 0 4.9 4.9l1-1.5 3 1.1v2.2a1.5 1.5 0 0 1-1.6 1.5A12.5 12.5 0 0 1 2 3.4a1.5 1.5 0 0 1 1.5-1.6z"/></svg>',
    pin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 14.5s5-4.6 5-8.5a5 5 0 0 0-10 0c0 3.9 5 8.5 5 8.5z"/><circle cx="8" cy="6" r="1.8"/></svg>',
    copy: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="5" width="9" height="9" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg>',
    play: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="2.5" width="3" height="11" rx="1"/><rect x="9.5" y="2.5" width="3" height="11" rx="1"/></svg>',
    grid: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>',
    expand: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/></svg>',
    ext: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 2.5h4.5V7"/><path d="M13.5 2.5 7 9"/><path d="M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"/></svg>',
  };

  /* ------------------------------------------------------------ helpers */
  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v != null) e.setAttribute(k, v); }
    if (html != null) e.innerHTML = html;
    return e;
  }
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, str, cls, anchor, style) {
    const t = s('text', { x, y, class: cls, 'text-anchor': anchor || 'start', style }, parent);
    t.textContent = str;
    return t;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  function niceTicks(min, max, count) {
    const span = max - min; const step0 = span / count; const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag; const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step; const out = [];
    for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
    return out;
  }
  function onFirstView(node, fn, threshold = 0.25) {
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold });
    io.observe(node);
  }
  const pathD = pts => { let d = '', on = false; pts.forEach(p => { if (!p) { on = false; return; } d += (on ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); on = true; }); return d; };

  const roMap = new Map();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => {
    for (const e of es) { const f = roMap.get(e.target); if (!f) continue; const w = Math.round(e.contentRect.width); if (f.w !== w) { f.w = w; clearTimeout(f.t); f.t = setTimeout(f.fn, 60); } }
  }) : null;
  function observeWidth(node, fn) { if (!ro) return; roMap.set(node, { fn, w: Math.round(node.clientWidth), t: 0 }); ro.observe(node); }
  // 폭과 높이를 모두 본다 — 첫 화면 차트는 칸 높이에 맞춰 그리므로 창 높이만 바뀌어도 다시 그린다
  const ro2 = 'ResizeObserver' in window ? new ResizeObserver(es => {
    for (const e of es) { const f = roMap.get(e.target); if (!f) continue; const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height); if (f.w !== w || f.h !== h) { f.w = w; f.h = h; clearTimeout(f.t); f.t = setTimeout(f.fn, 60); } }
  }) : null;
  function observeSize(node, fn) { if (!ro2) return; roMap.set(node, { fn, w: Math.round(node.clientWidth), h: Math.round(node.clientHeight), t: 0 }); ro2.observe(node); }

  /* 개선 구간 강조선 — 입사 이후 구간이 오른쪽으로 갈수록 밝아지고(다크: 흰색) 굵어진다 */
  let gradSeq = 0;
  function progLine(parent, pts, from, color, w0, w1) {
    const idx = []; for (let i = from; i < pts.length; i++) if (pts[i]) idx.push(i);
    if (idx.length < 2) return null;
    const id = 'pg' + (++gradSeq);
    const lg = s('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: pts[idx[0]][0], x2: pts[idx[idx.length - 1]][0], y1: 0, y2: 0 }, s('defs', {}, parent));
    s('stop', { offset: 0, style: `stop-color:${color}` }, lg);
    s('stop', { offset: 0.55, style: `stop-color:${color}` }, lg);
    s('stop', { offset: 1, style: 'stop-color:var(--hi-end)' }, lg);
    const g = s('g', {}, parent);
    for (let k = 0; k < idx.length - 1; k++) {
      const a = pts[idx[k]], b = pts[idx[k + 1]], f = k / Math.max(1, idx.length - 2);
      s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'seg', 'data-k': k, style: `stroke:url(#${id});stroke-width:${(w0 + (w1 - w0) * f).toFixed(2)};stroke-linecap:round` }, g);
    }
    const last = pts[idx[idx.length - 1]];
    s('circle', { cx: last[0], cy: last[1], r: 5, class: 'pulse', style: 'fill:none;stroke:var(--hi-end);stroke-width:2' }, g);
    s('circle', { cx: last[0], cy: last[1], r: 5, class: 'enddot', style: 'fill:var(--hi-end);stroke:var(--surface);stroke-width:2' }, g);
    return g;
  }
  function animateSegs(svg, base) {
    $$('line.seg', svg).forEach(l => {
      const len = Math.hypot(l.x2.baseVal.value - l.x1.baseVal.value, l.y2.baseVal.value - l.y1.baseVal.value) + 1;
      l.animate?.([{ strokeDasharray: `${len}`, strokeDashoffset: `${len}` }, { strokeDasharray: `${len}`, strokeDashoffset: '0' }], { duration: 130, delay: base + (+l.dataset.k) * 85, easing: 'linear', fill: 'backwards' });
    });
    $$('circle.enddot, circle.pulse', svg).forEach(c => {
      const k = $$('line.seg', svg).length;
      c.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: base + k * 85, fill: 'backwards' });
      // (2026-11-26 본판 · 11-29 이 판) 끝점 물결은 한 번만 — 선이 끝점에 닿은 뒤에 퍼지게(움직임 없이 그리면 CSS .pulse 대로 .3초 뒤)
      if (c.classList.contains('pulse')) c.style.animationDelay = (base + k * 85 + 250) + 'ms';
    });
  }
  function growBars(svg, sel, base, step, originBottom = true) {
    $$(sel, svg).forEach((r, n) => {
      r.style.transformBox = 'fill-box'; r.style.transformOrigin = originBottom ? '50% 100%' : '0% 50%';
      r.animate?.([{ transform: originBottom ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], { duration: 560, delay: base + (+(r.dataset.k ?? n)) * step, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    });
  }

  /* ------------------------------------------------------------ tooltip */
  const tip = $('#tip');
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.classList.add('on');
    const r = tip.getBoundingClientRect(); const pad = 14;
    let left = x + pad, top = y + pad;
    if (left + r.width > innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > innerHeight - 8) top = y - r.height - pad;
    tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px';
  }
  const hideTip = () => tip.classList.remove('on');

  /* 숫자 굴리기: 시작값 → 목표값. 형식(부호·쉼표·소수점)은 목표 문자열을 따른다 */
  function rollNumbers(scope) {
    $$('[data-roll-to]', scope).forEach(node => {
      if (node.dataset.rolled) return; node.dataset.rolled = '1';
      const toStr = node.dataset.rollTo.trim();
      const neg = /^[−-]/.test(toStr);
      const to = parseFloat(toStr.replace(/[^0-9.]/g, ''));
      const from = parseFloat((node.dataset.rollFrom || '').replace(/[^0-9.]/g, ''));
      if (reduceMotion || !isFinite(to) || !isFinite(from) || from === to) return;
      const dec = (toStr.split('.')[1] || '').replace(/[^0-9]/g, '').length;
      const sign = toStr.startsWith('+'), comma = toStr.includes(',');
      const tail = node.querySelector('small'); const tailHTML = tail ? tail.outerHTML : '';
      const fmt = v => (sign ? '+' : neg ? '−' : '') + (comma ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec));
      const dur = 1200, t0 = performance.now();
      const tick = now => {
        const p = clamp((now - t0) / dur, 0, 1);
        node.innerHTML = fmt(from + (to - from) * ease(p)) + tailHTML;
        if (p < 1) requestAnimationFrame(tick); else { node.innerHTML = toStr + tailHTML; node.classList.add('pop'); setTimeout(() => node.classList.remove('pop'), 900); }
      };
      requestAnimationFrame(tick);
    });
  }

  /* ------------------------------------------------------------ 갈래(포지션)별 첫 화면
     ?for=coupang | naver | meta | growth | report | seo — 첫 화면 세 줄과 요약 네 줄의 차례만 바꾼다.
     값이 없거나 모르는 값이면 아무 일도 하지 않는다(기본 문구 그대로). */
  function applyAngle() {
    let key = '';
    try { key = (new URLSearchParams(location.search).get('for') || '').toLowerCase().trim(); } catch (e) {}
    const A = R.angles && R.angles[key];
    if (!A) return;
    document.documentElement.dataset.angle = key;
    if (A.kicker) R.profile.kicker = A.kicker;
    if (A.thesis) R.profile.thesis = A.thesis;
    if (A.lede) R.profile.lede = A.lede;
    if (A.points) R.profile.points = A.points;
    if (A.first && Array.isArray(R.profile.highlights)) {
      const hit = h => h[0].startsWith(A.first);   // 「쿠팡」 = 쿠팡 1P · 쿠팡 윙 둘 다
      R.profile.highlights = [...R.profile.highlights.filter(hit), ...R.profile.highlights.filter(h => !hit(h))];
    }
  }
  /* ------------------------------------------------------------ hero */
  function renderHero() {
    const P = R.profile;
    $('#h-role').textContent = P.role;
    $('#h-career').textContent = P.career;
    $('#h-name').innerHTML = `<span class="sr">${P.name}</span><span aria-hidden="true">${[...P.name].map((c, i) => `<span class="ch" style="--i:${i}">${c}</span>`).join('')}</span><span class="en">${P.nameEn}</span>`;
    $('#h-thesis').innerHTML = P.thesis;
    if (P.kicker) $('#h-kicker').textContent = P.kicker; else $('#h-kicker').remove();
    const ph = $('#h-photo');
    if (P.photo) { ph.src = P.photo; ph.addEventListener('error', () => ph.closest('.portrait').remove()); } else ph.closest('.portrait').remove();
    /* (2026-09-26) 연락처는 「누르면 무엇이 되는지」가 적힌 큰 버튼으로.
       메일 = 주소 복사(+ 메일 앱 링크는 아래 줄), 전화 = 휴대폰은 바로 연결 · PC 는 번호 복사 */
    const telHint = TOUCH ? '전화 · 누르면 바로 연결' : '전화 · 누르면 번호 복사 (휴대폰은 바로 연결)';
    const ctaHTML = `
      <button class="cta-btn is-mail" type="button" data-copy="${P.email}" data-toast="메일 주소를 복사했어요 — 받는 사람 칸에 붙여 넣어 주세요">
        <span class="cta-ic">${ICON.mail}</span>
        <span class="cta-l"><small>메일 · 누르면 주소 복사</small><b>${P.email.replace('@', '<wbr>@')}</b></span>
        <span class="cta-act">${ICON.copy}<em>복사</em></span>
      </button>
      <a class="cta-btn is-tel" href="tel:${P.phone.replace(/-/g, '')}" data-tel="${P.phone}">
        <span class="cta-ic">${ICON.phone}</span>
        <span class="cta-l"><small>${telHint}</small><b>${P.phone}</b></span>
        <span class="cta-act">${ICON.phone}<em>${TOUCH ? '전화' : '복사'}</em></span>
      </a>`;
    // .no-print — 종이(PDF)에서는 눌러도 동작하지 않는 화면 안내라 인쇄에서 뺀다(2026-11-05 요약 PDF 검토)
    const form = '[광고 운영 문의]\r\n' + (P.ask || []).map((x, i) => `${i + 1}. ${x}: `).join('\r\n') + '\r\n';   // 메일 본문 · 「문의 양식 복사」가 같이 쓴다
    const mailHref = `mailto:${P.email}?subject=${encodeURIComponent('[광고 운영 문의] 브랜드명')}&amp;body=${encodeURIComponent(form)}`;
    const noteHTML = `<p class="cta-note">${ICON.pin}<span>${P.location}</span><span class="no-print" aria-hidden="true">·</span><a class="no-print" href="${mailHref}">메일 앱으로 바로 쓰기 →</a></p>`;
    $('#heroContact').innerHTML = ctaHTML + noteHTML;
    $('#contact2').innerHTML = ctaHTML;   // 문의 섹션은 세 칸(메일 · 전화 · 안내)을 같은 크기로 — 위치 줄은 아래 따로
    const cn = $('#contactNote'); if (cn) cn.outerHTML = noteHTML.replace('class="cta-note"', 'class="cta-note" id="contactNote"');
    const ask = $('#askBox');
    if (ask && P.ask && P.ask.length) ask.innerHTML = `<b>이것만 적어 보내 주시면 첫 답이 빨라집니다</b><ol>${P.ask.map(x => `<li>${x}</li>`).join('')}</ol><button class="ask-copy no-print" type="button" data-copy="${form}" data-toast="문의 양식을 복사했어요 — 메일에 붙여 넣고 빈칸만 채워 주세요">${ICON.copy}<span>문의 양식 복사</span></button><span>메일 · 전화 모두 편하신 쪽으로 — 보통 하루 안에 답드립니다.</span>`;
    $('#heroSum').innerHTML = (P.highlights || []).map(h => `<li><b class="hs-k">${h[0]}</b><span>${h[1]}</span></li>`).join('');
    $('#contact-lede').innerHTML = `${P.role} · ${P.career}. <b>메일이 가장 빠릅니다</b><span class="no-print"> — 아래 버튼을 누르면 주소가 복사됩니다</span>.`;
    /* PDF 맨 끝 안내 — 종이에 빠진 것(영상 · 데모)을 볼 웹 주소. og:url 에서 가져와 주소가 바뀌어도 한 곳(index.html <head>)만 고치면 된다 */
    const pu = $('.printnote .pn-url'), og = $('meta[property="og:url"]');
    if (pu && og) pu.textContent = og.content.replace(/^https?:\/\//, '').replace(/\/$/, '');
    // 요약 띠
    $('#h-lede').innerHTML = P.lede;
    // 한 줄 요약 아래 포인트 — [항목, 전 → 후 · 기준]
    $('#h-pts').innerHTML = (P.points || []).map(([k, v]) => `<li><b class="sp-k">${k}</b><span>${v}</span></li>`).join('');
    $('#h-now').innerHTML = P.now.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    /* 핵심 성과 — 바로 위 차트 칸에 큰 숫자로 이미 나온 지표(board)는 빼고, 앞에서부터 네 칸 */
    const onBoard = new Set(R.board.filter(b => !b.off).map(b => b.id));
    $('#kpis').innerHTML = R.kpis.filter(k => !k.board || !onBoard.has(k.board)).slice(0, 4).map(k => `
      <li class="kpi">
        <span class="k">${k.e ? `<span class="emo" aria-hidden="true">${k.e}</span>` : ''}${k.k}</span>
        <span class="v"><span class="shine" data-roll-from="${k.from}" data-roll-to="${k.v}">${k.v}</span><small>${k.u}</small></span>
        <span class="d">${k.d}</span>
        ${R.config.showAbsolute && k.abs ? `<span class="abs">${k.abs}</span>` : ''}
        <span class="s">${k.s}</span>
      </li>`).join('');
    $('#moreWins').innerHTML = (R.moreWins || []).map(w => `<li>${w}</li>`).join('');
  }

  /* ------------------------------------------------------------ 첫 화면 성과 리포트 (대시보드 1칸 + 차트 3칸)
     넓은 화면에서는 칸 높이가 창 높이에 맞춰 정해지고, 차트는 그 칸의 남은 높이를 채운다(boardH).
     좁은 화면에서는 110px, 인쇄에서는 74px 높이로 그린다. */
  function renderBoard() {
    const host = $('#mboard');
    const feat = R.projects.find(x => x.featured) || {};
    R.board.filter(b => !b.off).forEach((b, i) => {
      const a = el('article', { class: 'mp' + (b.poster ? ' mp-dash' : ''), 'data-id': b.id, style: `--d:${i}` });
      const head = `<header><div>${b.group ? `<span class="mp-group ${b.poster && !feat.demoOff ? 'g-live' : b.poster || b.tone === 'eff' ? 'g-body' : 'g-roas'}">${b.poster && !feat.demoOff ? '<i aria-hidden="true"></i>' : ''}${b.group}</span>` : ''}<h3>${b.title}</h3></div><span class="mp-tag">${b.tag}</span></header>`;
      if (b.poster && feat.demoOff) {
        // 데모를 내려 둔 동안(data.js demoOff) — 누르는 단추 없이 그림만
        a.innerHTML = `${head}
          <p class="mp-sub">${b.sub}</p>
          <div class="mp-shot is-off"><img src="${b.poster}" alt="퍼포먼스 데이터 대시보드 첫 화면" width="640" height="360" decoding="async"><span class="mp-badge">숫자는 모두 임의 값</span></div>
          <p class="mp-span">${b.span || ''}<a href="#dash">설명 보기 ↓</a></p>`;
        host.appendChild(a);
        return;
      }
      if (b.poster) {
        // 대시보드 칸 — 가벼운 썸네일만 먼저 보이고, 누르면 실제 데모를 크게 연다
        a.innerHTML = `${head}
          <p class="mp-sub">${b.sub}</p>
          <button class="mp-shot" type="button" aria-label="숫자는 모두 임의 값 클릭해서 직접 조작 — 퍼포먼스 데이터 대시보드 데모 크게 열기">
            <img src="${b.poster}" alt="" width="640" height="360" decoding="async">
            <span class="mp-badge">숫자는 모두 임의 값</span>
            <span class="mp-open">${ICON.expand}클릭해서 직접 조작</span>
          </button>
          <p class="mp-span">${b.span || ''}<a href="#dash">영상으로 보기 ↓</a></p>`;
        host.appendChild(a);
        $('.mp-shot', a).addEventListener('click', () => openDemo(feat.demo || 'dashboard-demo.html?video&explore'));
        return;
      }
      a.innerHTML = `${head}
        <div class="mp-big">${b.from ? `<span class="from">${b.from}${b.unit}</span><span class="ar" aria-hidden="true">→</span>` : ''}<span class="to shine" data-roll-from="${b.from || '0'}" data-roll-to="${b.to}">${b.to}<small>${b.unit}</small></span></div>
        <p class="mp-sub">${b.sub}</p>
        <div class="mp-chart"></div>
        <p class="mp-span">${b.span}</p>`;
      host.appendChild(a);
      const box = a.querySelector('.mp-chart');
      // kind = 차트 모양(line · pair · bars …). 없으면 id 를 그대로 쓴다(예전 칸 호환)
      const kind = b.kind || b.id;
      const draw = anim => { const svg = BOARD[kind](box, b); if (anim && !reduceMotion) animateBoard(svg, kind); };
      draw(false);
      observeSize(box, () => draw(false));
      a._draw = draw;
      a.addEventListener('mouseenter', () => { if (!a._busy) { a._busy = true; draw(true); setTimeout(() => a._busy = false, 1600); } });
    });
    // 처음 한 번 + 보이는 동안 12초마다 다시 그린다
    const all = $$('.mp', host), cards = all.filter(c => c._draw);
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => cards.forEach(c => c._draw(false)), 120); });
    onPrint(() => cards.forEach(c => c._draw(false)));
    addEventListener('load', () => setTimeout(() => cards.forEach(c => c._draw(false)), 60)); // 창 높이가 확정된 뒤 한 번 더
    /* (2026-09-26) 휴대폰에서는 네 칸을 옆으로 넘겨 본다(style.css) — 몇 번째 칸인지 점으로 알린다 */
    const dots = el('div', { class: 'mb-dots', 'aria-hidden': 'true' });
    dots.innerHTML = all.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('');
    host.after(dots);
    let dt = 0;
    host.addEventListener('scroll', () => { cancelAnimationFrame(dt); dt = requestAnimationFrame(() => {
      const w = all[0].getBoundingClientRect().width || 1, k = Math.round(host.scrollLeft / (w + 10));
      $$('i', dots).forEach((d, i) => d.classList.toggle('on', i === Math.min(all.length - 1, k)));
    }); }, { passive: true });
    // 처음 한 번 그리며 움직이고, 그 뒤로는 마우스를 올릴 때만 다시.
    // (예전엔 보이는 동안 12초마다 다시 그렸다)
    setTimeout(() => { cards.forEach((c, i) => setTimeout(() => c._draw(true), i * 180)); rollNumbers(host); }, reduceMotion ? 0 : 500);
  }
  function animateBoard(svg, id) {
    if (id === 'mix') { growBars(svg, 'rect.gcol', 0, 45); $$('path.mixline', svg).forEach(p => { const len = p.getTotalLength(); p.animate?.([{ strokeDasharray: `${len}`, strokeDashoffset: `${len}` }, { strokeDasharray: `${len}`, strokeDashoffset: '0' }], { duration: 900, delay: 950, easing: 'cubic-bezier(.4,.1,.2,1)', fill: 'backwards' }); }); }
    if (id === 'brand') growBars(svg, 'rect.gb', 0, 45);
    if (id === 'roas') { animateSegs(svg, 150); $$('path.ar', svg).forEach(p => p.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 300, fill: 'backwards' })); }
    if (id === 'multi') growBars(svg, 'rect.gm', 0, 160, false);
    if (id === 'line') { animateSegs(svg, 150); $$('path.ar', svg).forEach(p => p.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 300, fill: 'backwards' })); }
    if (id === 'pair') growBars(svg, 'rect.gp', 0, 220, false);
    if (id === 'bars') growBars(svg, 'rect.gb', 0, 40);
  }
  const ymTitle = i => `${S.months[i].replace('-', '년 ')}월${i === lastIdx && S.partialLast ? ' (1~9일)' : ''}${i < tenureIdx ? ' · 운영 전' : ''}`;
  // 첫 화면 차트 호버 — 해당 달만 또렷하고 살짝 커지며, 값 라벨과 전분기·전년 동월 점선이 뜬다
  // val = { get(i) → 숫자, y(i) → 차트 위 y, fmt(v) → 표시 문자열, dot: 선 차트면 점 표시 }
  function boardHover(svg, W, H, x0, step, sel, html, val) {
    const Xc = i => x0 + (i + .5) * step;
    const hit = s('rect', { x: x0, y: 0, width: step * N, height: H, style: 'fill:transparent;cursor:crosshair' }, svg);
    const cross = s('line', { x1: 0, x2: 0, y1: 0, y2: H - 16, style: 'stroke:var(--ink-3);stroke-width:1;opacity:0;pointer-events:none' }, svg);
    const refs = [['전분기', 3], ['전년 동월', 12]].map(([lb, off]) => [
      s('line', { x1: 0, x2: 0, y1: 8, y2: H - 16, style: 'stroke:var(--ink-3);stroke-width:1;stroke-dasharray:2 3;opacity:0;pointer-events:none' }, svg),
      txt(svg, 0, 7, lb, 'tick', 'middle', 'opacity:0;font-size:9.5px;pointer-events:none'), off]);
    const dot = val && val.dot ? s('circle', { cx: 0, cy: 0, r: 0, style: 'fill:var(--hi-end);stroke:var(--surface);stroke-width:2;pointer-events:none;transition:r .2s' }, svg) : null;
    const vlab = val ? txt(svg, 0, 0, '', 'dlab', 'middle', 'opacity:0;font-size:12px;pointer-events:none') : null;
    hit.addEventListener('pointermove', ev => {
      const r = svg.getBoundingClientRect(); const i = clamp(Math.floor(((ev.clientX - r.left) / r.width * W - x0) / step), 0, N - 1);
      const cx = Xc(i); cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.style.opacity = '.45';
      if (sel) $$(sel, svg).forEach(e => { const on = +e.dataset.i === i; e.style.filter = on ? '' : 'opacity(.35)'; e.style.transform = on ? (e.classList.contains('gcol') ? 'scaleX(1.4)' : 'scale(1.35, 1.06)') : ''; });
      refs.forEach(([ln, lb, off]) => { const j = i - off, show = j >= 0 && (!val || val.get(j) != null); ln.style.opacity = show ? '.7' : '0'; lb.style.opacity = show ? '1' : '0'; if (show) { ln.setAttribute('x1', Xc(j)); ln.setAttribute('x2', Xc(j)); lb.setAttribute('x', Xc(j)); } });
      let cmp = '';
      if (val) {
        const v = val.get(i), y = val.y(i);
        vlab.textContent = val.fmt(v); vlab.setAttribute('x', clamp(cx, 22, W - 22)); vlab.setAttribute('y', Math.max(12, y - 8)); vlab.style.opacity = '1';
        if (dot) { dot.setAttribute('cx', cx); dot.setAttribute('cy', y); dot.setAttribute('r', 5.5); }
        cmp = [['전분기', 3], ['전년 동월', 12]].filter(([, o]) => i - o >= 0 && val.get(i - o) != null).map(([lb, o]) => `${lb}(${mLabel(S.months[i - o])}) ${val.fmt(val.get(i - o))}`).join(' · ');
      }
      showTip(html(i) + (cmp ? `<div class="f" style="margin-top:4px">${cmp}</div>` : ''), ev.clientX, ev.clientY);
    });
    hit.addEventListener('pointerleave', () => {
      cross.style.opacity = '0'; refs.forEach(([ln, lb]) => { ln.style.opacity = '0'; lb.style.opacity = '0'; });
      if (sel) $$(sel, svg).forEach(e => { e.style.filter = ''; e.style.transform = ''; });
      if (vlab) vlab.style.opacity = '0'; if (dot) dot.setAttribute('r', 0);
      hideTip();
    });
  }
  // 첫 화면이 한 화면에 들어오도록 — 넓은 화면(2열 배치)에서는 차트 칸(.mp-chart)의 남은 높이를 그대로 쓴다.
  // 좁은 화면에서는 칸 높이가 차트에서 정해지므로 고정 110px
  const FILL = window.matchMedia('(min-width: 1101px)');
  let PRINTING = false;   // 인쇄할 때는 차트를 낮게 다시 그려 1쪽(표지)에 리포트 네 칸까지 들어가게 한다
  /* (2026-11-05) PDF 는 뽑는 기기의 화면 폭과 상관없이 같은 모양으로 — 인쇄하는 동안에는 차트를 화면 칸 폭이 아니라
     A4 인쇄 칸 폭(190mm = 718px 에서 헤드리스 실측)으로 그린다. 예전에는 화면 폭으로 그린 그림을 종이 폭에 맞춰 늘이고 줄여서,
     1920px 모니터에서 뽑으면 차트가 납작하고 글자가 깨알, 휴대폰에서 뽑으면 성과 차트가 반 쪽을 차지하고 축 글자가 두 배였다.
     인쇄 CSS 로 칸 폭이 바뀌면 다시 잰다(인쇄 미디어 · 폭 718px 에서 .mp-chart · #perfChart · #gantt 의 clientWidth). */
  const PRINT_W = { board: 303, perf: 641, gantt: 669 }, PRINT_H = { perf: 250 };
  const boxW = (box, min, def) => PRINTING ? PRINT_W.board : Math.max(min, box.clientWidth || def);
  const onPrint = fn => {   // 인쇄 창이 열릴 때 · 닫힐 때 다시 그린다(Ctrl+P 도 같다)
    addEventListener('beforeprint', () => { PRINTING = true; fn(); });
    addEventListener('afterprint', () => { PRINTING = false; fn(); setTimeout(() => { if (!PRINTING) fn(); }, 200); });   // 장 넘김은 인쇄 뒤 장을 되돌리고 나서야 칸 크기가 나온다 — 한 번 더
  };
  const boardH = box => {
    if (PRINTING) return 74;
    if (!FILL.matches || !box) return 110;
    const h = Math.round(box.clientHeight);
    return h > 40 ? Math.min(260, h) : 110;
  };
  const BOARD = {
    /* (2026-09-26) 매체 한 칸 = 그 매체의 개선 하나.
       line — 월별 ROAS 선(series.js 의 roas[b.series]). 운영 전 평균 점선 + b.mark 기간 평균 구간선
       pair — 개선 전 · 후 막대 두 줄(b.rows = [[이름, 전 라벨, 전 값, 후 라벨, 후 값, 단위]])
       bars — 월별 막대(b.values, 기준 = b.base 선). 마지막 b.hot 개 달을 채널 색으로 */
    line(box, b) {
      const key = b.series, vals = S.roas[key], col = b.color || 'var(--accent)';
      const before = S.periods.B.roas[key], mk = S.periods[b.mark || 'H1'], markV = mk.roas[key];
      const W = boxW(box, 240, 360), H = boardH(box), m = { l: 2, r: 8, t: 10, b: 16 };
      const lo = Math.min(...vals, before) * 0.9, hi = Math.max(...vals, markV) * 1.04;
      const step = (W - m.l - m.r) / N, X = i => m.l + (i + .5) * step, Y = v => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${b.title} 월별 ROAS` });
      s('rect', { x: 0, y: 0, width: m.l + step * tenureIdx, height: H - m.b, style: 'fill:var(--band-b)' }, svg);
      const ry = Y(before); s('line', { x1: 0, x2: W, y1: ry, y2: ry, style: 'stroke:var(--before);stroke-dasharray:3 3' }, svg);
      txt(svg, W - 4, ry + 13, `운영 전 평균 ${nf(before, 0)}%`, 'tick', 'end');
      const pts = vals.map((v, i) => [X(i), Y(v)]);
      s('path', { d: pathD(pts.slice(tenureIdx)) + ` L ${X(lastIdx)} ${H - m.b} L ${X(tenureIdx)} ${H - m.b} Z`, class: 'ar', style: `fill:${col};opacity:.12` }, svg);
      s('path', { d: pathD(pts.slice(0, tenureIdx + 1)), style: 'fill:none;stroke:var(--before);stroke-width:2;stroke-linejoin:round' }, svg);
      progLine(svg, pts, tenureIdx, col, 2, 4.6);
      const [a0, a1] = mk.span.split('–').map(t => S.months.indexOf('20' + t.trim().replace('.', '-').replace(/-(\d)$/, '-0$1')));
      const hy = Y(markV);
      if (a0 >= 0 && a1 >= 0) {
        s('line', { x1: X(a0) - step / 2, x2: X(a1) + step / 2, y1: hy, y2: hy, style: 'stroke:var(--good);stroke-width:2.2;stroke-dasharray:4 3' }, svg);
        // 라벨은 운영 전 구간(왼쪽 음영) 안에 들어가게 짧게 — 운영 시작선과 겹치지 않도록
        txt(svg, 4, hy - 5, `${mk.name.replace('년 ', ' ')} ${nf(markV, 0)}%`, 'tick strong', 'start', 'fill:var(--good);font-size:10px');
      }
      const tx = m.l + step * tenureIdx; s('line', { x1: tx, x2: tx, y1: 0, y2: H - m.b, style: `stroke:${col};stroke-width:1.5` }, svg);
      txt(svg, 0, H - 3, '25.1', 'tick'); txt(svg, tx, H - 3, '운영', 'tick strong', 'middle', 'fill:var(--accent-ink)'); txt(svg, W, H - 3, LAST, 'tick', 'end');
      boardHover(svg, W, H, m.l, step, null, i => `<div class="t">${ymTitle(i)}</div><div class="r"><span>${b.title} ROAS</span><b>${nf(vals[i], 0)}%</b></div><div class="f">운영 전 평균 ${nf(before, 0)}% 대비 ${vals[i] >= before ? '+' : ''}${nf(vals[i] - before, 0)}%p</div>`, { get: i => vals[i], y: i => Y(vals[i]), fmt: v => `${nf(v, 0)}%`, dot: true });
      box.replaceChildren(svg); return svg;
    },
    pair(box, b) {
      const rows = b.rows, col = b.color || 'var(--accent)';
      const W = boxW(box, 240, 360), H = boardH(box), rowH = (H - 6) / rows.length;
      const lw = 66, vw = 58, bwMax = Math.max(60, W - lw - vw - 6);   // lw — 「월 전환매출」 이름이 막대에 겹치지 않는 폭
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${b.title} 개선 전후` });
      rows.forEach(([name, la, a, lb, v, unit, dec = 0], k) => {
        const y0 = 3 + k * rowH, bh = Math.max(9, Math.min(16, rowH / 2 - 7)), max = Math.max(a, v) * 1.02;
        txt(svg, 0, y0 + bh + 2.5, name, 'plabel', 'start', 'font-size:11px;dominant-baseline:central');
        // 개선 전 — 회색, 개선 후 — 채널 색 (두 줄)
        [[la, a, 'var(--before)', .75, 0], [lb, v, col, 1, 1]].forEach(([lab, val, fill, op, j]) => {
          const y = y0 + j * (bh + 5), w = Math.max(3, bwMax * val / max);
          s('rect', { x: lw, y, width: bwMax, height: bh, rx: 3, style: 'fill:var(--sunk)' }, svg);
          s('rect', { x: lw, y, width: w, height: bh, rx: 3, class: 'gp', style: `fill:${fill};opacity:${op}` }, svg);
          // 막대 안 기간 라벨 — 가로는 왼쪽에 붙이고, 세로만 막대 높이의 가운데
          txt(svg, lw + 6, y + bh / 2, lab, 'tick', 'start', `font-size:9.5px;fill:${j ? '#0a1019' : 'var(--ink)'};font-weight:700;dominant-baseline:central`);
          txt(svg, W, y + bh / 2, `${nf(val, dec)}${unit}`, 'dlab', 'end', `font-size:${j ? 12.5 : 11}px;dominant-baseline:central;${j ? '' : 'fill:var(--ink-3)'}`);
        });
      });
      box.replaceChildren(svg); return svg;
    },
    bars(box, b) {
      const vals = b.values, col = b.color || 'var(--accent)', hot = b.hot || 4, base = b.base || 100;
      const W = boxW(box, 240, 360), H = boardH(box), m = { l: 0, r: 0, t: 12, b: 16 };
      const n = vals.length, step = W / n, hi = Math.max(...vals) * 1.08, Y = v => m.t + (1 - v / hi) * (H - m.t - m.b);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${b.title} 월별` });
      const ry = Y(base); s('line', { x1: 0, x2: W, y1: ry, y2: ry, style: 'stroke:var(--before);stroke-dasharray:3 3' }, svg);
      txt(svg, 2, m.t - 2, `점선 = ${b.baseLabel || '기준 100'}`, 'tick', 'start');
      vals.forEach((v, i) => {
        const on = i >= n - hot, yy = Y(v);
        s('rect', { x: i * step + 1.5, y: yy, width: Math.max(2, step - 3), height: (H - m.b) - yy, rx: 2, class: 'gb', 'data-i': i, style: on ? `fill:${col}` : 'fill:var(--before);opacity:.55' }, svg);
      });
      if (b.endLabel) txt(svg, W - 1, Y(Math.max(...vals.slice(-hot))) - 5, b.endLabel, 'dlab', 'end', 'font-size:12px');
      $$('rect.gb', svg).forEach(r => { const i = +r.dataset.i; r.addEventListener('pointermove', ev => showTip(`<div class="t">${(b.labels || [])[i] || ''}</div><div class="r"><span>${b.title}</span><b>${nf(vals[i], 2)}${b.unit || ''}</b></div>`, ev.clientX, ev.clientY)); r.addEventListener('pointerleave', hideTip); });
      (b.ticks || []).forEach(([i, t, anchor]) => txt(svg, i * step + step / 2, H - 3, t, 'tick', anchor || 'middle'));
      box.replaceChildren(svg); return svg;
    },
    mix(box) {
      const W = boxW(box, 240, 360), H = boardH(box), m = { l: 0, r: 0, t: 4, b: 16 };
      const step = (W - m.l - m.r) / N, bw = Math.max(3, step - 3);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '매체별 광고비 비중 월별' });
      const Y = p => m.t + (1 - p / 100) * (H - m.t - m.b);
      // 1P·윙·네이버는 원래 색, 소액만 연하게 — 1P 비중 추이는 잉크색 선으로 따로 보여 준다
      const keys = [['cp1', 'var(--c-1p)', 1], ['cp3', 'var(--c-3p)', 1], ['naver', 'var(--c-nv)', 1], ['small4', 'var(--c-sm)', .3]];
      S.months.forEach((mo, i) => {
        const g = s('g', { opacity: i < tenureIdx ? .4 : 1 }, svg);
        let acc = 0;
        keys.forEach(([k, col, op]) => { const v = S.mix[k][i] || 0; const y0 = Y(acc), y1 = Y(acc + v); acc += v; s('rect', { x: m.l + i * step + 1.5, y: y1 + 1, width: bw, height: Math.max(0, y0 - y1 - 2), rx: 1.5, class: 'gcol', 'data-k': i, 'data-i': i, style: `fill:${col};fill-opacity:${op}` }, g); });
      });
      // 1P 비중 선 (1P 는 맨 아래 칸이라 그 윗변이 곧 비중) — 운영 첫 달 → 지금
      const p1 = S.months.map((mo, i) => i < tenureIdx ? null : [m.l + (i + .5) * step, Y(S.mix.cp1[i])]);
      s('path', { d: pathD(p1), class: 'mixline', style: 'fill:none;stroke:var(--surface);stroke-width:5;stroke-linejoin:round;stroke-linecap:round;opacity:.9' }, svg);
      s('path', { d: pathD(p1), class: 'mixline', style: 'fill:none;stroke:var(--ink);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round' }, svg);
      const a1 = p1[tenureIdx], z1 = p1[lastIdx];
      s('circle', { cx: a1[0], cy: a1[1], r: 3.5, style: 'fill:var(--surface);stroke:var(--ink);stroke-width:2' }, svg);
      s('circle', { cx: z1[0], cy: z1[1], r: 4, style: 'fill:var(--ink);stroke:var(--surface);stroke-width:2' }, svg);
      txt(svg, a1[0] + 5, a1[1] - 5, `1P ${nf(S.mix.cp1[tenureIdx], 1)}%`, 'dlab', 'start', 'font-size:11px');
      txt(svg, z1[0] - 3, Math.max(z1[1], p1[lastIdx - 1][1]) + 14, `${nf(S.mix.cp1[lastIdx], 1)}%`, 'dlab', 'end', 'font-size:11px');
      // 최신 달 윙·네이버 비중 — 각 칸의 가운데 높이, 마지막 막대 바로 왼쪽
      const lx = m.l + lastIdx * step - 1;
      [['윙', 'cp3', S.mix.cp1[lastIdx]], ['네이버', 'naver', S.mix.cp1[lastIdx] + S.mix.cp3[lastIdx]]].forEach(([n, k, base]) => {
        const v = S.mix[k][lastIdx]; txt(svg, lx, Y(base + v / 2) + 4, `${n} ${nf(v, 1)}%`, 'dlab', 'end', 'font-size:11px');
      });
      const tx = m.l + step * tenureIdx; s('line', { x1: tx, x2: tx, y1: 0, y2: H - m.b, style: 'stroke:var(--accent);stroke-width:1.5' }, svg);
      txt(svg, 0, H - 3, '25.1', 'tick'); txt(svg, tx, H - 3, '운영', 'tick strong', 'middle', 'fill:var(--accent-ink)'); txt(svg, W, H - 3, LAST, 'tick', 'end');
      boardHover(svg, W, H, m.l, step, 'rect[data-i]', i => `<div class="t">${ymTitle(i)}</div>${[['쿠팡 1P', 'cp1', '--c-1p'], ['쿠팡 윙', 'cp3', '--c-3p'], ['네이버', 'naver', '--c-nv'], ['소액 4채널', 'small4', '--c-sm']].map(([n, k, c]) => `<div class="r"><span><i style="background:var(${c})"></i>${n}</span><b>${nf(S.mix[k][i], 1)}%</b></div>`).join('')}`, { get: i => S.mix.cp1[i], y: i => Y(S.mix.cp1[i]), fmt: v => `1P ${nf(v, 1)}%` });
      box.replaceChildren(svg);
      if (!box.nextElementSibling.classList.contains('mp-key')) box.insertAdjacentHTML('afterend', `<div class="mp-key">${[['쿠팡 1P', '--c-1p'], ['윙', '--c-3p'], ['네이버', '--c-nv'], ['소액', '--c-sm']].map(([n, c]) => `<span><i style="background:var(${c})"></i>${n}</span>`).join('')}</div>`);
      return svg;
    },
    brand(box) {
      const W = boxW(box, 240, 360), H = boardH(box), m = { l: 0, r: 0, t: 8, b: 16 };
      const step = W / N, Y = v => m.t + (1 - v / 50) * (H - m.t - m.b);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '브랜드 키워드 의존도 월별' });
      s('rect', { x: 0, y: 0, width: step * tenureIdx, height: H - m.b, style: 'fill:var(--band-b)' }, svg);
      const ry = Y(38.0); s('line', { x1: 0, x2: W, y1: ry, y2: ry, style: 'stroke:var(--before);stroke-dasharray:3 3' }, svg);
      txt(svg, W - 4, ry - 4, '운영 전 평균 38.0%', 'tick', 'end');
      S.brand.total.forEach((v, i) => {
        const x = i * step + 1.5, bw = Math.max(2, step - 3), yy = Y(v), after = i >= tenureIdx, f = after ? (i - tenureIdx) / (N - 1 - tenureIdx) : 0;
        s('rect', { x, y: yy, width: bw, height: (H - m.b) - yy, rx: 2, class: after ? 'gb' : 'gb0', 'data-k': i - tenureIdx, 'data-i': i, style: after ? `fill:var(--accent);opacity:${(.45 + .55 * f).toFixed(2)}` : 'fill:var(--before);opacity:.55' }, svg);
      });
      const tx = step * tenureIdx; s('line', { x1: tx, x2: tx, y1: 0, y2: H - m.b, style: 'stroke:var(--accent);stroke-width:1.5' }, svg);
      // 가장 최근 값은 마우스를 올리지 않아도 보이게
      const lv = S.brand.total[lastIdx];
      txt(svg, W - 1, Y(lv) - 6, `${nf(lv, 1)}%`, 'dlab', 'end', 'font-size:12.5px;fill:var(--accent-ink)');
      txt(svg, 0, H - 3, '25.1', 'tick'); txt(svg, tx, H - 3, '운영', 'tick strong', 'middle', 'fill:var(--accent-ink)'); txt(svg, W, H - 3, LAST, 'tick', 'end');
      boardHover(svg, W, H, 0, step, 'rect[data-i]', i => `<div class="t">${ymTitle(i)}</div><div class="r"><span>브랜드 키워드 의존도</span><b>${nf(S.brand.total[i], 1)}%</b></div><div class="f">운영 전 평균 38.0%</div>`, { get: i => S.brand.total[i], y: i => Y(S.brand.total[i]), fmt: v => `${nf(v, 1)}%` });
      box.replaceChildren(svg); return svg;
    },
    roas(box) {
      const W = boxW(box, 240, 360), H = boardH(box), m = { l: 2, r: 8, t: 10, b: 16 };
      const step = (W - m.l - m.r) / N, X = i => m.l + (i + .5) * step, Y = v => m.t + (1 - (v - 700) / 1000) * (H - m.t - m.b);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '통합 ROAS 월별' });
      s('rect', { x: 0, y: 0, width: m.l + step * tenureIdx, height: H - m.b, style: 'fill:var(--band-b)' }, svg);
      const ry = Y(962); s('line', { x1: 0, x2: W, y1: ry, y2: ry, style: 'stroke:var(--before);stroke-dasharray:3 3' }, svg);
      txt(svg, W - 4, ry + 13, '운영 전 평균 962%', 'tick', 'end');
      const pts = S.roas.total.map((v, i) => [X(i), Y(v)]);
      s('path', { d: pathD(pts.slice(tenureIdx)) + ` L ${X(lastIdx)} ${H - m.b} L ${X(tenureIdx)} ${H - m.b} Z`, class: 'ar', style: 'fill:var(--accent);opacity:.1' }, svg);
      s('path', { d: pathD(pts.slice(0, tenureIdx + 1)), style: 'fill:none;stroke:var(--before);stroke-width:2;stroke-linejoin:round' }, svg);
      progLine(svg, pts, tenureIdx, 'var(--accent)', 2, 4.6);
      // 큰 숫자(26 상반기 평균)가 차트의 어디인지 — 구간선 + 끝 점 라벨
      const h0 = S.months.indexOf('2026-01'), h1 = S.months.indexOf('2026-06'), hy = Y(S.periods.H1.roas.total);
      // 라벨은 선과 겹치지 않는 왼쪽 빈 공간(운영 전 구간 위쪽)에 두고 점선으로 구간까지 잇는다
      s('line', { x1: 4, x2: X(h0) - step / 2, y1: hy, y2: hy, style: 'stroke:var(--good);stroke-width:1;stroke-dasharray:2 3;opacity:.6' }, svg);
      s('line', { x1: X(h0) - step / 2, x2: X(h1) + step / 2, y1: hy, y2: hy, style: 'stroke:var(--good);stroke-width:2.2;stroke-dasharray:4 3' }, svg);
      txt(svg, 4, hy - 5, `26 상반기 평균 ${nf(S.periods.H1.roas.total, 0)}%`, 'tick strong', 'start', 'fill:var(--good);font-size:10.5px');
      // 끝 값이 앞 석 달의 낮은 달보다 낮지 않으면(그 선이 점 아래 라벨을 지나감 — 26.10 = 26.11 1,195% 처럼 같아도) 점 위로 (2026-12-26 · 본판과 같음)
      const ly = S.roas.total[lastIdx] >= Math.min(...S.roas.total.slice(lastIdx - 3, lastIdx)) ? Y(S.roas.total[lastIdx]) - 9 : Y(S.roas.total[lastIdx]) + 16;
      txt(svg, X(lastIdx) - 2, ly, `${LAST} ${nf(S.roas.total[lastIdx], 0)}%`, 'tick', 'end', 'font-size:10px;paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round');
      const tx = m.l + step * tenureIdx; s('line', { x1: tx, x2: tx, y1: 0, y2: H - m.b, style: 'stroke:var(--accent);stroke-width:1.5' }, svg);
      txt(svg, 0, H - 3, '25.1', 'tick'); txt(svg, tx, H - 3, '운영', 'tick strong', 'middle', 'fill:var(--accent-ink)'); txt(svg, W, H - 3, LAST, 'tick', 'end');
      boardHover(svg, W, H, m.l, step, null, i => `<div class="t">${ymTitle(i)}</div><div class="r"><span>통합 ROAS</span><b>${nf(S.roas.total[i], 0)}%</b></div><div class="f">운영 전 평균 962% 대비 ${S.roas.total[i] >= 962 ? '+' : ''}${nf(S.roas.total[i] - 962, 0)}%p</div>`, { get: i => S.roas.total[i], y: i => Y(S.roas.total[i]), fmt: v => `${nf(v, 0)}%`, dot: true });
      box.replaceChildren(svg); return svg;
    },
    multi(box) {
      // 한 줄 = 매체 | 개선 전 | 막대(점선 = 개선 전 크기) | 개선 후 | 개선 폭
      const rows = R.boardMulti, W = boxW(box, 260, 360), rowH = Math.max(21, Math.min(27, Math.round(boardH(box) / 4.3))), H = rows.length * rowH + 16;
      // 막대 길이 = 개선 배수(개선 후 ÷ 개선 전). 점선 칸 = 개선 전(1배). 최대 배수에 맞춰 자를 정한다
      const lw = 66, bw0 = 44, aw = 44, dw = 48, bx = lw + bw0, bwMax = Math.max(40, W - bx - aw - dw - 8), maxR = Math.max(...rows.map(r => r[2] / r[1])) * 1.08;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '매체별 ROAS 개선 전후' });
      // 색 = 채널 고정 (1P 파랑 · 네이버 초록 · 윙 주황 · 그 밖의 몰 노랑) — 줄 순서가 바뀌어도 같은 채널은 같은 색
      const colOf = name => /네이버/.test(name) ? 'var(--c-nv)' : /윙|3P/.test(name) ? 'var(--c-3p)' : /1P|쿠팡/.test(name) ? 'var(--c-1p)' : 'var(--c-sm)';
      const cols = rows.map(r => colOf(r[0]));
      const cA = lw + bw0 / 2 - 2, cB = bx + bwMax + aw / 2 + 2; // 개선 전·후 숫자 칸의 가운데
      txt(svg, cA, 9, '개선 전', 'tick', 'middle', 'font-size:9.5px');
      txt(svg, cB, 9, '개선 후', 'tick', 'middle', 'font-size:9.5px');
      rows.forEach(([name, a, b, d], k) => {
        const y = 14 + k * rowH, ratio = b / a, bh = Math.min(15, rowH - 8);
        txt(svg, 0, y + bh - 2, name, 'plabel', 'start', 'font-size:11px');
        txt(svg, cA, y + bh - 2, `${nf(a)}%`, 'tick', 'middle', 'font-size:10.5px;fill:var(--ink-3)');
        s('rect', { x: bx, y: y + 2, width: bwMax, height: bh, rx: 4, style: 'fill:var(--sunk)' }, svg);
        s('rect', { x: bx, y: y + 2, width: bwMax / maxR, height: bh, rx: 4, style: 'fill:none;stroke:var(--before);stroke-dasharray:3 2' }, svg);
        s('rect', { x: bx, y: y + 2, width: bwMax * ratio / maxR, height: bh, rx: 4, class: 'gm', 'data-k': k, style: `fill:${cols[k]}` }, svg);
        txt(svg, cB, y + bh - 1, `${nf(b)}%`, 'dlab', 'middle', 'font-size:12px');
        txt(svg, W, y + bh - 1, d, 'dlab', 'end', 'font-size:12px;fill:var(--good)');
        const hit = s('rect', { x: 0, y, width: W, height: rowH - 2, style: 'fill:transparent;cursor:default' }, svg);
        hit.addEventListener('pointermove', ev => { $$('rect.gm', svg).forEach(r => r.style.filter = +r.dataset.k === k ? '' : 'opacity(.3)'); showTip(`<div class="t">${name}</div><div class="r"><span>개선 전</span><b>${nf(a)}%</b></div><div class="r"><span>개선 후</span><b>${nf(b)}%</b></div><div class="f">${d} · ${rows[k][4]}</div>`, ev.clientX, ev.clientY); });
        hit.addEventListener('pointerleave', () => { $$('rect.gm', svg).forEach(r => r.style.filter = ''); hideTip(); });
      });
      box.replaceChildren(svg); return svg;
    },
  };

  /* ------------------------------------------------------------ 광고 밖 그로스 설계 */
  // 카드마다 몰 화면을 단순화한 미니 일러스트 — 마우스를 올리면 재설계 전후가 바뀐다
  const GILL = {
    main: `<svg viewBox="0 0 240 150" aria-hidden="true">
      <rect x="6" y="6" width="228" height="138" rx="10" class="gi-frame"/>
      <rect x="6" y="6" width="228" height="18" rx="10" class="gi-bar"/><circle cx="18" cy="15" r="2.5" class="gi-dot"/><circle cx="27" cy="15" r="2.5" class="gi-dot"/><circle cx="36" cy="15" r="2.5" class="gi-dot"/>
      <rect x="16" y="32" width="208" height="38" rx="6" class="gi-hero"/><text x="28" y="56" class="gi-t">기획전 · 타임배너</text>
      <g class="gi-tiles"><rect x="16" y="78" width="64" height="44" rx="5" class="gi-a"/><rect x="88" y="78" width="64" height="44" rx="5" class="gi-b"/><rect x="160" y="78" width="64" height="44" rx="5" class="gi-c"/></g>
      <text x="48" y="104" class="gi-s" text-anchor="middle">주력</text><text x="120" y="104" class="gi-s" text-anchor="middle">확장</text><text x="192" y="104" class="gi-s" text-anchor="middle">세트</text>
      <rect x="16" y="128" width="208" height="8" rx="4" class="gi-cta"/><rect class="gi-sweep" x="-60" y="30" width="40" height="110"/>
    </svg>`,
    cat: `<svg viewBox="0 0 240 150" aria-hidden="true">
      <rect x="6" y="6" width="228" height="138" rx="10" class="gi-frame"/>
      <text x="18" y="26" class="gi-t">대표 카테고리</text><rect x="150" y="14" width="74" height="16" rx="8" class="gi-chip"/><text x="187" y="26" class="gi-s" text-anchor="middle">랭킹 ↑</text>
      ${Array.from({ length: 12 }, (_, k) => { const c = k % 4, r = Math.floor(k / 4); const on = k < 5 ? 'gi-on' : k < 9 ? 'gi-new' : 'gi-off'; return `<rect x="${18 + c * 52}" y="${40 + r * 34}" width="44" height="26" rx="5" class="gi-cell ${on}" style="--k:${k}"/>`; }).join('')}
    </svg>`,
    coupon: `<svg viewBox="0 0 240 150" aria-hidden="true">
      <rect x="6" y="6" width="228" height="138" rx="10" class="gi-frame"/>
      <g class="gi-cp gi-cp1"><path d="M22 34h120a8 8 0 0 0 0 16 8 8 0 0 0 0 16H22z" class="gi-ticket"/><text x="34" y="55" class="gi-t">첫구매 쿠폰</text></g>
      <g class="gi-cp gi-cp2"><path d="M98 82h120a8 8 0 0 0 0 16 8 8 0 0 0 0 16H98z" class="gi-ticket2"/><text x="110" y="103" class="gi-t">재구매 쿠폰</text></g>
      <text x="22" y="134" class="gi-s">+ 쿠폰 분리 · 가격 매칭 비용 최대 −95%</text>
    </svg>`,
  };
  function renderGrowth() {
    const G = R.growth; if (!G) return;
    $('#growth-h').textContent = G.headline;
    $('#growth-lede').innerHTML = G.lede;
    $('#gcards').innerHTML = G.items.map((it, i) => `
      <article class="gcard" style="--d:${i}">
        <div class="gill gill-${it.id}">${GILL[it.id] || ''}</div>
        <div class="gbody">
          <span class="gwhere">${it.where}</span>
          <h3>${it.title}</h3>
          <ul class="gwhat">${it.what.map(w => `<li>${w}</li>`).join('')}</ul>
          <div class="gres">${it.result.map(([v, k]) => `<span><b class="shine">${v}</b>${k}</span>`).join('')}</div>
        </div>
      </article>`).join('');
    const X = G.extra, ex = $('#gextra');
    if (X && ex) { ex.hidden = false; ex.innerHTML = `<h3>${X.title}</h3><ul>${X.items.map(([e, k]) => `<li><span aria-hidden="true">${e}</span>${k}</li>`).join('')}${X.tail ? `<li class="tail">${X.tail}</li>` : ''}</ul>`; }
  }

  /* ------------------------------------------------------------ 대시보드 쇼케이스 */
  function renderShowcase() {
    const p = R.projects.find(x => x.featured); if (!p) return;
    $('#dash-h').textContent = p.headline || p.title;
    const frame = $('#dashFrame'), side = $('#dashSide');
    const facts = p.facts.map(f => `<li><span class="fv">${f.v}<small>${f.u}</small></span><span class="fk">${f.k}</span></li>`).join('');
    const intro = `<div class="proj-meta">${p.pill ? `<span class="pill ${p.pill.c}">${p.pill.t}</span>` : ''}${p.meta.map(x => `<span>${x}</span>`).join('<span aria-hidden="true">·</span>')}</div>
      <p class="hook">${p.hook}</p>`;
    const rest = `<ul class="facts">${facts}</ul>
      <ul class="how">${p.how.map(x => `<li>${x}</li>`).join('')}</ul>`;
    if (p.demoOff) {   // 데모를 내려 둔 동안 — 화면 그림과 설명만(축소판 · 영상 · 크게 보기 단추 없음)
      const pic = (R.board.find(b => b.poster) || {}).poster;
      frame.classList.add('is-off');
      frame.innerHTML = `<div class="dash-view is-off">${pic ? `<img src="${pic}" alt="퍼포먼스 데이터 대시보드 첫 화면" width="640" height="360" decoding="async">` : ''}<span class="dash-badge">숫자는 모두 임의 값</span></div>`;
      side.innerHTML = intro + rest;
      return;
    }
    frame.innerHTML = `
      <div class="dash-view">
        <iframe data-src="${p.tourSrc}" title="퍼포먼스 대시보드 축소판" tabindex="-1" aria-hidden="true"></iframe>
        <button class="dash-shield" type="button" aria-label="클릭해서 크게 보기 — 대시보드"><span>${ICON.expand}클릭해서 크게 보기</span></button>
        <span class="dash-badge">숫자는 모두 임의 값</span>
      </div>
      <div class="dash-bar" hidden>
        <div class="cap" aria-hidden="true"></div>
        <div class="ctl"><button class="pbtn" type="button" aria-label="재생">${ICON.play}</button><div class="bar"><div class="trk"><div class="fil"></div></div></div><span class="time">0:00</span></div>
      </div>`;
    side.innerHTML = `
      ${intro}
      <div class="modesw" role="group" aria-label="보기 방식">
        <button type="button" data-mode="mini" aria-pressed="true">${ICON.grid}축소판</button>
        <button type="button" data-mode="video" aria-pressed="false">${ICON.play}영상으로 보기</button>
      </div>
      <div class="actions"><button class="btn" type="button" data-big>${ICON.expand}크게 보기 · 직접 조작</button><a class="btn ghost" href="${p.demo}" target="_blank" rel="noopener">${ICON.ext}새 창</a>${(Array.isArray(p.demo2) ? p.demo2 : p.demo2 ? [p.demo2] : []).map(d => `<a class="btn ghost" href="${d.href}" target="_blank" rel="noopener">${ICON.ext}${d.label}</a>`).join('')}</div>
      ${rest}`;

    const view = $('.dash-view', frame), ifr = $('iframe', view), shield = $('.dash-shield', view);
    const bar = $('.dash-bar', frame), cap = $('.cap', bar), pbtn = $('.pbtn', bar), fil = $('.fil', bar), time = $('.time', bar), track = $('.bar', bar);
    const T = p.tour; const st = { mode: 'mini', t: 0, playing: false, last: 0, raf: 0, ready: false, visible: false, userPaused: false };
    const post = m => { try { ifr.contentWindow.postMessage(m, '*'); } catch (e) {} };
    /* (2026-09-20) 축소판 데모는 4.3MB(압축 전송 약 1.4MB) — 첫 화면에 필요 없으므로 이 구역이 가까워졌을 때 불러온다.
       버튼을 먼저 누르는 경우를 대비해 조작 지점마다 loadFrame() 을 한 번 더 부른다(두 번째부터는 아무 일도 안 한다) */
    /* 데모가 뜨기 전에는 첫 화면과 같은 썸네일을 뒤에 깔아 빈 칸으로 보이지 않게 한다. 인쇄 직전까지 데모가 안 떴으면 썸네일이 찍힌다.
       첫 화면에 대시보드 썸네일이 올라오면서 이 구역이 위로 당겨져, 700px 여유로는 첫 로드 때 데모 본체까지 받게 된다 —
       페이지 로드가 끝난 뒤에, 구역이 200px 앞으로 다가왔을 때만 받는다 */
    const poster = (R.board.find(b => b.poster) || {}).poster;
    const showPoster = () => { if (poster && !view.style.backgroundImage) view.style.backgroundImage = `url("${poster}")`; };
    let frameLoaded = false;
    const loadFrame = () => { if (frameLoaded || !ifr.dataset.src) return; frameLoaded = true; showPoster(); ifr.src = ifr.dataset.src; };
    addEventListener('beforeprint', showPoster);
    /* (2026-12-26, 본판 10-11 · 11-20 · 11-22 · 12-23 규칙을 한 묶음으로) 저절로 받는 때를 줄인다 — 단추(크게 보기 · 축소판 · 영상으로 보기)를 누르면 언제나 바로 받는다.
       ① 휴대폰(폭 600px 이하 · 가로로 든 휴대폰) · 데이터 절약 모드 = 썸네일만. 창이 넓어지면 ②
       ② 그 밖 = 구역에 0.7초 머물고 굴림이 멈췄을 때(마지막 스크롤 뒤 0.25초) · 한가할 때. 굴려 지나가기만 하면 받지 않는다
       ③ 장 넘김(html.tabmode) = 대시보드 판이 켜진 채 0.8초. 이 판은 장 넘김을 늦게 받아 도중에 켜지므로 tm:* 를 늘 듣고 그때그때 가른다 */
    const narrow = window.matchMedia ? matchMedia('(max-width: 600px), (pointer: coarse) and (max-height: 500px)') : null;
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const watchFrame = () => {
      if (saveData) return showPoster();
      if (narrow && narrow.matches) {
        showPoster();
        const onWide = () => { if (narrow.matches) return; narrow.removeEventListener('change', onWide); watchFrame(); };
        if (narrow.addEventListener) narrow.addEventListener('change', onWide);
        return;
      }
      if (!('IntersectionObserver' in window)) return loadFrame();
      let t = 0, at = 0, near = false;
      const dash = $('#dash'), TM = ['tm:nav', 'tm:ready', 'tm:stop'];
      const deck = () => document.documentElement.classList.contains('tabmode');
      const here = () => { if (!deck()) return near; const pn = dash.closest('.tm-panel'); return !!pn && pn.classList.contains('on'); };
      const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1000 }) : f => setTimeout(f, 0);
      const moved = () => { at = performance.now(); };
      const stop = () => { clearTimeout(t); io.disconnect(); removeEventListener('scroll', moved); TM.forEach(n => document.removeEventListener(n, arm)); };
      const fire = () => {
        if (frameLoaded) return stop();
        if (!here()) return;
        if (performance.now() - at < 250) { t = setTimeout(fire, 250); return; }   // 아직 굴리는 중 — 멈추면
        stop(); idle(loadFrame);
      };
      const arm = () => { clearTimeout(t); if (frameLoaded) return stop(); if (!here()) return; showPoster(); t = setTimeout(fire, deck() ? 800 : 700); };
      const io = new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; arm(); }, { rootMargin: '200px 0px' });
      addEventListener('scroll', moved, { passive: true });
      TM.forEach(n => document.addEventListener(n, arm));
      io.observe(dash);
    };
    if (document.readyState === 'complete') watchFrame(); else addEventListener('load', watchFrame, { once: true });
    // 축소판 박스가 오른쪽 설명 높이만큼 늘어나면, 늘어난 만큼 대시보드를 더 보여 준다
    const fitScale = () => { const w = view.clientWidth, h = view.clientHeight, sc = w / 1440; ifr.style.transform = `scale(${sc})`; ifr.style.height = Math.max(810, Math.ceil(h / sc)) + 'px'; };
    fitScale();
    if ('ResizeObserver' in window) new ResizeObserver(() => fitScale()).observe(view);
    window.addEventListener('message', e => { if (e.source === ifr.contentWindow && e.data && e.data.type === 'dash-ready') { st.ready = true; st.mode === 'mini' ? post({ type: 'explore' }) : post({ type: 'tour', t: st.t }); } });
    const mmss = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    function ui() {
      fil.style.width = (clamp(st.t / T.duration, 0, 1) * 100) + '%';
      time.textContent = `${mmss(Math.min(st.t, T.duration))} / ${mmss(T.duration)}`;
      let c = ''; for (const [ct, txt2] of T.chapters) if (st.t >= ct) c = txt2; if (cap.textContent !== c) cap.textContent = c;
      pbtn.innerHTML = st.playing ? ICON.pause : ICON.play; pbtn.setAttribute('aria-label', st.playing ? '일시정지' : '재생');
    }
    function loop(now) {
      if (!st.playing) return;
      st.t += Math.min(.1, (now - st.last) / 1000); st.last = now;
      if (st.t > T.duration + 1) st.t = 0;
      post({ type: 'tour', t: st.t }); ui();
      st.raf = requestAnimationFrame(loop);
    }
    const play = () => { if (st.playing) return; st.playing = true; st.userPaused = false; st.last = performance.now(); st.raf = requestAnimationFrame(loop); ui(); };
    const pause = user => { if (user) st.userPaused = true; st.playing = false; cancelAnimationFrame(st.raf); ui(); };
    function setMode(mode) {
      loadFrame();
      st.mode = mode;
      $$('.modesw button', side).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      frame.classList.toggle('is-video', mode === 'video');
      bar.hidden = mode !== 'video';
      if (mode === 'video') { post({ type: 'tour', t: st.t }); play(); }
      else { pause(); post({ type: 'explore' }); }
    }
    side.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); if (e.target.closest('[data-big]')) openDemo(p.demo); });
    shield.addEventListener('click', () => { loadFrame(); if (st.mode === 'video') { st.playing ? pause(true) : play(); } else openDemo(p.demo); });
    pbtn.addEventListener('click', () => st.playing ? pause(true) : play());
    track.addEventListener('pointerdown', e => { const r = track.getBoundingClientRect(); st.t = clamp((e.clientX - r.left) / r.width, 0, 1) * T.duration; post({ type: 'tour', t: st.t }); ui(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => {
      if (st.mode !== 'video') return;
      if (en.intersectionRatio >= .5 && !st.userPaused && !reduceMotion) play(); else if (en.intersectionRatio < .2) pause();
    }), { threshold: [0, .2, .5] }).observe(frame);
    ui();
  }

  /* ------------------------------------------------------------ performance board */
  const P = S.periods, PKEYS = ['B', 'H2', 'H1', 'R3', 'MTD'];
  PKEYS.forEach(k => { if (P[k]) P[k].key = k; });   // 기간 비교 표에서 data.js amount.periods 를 찾을 때 쓴다
  const VIEWS = [
    { id: 'channel', label: '채널별 ROAS', title: '주력 채널 ROAS', unit: '순수 ROAS %',
      type: 'line', min: 0, max: 2300, dec: 0, suffix: '%',
      series: [
        { id: 'tot', name: '통합 (9개 매체)', color: 'var(--c-tot)', values: S.roas.total, emph: true },
        { id: 'cp1', name: '쿠팡 1P 로켓', color: 'var(--c-1p)', values: S.roas.cp1 },
        { id: 'cp3', name: '쿠팡 윙(3P)', color: 'var(--c-3p)', values: S.roas.cp3 },
        { id: 'nv', name: '네이버 합계', color: 'var(--c-nv)', values: S.roas.naver },
      ],
      ref: { v: 1635, label: '1P 운영 전 최고 1,635%' },
      caption: '쿠팡 1P 는 <b>25년 12월부터 12개월 연속 운영 전 최고치(1,635%) 위</b>. 윙은 25년 9월 이후 운영 전 저점(474%)을 다시 밟지 않았고,<br>네이버는 합계보다 <b>GFA 가 304% → 594%</b>로 가장 크게 올랐습니다(첫 화면 참고).',
      cmp: { cols: [['통합', p => p.roas.total], ['1P', p => p.roas.cp1], ['윙', p => p.roas.cp3], ['네이버', p => p.roas.naver]], dec: 0, suffix: '', note: '순수 ROAS %' } },
    { id: 'roas', label: '통합 ROAS', title: '통합 ROAS', unit: '외부몰 9개 매체 · 광고비 가중 · 순수 ROAS %',
      type: 'line', min: 700, max: 1700, ref: { v: 962, label: '운영 전 평균 962%' }, dec: 0, suffix: '%',
      series: [{ id: 'total', name: '통합 ROAS', color: 'var(--accent)', values: S.roas.total, emph: true }],
      caption: '진단 구간(25.7–8)의 저점을 지난 뒤 <b>25년 9월부터 15개월 연속 운영 전 평균(962%) 위</b>. 26년 1월 1,556%로 최고치를 찍었고, 월 광고비를 운영 전의 1.9배로 늘린 확장 구간에서도 1,090% 이상을 지켰습니다.',
      cmp: { cols: [['ROAS', p => p.roas.total]], dec: 0, suffix: '%', note: '순수 ROAS · 광고비 가중', deltaCol: 0, deltaUnit: '%p' } },
    { id: 'amount', label: '광고비와 매출', title: '월 광고비와 월 전환매출 (억 원)', unit: '외부몰 9개 매체 합계(자사몰 메타 제외) · 수수료 · VAT 반영 전 · 26.11은 11월 전체', type: 'duo',
      series: [
        { id: 'rev', name: '월 전환매출', color: 'var(--accent)', values: R.amount.revenue, emph: true },
        { id: 'spend', name: '월 광고비', color: 'var(--ink-3)', values: R.amount.spend },
      ], dec: 1, suffix: '억',
      caption: '운영 전 월평균 <b>광고비 1.0억 · 전환매출 9.8억</b> → 26년 7–8월 월평균 <b>광고비 1.9억 · 전환매출 21.4억</b>. 광고비를 1.9배 늘리는 동안 전환매출은 <b>2.2배</b>가 됐고, 25년 9월부터는 매달 <b>광고비 1원당 전환매출이 운영 전(9.6원)보다 높습니다</b>.',
      cmp: { cols: [['월 광고비', p => R.amount.periods[p.key].spend], ['월 전환매출', p => R.amount.periods[p.key].revenue]], dec: 1, suffix: '억', note: '월평균 · 억 원 · 수수료 · VAT 반영 전 (26.11은 11월 전체)', deltaCol: 1 } },
    { id: 'mix', label: '매체 믹스', title: '매체별 광고비 비중', unit: '월별 100% 누적',
      type: 'stack', dec: 1, suffix: '%',
      series: [
        { id: 'cp1', name: '쿠팡 1P', color: 'var(--c-1p)', values: S.mix.cp1 },
        { id: 'cp3', name: '쿠팡 윙', color: 'var(--c-3p)', values: S.mix.cp3 },
        { id: 'nv', name: '네이버', color: 'var(--c-nv)', values: S.mix.naver },
        { id: 'sm', name: '소액 4채널', color: 'var(--c-sm)', values: S.mix.small4 },
      ],
      caption: '운영 후 1P 에 몰려 있던 집행(25.10 56.8%)을 네이버와 윙으로 분산했습니다. 26년 11월 기준 <b>1P 34.0% · 윙 24.5% · 네이버 37.3%</b> — 한 채널의 정책 변화에 흔들리지 않는 구성입니다.',
      cmp: { cols: [['1P', p => p.mix.cp1], ['윙', p => p.mix.cp3], ['네이버', p => p.mix.naver]], dec: 1, suffix: '', note: '광고비 비중 %' } },
  ];
  let curView = 'channel', showLabels = false;

  function renderPerf() {
    $('#perf-basis').textContent = `${R.config.basis} · 기준일 ${R.config.asOf}`;
    const seg = $('#viewSeg');
    seg.innerHTML = VIEWS.map(v => `<button type="button" data-view="${v.id}" aria-pressed="${v.id === curView}">${v.label}</button>`).join('');
    seg.addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (!b) return; setView(b.dataset.view); });
    $('#labelBtn').addEventListener('click', () => { showLabels = !showLabels; const b = $('#labelBtn'); b.setAttribute('aria-pressed', String(showLabels)); b.textContent = showLabels ? '세부 수치 끄기' : '세부 수치 보기'; drawPerf(false); });
    $('#tableBtn').addEventListener('click', () => {
      const t = $('#perfTable'); const open = t.hidden; t.hidden = !open;
      $('#tableBtn').setAttribute('aria-expanded', String(open)); $('#tableBtn').textContent = open ? '표 닫기' : '표로 보기';
    });
    $('#phaseList').innerHTML = R.phases.map(p => `<li><span class="pn">${p.n}</span><div><b>${p.t}</b><span class="pp">${mLabel(p.from)}–${mLabel(p.to)} · ${p.s}</span><p>${p.d}</p></div></li>`).join('');
    setView(curView, true);
    observeWidth($('#perfChart'), () => drawPerf(false));
    // (12-13) 「장으로 보기」로 바꿔도 칸 폭은 그대로라 observeWidth 가 안 불려 스크롤판 높이(400)가 남았다 → 성과 추이가 두 장으로 갈림.
    // 전환 때 높이 규칙이 달라졌으면 그 자리에서(동기) 다시 그림 — 미루면 topics.js 가 tm:ready 직후 거는 0ms 다시 나누기가 옛 높이로 잰다
    const perfRedo = () => { const sv = $('#perfChart svg'), box = $('#perfChart'); if (!sv || !box || PRINTING) return; const vb = sv.viewBox && sv.viewBox.baseVal;
      if (vb && Math.round(vb.height) !== perfH(Math.max(320, box.clientWidth || 800) < 560)) drawPerf(false); };
    ['tm:ready', 'tm:mode', 'tm:stop'].forEach(ev => document.addEventListener(ev, perfRedo));
    let prT = 0; addEventListener('resize', () => { clearTimeout(prT); prT = setTimeout(perfRedo, 80); });   // 창 높이만 바뀌어도 — topics.js 가 160ms 뒤 장을 다시 나누기 전에
    onPrint(() => drawPerf(false));
  }

  function setView(id, first) {
    curView = id;
    $$('#viewSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === id)));
    const v = VIEWS.find(x => x.id === id);
    $('#chartTitle').textContent = v.title; $('#chartUnit').textContent = v.unit;
    $('#perfCaption').innerHTML = v.caption;
    $('#perfLegend').innerHTML = v.series.map(sr => `<span data-sid="${sr.id}"${sr.emph && v.series.length > 1 ? ' class="lg-emph"' : ''}><i class="${v.type === 'stack' || sr.id === 'spend' ? 'sq' : ''}" style="background:${sr.color}"></i>${sr.name}</span>`).join('')
      + (v.type !== 'stack' ? '<span><i style="background:var(--band-b);height:10px;width:14px;border:1px solid var(--rule-2)"></i>운영 전</span>' : '');
    renderCmp(v); renderTable(v);
    drawPerf(!first);
    const lg = $('#perfLegend');
    lg.onmouseover = e => { const sp = e.target.closest('[data-sid]'); if (sp) focusSeries(sp.dataset.sid); };
    lg.onmouseleave = () => focusSeries(null);
  }
  // 계열 하나만 또렷하게, 나머지(선 · 세부 수치 · 끝 라벨 · 범례)는 연하게 — 범례와 차트 오른쪽 끝 라벨이 함께 쓴다
  function focusSeries(sid) {
    $$('#perfChart [data-sid]').forEach(g => g.style.filter = sid == null || g.dataset.sid === sid ? '' : 'opacity(.18)');
    $$('#perfLegend [data-sid]').forEach(x => x.style.opacity = sid == null ? '' : x.dataset.sid === sid ? '1' : '.45');
  }

  function phaseBands(svg, m, step, plotB, narrow) {
    const bandG = s('g', {}, svg);
    s('rect', { x: m.l, y: m.t - 44, width: step * tenureIdx, height: plotB - m.t + 44, style: 'fill:var(--band-b)' }, bandG);
    txt(bandG, m.l + step * tenureIdx / 2, m.t - 14, '운영 전', 'phase-t', 'middle', 'fill:var(--ink-3)');
    R.phases.forEach((p, k) => {
      const a = S.months.indexOf(p.from), b = S.months.indexOf(p.to);
      const x0 = m.l + a * step, x1 = m.l + (b + 1) * step, cx = (x0 + x1) / 2;
      if (k % 2 === 0) s('rect', { x: x0, y: m.t - 44, width: x1 - x0, height: plotB - m.t + 44, style: 'fill:var(--band)' }, bandG);
      s('circle', { cx, cy: m.t - 32, r: 8.5, style: 'fill:var(--accent-soft);stroke:var(--accent);stroke-width:1' }, bandG);
      txt(bandG, cx, m.t - 28.5, String(p.n), 'phase-t', 'middle', 'fill:var(--accent-ink);font-size:10.5px');
      if (!narrow) txt(bandG, cx, m.t - 11, p.t, 'phase-t', 'middle');
    });
    const tx = m.l + step * tenureIdx;
    s('line', { x1: tx, x2: tx, y1: m.t - 44, y2: plotB, style: 'stroke:var(--accent);stroke-width:1.5' }, svg);
  }

  // (2026-12-13 · 포트폴리오 본판 c3c064a 와 같은 손질) 장 넘김 넓은 화면 판정 · 차트 높이 규칙 — drawPerf 와 「장으로 보기」 전환 때 다시 그리기(perfRedo)가 같이 쓴다
  function perfWide() { return document.documentElement.classList.contains('tabmode') && matchMedia('screen and (min-width: 1180px) and (min-height: 560px)').matches; }
  function perfH(narrow) { return PRINTING ? PRINT_H.perf : narrow ? 320 : perfWide() ? Math.round(Math.max(250, Math.min(400, innerHeight * 0.36))) : 400; }
  function drawPerf(animate) {
    const v = VIEWS.find(x => x.id === curView);
    const box = $('#perfChart');
    const W = PRINTING ? PRINT_W.perf : Math.max(320, box.clientWidth || 800);
    const narrow = W < 560;
    // (2026-11-28 · 포트폴리오 본판 TM_WIDE 와 같은 규칙) 장 넘김 넓은 화면(한 장 = 화면 높이)은 창 높이에 맞춰 낮춘다 — topics.js wideMQ · topics.css 와 같은 조건
    const tmWide = perfWide();
    const H = perfH(narrow);   // 인쇄: 차트 · 기간 비교 표가 한 쪽에 같이 들어가는 높이
    /* 오른쪽 여백 = 끝 라벨 자리. duo 는 끝 라벨이 짧아(값 · 「9월 월 환산」) 168 이면 오른쪽이 비어 보인다 (2026-09-19) */
    const m = { l: 48, r: narrow ? 56 : (v.type === 'stack' ? 110 : v.type === 'duo' ? 96 : v.series.length > 1 ? 168 : 76), t: 62, b: 30 };
    const step = (W - m.l - m.r) / N;
    const X = i => m.l + (i + 0.5) * step;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${v.title} 월별 차트` });
    if (!PRINTING && tmWide) svg.style.height = H + 'px';   // (12-13) 장 넘김 넓은 화면은 높이를 못 박음 — 폭 비례면 장 나누기가 절을 줄여 잴 때 차트가 그만큼 커져 「줄여 한 장에」가 실패
    const plotB = H - m.b;
    phaseBands(svg, m, step, plotB, narrow);
    const grid = s('g', {}, svg), marks = s('g', {}, svg);
    const dots = [];
    const xLabels = () => S.months.forEach((mo, i) => {
      const show = narrow ? (i === 0 || i === tenureIdx || i === lastIdx || mo.endsWith('-01')) : (mo.endsWith('-01') || i === tenureIdx || i === lastIdx || (+mo.slice(5)) % 3 === 1);
      if (!show) return;
      txt(grid, X(i), H - 9, mLabel(mo) + (i === lastIdx && S.partialLast ? '*' : ''), i === tenureIdx ? 'tick strong' : 'tick', 'middle', i === tenureIdx ? 'fill:var(--accent-ink)' : null);
    });

    if (v.type === 'duo') {
      // 위: 월 전환매출(선) / 아래: 월 광고비(막대) — 서로 다른 축을 겹치지 않고 위아래로 나눈다
      const gap = 26, topB = m.t + (plotB - m.t) * 0.62, botT = topB + gap;
      const rev = v.series[0].values, sp = v.series[1].values;
      const rT = niceTicks(0, Math.max(...rev), 4), sT = niceTicks(0, Math.max(...sp), 2);
      const Yr = x => m.t + (1 - x / rT[rT.length - 1]) * (topB - m.t), Ys = x => botT + (1 - x / sT[sT.length - 1]) * (plotB - botT);
      v._Yr = Yr; v._Ys = Ys;
      rT.forEach(t => { s('line', { x1: m.l, x2: W - m.r, y1: Yr(t), y2: Yr(t), style: 'stroke:var(--grid)' }, grid); txt(grid, m.l - 8, Yr(t) + 4, nf(t), 'tick', 'end'); });
      sT.forEach(t => { s('line', { x1: m.l, x2: W - m.r, y1: Ys(t), y2: Ys(t), style: 'stroke:var(--grid)' }, grid); txt(grid, m.l - 8, Ys(t) + 4, nf(t, t % 1 ? 1 : 0), 'tick', 'end'); });
      txt(grid, m.l + 6, m.t + 12, '월 전환매출 (억)', 'tick strong', 'start');
      txt(grid, m.l + 6, botT + 12, '월 광고비 (억)', 'tick strong', 'start');
      s('line', { x1: m.l, x2: W - m.r, y1: plotB, y2: plotB, style: 'stroke:var(--axis)' }, grid);
      xLabels();
      // 광고비 막대
      const bw = Math.max(3, step - 5);
      const gs = s('g', { 'data-sid': 'spend' }, marks), gr = s('g', { 'data-sid': 'rev' }, marks);
      sp.forEach((val, i) => {
        const proj = i === lastIdx && S.partialLast;
        s('rect', { x: X(i) - bw / 2, y: Ys(val), width: bw, height: plotB - Ys(val), rx: 2, class: 'grow', 'data-i': i, style: proj ? 'fill:none;stroke:var(--ink-3);stroke-dasharray:3 2' : `fill:${i < tenureIdx ? 'var(--before)' : 'var(--ink-3)'};opacity:${i < tenureIdx ? .6 : .85}` }, gs);
      });
      // 전환매출 선
      const pts = rev.map((val, i) => [X(i), Yr(val)]);
      s('path', { d: pathD(pts.slice(tenureIdx)) + ` L ${X(lastIdx)} ${topB} L ${X(tenureIdx)} ${topB} Z`, class: 'fade', style: 'fill:var(--accent);opacity:.08' }, gr);
      s('path', { d: pathD(pts.slice(0, tenureIdx + 1)), style: 'fill:none;stroke:var(--before);stroke-width:2;stroke-linejoin:round' }, marks);
      progLine(gr, pts, tenureIdx, 'var(--accent)', 2.2, 5);
      txt(marks, X(lastIdx) + 10, Yr(rev[lastIdx]) + 4, `${nf(rev[lastIdx], 1)}억`, 'dlab', 'start');
      if (!narrow) txt(marks, X(lastIdx) + 10, Yr(rev[lastIdx]) + 20, `${+S.months[lastIdx].slice(5)}월 ${S.partialLast ? '월 환산' : '전체'}`, 'plabel', 'start', 'font-weight:500;fill:var(--ink-3)');
      txt(marks, X(lastIdx) + (narrow ? 10 : 16), Ys(sp[lastIdx]) + 4, `${nf(sp[lastIdx], 2)}억`, 'dlab', 'start');
      v.series.forEach(sr => { sr._dots = sr.values.map((val, i) => s('circle', { cx: X(i), cy: sr.id === 'rev' ? Yr(val) : Ys(val), r: 0, style: `fill:${sr.color};stroke:var(--surface);stroke-width:2;pointer-events:none` }, marks)); dots.push(sr); });
    } else if (v.type === 'stack') {
      const Y = p => m.t + (1 - p / 100) * (plotB - m.t);
      v._Y = Y;
      [0, 25, 50, 75, 100].forEach(p => { s('line', { x1: m.l, x2: W - m.r, y1: Y(p), y2: Y(p), style: 'stroke:var(--grid)' }, grid); txt(grid, m.l - 8, Y(p) + 4, p + '%', 'tick', 'end'); });
      s('line', { x1: m.l, x2: W - m.r, y1: plotB, y2: plotB, style: 'stroke:var(--axis)' }, grid);
      xLabels();
      const bw = Math.max(3, step - 4);
      S.months.forEach((mo, i) => {
        let acc = 0;
        v.series.forEach(sr => {
          const val = sr.values[i] || 0; if (!val) return;
          const y0 = Y(acc), y1 = Y(acc + val); acc += val;
          s('rect', { x: X(i) - bw / 2, y: y1 + 1, width: bw, height: Math.max(0, y0 - y1 - 2), rx: 2, style: `fill:${sr.color};opacity:${i < tenureIdx ? .45 : 1}`, class: 'grow', 'data-i': i, 'data-sid': sr.id }, marks);
        });
      });
      let acc = 0;
      v.series.forEach(sr => { const val = sr.values[lastIdx] || 0; const mid = Y(acc + val / 2); acc += val; if (val >= 6 && !narrow) txt(marks, W - m.r + 8, mid + 4, `${sr.name} ${nf(val, 0)}%`, 'plabel', 'start'); });
    } else {
      const all = v.series.flatMap(sr => sr.values).filter(x => x != null);
      const ticks = niceTicks(Math.min(v.min, ...all), Math.max(v.max, ...all), narrow ? 4 : 5);
      const t0 = ticks[0], t1 = ticks[ticks.length - 1];
      const Y = val => m.t + (1 - (val - t0) / (t1 - t0)) * (plotB - m.t);
      v._Y = Y;
      ticks.forEach(t => { s('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), style: 'stroke:var(--grid)' }, grid); txt(grid, m.l - 8, Y(t) + 4, nf(t), 'tick', 'end'); });
      if (v.ref) {
        const ry = Y(v.ref.v);
        s('line', { x1: m.l, x2: W - m.r, y1: ry, y2: ry, style: 'stroke:var(--ink-3);stroke-width:1;stroke-dasharray:4 4' }, grid);
        // 세부 수치를 켜면 왼쪽은 값 라벨로 붐비므로 기준선 이름을 오른쪽 끝으로
        if (showLabels) txt(grid, W - m.r - 4, ry + 14, v.ref.label, 'tick strong', 'end');
        else txt(grid, m.l + 6, ry - 6, v.ref.label, 'tick strong', 'start');
      }
      s('line', { x1: m.l, x2: W - m.r, y1: plotB, y2: plotB, style: 'stroke:var(--axis)' }, grid);
      xLabels();
      const order = [...v.series].sort((p, q) => (p.emph ? 1 : 0) - (q.emph ? 1 : 0));
      const ends = [];
      order.forEach(sr => {
        const sg = s('g', { 'data-sid': sr.id }, marks);
        const pts = sr.values.map((val, i) => val == null ? null : [X(i), Y(val)]);
        if (sr.emph) {
          s('path', { d: pathD(pts.slice(0, tenureIdx + 1)), style: `fill:none;stroke:${sr.color};stroke-width:2;opacity:.45;stroke-linejoin:round` }, sg);
          progLine(sg, pts, tenureIdx, sr.color, 2.2, 5.2);
        } else {
          s('path', { d: pathD(pts), class: 'draw', style: `fill:none;stroke:${sr.color};stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;opacity:.85` }, sg);
        }
        const li = sr.values.length - 1 - [...sr.values].reverse().findIndex(x => x != null);
        if (!sr.emph) s('circle', { cx: X(li), cy: Y(sr.values[li]), r: 3.5, style: `fill:${sr.color};stroke:var(--surface);stroke-width:2`, class: 'fade' }, sg);
        ends.push({ sid: sr.id, y: Y(sr.values[li]), x: X(li), label: `${nf(sr.values[li], v.dec)}${v.suffix}`, name: sr.name, emph: sr.emph });
        sr._dots = sr.values.map((val, i) => val == null ? null : s('circle', { cx: X(i), cy: Y(val), r: 0, style: `fill:${sr.color};stroke:var(--surface);stroke-width:2;pointer-events:none` }, marks));
        dots.push(sr);
      });
      ends.sort((a, b) => a.y - b.y);
      for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
      // 오른쪽 끝 라벨 — 계열별로 묶어(data-sid) 범례 포커스 때 함께 흐려지고,
      // 여러 계열이면 라벨에 마우스를 올려도 그 계열만 남는다 (라벨 줄 전체를 투명 칸으로 받아 잡기 쉽게)
      const multi = v.series.length > 1;
      ends.forEach(e => {
        const eg = s('g', { 'data-sid': e.sid, class: multi ? 'endlab' : null }, marks);
        if (multi) {
          s('rect', { x: e.x + 6, y: e.y - 8, width: Math.max(0, W - e.x - 6), height: 15, style: 'fill:transparent' }, eg);
          eg.addEventListener('pointerenter', () => focusSeries(e.sid));
          eg.addEventListener('pointerleave', () => focusSeries(null));
        }
        txt(eg, e.x + 10, e.y + 4, e.label, 'dlab', 'start');
        if (!narrow && multi) txt(eg, e.x + 10 + e.label.length * 7.4 + 4, e.y + 4, e.name, 'plabel', 'start', e.emph ? 'font-weight:800;fill:var(--ink)' : 'font-weight:500;fill:var(--ink-3)'); // 강조 계열(합계 등)은 검은 굵은 글씨
      });
    }

    // 크로스헤어 + 툴팁 + 키보드
    if (showLabels) drawValueLabels(v, svg, { X, m, W, narrow, plotB });
    const refs = [['전분기', 3], ['전년 동월', 12]].map(([lb, off]) => [s('line', { x1: 0, x2: 0, y1: m.t - 6, y2: plotB, style: 'stroke:var(--ink-3);stroke-width:1;stroke-dasharray:2 3;opacity:0;pointer-events:none;transition:opacity .15s' }, svg), txt(svg, 0, m.t - 1, lb, 'tick', 'middle', 'opacity:0;pointer-events:none;font-size:10.5px'), off]);
    const cross = s('line', { x1: 0, x2: 0, y1: m.t - 44, y2: plotB, style: 'stroke:var(--ink-3);stroke-width:1;opacity:0;pointer-events:none' }, svg);
    const hit = s('rect', { x: m.l, y: m.t - 44, width: W - m.l - m.r, height: plotB - m.t + 44, style: 'fill:transparent;cursor:crosshair' }, svg);
    const tipAt = (i, cx, cy) => {
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.style.opacity = '.5';
      dots.forEach(sr => sr._dots.forEach((c, k) => c && c.setAttribute('r', k === i ? (sr.emph ? 5 : 4) : 0)));
      if (v.type === 'stack' || v.type === 'duo') $$('rect[data-i]', marks).forEach(r => r.style.filter = +r.dataset.i === i ? '' : 'opacity(.35)');
      refs.forEach(([ln, lb, off]) => { const j = i - off; if (j >= 0) { ln.setAttribute('x1', X(j)); ln.setAttribute('x2', X(j)); ln.style.opacity = '1'; lb.setAttribute('x', X(j)); lb.style.opacity = '1'; } else { ln.style.opacity = '0'; lb.style.opacity = '0'; } });
      const phase = i < tenureIdx ? '운영 전' : (R.phases.find(p => S.months[i] >= p.from && S.months[i] <= p.to) || {}).t;
      const unitOf = sr => v.type === 'duo' ? '' : v.suffix;
      let rows = v.series.map(sr => `<div class="r"><span><i style="background:${sr.color}"></i>${sr.name}</span><b>${nf(sr.values[i], v.type === 'duo' ? 2 : v.dec)}${v.type === 'duo' ? '억' : unitOf(sr)}</b></div>`).join('');
      if (v.type === 'duo') rows += `<div class="r"><span>광고비 1원당 전환매출</span><b>${nf(S.roas.total[i] / 100, 1)}원</b></div>`;
      const main = v.series.find(x => x.emph) || v.series[0], du = v.type === 'duo' ? '' : v.suffix, dd = v.type === 'duo' ? 0 : v.dec;
      const cmpRow = [['전분기', 3], ['전년 동월', 12]].filter(([, o]) => i - o >= 0 && main.values[i - o] != null).map(([lb, o]) => `${lb}(${mLabel(S.months[i - o])}) ${nf(main.values[i - o], dd)}${du}`).join(' · ');
      if (cmpRow) rows += `<div class="f" style="margin-top:4px">${main.name} — ${cmpRow}</div>`;
      const partial = i === lastIdx && S.partialLast ? (v.type === 'duo' ? ' (1~9일 → 30일 환산)' : ' (1~9일)') : '';
      showTip(`<div class="t">${S.months[i].replace('-', '년 ')}월${partial}</div>${rows}<div class="f">${phase}${i >= tenureIdx ? ' · 운영 후 ' + (i - tenureIdx + 1) + '개월째' : ''}</div>`, cx, cy);
    };
    const clear = () => { cross.style.opacity = '0'; dots.forEach(sr => sr._dots.forEach(c => c && c.setAttribute('r', 0))); $$('rect[data-i]', marks).forEach(r => r.style.filter = ''); refs.forEach(([ln, lb]) => { ln.style.opacity = '0'; lb.style.opacity = '0'; }); hideTip(); };
    hit.addEventListener('pointermove', ev => { const r = svg.getBoundingClientRect(); const i = clamp(Math.floor(((ev.clientX - r.left) / r.width * W - m.l) / step), 0, N - 1); tipAt(i, ev.clientX, ev.clientY); });
    hit.addEventListener('pointerleave', clear);
    box.tabIndex = 0; box.setAttribute('role', 'group'); box.setAttribute('aria-label', `${v.title} 차트 — 좌우 방향키로 월을 이동합니다`);
    let ki = lastIdx;
    box.onkeydown = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
      ki = clamp(ki + (e.key === 'ArrowRight' ? 1 : -1), 0, N - 1);
      const r = svg.getBoundingClientRect(); tipAt(ki, r.left + (X(ki) / W) * r.width, r.top + r.height * 0.3);
    };
    box.onblur = clear;
    box.replaceChildren(svg);
    if (animate !== false && !reduceMotion) {
      $$('path.draw', svg).forEach(p => { const len = p.getTotalLength(); p.animate?.([{ strokeDasharray: `${len}`, strokeDashoffset: `${len}` }, { strokeDasharray: `${len}`, strokeDashoffset: '0' }], { duration: 1100, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' }); });
      animateSegs(svg, 200);
      $$('.fade', svg).forEach(f => f.animate?.([{ opacity: 0 }, { opacity: getComputedStyle(f).opacity }], { duration: 700, delay: 500, fill: 'backwards' }));
      $$('rect.grow', svg).forEach(r => { r.style.transformBox = 'fill-box'; r.style.transformOrigin = '50% 100%'; r.animate?.([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 520, delay: +r.dataset.i * 22, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' }); });
    }
  }

  // 「세부 수치 보기」 — 차트 위에 월별 값을 직접 적는다 (좁은 화면에서는 한 달씩 건너뛰기)
  function drawValueLabels(v, svg, o) {
    const g = s('g', { class: 'vlabs', 'pointer-events': 'none' }, svg);
    const skip = i => o.narrow && i % 2 === 1 && i !== lastIdx;
    if (v.type === 'duo') {
      v.series[0].values.forEach((val, i) => { if (!skip(i)) txt(g, o.X(i), v._Yr(val) - 9, nf(val, 1), 'vlab', 'middle'); });
      v.series[1].values.forEach((val, i) => { if (!skip(i)) txt(g, o.X(i), v._Ys(val) - 4, nf(val, 2), 'vlab', 'middle'); });
    } else if (v.type === 'line') {
      // 모든 계열에 값 표시 — 계열별 묶음(data-sid)이라 범례 포커스 때 함께 흐려진다
      // 같은 달 라벨이 겹치면 점 아래로 내리거나 한 줄씩 밀어낸다
      const groups = v.series.map(sr => s('g', { 'data-sid': sr.id }, g));
      const tint = sr => sr.emph || v.series.length === 1 ? '' : `fill:color-mix(in srgb, ${sr.color} 55%, var(--ink))`;
      S.months.forEach((mo, i) => {
        if (skip(i)) return;
        const items = v.series.map((sr, k) => ({ sr, k, val: sr.values[i] })).filter(it => it.val != null).sort((a, b) => b.val - a.val);
        const placed = [];
        items.forEach(it => {
          const py = v._Y(it.val), clash = y => placed.some(p => Math.abs(p - y) < 12);
          let y = py - 9;
          if (clash(y)) y = py + 17;
          while (clash(y)) y += 12;
          placed.push(y);
          txt(groups[it.k], o.X(i), y, nf(it.val, v.dec), 'vlab', 'middle', tint(it.sr));
        });
      });
    } else if (v.type === 'stack') {
      S.months.forEach((mo, i) => { let acc = 0; v.series.forEach(sr => { const val = sr.values[i] || 0; const mid = acc + val / 2; acc += val; if (val >= 8 && !skip(i)) txt(g, o.X(i), v._Y(mid) + 3.5, nf(val, 0), 'vlab inbar', 'middle'); }); });
    }
  }

  function renderCmp(v) {
    const c = v.cmp;
    const b0 = c.cols.map(([, get]) => get(P.B));
    const head = `<thead><tr><th>기간</th>${c.cols.map(([h]) => `<th>${h}</th>`).join('')}</tr></thead>`;
    const body = PKEYS.map(k => {
      const p = P[k];
      const cells = c.cols.map(([, get], ci) => {
        const val = get(p);
        let delta = '';
        if (c.deltaCol === ci && k !== 'B' && val != null && b0[ci] != null) {
          const dv = val - b0[ci]; const good = c.lowerIsBetter ? dv < 0 : dv > 0;
          const txtD = c.deltaUnit === '%p' ? `${dv > 0 ? '+' : ''}${nf(dv, c.dec)}%p` : `${dv > 0 ? '+' : ''}${nf(dv / b0[ci] * 100, 0)}%`;
          delta = `<div class="delta ${good ? 'up' : 'down'}">${good ? '▲' : '▼'} ${txtD.replace('-', '−')}</div>`;
        }
        return `<td><span class="num">${nf(val, c.dec)}</span>${delta}</td>`;
      }).join('');
      return `<tr class="${k === 'B' ? 'is-before' : k === 'MTD' ? 'is-now' : ''}"><td>${p.name}<div style="font-size:11.5px;color:var(--ink-3)">${p.span}</div></td>${cells}</tr>`;
    }).join('');
    $('#cmpTable').innerHTML = head + `<tbody>${body}</tbody>`;
    $('#cmpNote').textContent = c.note + (c.deltaCol != null ? ' · 증감은 운영 전 6개월 대비' : '');
  }

  function renderTable(v) {
    const dec = sr => v.type === 'duo' ? 2 : v.dec;
    const head = `<thead><tr><th>월</th>${v.series.map(sr => `<th>${sr.name}${v.type === 'duo' ? ' (억 원)' : ''}</th>`).join('')}</tr></thead>`;
    const body = S.months.map((mo, i) => `<tr class="${i === tenureIdx ? 'tenure-start' : ''}"><td>${mo.replace('-', '.')}${i === lastIdx && S.partialLast ? (v.type === 'duo' ? ' (30일 환산)' : ' (1~9일)') : ''}${i === tenureIdx ? ' · 운영 시작' : ''}</td>${v.series.map(sr => `<td>${nf(sr.values[i], dec(sr))}</td>`).join('')}</tr>`).join('');
    $('#perfTable').innerHTML = `<table>${head}<tbody>${body}</tbody></table>`;
  }

  /* ------------------------------------------------------------ projects */
  /* 사례 카드가 아닌 섹션으로 가는 링크 — [주소, 이름] */
  const SECTION_LINKS = { dashboard: ['#dash', null], growth: ['#growth', '광고 외 제안'] };
  const linkOf = id => SECTION_LINKS[id] ? SECTION_LINKS[id][0] : '#p-' + id;
  function renderProjects() {
    const host = $('#projects');
    R.projects.filter(p => !p.featured).forEach(p => {
      const card = el('article', { class: 'proj' + (p.wide ? ' wide' : ''), id: 'p-' + p.id, 'aria-labelledby': 'pt-' + p.id });
      const facts = p.facts.map(f => `<li><span class="fv">${f.from ? `<span class="from">${f.from}</span><span class="ar">→</span>` : ''}<span class="to" data-roll-from="${f.from ? f.from.replace(/,/g, '') : ''}" data-roll-to="${f.v}">${f.v}</span><small class="fu">${f.u || ''}</small>${f.d ? `<span class="fd">${f.d}</span>` : ''}</span><span class="fk">${f.k}</span>${f.s ? `<span class="fs">${f.s}</span>` : ''}${R.config.showAbsolute && f.abs ? `<span class="abs">${f.abs}</span>` : ''}</li>`).join('');
      card.innerHTML = `
        <div class="player" data-scene="${p.motion}" ${p.video ? `data-video="${p.video}"` : ''}><div class="stage"></div></div>
        <div class="proj-body">
          <div class="proj-meta">${p.pill ? `<span class="pill ${p.pill.c}">${p.pill.t}</span>` : ''}${p.meta.map(x => `<span>${x}</span>`).join('<span aria-hidden="true">·</span>')}</div>
          <h3 id="pt-${p.id}">${p.title}</h3>
          <p class="hook">${p.hook}</p>
          <ul class="facts">${facts}</ul>
          <ul class="how">${p.how.map(x => `<li>${x}</li>`).join('')}</ul>
        </div>`;
      host.appendChild(card);
    });
    $$('.player', host).forEach(pl => window.MOTION && window.MOTION.mount(pl, { scene: pl.dataset.scene, video: pl.dataset.video }));
    $$('.proj', host).forEach(c => onFirstView(c, () => rollNumbers(c), 0.3));
  }

  /* ------------------------------------------------------------ demo modal */
  const modal = $('#demoModal'); let lastFocus = null, held = [];
  function openDemo(src) {
    lastFocus = document.activeElement;
    const f = $('#demoFrame'); if (f.getAttribute('src') !== src) f.setAttribute('src', src);
    $('#demoNewTab').setAttribute('href', src);
    modal.hidden = false; document.body.style.overflow = 'hidden';
    held = [...document.body.children].filter(n => n !== modal && !/^(SCRIPT|STYLE)$/.test(n.tagName) && !n.inert); held.forEach(n => { n.inert = true; });   // 뒤 본문으로 초점이 새지 않게
    $('.box', modal).tabIndex = -1;   // 창 안 글자를 누른 뒤 방향키가 뒤 장을 넘기지 않게
    window.MOTION && window.MOTION.pauseAll();
    $('[data-close].iconbtn', modal).focus();
  }
  function closeDemo() { if (modal.hidden) return; modal.hidden = true; held.forEach(n => { n.inert = false; }); held = []; document.body.style.overflow = ''; lastFocus && lastFocus.focus();
    window.MOTION && window.MOTION.resumeVisible && window.MOTION.resumeVisible(); }   // 보고 있던 영상은 이어서
  modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDemo(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeDemo(); });
  /* 데모 안을 누른 뒤에도 Esc 로 닫기 — 데모 자체 팝업(#modal) · 달력 전체 화면(.calfull)이 열려 있었으면 그것만 닫힌다. file:// 은 iframe 접근이 막혀 예전대로 */
  $('#demoFrame').addEventListener('load', e => { try { const w = e.target.contentWindow; let own = false;
    w.addEventListener('keydown', k => { if (k.key === 'Escape') own = !!w.document.querySelector('#modal:not([hidden]), .calfull'); }, true);
    w.addEventListener('keydown', k => { if (k.key === 'Escape' && !own && !k.defaultPrevented) closeDemo(); });
  } catch (err) {} });

  /* ------------------------------------------------------------ pillars */
  function shortTitle(id) { if (SECTION_LINKS[id] && SECTION_LINKS[id][1]) return SECTION_LINKS[id][1]; const p = R.projects.find(x => x.id === id); return p ? p.title.split(' — ')[0] : id; }
  function renderPillars() {
    /* .phead — 화면에서는 없는 것과 같고(display: contents), 인쇄에서는 꼬리표 · 제목 · 설명을 한 덩어리로 묶어 쪽 끝에 꼬리표만 남지 않게 한다(style.css 「PDF 쪽 맞춤 보강」) */
    $('#pillarGrid').innerHTML = R.pillars.map(p => `
      <article class="pillar">
        <div class="phead">
        <div class="ptop"><span class="pe" aria-hidden="true">${p.e || ''}</span><span class="pk">${p.k}</span></div>
        <h3>${p.h}</h3>
        <p>${p.p}</p>
        </div>
        <ul class="proof">${p.proof.map(([v, u, k]) => `<li><span class="pv">${v}<small>${u}</small></span><span class="pl">${k}</span></li>`).join('')}</ul>
        ${p.ev.length ? `<div class="ev">사례 ${p.ev.map(id => `<a href="${linkOf(id)}">${shortTitle(id)}</a>`).join('')}</div>` : '<div class="ev">사례 <a href="#career">경력 — D사 · C사</a></div>'}
      </article>`).join('');
    $('#toolRow').innerHTML = R.tools.map(([h, list]) => `<div class="toolgrp"><h4>${h}</h4><div class="tools">${list.map(t => t[0] === '*' ? `<span class="hot">${t.slice(1)}</span>` : `<span>${t}</span>`).join('')}</div></div>`).join('');
    // 부수적인 스킬은 버튼 뒤에 숨겨 두고, 누르면 연한 작은 칩으로 펼친다
    const more = R.toolsMore, box = $('#toolMore');
    if (more && more.length && box) {
      const cnt = more.reduce((n, [, l]) => n + l.length, 0);
      $('#toolRow .toolgrp:last-child').insertAdjacentHTML('beforeend', `<button class="morebtn" id="toolMoreBtn" type="button" aria-expanded="false" aria-controls="toolMore">더 보기 <span>+${cnt}</span><i aria-hidden="true">▾</i></button>`);
      box.innerHTML = more.map(([h, list]) => `<div class="toolgrp"><h4>${h}</h4><div class="tools">${list.map(t => `<span>${t}</span>`).join('')}</div></div>`).join('');
      $('#toolMoreBtn').addEventListener('click', e => {
        const open = box.hidden; box.hidden = !open;
        e.currentTarget.setAttribute('aria-expanded', String(open));
        e.currentTarget.firstChild.textContent = open ? '접기 ' : '더 보기 ';
      });
    }
  }

  /* ------------------------------------------------------------ career */
  function ym(v) { const [y, mo] = v.split('.').map(Number); return y + (mo - 1) / 12; }
  function renderCareer() {
    const d0 = new Date(), now = d0.getFullYear() + d0.getMonth() / 12;   // 재직 중 막대는 오늘까지(paintPeriods 와 같은 기준 — asOf 는 성과 데이터 기준일)
    const jobs = R.jobs, exp = R.experience || [];
    const all = [...jobs.map(j => ({ ...j, kind: 'job' })), ...exp.map(e => ({ ...e, kind: 'exp' }))];
    const t0 = 2016, t1 = Math.ceil(now + 1 / 12 - 1e-6);
    const host = $('#gantt');
    const draw = () => {
      // 좁은 화면(휴대폰)은 가로 스크롤 없이 한 화면에 — 회사 이름 칸과 오른쪽 여백을 줄이고 연도는 2년 간격
      const cw = PRINTING ? PRINT_W.gantt : host.clientWidth;   // 인쇄는 종이 칸 폭으로(휴대폰에서 뽑아도 좁은 판으로 그리지 않게)
      const narrow = cw < 600;
      const W = narrow ? Math.max(300, cw - 20) : Math.max(640, cw - 36), rowH = 30, m = narrow ? { l: 92, r: 66, t: 22, b: 8 } : { l: 150, r: 84, t: 22, b: 8 };
      const rows = [...all].sort((a, b) => ym(b.from) - ym(a.from));
      const H = m.t + rows.length * rowH + m.b;
      const X = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}` });
      for (let y = t0; y <= t1; y++) {
        s('line', { x1: X(y), x2: X(y), y1: m.t - 6, y2: H - m.b, style: 'stroke:var(--grid)' }, svg);
        if (y < t1 && (!narrow || y % 2 === 0)) txt(svg, X(y) + 3, 12, String(y), 'tick', 'start');
      }
      rows.forEach((r, k) => {
        const y = m.t + k * rowH;
        const a = ym(r.from), b = r.to ? ym(r.to) + 1 / 12 : now + 1 / 12;
        txt(svg, 0, y + 17, r.gantt || r.co, 'g-lab', 'start', r.kind === 'exp' ? 'fill:var(--ink-3);font-weight:500' : null);
        const years = b - a; const yy = Math.floor(years + 1e-6), mm = Math.round((years - yy) * 12);
        const col = r.now ? 'var(--accent)' : r.kind === 'exp' ? 'var(--rule-2)' : 'var(--ink-2)';
        const bw = Math.max(4, X(b) - X(a));
        const row = s('g', { class: 'grow-row' + (r.now ? ' is-now' : ''), 'data-co': r.co }, svg);
        s('rect', { x: 0, y: y + 2, width: W, height: rowH - 4, rx: 6, class: 'g-hl', style: 'fill:var(--accent-soft);opacity:0' }, row);
        txt(row, 0, y + 17, r.gantt || r.co, 'g-lab', 'start', r.kind === 'exp' ? 'fill:var(--ink-3);font-weight:500' : null);
        s('rect', { x: X(a), y: y + 7, width: bw, height: 14, rx: 3, class: 'g-bar', style: `fill:${col};opacity:${r.now ? 1 : .85}` }, row);
        if (r.now) {
          // 현 직장: 막대 위로 빛줄기가 주기적으로 스친다
          const cid = 'gclip' + k;
          s('rect', { x: X(a), y: y + 7, width: bw, height: 14, rx: 3 }, s('clipPath', { id: cid }, s('defs', {}, svg)));
          s('rect', { x: X(a) - 30, y: y + 5, width: 22, height: 18, class: 'gsweep', 'clip-path': `url(#${cid})`, style: `--gw:${bw + 60}px;fill:#fff;opacity:.55` }, row);
        }
        txt(row, X(b) + 6, y + 18, `${yy ? yy + '년 ' : ''}${mm ? mm + '개월' : ''}`.trim(), 'g-sub', 'start');
      });
      host.replaceChildren(svg);
      host.scrollLeft = host.scrollWidth; // 좁은 화면에서는 최근 경력이 먼저 보이게
      // 타임라인 ↔ 경력 카드 서로 강조
      $$('.grow-row', svg).forEach(g => {
        g.addEventListener('mouseenter', () => linkCareer(g.dataset.co, true));
        g.addEventListener('mouseleave', () => linkCareer(g.dataset.co, false));
        // 회사 이름(행)을 누르면 아래 해당 경력 카드로 이동
        const card = $$('#jobs .job').find(j => j.dataset.co === g.dataset.co);
        if (!card) return;
        g.classList.add('go'); g.setAttribute('role', 'link'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', `${g.dataset.co} 경력 보기`);
        const go = () => {
          if (document.documentElement.classList.contains('tabmode')) { const a = el('a', { href: '#' + card.id, hidden: '' }); document.body.appendChild(a); a.click(); a.remove(); return; }   // 장 넘김 — topics.js 의 페이지 안 링크 처리로 그 카드가 있는 장으로
          const mastH = $('.mast').offsetHeight;
          scrollTo({ top: card.getBoundingClientRect().top + scrollY - mastH - 12, behavior: reduceMotion ? 'auto' : 'smooth' });
          card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
        };
        g.addEventListener('click', go);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    };
    draw(); observeWidth(host, draw); onPrint(draw);
    function linkCareer(co, on) {
      $$('#gantt .grow-row').forEach(g => { g.classList.toggle('dim', on && g.dataset.co !== co); g.classList.toggle('on', on && g.dataset.co === co); });
      $$('#jobs .job').forEach(j => { j.classList.toggle('linked', on && j.dataset.co === co); j.classList.toggle('dimmed', on && j.dataset.co !== co); });
    }
    $('#jobs').addEventListener('mouseover', e => { const j = e.target.closest('.job'); if (j) linkCareer(j.dataset.co, true); });
    $('#jobs').addEventListener('mouseleave', () => linkCareer('', false));
    $('#jobs').innerHTML = jobs.map(j => `
      <article class="job${j.now ? ' is-now' : ''}" id="job-${jobs.indexOf(j) + 1}" data-co="${j.co}">
        <div class="job-side">
          ${j.now ? '<span class="now">재직 중</span>' : ''}
          <div class="co" role="heading" aria-level="3">${j.co}<small>${j.sub}</small></div>
          <div class="per">${j.from} – ${j.to || '현재'}</div>
          <div class="role">${j.role}</div>
        </div>
        <div class="job-main">
          ${j.scale ? `<div class="jscale">${j.scale.map(x => `<span>${x}</span>`).join('')}</div>` : ''}
          <p class="scope">${j.scope}</p>
          <div class="groups">${[...j.groups].sort((a, b) => /^광고 성과/.test(a.h) - /^광고 성과/.test(b.h)) /* 광고 성과(결과)는 항상 오른쪽 — 왼쪽은 한 일 · 개선 방향 */
            .map(g => `<div class="${/^광고 성과/.test(g.h) ? 'g-result' : ''}"><h4>${g.h}</h4><ul>${g.items.map(i => `<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>
          ${j.see ? `<div class="see">관련 사례 ${j.see.map(id => `<a href="${linkOf(id)}">${shortTitle(id)}</a>`).join(' · ')}</div>` : ''}
        </div>
      </article>`).join('');
    draw(); // 경력 카드가 생긴 뒤 다시 그려야 회사 이름 → 카드 이동이 연결된다
    /* 담당 브랜드 규모 표 — 행을 누르면 해당 경력 카드로 */
    const SC = R.scale, sh = $('#scaleGrid');
    if (SC && SC.length && sh) {
      sh.hidden = false;
      sh.innerHTML = `<div class="sc-row sc-head" aria-hidden="true"><span>브랜드</span><span>연 매출</span><span>연 광고비</span><span>역할</span></div>` + SC.map(x => `
        <a class="sc-row" href="#job-${jobs.findIndex(j => j.co === x.co) + 1}" data-co="${x.co}">
          <span class="sc-b"><b>${x.brand}</b><small>${x.sub} · ${x.when}</small></span>
          <span class="sc-n"><small>연 매출</small>${x.rev}</span>
          <span class="sc-n ad"><small>연 광고비</small>${x.ad}</span>
          <span class="sc-r">${x.role}</span>
        </a>`).join('');
      $$('.sc-row[data-co]', sh).forEach(a => a.addEventListener('click', e => {
        const card = $$('#jobs .job').find(j => j.dataset.co === a.dataset.co); if (!card) return;
        e.preventDefault();
        scrollTo({ top: card.getBoundingClientRect().top + scrollY - $('.mast').offsetHeight - 12, behavior: reduceMotion ? 'auto' : 'smooth' });
        card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      }));
    }
    const CN = R.careerNote, cn = $('#careerNote');
    if (CN && cn) { cn.hidden = false; cn.innerHTML = `<span class="cq">${CN.q}</span><p class="ca">“${CN.a}”</p><p class="cp">${CN.p}</p>`; }
  }

  /* ------------------------------------------------------------ archive */
  function renderArchive() {
    const A = R.archive; if (!A || !A.items || !A.items.length) return;
    const sec = $('#archive'); sec.hidden = false;
    $('#archive-lede').textContent = A.lede;
    $('#archiveNote').textContent = A.note || '';
    const grid = $('#archiveGrid');
    A.items.forEach(it => {
      const f = el('figure', { class: 'arc' }, `
        <button type="button" aria-label="${it.title} 크게 보기"><img src="${it.src}" alt="${it.alt || it.title}" loading="lazy" decoding="async">${it.kind ? `<span class="kind">${it.kind}</span>` : ''}</button>
        <figcaption><b>${it.title}</b><span>${[it.co, it.year].filter(Boolean).join(' · ')}</span>${it.caption ? `<p>${it.caption}</p>` : ''}</figcaption>`);
      f.querySelector('img').addEventListener('error', () => { f.remove(); if (!grid.children.length) sec.hidden = true; });
      f.querySelector('button').addEventListener('click', () => openLightbox(it));
      grid.appendChild(f);
    });
  }
  const lb = $('#lightbox');
  function openLightbox(it) { $('#lbImg').src = it.src; $('#lbImg').alt = it.alt || it.title; $('#lbCap').textContent = `${it.title}${it.caption ? ' — ' + it.caption : ''}`; lb.hidden = false; }
  lb.addEventListener('click', () => { lb.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) lb.hidden = true; });

  /* ------------------------------------------------------------ beliefs · facts */
  function renderRest() {
    $('#beliefList').innerHTML = R.beliefs.map(b => `<article class="belief"><span class="q" aria-hidden="true">“</span><div><h3>${b.h}</h3><p>${b.p}</p>${b.ev ? `<span class="bev">${b.ev}</span>` : ""}</div></article>`).join('');
    const F = R.facts;
    const sec = (h, list) => `<section><h3>${h}</h3><dl>${list.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>`;
    const secIf = (h, list) => list && list.length ? sec(h, list) : '';   // 비운 칸은 통째로 뺀다
    $('#factGrid').innerHTML = secIf('의뢰 안내', F.seeking) + secIf('자격', F.certs) + secIf('학력 · 교육', F.edu) + secIf('기타', F.etc);
    const fa = $('#f-asof'); if (fa) fa.textContent = R.config.asOf;
    const fl = $('#footLine'); const Pf = R.profile;
    if (fl) fl.innerHTML = `© ${Pf.name} · 2026<span class="fsep">/</span><a href="mailto:${Pf.email}">${Pf.email}</a><span class="fsep">/</span><a href="tel:${Pf.phone.replace(/-/g, '')}">${Pf.phone}</a>`;
  }

  /* ------------------------------------------------------------ 서비스 메뉴 · 진행 방식 · 계약 형태 · FAQ */
  function renderServices() {
    const S = R.services; if (!S) return;
    $('#svc-h').textContent = S.headline;
    $('#svc-lede').innerHTML = S.lede;
    // .svc-head — 화면에서는 없는 것과 같고, 인쇄에서는 카드 이름 · 대상 줄이 쪽 끝에 홀로 남지 않게 묶는다(.phead 와 같은 이유)
    const card = it => `
      <article class="svc t-${it.tier || 'perf'}">
        <div class="svc-head"><header><span class="emo" aria-hidden="true">${it.e}</span><h3>${it.k}</h3></header>
        <p class="svc-who">${it.who}</p></div>
        <ul>${it.what.map(w => `<li>${w}</li>`).join('')}</ul>
        <div class="svc-proof">${it.proof.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
        ${it.see ? `<a class="svc-see" href="${linkOf(it.see)}">관련 사례 · ${shortTitle(it.see)} →</a>` : ''}
      </article>`;
    /* tier(퍼포먼스 · 그로스)별로 묶어서 그린다 — tiers 가 없으면 한 덩어리로 */
    /* 카드 아래 두 칸 — 잘 맞는 브랜드 · 주간 리포트 */
    const fitBox = (o, cls) => o ? `<section class="${cls}"><h3>${o.h}</h3><ul>${o.items.map(x => `<li>${x}</li>`).join('')}</ul></section>` : '';
    if ((S.fit || S.report) && $('#svcFit')) { $('#svcFit').innerHTML = fitBox(S.fit, 'fit-who') + fitBox(S.report, 'fit-rep'); $('#svcFit').hidden = false; }
    const tiers = S.tiers && S.tiers.length ? S.tiers : [{ id: null }];
    $('#svcGrid').innerHTML = tiers.map(t => {
      const list = S.items.filter(it => !t.id || (it.tier || 'perf') === t.id);
      if (!list.length) return '';
      const mini = it => `<div class="svc-mini">${it.see ? `<a href="${linkOf(it.see)}">` : '<div>'}<span class="emo" aria-hidden="true">${it.e}</span><span class="mk"><b>${it.k}</b><small>${it.line || ''}</small></span>${it.proof && it.proof[0] ? `<span class="mv"><b>${it.proof[0][0]}</b><small>${it.proof[0][1]}</small></span>` : ''}${it.see ? '</a>' : '</div>'}</div>`;
      return `${t.h ? `<div class="svc-tier t-${t.id}"><b>${t.h}</b><span>${t.s || ''}</span></div>` : ''}${t.compact ? `<div class="svcminis">${list.map(mini).join('')}</div>` : `<div class="svcgrid${t.cols === 2 ? ' cols-2' : ''}">${list.map(card).join('')}</div>`}`;
    }).join('');
  }
  function renderProcess() {
    if (R.onboard && R.onboard.length) {
      $('#onboard').innerHTML = R.onboard.map((o, i) => `<li style="--p:${(i + 1) / R.onboard.length}"><span class="wk">${o.w}</span><h4>${o.t}</h4><p>${o.d}</p></li>`).join('');
      $('#onboard').hidden = false; $('#onboard-h').hidden = false;
    }
    if (R.process) $('#procList').innerHTML = R.process.map((p, i) => `<li><span class="pn">${String(i + 1).padStart(2, '0')}</span><h3>${p.t}</h3><p>${p.d}</p></li>`).join('');
    if (R.plans) $('#planGrid').innerHTML = R.plans.map(p => `
      <article class="plan${p.hot ? ' hot' : ''}">
        <header><h3>${p.k}</h3>${p.tag ? `<span class="ptag">${p.tag}</span>` : ''}</header>
        <p class="pd">${p.d}</p>
        <ul>${p.items.map(x => `<li>${x}</li>`).join('')}</ul>
        <p class="pp">${p.price}</p>
      </article>`).join('');
    if (R.faq) $('#faqList').innerHTML = R.faq.map(f => `<details class="faq"><summary>${f.q}</summary><p>${f.a}</p></details>`).join('');
    // 인쇄 · PDF 에서는 답을 모두 펼친다 — 끝나면 인쇄 때 펼친 것만 되접는다(data-print-open 은 방문 분석이 거짓 펼침을 거르는 표시이기도)
    addEventListener('beforeprint', () => $$('.faq:not([open])').forEach(d => { d.setAttribute('data-print-open', ''); d.open = true; }));
    addEventListener('afterprint', () => $$('.faq[data-print-open]').forEach(d => { d.open = false; d.removeAttribute('data-print-open'); }));
  }

  /* ------------------------------------------------------------ 직무점수 */
  function renderScores() {
    const Sc = R.scores; if (!Sc) return;
    $('#scores-h').textContent = Sc.title; $('#scores-note').textContent = Sc.note;
    const C = 2 * Math.PI * 52;
    $('#scoreGrid').innerHTML = Sc.items.map(it => `
      <article class="score">
        <div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="rt"/><circle cx="60" cy="60" r="52" class="rv" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - it.v / 100)}"/></svg>
          <div class="rn"><span class="shine" data-roll-from="0" data-roll-to="${it.v}">${it.v}</span><small>점</small></div></div>
        <div class="sb"><h4>${it.k}</h4><p>${it.why}</p><ul>${it.ev.map(e => `<li>${e}</li>`).join('')}</ul></div>
      </article>`).join('');
    onFirstView($('#scoreGrid'), () => {
      $$('.score .rv').forEach((c, i) => c.animate?.([{ strokeDashoffset: C }, { strokeDashoffset: c.style.strokeDashoffset }], { duration: 1300, delay: i * 150, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
      rollNumbers($('#scoreGrid'));
    }, 0.3);
  }

  /* ------------------------------------------------------------ ticker */
  function renderTicker() {
    const T = R.ticker; if (!T || !T.length) return;
    const item = t => `<span class="tk-item"><span aria-hidden="true">${t[0]}</span>${t[1]} <b>${t[2]}</b></span>`;
    const once = T.map(item).join('<span class="tk-sep" aria-hidden="true">·</span>');
    $('#tkTrack').innerHTML = `<span class="tk-run">${once}<span class="tk-sep" aria-hidden="true">·</span></span><span class="tk-run" aria-hidden="true">${once}<span class="tk-sep">·</span></span>`;
    /* (2026-09-19) LIVE 옆 날짜 = 보는 날(오늘) — 자동으로 최신 날짜가 된다.
       데이터 기준일(R.config.asOf)은 성과 섹션 · 꼬리말에 그대로 두고, 여기서는 말풍선으로만 알린다 */
    paintLiveDate();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) paintLiveDate(); });
  }

  function paintLiveDate() {
    const el = $('#tkAsOf'); if (!el) return;
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const ymd = String(d.getFullYear()).slice(2) + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
    if (el.textContent === ymd) return;
    el.textContent = ymd;
    const chip = el.closest('.tk-live');
    if (chip) chip.title = '오늘 ' + ymd + ' · 데이터 기준일 ' + R.config.asOf;
  }


  /* ------------------------------------------------------------ 기간 자동 계산
     "운영 후 N개월" · "N년 N개월" 을 손으로 고치지 않도록 오늘 날짜로 채운다.
     · 근속 = 입사월로부터 지난 개월(경과)
     · 총 경력 = jobs 의 각 구간을 시작월·종료월 포함으로 더한 값 (experience 는 제외) */
  function ym2n(s) { if (!s) return null; const m = String(s).match(/([0-9]{4})[^0-9]([0-9]{1,2})/); return m ? (+m[1]) * 12 + (+m[2]) : null; }
  function fmtMonths(m) { const y = Math.floor(m / 12), r = m % 12; return r ? y + '년 ' + r + '개월' : y + '년'; }
  function paintPeriods() {
    const d = new Date(), today = d.getFullYear() * 12 + (d.getMonth() + 1);
    const cur = (R.jobs || []).find(j => j.now) || (R.jobs || [])[0];
    const tenure = cur ? Math.max(0, today - ym2n(cur.from)) : 0;
    let total = 0;
    /* 경력 합계 = jobs + experience 중 count: true 인 것 (카드는 없이 타임라인에만 나오는 경력) */
    [...(R.jobs || []), ...(R.experience || []).filter(e => e.count)].forEach(j => {
      const f = ym2n(j.from); if (f == null) return;
      const t = j.now || !j.to ? today : ym2n(j.to);
      if (t != null && t >= f) total += t - f + 1;
    });
    const txt = { tenure: tenure + '개월', span: (S.months.length - tenureIdx) + '개월', career: fmtMonths(total) };   // span = 성과 데이터가 있는 운영 개월(운영 시작 달 ~ series.js 끝 달) — 오늘이 지나도 숫자와 어긋나지 않는다
    document.querySelectorAll('[data-auto]').forEach(el => { const v = txt[el.dataset.auto]; if (v) el.textContent = v; });
    if (total) R.profile.career = '실무 ' + txt.career;
  }

  /* ------------------------------------------------------------ 움직임 예산
     장식 애니메이션(숫자 반짝임 · 띠 쓸림 · 점 깜빡임 · 띠배너 흐름)은 (본판 2026-11-26 · 이 판 11-29 부터) 한 번만 돌고 쉰다
     (style.css 맨 끝 「장식 애니메이션은 한 번만」).
       · 화면 밖에서는 시작 전 그대로 멈춰 두었다가 화면에 들어올 때 그 한 번을 보여 주고
       · 다른 탭을 보고 있으면 멈춘다.
     이름은 예전 그대로 LOOPERS — 이제 끝없이 도는 것은 없다. */
  const LOOPERS = '.shine, .pulse, .job.is-now, .job-side .now, .gsweep, .gi-sweep, .mp-group.g-live i, .tk-track';
  function wireAnimBudget() {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('anim-idle', !e.isIntersecting)), { rootMargin: '150px 0px' });
      $$(LOOPERS).forEach(n => io.observe(n));
      // 장 넘김 판 끝 「다음 주제」 띠의 화살표 — topics.js 가 켤 때 만든다. 그 띠에 닿았을 때 두 번 밀어 보인다
      document.addEventListener('tm:ready', () => $$('.tm-end-a svg').forEach(n => io.observe(n)));
    }
    const hold = () => document.documentElement.classList.toggle('anim-hold', document.hidden);
    document.addEventListener('visibilitychange', hold); hold();
    // 띠배너가 한 바퀴를 마치면(처음 자리 — 둘째 묶음이 첫 자리에 온 모습과 같다) 움직임을 떼고 손으로 옆으로 밀어 볼 수 있게
    const tk = $('.ticker');
    if (tk) tk.addEventListener('animationend', e => { if (e.target.classList.contains('tk-track')) tk.classList.add('tk-done'); });
  }
  /* (2026-11-28 · 포트폴리오 본판 wireReplay 와 같음) 다시 보기 — 한 번 돌고 쉰 장식 · 효과(숫자 반짝임 · 쓸림 · 점, fx.js 의 테두리 빛 fxBeam · 흐르는 글자 fxFlow,
     장 넘김 첫 방문 카드의 안내 그림 pg…)는 그 칸에 마우스를 올리면 처음부터 한 번 더(끝난 것만 · 도는 중이면 그대로).
     CSS :hover 에서 애니메이션 이름을 바꾸는 방식은 마우스를 뗄 때 원래 이름으로 돌아가며 한 번 더 돌아서 쓰지 않는다. 마우스만.
     숫자 반짝임처럼 기다림(delay)이 있는 것은 기다림을 건너뛴다. (11-29) 장식 이름 · .rs-lead 더함(본판 f36e200 과 같게) */
  const REPLAY_HOSTS = '.mp, .hk .kpi, .rs-lead, .score, .gcard, .job, .grow-row, .fx-beam, .thesis, .pg-ways li';
  const REPLAY_NAMES = /^(shine|twinkle|jobsweep|nowpulse|gsweep|gisweep|fxBeam|fxFlow|pg[A-Z]\w*)$/;
  function wireReplay() {
    if (!Element.prototype.getAnimations) return;
    document.addEventListener('pointerover', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const host = e.target.closest && e.target.closest(REPLAY_HOSTS);
      if (!host || (e.relatedTarget && host.contains(e.relatedTarget))) return;   // 칸 안에서 움직인 것은 빼고, 밖에서 들어올 때만
      host.getAnimations({ subtree: true }).forEach(a => {
        if (a.playState !== 'finished' || !REPLAY_NAMES.test(a.animationName || '')) return;
        try { a.currentTime = a.effect.getTiming().delay || 0; a.play(); } catch (err) {}
      });
    }, { passive: true });
  }
  /* (2026-11-26 본판 f36e200 → 11-29 이 판) 본문 바로가기(index.html 맨 앞 .skip) — 키보드 첫 Tab 에 보이고, 누르면 상단 메뉴를 건너뛰어 본문(<main>)으로 초점.
     주소에 #main 을 남기지 않는다 — 장 넘김(topics.js) · 방문 분석(track.js)이 #영문 주소를 주제 · 절 이름으로 읽는다.
     스크롤판은 맨 위(첫 화면)로, 장 넘김은 지금 장 그대로 — 다음 Tab 은 지금 장의 첫 링크(다른 장은 inert 라 건너뜀) */
  function wireSkip() {
    const a = $('.skip'), main = $('main'); if (!a || !main) return;
    a.addEventListener('click', e => {
      e.preventDefault();
      if (!document.documentElement.classList.contains('tabmode')) scrollTo({ top: 0, behavior: 'auto' });
      // 초점을 받을 동안만 tabindex — 늘 달아 두면 본문 아무 데나 마우스로 누를 때마다 <main> 이 초점을 가져간다
      main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true });
      main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
    });
  }
  /* ------------------------------------------------------------ chrome */
  function wireChrome() {
    const root = document.documentElement; const label = $('#themeLabel');
    const names = { system: '자동', light: '라이트', dark: '다크' };
    const cur = () => root.getAttribute('data-theme') || 'system';
    const nameBtn = t => { const b = $('#themeBtn'); if (b) b.setAttribute('aria-label', `화면 테마 바꾸기 — 지금 ${names[t]}`); };   // 보이는 글자(지금 테마)를 이름에도
    label.textContent = names[cur()]; nameBtn(cur());
    /* 테마 단추 = 작은 창 — 테마(다크 · 라이트 · 자동) + 다크 바탕 밝기 4단계.
       예전엔 누를 때마다 자동 → 라이트 → 다크로 돌았다. 단추를 더하지 않아 상단 바 · 장 넘김 GNB 배치는 그대로.
       저장 psj-theme = dark · light · system(없으면 다크 — 머리 스크립트), psj-dim = 0 · 2 · 3(1 기본은 지움) — 포트폴리오 본판과 같은 출처라 함께 쓴다.
       밝기는 html[data-dim](style.css 「다크 바탕 밝기 4단계」). 테마를 바꿀 때는 고른 칸에서 원이 퍼지고(fx.js themeSwap), 밝기는 바로.
       창 안 키는 창에서 멈춰 장 넘김 방향키 · Space 와 겹치지 않는다 */
    const DIM = ['어둡게', '기본', '밝게', '더 밝게'], PAPER = ['#05080d', '#0a1019', '#131b27', '#1b2431'];
    const sysDark = matchMedia('(prefers-color-scheme: dark)');
    const dimOf = () => { const v = +(root.getAttribute('data-dim') || 1); return v >= 0 && v <= 3 ? v : 1; };
    const darkNow = () => cur() === 'dark' || (cur() === 'system' && sysDark.matches);
    const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e2) {} };
    const tBtn = $('#themeBtn');
    const pop = document.createElement('div');
    pop.className = 'theme-pop'; pop.id = 'themePop'; pop.hidden = true;
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '화면 테마 · 바탕 밝기');
    pop.innerHTML = '<p class="tp-h" id="tpThemeH">화면 테마</p>'
      + '<div class="tp-seg" role="group" aria-labelledby="tpThemeH">' + ['dark', 'light', 'system'].map(t => `<button type="button" data-t="${t}" aria-pressed="false">${names[t]}</button>`).join('') + '</div>'
      + '<p class="tp-h"><label for="tpDim">바탕 밝기</label><small id="tpDimNote">다크 화면</small></p>'
      + '<input type="range" id="tpDim" min="0" max="3" step="1">'
      + '<div class="tp-ticks" aria-hidden="true">' + DIM.map(n => `<span>${n}</span>`).join('') + '</div>';
    document.body.appendChild(pop);
    const range = $('#tpDim', pop), note = $('#tpDimNote', pop);
    tBtn.setAttribute('aria-haspopup', 'dialog'); tBtn.setAttribute('aria-expanded', 'false'); tBtn.setAttribute('aria-controls', 'themePop');
    const syncMeta = () => { const t = cur(), pc = PAPER[dimOf()]; $$('meta[name="theme-color"]').forEach(m => { m.content = t === 'light' ? '#f3f5f9' : (t === 'dark' || /dark/.test(m.media)) ? pc : '#f3f5f9'; }); };
    const sync = () => {
      const t = cur(), d = dimOf(), dk = darkNow();
      label.textContent = names[t]; nameBtn(t);
      $$('[data-t]', pop).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
      range.value = d; range.disabled = !dk; range.setAttribute('aria-valuetext', DIM[d]);
      note.textContent = dk ? DIM[d] : '다크에서만';
      pop.classList.toggle('tp-light', !dk);
      $$('.tp-ticks span', pop).forEach((s, i) => s.classList.toggle('on', i === d));
      syncMeta();
    };
    const place = () => {
      const r = tBtn.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, m = 8;
      let left, top;
      if (root.classList.contains('tm-wide')) { const g = tBtn.closest('.mast'); left = (g ? g.getBoundingClientRect().right : r.right) + m; top = r.bottom - ph; }   // 장 넘김 넓은 화면 — 왼쪽 GNB 바깥, 단추 높이에 맞춰
      else { left = r.right - pw; top = r.bottom + m; if (top + ph > innerHeight - m) top = r.top - ph - m; }
      pop.style.left = Math.round(Math.min(Math.max(m, left), innerWidth - pw - m)) + 'px';
      pop.style.top = Math.round(Math.min(Math.max(m, top), innerHeight - ph - m)) + 'px';
    };
    const openPop = () => { sync(); pop.hidden = false; tBtn.setAttribute('aria-expanded', 'true'); place(); const on = $('[data-t][aria-pressed="true"]', pop); (on || $('[data-t]', pop)).focus({ preventScroll: true }); };
    const closePop = refocus => { if (pop.hidden) return; pop.hidden = true; tBtn.setAttribute('aria-expanded', 'false'); if (refocus) tBtn.focus({ preventScroll: true }); setTimeout(hideBar, 0); };
    tBtn.addEventListener('click', () => { pop.hidden ? openPop() : closePop(); });
    pop.addEventListener('click', e => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      const next = b.dataset.t; if (next === cur()) return;
      const apply = () => {
        if (next === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', next);
        store('psj-theme', next);   // 「자동」도 적는다 — 안 적으면 다음에 다크로 시작한다
        sync();
        window.MOTION && window.MOTION.redrawAll();
      };
      // (2026-11-28 · 포트폴리오 본판과 같음) 고른 칸에서 원이 퍼지며 바뀐다(assets/fx.js themeSwap — View Transitions 가 없거나 효과를 끄면 바로 바뀜)
      if (window.FX && window.FX.themeSwap) window.FX.themeSwap(apply, b); else apply();
    });
    /* (2026-12-26, 본판 12-23) 뒤로 가기로 되살아난 화면(bfcache)은 머리 스크립트가 다시 돌지 않는다 — EN · 본판에서 바꾼 테마 · 밝기를 다시 읽는다 */
    addEventListener('pageshow', e => {
      if (!e.persisted) return;
      let t = null, d = null; try { t = localStorage.getItem('psj-theme'); d = localStorage.getItem('psj-dim'); } catch (err) { return; }
      t = t === 'light' || t === 'system' ? t : 'dark'; d = /^[023]$/.test(d || '') ? d : null;
      if (t === cur() && d === root.getAttribute('data-dim')) return;
      if (t === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
      if (d) root.setAttribute('data-dim', d); else root.removeAttribute('data-dim');
      sync();
      window.MOTION && window.MOTION.redrawAll();
    });
    range.addEventListener('input', () => {
      const v = +range.value;
      if (v === 1) root.removeAttribute('data-dim'); else root.setAttribute('data-dim', String(v));
      store('psj-dim', v === 1 ? null : String(v));
      sync();
    });
    pop.addEventListener('keydown', e => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });   // 장 넘김 키(← → Space)와 겹치지 않게
    pop.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = $$('button, input:not(:disabled)', pop), last = f[f.length - 1]; if ((!e.shiftKey && document.activeElement === last) || (e.shiftKey && document.activeElement === f[0])) { e.preventDefault(); closePop(true); } });   // 양 끝에서 Tab — 닫고 테마 단추로
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); closePop(true); } }, true);
    // 바깥 누름 → 닫기. 테마 전환 0.7초(fx-vt — 화면이 사진으로 덮여 무엇을 눌러도 html 로 잡힘) 동안은 닫지 않는다(연달아 고를 때 창이 닫히던 것)
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !root.classList.contains('fx-vt') && !pop.contains(e.target) && !tBtn.contains(e.target)) closePop(); }, true);
    pop.addEventListener('focusout', e => { if (!pop.hidden && e.relatedTarget && !pop.contains(e.relatedTarget) && e.relatedTarget !== tBtn) closePop(); });
    addEventListener('resize', () => closePop());
    document.addEventListener('tm:nav', () => closePop());
    document.addEventListener('tm:mode', () => closePop());
    (sysDark.addEventListener ? sysDark.addEventListener('change', sync) : sysDark.addListener(sync));
    sync();
    /* 인쇄 전 지연 로딩 이미지를 먼저 받는다 — 맨 위에서 바로 「PDF」를 누르면 아직 안 받은 이미지가 빈 칸으로 찍히던 것 방지.
       다 받았으면 바로, 아니면 최대 2.5초 기다렸다가 인쇄 창을 연다 */
    const loadLazy = () => {
      const imgs = $$('img[loading="lazy"]');
      imgs.forEach(i => { i.loading = 'eager'; });
      return Promise.all(imgs.filter(i => !i.complete).map(i => new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })));
    };
    /* (2026-11-05) 저장되는 PDF 파일 이름 — 크롬은 문서 제목을 기본 파일 이름으로 쓴다. 「전체 PDF」 · 「요약 PDF」가 같은 이름(「박성준 · 프리랜서 퍼포먼스 마케터」)으로
       저장돼 받는 쪽에서 구분이 안 되던 것 → 인쇄하는 동안만 「박성준_프리랜서_퍼포먼스마케터_전체(요약)_YYYYMM」으로 바꾸고 끝나면 되돌린다(Ctrl+P 도 beforeprint 로 같다) */
    let titleBefore = null;   // 장 넘김은 제목이 장마다 바뀌므로 인쇄 직전 제목을 적어 둔다
    const printTitle = () => {
      if (titleBefore == null) titleBefore = document.title;
      const d = new Date(), ym = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
      document.title = `박성준_프리랜서_퍼포먼스마케터_${document.body.classList.contains('print-short') ? '요약' : '전체'}_${ym}`;
    };
    addEventListener('beforeprint', printTitle);
    addEventListener('afterprint', () => { if (titleBefore != null) document.title = titleBefore; titleBefore = null; });
    const printAll = done => {
      const go = () => { printTitle(); window.print(); if (done) setTimeout(done, 1500); };   // done: afterprint 가 오지 않는 브라우저 대비
      const pend = loadLazy();
      if (!$$('img').some(i => !i.complete)) return go();
      document.documentElement.classList.add('is-preparing');
      Promise.race([pend, new Promise(r => setTimeout(r, 2500))]).then(() => { document.documentElement.classList.remove('is-preparing'); go(); });
    };
    addEventListener('beforeprint', loadLazy);   // Ctrl+P 로 바로 인쇄할 때도 가능한 만큼 받아 둔다
    $('#printBtn').addEventListener('click', () => printAll());
    /* (2026-09-20) 요약 인쇄 — 전체 리포트는 A4 24장이라 메일로 보내기 무겁다(2026-09-26 실측).
       누르면 첫 화면 · 서비스 · 결정적 수치 · 역량 · 진행 방식 · 업력 · 연락처만 남겨 13장으로 줄인다. */
    const sb = $('#shortBtn');
    /* (2026-09-26) 「요약 PDF」 — 예전에는 누르면 요약 모드만 켜지고 화면에는 아무 변화가 없어 고장 난 것처럼 보였다.
       이제 누르면 바로 요약본(첫 화면 · 성과 · 서비스 · 진행 방식 · 업력 · 문의)으로 인쇄 창을 띄우고, 끝나면 되돌린다. */
    if (sb) sb.addEventListener('click', () => {
      document.body.classList.add('print-short');
      const off = () => { document.body.classList.remove('print-short'); removeEventListener('afterprint', off); };
      addEventListener('afterprint', off);
      printAll(off);
    });
    document.addEventListener('click', async e => {
      const t = e.target.closest('a[data-tel]');
      if (t && !TOUCH) {                       // PC: 전화 앱 대신 번호를 복사
        e.preventDefault();
        const ok = await copyText(t.dataset.tel);
        if (ok) flashBtn(t); toast(ok ? `전화번호 ${t.dataset.tel} 를 복사했어요 — 휴대폰에서 누르면 바로 전화됩니다` : `전화번호: ${t.dataset.tel}`);
        return;
      }
      const c = e.target.closest('.cta-btn[data-copy], .dock-b[data-copy], .ask-copy[data-copy]');
      if (c) {
        const ok = await copyText(c.dataset.copy);
        if (ok) flashBtn(c); toast(ok ? c.dataset.toast : c.matches('.ask-copy') ? '복사하지 못했어요 — 위 네 가지를 메일에 적어 주세요' : `메일 주소: ${c.dataset.copy}`);
        return;
      }
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const span = b.querySelector('span'); const old = span.textContent;
      try { await navigator.clipboard.writeText(b.dataset.copy); span.textContent = '복사됨'; }
      catch (err) { span.textContent = b.dataset.copy; }
      setTimeout(() => span.textContent = old, 1600);
    });
    const links = $$('.mast nav a'); const secs = links.map(a => $(a.getAttribute('href')));
    const mast = $('.mast');
    // 메뉴 이동: 고정 헤더 높이(좁은 화면에서는 두 줄)를 빼고 섹션 제목이 바로 보이는 위치로
    /* 넓은 화면인데 메뉴가 두 줄로 접히면(글자 폭이 넓은 맑은 고딕 등) 첫 화면이 그만큼 밀린다 —
       그때만 이름 옆 꼬리표를 숨기고 버튼 여백을 줄여 한 줄로 되돌린다 */
    const setMastH = () => {
      mast.classList.remove('tight');
      if (innerWidth > 1100 && mast.offsetHeight > 64) mast.classList.add('tight');
      document.documentElement.style.setProperty('--mast-h', mast.offsetHeight + 'px');
    };
    setMastH(); addEventListener('resize', setMastH);
    /* 상단 바 · 오른쪽 목차 레일
       · PC(861px 이상 · 높이 501px 이상)는 내려도 상단 바가 그대로 있다. 첫 화면을 지나면 바 오른쪽 아래에 접기 탭(.mast-fold)이 나오고,
         누르면 접기 · 펴기(고른 상태는 localStorage psj-fl-mast-fold — 새로 열어도 유지). 첫 화면으로 올라오면 접어 두었어도 펼쳐 보인다
       · 휴대폰 · 태블릿은 아래로 내리면 상단 바를 위로 접고, 위로 조금 올리면 다시 내린다. 접혀도 아래 진행 막대(2px)는 남는다
       · PC 는 첫 화면을 지나면 오른쪽 끝에 세로 목차(구간 점 · 지금 구간 이름)도 나온다(style.css .rail)
       · 상단 바에 키보드 초점이 있을 때는 접지 않는다 */
    const hideMQ = matchMedia('(max-width: 860px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)');
    const railMQ = matchMedia('(min-width: 861px) and (min-height: 501px)');
    const th = () => innerHeight * (railMQ.matches ? 0.8 : 0.6);   // 이보다 위(첫 화면)에서는 접지 않고 레일도 숨긴다
    const rail = el('nav', { class: 'rail', 'aria-label': '구간 목차' },
      links.map(a => `<a href="${a.getAttribute('href')}"><span class="rl">${a.textContent.trim()}</span><i aria-hidden="true"></i></a>`).join(''));
    document.body.appendChild(rail);
    const rlinks = $$('a', rail);
    let mastFold = false;
    try { mastFold = localStorage.getItem('psj-fl-mast-fold') === '1'; } catch (err) {}
    const foldBtn = el('button', { class: 'mast-fold', type: 'button', 'data-fold': 'mast' }, '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span>');
    mast.appendChild(foldBtn);
    const paintFold = () => {
      const t = mastFold ? '상단 메뉴 펴기' : '상단 메뉴 접기';
      foldBtn.setAttribute('aria-expanded', String(!mastFold)); foldBtn.setAttribute('aria-label', t); foldBtn.title = t;
      foldBtn.lastChild.textContent = mastFold ? '메뉴' : '접기';
    };
    paintFold();
    // 구간으로 갈 때 — 도착했을 때 상단 바가 접혀 있으면 그 높이를 빼지 않는다(빼면 구간 위에 빈 띠가 남는다).
    // PC = 접어 두었을 때만, 휴대폰 · 태블릿 = 아래로 갈 때(위로 가면 바가 다시 내려온다)
    const goY = t => {
      const raw = t.getBoundingClientRect().top + scrollY - 8;
      const f = document.activeElement, open = mast.contains(f) && kb(f);   // 키보드로 메뉴에 있으면 접어 두었어도 바가 펼쳐져 있다
      const hides = raw >= th() && (railMQ.matches ? mastFold && !open : hideMQ.matches && raw > scrollY);
      return Math.max(0, hides ? raw : raw - mast.offsetHeight);
    };
    links.concat(rlinks).forEach(a => a.addEventListener('click', e => {
      const t = $(a.getAttribute('href')); if (!t) return;
      e.preventDefault();
      const y = a.getAttribute('href') === '#top' ? 0 : goY(t);
      scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
      try { history.replaceState(null, '', a.getAttribute('href')); } catch (err) {}
    }));
    // 왼쪽 위 이름(박성준 Growth Report 2026)을 누르면 맨 위로
    $('.mast .id').addEventListener('click', e => {
      e.preventDefault(); scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      try { history.replaceState(null, '', '#top'); } catch (err) {}
    });
    let lastC = -2, flashT = 0;
    const spy = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      mast.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
      const y = scrollY + 120; let c = -1;
      secs.forEach((sec, i) => { if (sec && sec.offsetTop <= y) c = i; });
      links.forEach((a, i) => a.setAttribute('aria-current', String(i === c)));
      rlinks.forEach((a, i) => { a.setAttribute('aria-current', String(i === c)); a.classList.toggle('past', i < c); });
      rail.style.setProperty('--rp', c > 0 ? (c / (rlinks.length - 1)).toFixed(3) : 0);
      // 휴대폰 메뉴는 옆으로 넘치므로, 지금 구간의 탭이 메뉴 가운데에 보이게 밀어 준다(PC 는 넘치지 않아 그대로)
      if (c !== lastC) {
        lastC = c;
        // 레일 — 구간이 바뀌면 그 이름을 1.6초 보여 준다(평소엔 점만, 마우스를 올리면 전체 이름)
        rail.classList.add('flash'); clearTimeout(flashT); flashT = setTimeout(() => rail.classList.remove('flash'), 1600);
        const a = links[c], nav = a && a.parentElement;
        if (a && innerWidth <= 620 && nav.scrollWidth > nav.clientWidth + 1) nav.scrollTo({ left: nav.scrollLeft + a.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - a.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    };
    addEventListener('scroll', spy, { passive: true }); spy();
    // 상단 바 접기 · 레일 보이기. 마우스로 메뉴를 누른 뒤 남는 초점으로는 접기를 막지 않는다(키보드 초점만)
    const kb = n => { try { return n.matches(':focus-visible'); } catch (err) { return true; } };
    let lastY = scrollY, acc = 0;
    const hideBar = () => {
      const yy = scrollY, dy = yy - lastY; lastY = yy;
      const past = yy >= th(), f = document.activeElement, kbIn = mast.contains(f) && kb(f);
      root.classList.toggle('rail-on', railMQ.matches && past);
      root.classList.toggle('past-hero', past);   // 「맨 위로」 버튼(wireTop)도 이 기준으로 나온다
      root.classList.toggle('mast-fold-on', railMQ.matches && past);   // 접기 탭은 첫 화면을 지나서만
      if (railMQ.matches) { root.classList.toggle('mast-off', mastFold && past && pop.hidden && !(kbIn && f !== foldBtn)); acc = 0; return; }   // 테마 창이 열려 있는 동안에는 접지 않는다
      if (!hideMQ.matches || !past || kbIn) { root.classList.remove('mast-off'); acc = 0; return; }
      acc = (dy > 0) === (acc > 0) ? acc + dy : dy;   // 방향이 바뀌면 처음부터 센다 — 손가락 떨림(몇 px)으로 깜빡이지 않게
      if (acc > 24) root.classList.add('mast-off'); else if (acc < -24) root.classList.remove('mast-off');
    };
    addEventListener('scroll', hideBar, { passive: true }); addEventListener('resize', hideBar); hideBar();
    mast.addEventListener('focusin', hideBar); mast.addEventListener('focusout', () => setTimeout(hideBar, 0));
    foldBtn.addEventListener('click', () => {
      mastFold = !mastFold;
      try { localStorage.setItem('psj-fl-mast-fold', mastFold ? '1' : '0'); } catch (err) {}
      paintFold(); hideBar();
    });
    // 휴대폰 메뉴 줄 양 끝 흐림 — 왼쪽으로 넘겼으면 왼쪽 끝도, 끝까지 넘겼으면 오른쪽은 흐리지 않는다(style.css .nav-l · .nav-end, 2026-10-26)
    const nav = $('.mast nav');
    const edge = () => { const max = nav.scrollWidth - nav.clientWidth; nav.classList.toggle('nav-l', nav.scrollLeft > 4); nav.classList.toggle('nav-end', nav.scrollLeft >= max - 4); };
    nav.addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge); edge();
  }

  /* ------------------------------------------------------------ 카드 머리 줄 구분점
     좁은 화면에서 proj-meta 가 꺾이면 줄 끝이나 줄 머리에 「·」 만 남던 것 — 그 점만 숨긴다.
     창 폭 · 글꼴이 바뀌면 다시 보고, 인쇄할 때는 모두 되살린다(인쇄 폭은 화면과 달라서) */
  function tidyMeta() {
    const seps = $$('.proj-meta > span[aria-hidden="true"]');
    seps.forEach(s => { s.style.display = ''; s.style.visibility = ''; });
    seps.forEach(s => {
      const p = s.previousElementSibling, n = s.nextElementSibling;
      if (p && s.offsetTop > p.offsetTop + 6) s.style.display = 'none';
      else if (n && n.offsetTop > s.offsetTop + 6) s.style.visibility = 'hidden';
    });
  }
  function wireMeta() {
    let raf = 0;
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tidyMeta); };
    tidyMeta(); addEventListener('resize', again);
    document.fonts?.ready.then(again);
    addEventListener('beforeprint', () => $$('.proj-meta > span[aria-hidden="true"]').forEach(s => { s.style.display = ''; s.style.visibility = ''; }));
    addEventListener('afterprint', again);
  }

  /* ------------------------------------------------------------ 떠 있는 연락 버튼 */
  function wireDock() {
    const P = R.profile;
    const dock = el('div', { class: 'dock', role: 'region', 'aria-label': '연락하기' }, `
      <button class="dock-b is-mail" type="button" data-copy="${P.email}" data-toast="메일 주소를 복사했어요 — ${P.email}">${ICON.mail}<span>메일 주소 복사</span></button>
      <a class="dock-b is-tel" href="tel:${P.phone.replace(/-/g, '')}" data-tel="${P.phone}">${ICON.phone}<span>${TOUCH ? '전화하기' : P.phone}</span></a>`);
    document.body.appendChild(dock);
    const hero = $('.hero'), contact = $('#contact');
    let pastHero = false, atContact = false;
    // dock-on — 「맨 위로」 버튼이 연락 버튼 바로 위로 비켜 앉는다(style.css .totop)
    const upd = () => { const on = pastHero && !atContact; dock.classList.toggle('on', on); document.documentElement.classList.toggle('dock-on', on); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { pastHero = !en.isIntersecting; upd(); }, { threshold: 0 }).observe(hero);
      new IntersectionObserver(([en]) => { atContact = en.isIntersecting; upd(); }, { threshold: 0.15 }).observe(contact);
    }
  }

  /* ------------------------------------------------------------ 맨 위로 (2026-11-05)
     첫 화면을 지나면(wireChrome 의 past-hero) 오른쪽 아래에 작은 원 버튼. 연락 버튼이 떠 있으면 그 위로 비켜 앉는다.
     휴대폰(상단 바가 접히는 폭)은 읽는 동안 본문을 가리지 않게 — 아래로 내리는 중엔 숨고, 위로 올려 상단 바가 다시 내려올 때 · 페이지 끝(at-end)에서 나온다.
     둘레 링 = 읽은 만큼(상단 바 진행 막대와 같은 --p). 인쇄에서는 숨긴다 */
  function wireTop() {
    const b = el('button', { class: 'totop', type: 'button', 'aria-label': '맨 위로', title: '맨 위로' },
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 2.5h9"/><path d="M8 13.5V6"/><path d="M4.5 9.5 8 6l3.5 3.5"/></svg>');
    document.body.appendChild(b);
    b.addEventListener('click', e => {
      scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      try { history.replaceState(null, '', '#top'); } catch (err) {}
      if (!e.detail) { const first = $('.mast .id'); if (first) first.focus({ preventScroll: true }); }   // 키보드로 눌렀으면 초점도 맨 위(이름)로
    });
    const mast = $('.mast'), root = document.documentElement;
    const ring = () => {
      b.style.setProperty('--p', mast.style.getPropertyValue('--p') || 0);
      root.classList.toggle('at-end', scrollY + innerHeight >= root.scrollHeight - 120);
    };
    addEventListener('scroll', ring, { passive: true }); addEventListener('resize', ring); ring();
  }

  /* ------------------------------------------------------------ boot */
  applyAngle();
  paintPeriods();
  renderTicker();
  renderHero();
  renderBoard();
  renderGrowth();
  renderShowcase();
  renderPerf();
  renderProjects();
  renderPillars();
  renderServices();
  renderProcess();
  renderCareer();
  renderArchive();
  renderRest();
  renderScores();
  wireChrome();
  wireDock();
  wireTop();
  wireAnimBudget();
  wireReplay();
  wireSkip();
  wireMeta();
  /* (본판 cad92e2 → 이 판 12-23) <br> 로 나눈 문장을 줄마다 한 칸(.tw-seg)으로 — style.css 의 줄바꿈 맞춤(text-wrap: balance)이 문장마다 따로 먹게 */
  $$('main .hook, main .lede').forEach(p => {
    if (!p.querySelector(':scope > br') || p.querySelector('.tw-seg')) return;
    const parts = p.innerHTML.split(/<br\s*\/?>/i);
    if (parts.length < 2 || parts.some(s => /<\/?(?:div|p|ul|li)\b/i.test(s))) return;
    p.innerHTML = parts.map(s => `<span class="tw-seg">${s}</span>`).join('');
  });
  onFirstView($('#kpis'), () => setTimeout(() => rollNumbers($('#kpis')), reduceMotion ? 0 : 200), 0.2);
  onFirstView($('#perfChart'), () => drawPerf(true), 0.2);
  // (본판 2026-12-03 c4b306b → 이 판 12-05) 부팅 가림 떼기 — 다 그린 뒤 두 프레임째 그림 직전. 첫 프레임에 ResizeObserver 가 건 맞춤(rAF)이
  // 같은 프레임에 먼저 적용되게(본판에서 한 프레임만 기다리면 1280×720 첫 화면 배율이 보인 뒤에 바뀌었다). index.html 머리 스크립트 · style.css 맨 끝 「부팅 가림」
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('booting')));
})();
