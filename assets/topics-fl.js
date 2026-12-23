/* 프리랜서판 장 넘김에만 — 연락 단추 자리 옮기기(topics-fl.css ①, 2026-11-18 시험 페이지 topics.html 에서 시작 · 2026-11-28 index.html 「장으로 보기」로)
   넓은 화면 = 왼쪽 GNB 이름 오른쪽, 좁은 화면 = 아래 진행 막대 오른쪽 끝(둘 다 아이콘 두 개). topics.js 가 창 폭에 따라 html.tm-wide 를
   켜고 끄므로 html 의 class 가 바뀔 때마다 다시 놓는다. 단추 자체 · 클릭 처리(app.js wireDock · 복사 · 전화)는 그대로 두고 자리만 옮긴다.
   (2026-11-28) 장 넘김을 끄면(「스크롤로 보기」 — topics.js stop 이 아래 막대 .tm-dock 를 지운다) 단추를 body 로 되돌린다 —
   단추를 처음 찾은 것으로 잡아 둔다(매번 새로 찾으면 막대와 함께 지워진 뒤라 못 찾아 스크롤판에서 연락 단추가 사라졌다) */
(() => {
  const root = document.documentElement;
  let dock = null;
  const place = () => {
    dock = dock || document.querySelector('.dock'); if (!dock) return;
    // 아이콘만 보이므로 이름을 붙인다(읽기 프로그램 · 마우스 말풍선)
    dock.querySelectorAll('.dock-b').forEach(b => {
      if (b.dataset.flName) return;
      b.dataset.flName = b.matches('.is-tel') ? '전화 ' + (b.dataset.tel || b.textContent.trim()) : b.textContent.trim();
      b.setAttribute('aria-label', b.dataset.flName); b.title = b.dataset.flName;
    });
    const deck = root.classList.contains('tabmode'), wide = deck && root.classList.contains('tm-wide');
    const id = document.querySelector('.mast .id'), bar = deck ? document.querySelector('body > .tm-dock') : null;
    if (wide && id) { if (dock.previousElementSibling !== id) id.after(dock); }   // 탭 차례도 이름 → 연락 → 주제 목록
    else if (!wide && bar) { if (dock.parentElement !== bar) bar.appendChild(dock); }
    else if (dock.parentElement !== document.body) document.body.appendChild(dock);
  };
  place();
  const t0 = document.title, fixTitle = () => { document.title = document.title.replace('박성준 · Growth Report 2026', t0); };   // topics.js 는 본판과 같은 파일이라 제목의 본판 이름을 여기서 바꾼다
  document.addEventListener('tm:nav', fixTitle); document.addEventListener('tm:ready', fixTitle);
  new MutationObserver(place).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('tm:stop', place);
  document.addEventListener('tm:ready', place);
})();
