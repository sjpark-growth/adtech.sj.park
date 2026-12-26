/* =========================================================================
   모션 영상 — 실제 데이터로 움직이는 캔버스 장면 + 영상 플레이어
   · 가상 해상도 1280×720 에 그리고 화면 크기에 맞춰 확대/축소
   · data.js 의 video 에 mp4 경로가 있으면 같은 플레이어로 실제 영상을 재생
   ========================================================================= */
(function () {
  'use strict';
  const VW = 1280, VH = 720;
  const FS = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  const FN = '"Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow",' + FS;
  const FM = '"Cascadia Mono","SF Mono",Consolas,monospace';
  const C = {
    bg: '#0b1320', panel: '#111c2f', panel2: '#17253d', line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.16)',
    ink: '#eef2f9', ink2: '#aab7cb', ink3: '#6c7d95', accent: '#8b9bff', accentD: '#5b6cf0',
    c1p: '#4a93ea', c3p: '#ee7a45', cnv: '#22b985', csm: '#e0a52c', good: '#46c97c', warn: '#f0b54a', bad: '#ef6b6b', before: '#56657c',
    sheet: '#16402d', sheetInk: '#bfe8cf',
  };
  const S = window.SERIES;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const fmt = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const ml = m => `${m.slice(2, 4)}.${+m.slice(5)}`;
  const N = S.months.length, TEN = S.months.indexOf(S.tenureStart);
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));

  /* ------------------------------------------------------------ drawing kit */
  function kit(ctx) {
    const g = { ctx };
    g.font = (size, weight = 500, kind = 'sans') => {
      ctx.font = `${weight} ${size}px ${kind === 'num' ? FN : kind === 'mono' ? FM : FS}`;
      try { ctx.fontStretch = kind === 'num' ? 'semi-condensed' : 'normal'; } catch (e) {}
    };
    g.text = (str, x, y, o = {}) => {
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      g.font(o.size || 20, o.weight || 500, o.font || 'sans');
      ctx.fillStyle = o.color || C.ink; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
      if (o.ls != null) try { ctx.letterSpacing = o.ls + 'px'; } catch (e) {}
      ctx.fillText(str, x, y); const w = ctx.measureText(str).width; ctx.restore(); return w;
    };
    g.measure = (str, size, weight, kind) => { ctx.save(); g.font(size, weight, kind); const w = ctx.measureText(str).width; ctx.restore(); return w; };
    g.rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h); };
    g.box = (x, y, w, h, o = {}) => {
      if (w <= 0.5 || h <= 0.5) return;
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      g.rr(x, y, w, h, o.r == null ? 8 : o.r);
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); }
      ctx.restore();
    };
    g.line = (x1, y1, x2, y2, o = {}) => {
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      ctx.strokeStyle = o.color || C.line2; ctx.lineWidth = o.w || 1; ctx.lineCap = 'round';
      if (o.dash) ctx.setLineDash(o.dash);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
    };
    g.circle = (x, y, r, o = {}) => {
      if (r <= 0) return; ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 2; ctx.stroke(); }
      ctx.restore();
    };
    g.arc = (x, y, r, a0, a1, o = {}) => {
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.strokeStyle = o.color; ctx.lineWidth = o.w || 10; ctx.lineCap = o.cap || 'butt'; ctx.stroke(); ctx.restore();
    };
    // 진행도만큼 그리는 꺾은선. 끝점 좌표를 돌려준다
    g.poly = (pts, o = {}) => {
      const good = pts.filter(Boolean); if (good.length < 2) return null;
      const p = o.progress == null ? 1 : o.progress; const total = good.length - 1, upto = p * total;
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      ctx.strokeStyle = o.color || C.ink; ctx.lineWidth = o.w || 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (o.dash) ctx.setLineDash(o.dash);
      ctx.beginPath(); ctx.moveTo(good[0][0], good[0][1]);
      const k = Math.floor(upto);
      for (let i = 1; i <= k; i++) ctx.lineTo(good[i][0], good[i][1]);
      let head = good[k];
      if (k < total) { const a = good[k], b = good[k + 1], f = upto - k; head = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; ctx.lineTo(head[0], head[1]); }
      ctx.stroke(); ctx.restore();
      return head;
    };
    // 개선 구간 강조선: from 이후 구간이 오른쪽으로 갈수록 흰색에 가까워지고 굵어진다
    g.polyGlow = (pts, o = {}) => {
      const p = o.progress == null ? 1 : o.progress, total = pts.length - 1, upto = p * total, from = o.from || 0;
      const c0 = hex(o.c0 || C.accent), c1 = hex(o.c1 || '#ffffff');
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      let head = pts[0];
      for (let k = 0; k < total && k < upto; k++) {
        const a = pts[k], b = pts[k + 1]; const f = Math.min(1, upto - k);
        const e = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; head = e;
        if (k < from) { ctx.strokeStyle = o.cb || C.before; ctx.lineWidth = o.w0 || 3; ctx.globalAlpha = .8; }
        else { const q = (k - from) / Math.max(1, total - from - 1); const c = mix(c0, c1, Math.pow(q, 1.3)); ctx.strokeStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.lineWidth = lerp(o.w0 || 3, o.w1 || 7, q); ctx.globalAlpha = 1; }
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
      }
      ctx.restore(); return head;
    };
    g.area = (pts, baseY, o = {}) => {
      const good = pts.filter(Boolean); if (good.length < 2) return;
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
      const grad = ctx.createLinearGradient(0, Math.min(...good.map(p => p[1])), 0, baseY);
      grad.addColorStop(0, o.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(good[0][0], baseY);
      good.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(good[good.length - 1][0], baseY); ctx.closePath(); ctx.fill(); ctx.restore();
    };
    g.alpha = (a, fn) => { if (a <= 0.001) return; ctx.save(); ctx.globalAlpha *= a; fn(); ctx.restore(); };
    g.pop = (p, cx, cy, fn) => {
      if (p <= 0.001) return; const sc = lerp(0.82, 1, E.back(clamp(p)));
      ctx.save(); ctx.globalAlpha *= clamp(p * 1.6); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy); fn(); ctx.restore();
    };
    g.shift = (dx, dy, fn) => { ctx.save(); ctx.translate(dx, dy); fn(); ctx.restore(); };
    g.clip = (x, y, w, h, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); fn(); ctx.restore(); };
    g.check = (x, y, s, color, p = 1) => {
      if (p <= 0) return; ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, s * 0.15); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const pts = [[x - s * .32, y + s * .02], [x - s * .06, y + s * .28], [x + s * .36, y - s * .26]];
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      const a = clamp(p * 2), b = clamp(p * 2 - 1);
      ctx.lineTo(lerp(pts[0][0], pts[1][0], a), lerp(pts[0][1], pts[1][1], a));
      if (b > 0) ctx.lineTo(lerp(pts[1][0], pts[2][0], b), lerp(pts[1][1], pts[2][1], b));
      ctx.stroke(); ctx.restore();
    };
    g.arrow = (x1, y1, x2, y2, o = {}) => {
      const p = o.progress == null ? 1 : o.progress; if (p <= 0) return;
      const x = lerp(x1, x2, p), y = lerp(y1, y2, p);
      g.line(x1, y1, x, y, { color: o.color || C.ink3, w: o.w || 2, alpha: o.alpha });
      const a = Math.atan2(y2 - y1, x2 - x1), s = o.head || 9;
      ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha); ctx.fillStyle = o.color || C.ink3; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - s * Math.cos(a - .45), y - s * Math.sin(a - .45)); ctx.lineTo(x - s * Math.cos(a + .45), y - s * Math.sin(a + .45)); ctx.closePath(); ctx.fill(); ctx.restore();
    };
    g.kicker = (str, x = 64, y = 74) => g.text(str, x, y, { size: 15, weight: 600, color: C.ink3, font: 'mono', ls: 1.5 });
    g.pill = (str, x, y, o = {}) => {
      const size = o.size || 16; const w = g.measure(str, size, o.weight || 600) + (o.padX || 14) * 2; const h = size + (o.padY || 9) * 2;
      const bx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
      g.box(bx, y, w, h, { fill: o.fill || C.panel2, r: o.r == null ? h / 2 : o.r, stroke: o.stroke, alpha: o.alpha });
      g.text(str, bx + w / 2, y + h / 2 + size * 0.36, { size, weight: o.weight || 600, color: o.color || C.ink, align: 'center', alpha: o.alpha });
      return w;
    };
    // 전후 비교 가로 막대
    g.beforeAfter = (x, y, w, label, from, to, max, o = {}) => {
      const p = o.progress == null ? 1 : o.progress; const h = o.h || 26;
      g.text(label, x, y - 10, { size: o.labelSize || 17, weight: 600, color: C.ink2 });
      g.box(x, y, w, h, { fill: 'rgba(255,255,255,.05)', r: 6 });
      g.box(x, y, w * from / max, h, { stroke: C.before, lw: 1.5, r: 6, dash: [5, 4] });
      const cur = lerp(from, to, E.inOut(p));
      g.box(x, y, Math.max(8, w * cur / max), h, { fill: o.color || C.accent, r: 6 });
      const lbl = `${fmt(from, o.dec || 0)}${o.unit || ''} → ${fmt(cur, o.dec || 0)}${o.unit || ''}`;
      g.text(lbl, x + w + 16, y + h * 0.75, { size: o.valSize || 22, weight: 600, font: 'num', color: C.ink, align: 'left' });
    };
    return g;
  }

  // 월 축 좌표계
  function monthAxis(x, w) { const step = w / N; return { step, X: i => x + (i + 0.5) * step }; }
  function drawMonthTicks(g, ax, y, alpha = 1) {
    S.months.forEach((m, i) => {
      if (!(m.endsWith('-01') || i === TEN || i === N - 1 || +m.slice(5) === 7 && m.startsWith('2026'))) return;
      g.text(ml(m), ax.X(i), y, { size: 13, color: i === TEN ? C.accent : C.ink3, align: 'center', font: 'num', alpha, weight: i === TEN ? 700 : 500 });
    });
  }
  function tenureLine(g, ax, y1, y2, alpha = 1) {
    const x = ax.X(TEN) - ax.step / 2;
    g.line(x, y1, x, y2, { color: C.accent, w: 2, alpha });
    g.text('운영 시작 25.7', x + 8, y1 + 16, { size: 14, weight: 700, color: C.accent, alpha });
  }

  /* ------------------------------------------------------------ scenes */
  const SCENES = {};

  /* 화면에 나오는 장면 셋(cp1 · cp3 · naver) */
  /* 4 · 쿠팡 1P */
  SCENES.cp1 = {
    duration: 13, poster: 11.6,
    chapters: [[0, '쿠팡 1P 로켓 월별 ROAS — 25년 12월부터 12개월 연속 운영 전 최고치(1,635%) 상회'], [7, '26년 7–8월, 전년 같은 달보다 광고비는 줄이고 전환매출은 늘림'], [10, '브랜드 키워드 비중은 낮추고, 전환율은 두 배로']],
    draw(g, t) {
      const A = 1 - seg(t, 6.6, 7.2);
      g.kicker(t < 7 ? 'COUPANG 1P · ROAS 월별 (순수 ROAS)' : t < 10 ? 'YoY · 26.7–8 vs 25.7–8' : 'QUALITY');
      g.alpha(A, () => {
        const ax = monthAxis(110, 1060), base = 540, top = 130, Y = v => base - (v - 1000) / (2300 - 1000) * (base - top);
        [1200, 1635, 2000].forEach(v => { const hi = v === 1635; g.line(110, Y(v), 1170, Y(v), { color: hi ? 'rgba(70,201,124,.5)' : C.line, w: hi ? 2 : 1, dash: hi ? [8, 6] : null }); g.text(fmt(v) + '%', 98, Y(v) + 5, { size: 13, color: hi ? C.good : C.ink3, align: 'right', font: 'num' }); });
        g.text('운영 전 최고 1,635%', 1170, Y(1635) - 8, { size: 13, color: C.good, align: 'right' });
        tenureLine(g, ax, top - 20, base);
        drawMonthTicks(g, ax, base + 28);
        const pts = S.roas.cp1.map((v, i) => [ax.X(i), Y(v)]);
        const pr = E.inOut(seg(t, 0.3, 5.6));
        g.area(pts.slice(0, Math.max(2, Math.ceil(pr * (N - 1)) + 1)), base, { color: 'rgba(74,147,234,.25)' });
        const head = g.polyGlow(pts, { progress: pr, from: TEN, c0: C.c1p, c1: '#ffffff', w0: 3, w1: 7.5 });
        const upto = pr * (N - 1);
        let streak = 0;
        S.roas.cp1.forEach((v, i) => { if (i > upto) return; const on = i >= 11 && v >= 1635; if (on) streak++; g.circle(pts[i][0], pts[i][1], on ? 6 : 4, { fill: on ? C.good : C.c1p, stroke: C.bg, lw: 2 }); });
        if (head) g.circle(head[0], head[1], 8, { fill: C.ink });
        if (upto >= 11) g.alpha(seg(t, 2.8, 3.3), () => {
          const x = pts[11][0], y = pts[11][1];
          g.pill('25.12 · 운영 전 최고치 돌파', x, y - 58, { size: 15, fill: 'rgba(70,201,124,.18)', color: C.good, align: 'center' });
        });
        g.text('연속', 1170, 104, { size: 18, color: C.ink2, align: 'right' });
        g.text(`${streak}개월`, 1170, 70, { size: 34, weight: 600, font: 'num', align: 'right', color: streak ? C.good : C.ink3 });
      });
      const B = seg(t, 7, 10), aB = E.out(seg(t, 7, 7.5)) * (1 - seg(t, 9.6, 10.1));
      g.alpha(aB, () => {
        [['광고비', 100, 84.6, C.ink3, '−15.4%'], ['전환매출', 100, 120.4, C.c1p, '+20.4%']].forEach(([lb, a, b, col, d], k) => {
          const y = 210 + k * 150, cur = lerp(a, b, E.inOut(seg(t, 7.4 + k * .3, 9 + k * .3)));
          g.text(lb, 140, y - 18, { size: 22, weight: 700 });
          g.box(140, y, 820 * a / 130, 56, { stroke: C.before, dash: [6, 5], lw: 1.5, r: 8 });
          g.box(140, y, 820 * cur / 130, 56, { fill: col, r: 8 });
          g.text(d, 1000, y + 44, { size: 46, weight: 600, font: 'num', color: k ? C.good : C.ink2 });
        });
        g.text('점선 = 25년 7–8월 (100)', 140, 540, { size: 16, color: C.ink3 });
      });
      g.alpha(E.out(seg(t, 10, 10.5)), () => {
        const p = E.inOut(seg(t, 10.3, 12));
        [['브랜드 키워드 비중', 19.5, 9.7, '%', 1, C.c1p, '운영 전 6개월 → 26.11'], ['전환율 CVR', 9.0, 17.7, '%', 1, C.good, '25.7 → 26.7 · 운영 보고서']].forEach(([lb, a, b, u, d, col, s], k) => {
          const cx = 380 + k * 520, cy = 330, r = 130;
          const cur = lerp(a, b, p);
          g.arc(cx, cy, r, -Math.PI / 2, Math.PI * 1.5, { color: 'rgba(255,255,255,.07)', w: 22 });
          g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cur / (k ? 25 : 25), { color: col, w: 22, cap: 'round' });
          g.text(fmt(cur, d) + u, cx, cy + 18, { size: 56, weight: 600, font: 'num', align: 'center' });
          g.text(lb, cx, cy + r + 58, { size: 22, weight: 700, align: 'center' });
          g.text(`${fmt(a, d)}${u} → ${fmt(b, d)}${u}  ·  ${s}`, cx, cy + r + 88, { size: 16, color: C.ink2, align: 'center' });
        });
      });
    },
  };

  /* 5 · 쿠팡 윙 */
  SCENES.cp3 = {
    duration: 13, poster: 11.8,
    chapters: [[0, '쿠팡 윙 광고비 — 25년 12월 최저로 줄였다가 다시 키움 (운영 전 평균 = 100)'], [6.2, '1P 가 못 잡는 구성으로 재편 + 신규 고객 확보 광고'], [9.6, '26년 7–8월, 전년 같은 달 대비 광고비 +32.8% → 전환매출 +100.2%']],
    draw(g, t) {
      const A = 1 - seg(t, 5.8, 6.3);
      g.kicker(t < 6.2 ? 'COUPANG WING · 광고비 규모 (운영 전 평균 = 100)' : t < 9.6 ? 'REBUILD' : 'YoY · 26.7–8 vs 25.7–8');
      g.alpha(A, () => {
        const ax = monthAxis(110, 1060), base = 360, top = 120, Y = v => base - v / 200 * (base - top);
        g.line(110, Y(100), 1170, Y(100), { color: C.line2, dash: [6, 5] }); g.text('100', 98, Y(100) + 5, { size: 13, color: C.ink3, align: 'right', font: 'num' });
        S.index.cp3Spend.forEach((v, i) => {
          const p = E.out(seg(t, 0.3 + i * 0.16, 0.8 + i * 0.16)); if (p <= 0) return;
          const h = (base - Y(v)) * p, bw = ax.step - 12;
          const col = i < TEN ? C.before : i >= 11 ? C.c3p : 'rgba(238,122,69,.45)';
          g.box(ax.X(i) - bw / 2, base - h, bw, h, { fill: col, r: 5 });
        });
        tenureLine(g, ax, top - 20, base);
        g.alpha(seg(t, 2.4, 2.9), () => g.pill('25.12 최저 · 30', ax.X(11), Y(30) - 50, { size: 14, align: 'center', fill: 'rgba(255,255,255,.08)', color: C.ink2 }));
        g.alpha(seg(t, 3.8, 4.3), () => g.pill(S.months[N - 1].slice(2, 4) + '.' + (+S.months[N - 1].slice(5)) + ' · ' + S.index.cp3Spend[N - 1], ax.X(N - 1), Y(S.index.cp3Spend[N - 1]) - 50, { size: 14, align: 'right', fill: 'rgba(238,122,69,.2)', color: C.c3p }));
        // ROAS 라인 (아래 패널)
        const b2 = 560, t2 = 420, Y2 = v => b2 - (v - 350) / (1000 - 350) * (b2 - t2);
        g.line(110, Y2(473.6), 1170, Y2(473.6), { color: 'rgba(239,107,107,.55)', dash: [6, 5], w: 1.5 });
        g.text('운영 전 저점 474%', 1170, Y2(473.6) + 20, { size: 13, color: C.bad, align: 'right' });
        g.text('ROAS', 98, t2 + 4, { size: 13, color: C.ink3, align: 'right' });
        g.polyGlow(S.roas.cp3.map((v, i) => [ax.X(i), Y2(v)]), { progress: E.inOut(seg(t, 0.6, 5.2)), from: TEN, c0: C.c3p, c1: '#ffffff', w0: 2.5, w1: 6 });
        drawMonthTicks(g, ax, b2 + 26);
      });
      g.alpha(E.out(seg(t, 6.2, 6.7)) * (1 - seg(t, 9.3, 9.8)), () => {
        const p = seg(t, 6.4, 8.4);
        for (let k = 0; k < 24; k++) {
          const c = k % 6, r = Math.floor(k / 6);
          const sx = 150 + (k % 8) * 70, sy = 160 + Math.floor(k / 8) * 80;
          const tx = 420 + c * 44, ty = 260 + r * 44;
          const q = E.inOut(clamp(p * 1.4 - k * 0.015));
          g.box(lerp(sx, tx, q), lerp(sy, ty, q), 38, 38, { fill: k % 3 ? 'rgba(238,122,69,.75)' : 'rgba(238,122,69,.45)', r: 6 });
        }
        g.alpha(seg(t, 8, 8.5), () => {
          g.box(404, 244, 296, 206, { stroke: C.c3p, lw: 2.5, r: 14 });
          g.text('20~30개입 업번들', 552, 490, { size: 22, weight: 700, align: 'center' });
          g.text('1P 객단가가 낮던 품목을 윙 전용 구성으로', 552, 520, { size: 16, color: C.ink2, align: 'center' });
        });
        g.alpha(seg(t, 8.2, 8.8), () => {
          g.box(780, 250, 400, 190, { fill: C.panel, r: 14, stroke: C.line });
          g.pill('NCA', 808, 276, { size: 14, fill: 'rgba(139,155,255,.16)', color: C.accent });
          g.text('신규 구매 고객 확보 광고', 808, 346, { size: 22, weight: 700 });
          g.text('CAC 기준으로 입찰 · 세그먼트 조정', 808, 380, { size: 17, color: C.ink2 });
          g.text('26.7 윙 광고비의 24%', 808, 414, { size: 17, color: C.ink2 });
        });
      });
      g.alpha(E.out(seg(t, 9.6, 10.1)), () => {
        [['광고비', 100, 132.8, C.ink3, '+32.8%'], ['전환매출', 100, 200.2, C.c3p, '+100.2%']].forEach(([lb, a, b, col, d], k) => {
          const y = 200 + k * 150, cur = lerp(a, b, E.inOut(seg(t, 9.9 + k * .3, 11.4 + k * .3)));
          g.text(lb, 140, y - 18, { size: 22, weight: 700 });
          g.box(140, y, 760 * a / 210, 56, { stroke: C.before, dash: [6, 5], lw: 1.5, r: 8 });
          g.box(140, y, 760 * cur / 210, 56, { fill: col, r: 8 });
          g.text(d, 940, y + 44, { size: 46, weight: 600, font: 'num', color: k ? C.good : C.ink2 });
        });
        g.text('점선 = 25년 7–8월 (100) · ROAS 437% → 659% (+222%p)', 140, 530, { size: 16, color: C.ink3 });
      });
    },
  };

  /* 6 · 네이버 */
  SCENES.naver = {
    duration: 13, poster: 11.8,
    chapters: [[0, '파워링크·쇼핑검색에 몰려 있던 브랜드 키워드를 걷어냄'], [4.8, '지면별 효율을 평탄화한 뒤 쇼핑검색 예산 비중 40% → 70%'], [8.8, 'GFA ROAS 304% → 594% (+290%p) · 상반기 광고비 +56.9%에 전환매출 +64.9%']],
    draw(g, t) {
      g.kicker(t < 4.8 ? 'NAVER · 브랜드 키워드 비중' : t < 8.8 ? 'BUDGET MIX · 운영 보고서' : 'RESULT');
      g.alpha(1 - seg(t, 4.4, 4.9), () => {
        [['쇼핑검색', 53.9, 26.9], ['파워링크', 67.2, 11.3]].forEach(([lb, a, b], k) => {
          const y = 190 + k * 170, p = E.inOut(seg(t, 0.6 + k * .4, 3.2 + k * .4)), cur = lerp(a, b, p);
          g.text(lb, 140, y - 20, { size: 24, weight: 700 });
          g.box(140, y, 800, 70, { fill: 'rgba(255,255,255,.05)', r: 10 });
          g.box(140, y, 800 * cur / 100, 70, { fill: 'rgba(239,107,107,.75)', r: 10 });
          g.box(140 + 800 * cur / 100 + 4, y, 800 - 800 * cur / 100 - 4, 70, { fill: 'rgba(34,185,133,.35)', r: 10 });
          g.text(`${cur < 22 ? '' : '브랜드 '}${fmt(cur, 1)}%`, 160, y + 45, { size: 22, weight: 700 });
          g.text('일반·경쟁 키워드', 925, y + 45, { size: 18, color: C.ink, align: 'right', weight: 600 });
          g.text(`${fmt(a, 1)}% → ${fmt(b, 1)}%`, 1180, y + 46, { size: 26, weight: 600, font: 'num', align: 'right', alpha: seg(t, 2.6 + k * .4, 3.2 + k * .4) });
        });
        g.text('운영 전 6개월 평균 → 26년 11월 · 광고비 기준', 140, 540, { size: 16, color: C.ink3 });
      });
      g.alpha(E.out(seg(t, 4.8, 5.3)) * (1 - seg(t, 8.4, 8.9)), () => {
        const p = E.inOut(seg(t, 5.4, 7.4)); const share = lerp(0.4, 0.7, p);
        const cx = 400, cy = 330, r = 150;
        g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share, { color: C.cnv, w: 54 });
        g.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * share + 0.03, Math.PI * 1.5 - 0.03, { color: 'rgba(255,255,255,.14)', w: 54 });
        g.text(fmt(share * 100) + '%', cx, cy + 18, { size: 58, weight: 600, font: 'num', align: 'center' });
        g.text('쇼핑검색 예산 비중', cx, cy + 52, { size: 17, color: C.ink2, align: 'center' });
        g.text('지면별 ROAS 를 먼저 평탄화', 700, 270, { size: 26, weight: 700 });
        g.text('효율이 비슷해진 뒤에야 규모가 큰 지면으로', 700, 310, { size: 18, color: C.ink2 });
        g.text('예산을 옮겨도 전체 효율이 떨어지지 않습니다.', 700, 338, { size: 18, color: C.ink2 });
        g.text('성별 · 연령 · 지면 · 시간 · 지역 가중치 반영', 700, 392, { size: 18, color: C.ink3 });
      });
      g.alpha(E.out(seg(t, 8.8, 9.3)), () => {
        const p = E.inOut(seg(t, 9.1, 10.8));
        const base = 520, maxH = 320;
        [['운영 전 6개월', 304, C.before], ['26.9–11', lerp(304, 594, p), C.cnv]].forEach(([lb, v, col], k) => {
          const x = 170 + k * 220, h = maxH * v / 650;
          g.box(x, base - h, 150, h, { fill: col, r: 8 });
          g.text(fmt(v) + '%', x + 75, base - h - 16, { size: 34, weight: 600, font: 'num', align: 'center' });
          g.text(lb, x + 75, base + 32, { size: 17, color: C.ink2, align: 'center' });
        });
        g.text('GFA ROAS', 170, 150, { size: 20, weight: 700, color: C.ink2 });
        g.alpha(seg(t, 10.4, 11), () => {
          g.box(700, 200, 480, 250, { fill: C.panel, r: 14, stroke: C.line });
          g.text('26년 상반기 · 전년 동기 대비', 730, 244, { size: 17, color: C.ink2 });
          g.text('광고비', 730, 306, { size: 20, color: C.ink2 }); g.text('+56.9%', 1150, 310, { size: 38, weight: 600, font: 'num', align: 'right', color: C.ink2 });
          g.text('전환매출', 730, 380, { size: 20, color: C.ink2 }); g.text('+64.9%', 1150, 386, { size: 46, weight: 600, font: 'num', align: 'right', color: C.good });
          g.text('늘린 만큼 더 빠르게 따라온 매출', 730, 428, { size: 16, color: C.ink3 });
        });
      });
    },
  };

  /* ------------------------------------------------------------ player */
  const players = [];
  const ICON_PLAY = '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="2.5" width="3" height="11" rx="1"/><rect x="9.5" y="2.5" width="3" height="11" rx="1"/></svg>';
  const ICON_REPLAY = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v2.5h2.5"/></svg>';
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function mount(host, opt) {
    const stage = host.querySelector('.stage') || host;
    const scene = SCENES[opt.scene];
    const isVideo = !!opt.video;
    const title = host.closest('.proj')?.querySelector('h3')?.textContent || '모션 영상';
    host.setAttribute('role', 'group'); host.setAttribute('aria-label', `영상: ${title}`); host.tabIndex = 0;
    // 영상 위: 배지·큰 재생 버튼 / 영상 아래: 자막 줄·조작부 (자막이 화면을 가리지 않게)
    stage.insertAdjacentHTML('beforeend', `
      <span class="badge">${isVideo ? 'VIDEO' : 'MOTION · 실제 데이터'}</span>
      <button class="bigplay" type="button" aria-label="재생"><span>${ICON_PLAY}</span></button>`);
    host.insertAdjacentHTML('beforeend', `
      <div class="cap" aria-hidden="true"></div>
      <div class="ctl">
        <button class="pbtn" type="button" aria-label="재생">${ICON_PLAY}</button>
        <div class="bar" role="slider" aria-label="재생 위치" aria-valuemin="0" tabindex="-1"><div class="trk"><div class="fil"></div></div></div>
        <span class="time">0:00</span>
      </div>`);
    const cap = host.querySelector('.cap'), pbtn = host.querySelector('.pbtn'), big = host.querySelector('.bigplay');
    const bar = host.querySelector('.bar'), fil = host.querySelector('.fil'), time = host.querySelector('.time');

    const P = { host, playing: false, userPaused: false, t: 0, last: 0, raf: 0, visible: false, inView: false, dur: scene ? scene.duration : 0 };
    let media = null, canvas = null, ctx = null, g = null, W = 0, H = 0, dpr = 1;

    if (isVideo) {
      media = document.createElement('video');
      Object.assign(media, { muted: true, playsInline: true, loop: true, preload: 'metadata' });
      media.src = opt.video; stage.appendChild(media);
      media.addEventListener('loadedmetadata', () => { P.dur = media.duration || 0; ui(); });
      media.addEventListener('timeupdate', () => { P.t = media.currentTime; ui(); });
      media.addEventListener('error', () => { cap.textContent = `영상을 불러오지 못했습니다 (${opt.video}) — 경로를 확인해 주세요`; });
    } else if (scene) {
      canvas = document.createElement('canvas'); stage.appendChild(canvas);
      ctx = canvas.getContext('2d'); g = kit(ctx);
      // 챕터 눈금
      scene.chapters.slice(1).forEach(([ct]) => { const d = document.createElement('i'); d.className = 'chap'; d.style.left = (ct / scene.duration * 100) + '%'; host.querySelector('.trk').appendChild(d); });
      P.t = scene.poster || 0;
    }

    // r = ResizeObserver 가 준 크기(없으면 직접 잰다). 크기 · 배율이 그대로면 캔버스를 다시 만들지 않는다 — 다시 만들면 배치가 깨져
    // 다음 플레이어의 측정이 강제 배치가 됐다(11-20 트레이스: 「주요 업무」 플레이어 9개가 한꺼번에 117ms)
    let sizeKey = '', pend = null, pendT = 0;
    function applySize(q) { sizeKey = q.k; dpr = q.d; W = q.w; H = q.h; canvas.width = W * dpr; canvas.height = H * dpr; render(); }
    function flushSize() { if (pendT) { cancelIdleCallback(pendT); pendT = 0; } if (pend) { const q = pend; pend = null; if (q.k !== sizeKey) applySize(q); } }
    function resize(r) {
      if (!canvas) return;
      if (!r) r = stage.getBoundingClientRect();
      const d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      const q = { w, h, d, k: w + 'x' + h + '@' + d };
      if (q.k === sizeKey) { pend = null; return; }
      // 화면에 전혀 안 걸친 플레이어는 한가할 때 다시 그린다 — 장 넘김 도중 「주요 업무」 플레이어 10개가 한 프레임에 몰려 0.1초가 걸렸다(11-20).
      // 그때까지 캔버스는 예전 그림을 늘려 보여 주고, 화면에 걸치는 순간(IntersectionObserver) 바로 다시 그린다
      // (2026-11-26) 처음 그리기도 같게 — 예전엔 첫 크기(sizeKey 빈 값)만은 바로 그려, 첫 로드 때 화면 밖 「주요 업무」 플레이어 10개를 한꺼번에 그렸다(4배 감속 약 0.4초)
      if (!P.inView && window.requestIdleCallback) { pend = q; if (!pendT) pendT = requestIdleCallback(() => { pendT = 0; flushSize(); }, { timeout: 2000 }); return; }
      pend = null; applySize(q);
    }
    function render() {
      if (!ctx || !W) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const sc = Math.min(W / VW, H / VH) * dpr; const ox = (canvas.width - VW * sc) / 2, oy = (canvas.height - VH * sc) / 2;
      ctx.setTransform(sc, 0, 0, sc, ox, oy);
      // 은은한 격자 배경
      ctx.save(); ctx.globalAlpha = 0.5;
      for (let x = 0; x <= VW; x += 64) { ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.fillRect(x, 0, 1, VH); }
      ctx.restore();
      try { scene.draw(g, P.t); } catch (e) { console.error(e); }
      ui();
    }
    // (11-20) 매 프레임 글자 · 단추 내용을 바꾸면 여러 단으로 나뉜 장 전체 배치를 다시 계산했다(프레임마다 9~25ms) — 바뀐 것만 쓰고, 막대는 transform 으로
    let uiTxt = '', uiNow = -1, uiMax = -1, uiPlay = null;
    function ui() {
      const d = P.dur || 1; fil.style.transform = `scaleX(${clamp(P.t / d).toFixed(4)})`;
      const txt = `${mmss(Math.min(P.t, d))} / ${mmss(d)}`; if (txt !== uiTxt) { uiTxt = txt; time.textContent = txt; }
      const mx = Math.round(d), nw = Math.round(P.t);
      if (mx !== uiMax) { uiMax = mx; bar.setAttribute('aria-valuemax', String(mx)); }
      if (nw !== uiNow) { uiNow = nw; bar.setAttribute('aria-valuenow', String(nw)); }
      if (scene) {
        let c = ''; for (const [ct, s] of scene.chapters) if (P.t >= ct) c = s;
        if (cap.textContent !== c) cap.textContent = c;
      }
      if (uiPlay !== P.playing) { uiPlay = P.playing; pbtn.innerHTML = P.playing ? ICON_PAUSE : ICON_PLAY; pbtn.setAttribute('aria-label', P.playing ? '일시정지' : '재생'); }
      host.classList.toggle('playing', P.playing || P.t > 0.05 && !isVideo && P.started);
    }
    function frame(now) {
      if (!P.playing) return;
      const dt = Math.min(0.1, (now - P.last) / 1000); P.last = now;
      P.t += dt;
      if (P.t >= P.dur + 1.4) P.t = 0; // 마지막 장면을 잠깐 보여준 뒤 처음부터
      render();
      P.raf = requestAnimationFrame(frame);
    }
    function play(user) {
      if (user) P.userPaused = false;
      if (P.playing) return; P.playing = true; P.started = true;
      if (media) { media.play().catch(() => { P.playing = false; ui(); }); ui(); return; }
      if (P.t >= P.dur - 0.05 || (!P.everPlayed && P.t === (scene.poster || 0))) P.t = 0;
      P.everPlayed = true;
      P.last = performance.now(); P.raf = requestAnimationFrame(frame); ui();
    }
    function pause(user) {
      if (user) P.userPaused = true;
      if (!P.playing) return; P.playing = false;
      if (media) media.pause(); cancelAnimationFrame(P.raf); ui();
    }
    function seek(sec) {
      P.t = clamp(sec, 0, P.dur); P.started = true;
      if (media) media.currentTime = P.t; else render();
    }
    P.play = play; P.pause = pause; P.render = render;

    big.addEventListener('click', e => { e.stopPropagation(); play(true); });
    pbtn.addEventListener('click', e => { e.stopPropagation(); P.playing ? pause(true) : play(true); });
    stage.addEventListener('click', e => { if (e.target.closest('.bigplay')) return; P.playing ? pause(true) : play(true); });
    const scrub = e => { const r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * P.dur); };
    bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); const was = P.playing; pause(); scrub(e);
      // (2026-12-23) pointercancel — 휴대폰에서 막대를 누른 채 화면을 밀면 pointerup 이 오지 않아 영상이 멈춘 채 남고 듣개가 쌓였다
      const mv = ev => scrub(ev), up = () => { bar.removeEventListener('pointermove', mv); ['pointerup', 'pointercancel'].forEach(t => bar.removeEventListener(t, up)); if (was) play(); };
      bar.addEventListener('pointermove', mv); ['pointerup', 'pointercancel'].forEach(t => bar.addEventListener(t, up)); });
    host.addEventListener('keydown', e => {
      if (e.target !== host) return; // 안쪽 버튼은 자체 동작을 따른다
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); P.playing ? pause(true) : play(true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seek(P.t + 2); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(P.t - 2); }
    });

    // (11-20) 크기는 ResizeObserver 가 준 값으로(직접 재면 강제 배치) — 0(장 넘김에서 화면 밖 판을 그리지 않는 동안)이면 넘어가고, 같으면 resize 가 넘어간다
    if ('ResizeObserver' in window) new ResizeObserver(es => {
      const r = es[es.length - 1].contentRect;
      if (!r.width || !r.height) return;
      resize(r);
    }).observe(stage);
    resize();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => {
        P.inView = e.isIntersecting; if (P.inView) flushSize();   // 미뤄 둔 크기 바꿈이 있으면 지금
        P.visible = e.intersectionRatio >= 0.55;
        if (P.visible && !P.userPaused && !reduceMotion && document.visibilityState === 'visible') play(false);
        if (e.intersectionRatio < 0.2) pause(false);
      }), { threshold: [0, 0.2, 0.55, 0.8] }).observe(host);
    }
    players.push(P);
    return P;
  }

  /* (2026-12-23) 화면에 보이던 영상 이어서 — 탭에 돌아올 때 · 대시보드 창을 닫을 때(app.js closeDemo). 읽는 사람이 직접 멈춘 것 · 동작 줄이기 · 창이 열린 동안은 그대로 */
  function resumeVisible() {
    const m = document.getElementById('demoModal');
    if (reduceMotion || document.visibilityState !== 'visible' || (m && !m.hidden)) return;
    players.forEach(p => { if (p.visible && !p.userPaused) p.play(false); });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) players.forEach(p => p.pause(false)); else resumeVisible(); });

  window.MOTION = {
    scenes: SCENES,
    mount,
    pauseAll: () => players.forEach(p => p.pause(false)),   // (2026-12-23) 「직접 멈춤」으로 적지 않는다 — 대시보드 창을 한 번 열면 그 뒤 영상이 저절로 재생되지 않았다
    resumeVisible,
    redrawAll: () => players.forEach(p => p.render && p.render()),
  };
})();
