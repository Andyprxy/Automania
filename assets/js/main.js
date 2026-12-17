const ribbon = document.querySelector('.ribbon');
const menu = document.querySelector('.menu-toggle');
if (menu) {
  document.documentElement.classList.add('nav-ready');
  const setOpen = open => {
    ribbon.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  ribbon.querySelector(".main-nav")?.addEventListener("click", event => {
    if (event.target.closest("a")) setOpen(false);
  });
  menu.addEventListener('click', () => setOpen(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ribbon.classList.contains('menu-open')) {
      setOpen(false);
      menu.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!ribbon.contains(e.target)) setOpen(false);
  });
  matchMedia('(min-width:1180px)').addEventListener('change', () => setOpen(false));
}
const focusChoice = document.querySelector('#focus-choice');
focusChoice?.addEventListener('change', () => {
  for (const panel of document.querySelectorAll('[data-match]')) panel.hidden = panel.dataset.match !== focusChoice.value;
});
const workList = document.getElementById('work-list');
if (workList) {
  const kind = document.getElementById('case-kind'),
    type = document.getElementById('case-type');
  function filter() {
    let count = 0;
    for (const item of workList.children) {
      item.hidden = kind.value !== 'All statuses' && item.dataset.kind !== kind.value || type.value !== 'All types' && item.dataset.case !== type.value;
      if (!item.hidden) count++;
    }
    document.getElementById('work-count').textContent = count + ' project' + (count === 1 ? '' : 's');
    document.getElementById('no-work').hidden = count > 0;
  }
  kind.addEventListener('change', filter);
  type.addEventListener('change', filter);
}
