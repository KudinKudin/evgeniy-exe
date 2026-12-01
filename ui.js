// Человек попросил систему «меньше анимации» — уважаем это
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============ Меню ============
const menu = document.getElementById('menu');
const openBtn = document.getElementById('menu-open');
const closeBtn = document.getElementById('menu-close');
const backdrop = document.getElementById('menu-backdrop');
const links = document.querySelectorAll('.menu__link');

function setMenu(open) {
  menu.classList.toggle('is-open', open);
  openBtn.setAttribute('aria-expanded', String(open));
  (open ? closeBtn : openBtn).focus({ preventScroll: true });
}

openBtn.addEventListener('click', () => setMenu(true));
closeBtn.addEventListener('click', () => setMenu(false));
backdrop.addEventListener('click', () => setMenu(false));
// Пункт меню: меню закрывается, в карточке открывается нужная вкладка
links.forEach((link) => link.addEventListener('click', (e) => {
  e.preventDefault();
  setMenu(false);
  selectTab(Number(link.dataset.tab));
}));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false);
});

// ============ Вкладки карточки ============
const tabs = [...document.querySelectorAll('.card__tab')];
const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
const cardIndex = document.getElementById('card-index');
const cardBody = document.getElementById('card-body');
let activeTab = 0;
let switching = null;   // таймер текущей смены, чтобы быстрые клики не ломали анимацию

// ============ Модули: прогресс-бары ============
// cubic-bezier(0.16, 1, 0.3, 1) в виде функции — чтобы полоса и число
// двигались по одной и той же кривой и шли синхронно.
function cubicBezier(x1, y1, x2, y2) {
  const at = (s, a, b) => 3 * a * (1 - s) ** 2 * s + 3 * b * (1 - s) * s ** 2 + s ** 3;
  return (t) => {
    let lo = 0, hi = 1, s = t;
    for (let i = 0; i < 24; i++) {          // ищем s, при котором x(s) = t
      if (at(s, x1, x2) < t) lo = s; else hi = s;
      s = (lo + hi) / 2;
    }
    return at(s, y1, y2);
  };
}
const ease = cubicBezier(0.16, 1, 0.3, 1);
const BAR_DURATION = 1200;
const BAR_STAGGER = 120;

const modules = [...document.querySelectorAll('.module')].map((el) => ({
  value: Number(el.dataset.value),
  fill: el.querySelector('.module__fill'),
  pct: el.querySelector('.module__pct'),
}));
let barsFrame = 0;

function runBars() {
  cancelAnimationFrame(barsFrame);
  if (reduceMotion) {                            // без анимации — сразу итоговые значения
    modules.forEach((m) => {
      m.fill.style.transform = `scaleX(${m.value / 100})`;
      m.pct.textContent = `${m.value}%`;
    });
    return;
  }
  const start = performance.now();
  const tick = (now) => {
    let running = false;
    modules.forEach((m, i) => {
      const t = Math.min(Math.max((now - start - i * BAR_STAGGER) / BAR_DURATION, 0), 1);
      if (t < 1) running = true;
      const v = m.value * ease(t);
      m.fill.style.transform = `scaleX(${v / 100})`;
      m.pct.textContent = `${Math.round(v)}%`;
    });
    if (running) barsFrame = requestAnimationFrame(tick);
  };
  tick(start);                                   // сразу ставим всё в 0
  barsFrame = requestAnimationFrame(tick);
}

// ============ Статусы с «…»: многоточие бегает . → .. → … ============
const DOTS = ['.', '..', '…'];
const dotted = [...document.querySelectorAll('.module__status')]
  .filter((el) => el.textContent.trim().endsWith('…'))
  .map((el) => {
    const base = el.textContent.trim().slice(0, -1);
    el.textContent = base;
    const dots = document.createElement('span');
    dots.className = 'dots';
    dots.textContent = '…';
    el.append(dots);
    return { el, base, dots };
  });
let dotStep = 0;
if (!reduceMotion) {
  setInterval(() => {
    dotStep = (dotStep + 1) % DOTS.length;
    dotted.forEach((d) => { d.dots.textContent = DOTS[dotStep]; });
  }, 450);
}

// ============ Пасхалка: тап по «AI-автоматизация» ============
const egg = document.querySelector('.module[data-egg]');
if (egg) {
  const status = egg.querySelector('.module__status');
  const original = [...status.childNodes];
  let eggTimer = null;
  const trigger = () => {
    clearTimeout(eggTimer);
    status.replaceChildren('не торопи, идёт установка');
    eggTimer = setTimeout(() => status.replaceChildren(...original), 2000);
  };
  egg.addEventListener('click', trigger);
  egg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trigger(); }
  });
}

function selectTab(next, { focus = false } = {}) {
  if (next === activeTab || next < 0 || next >= tabs.length) return;
  const prev = activeTab;
  activeTab = next;

  tabs.forEach((t, i) => {
    const on = i === next;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
  });
  if (focus) tabs[next].focus();
  // на узком экране докручиваем ряд вкладок, чтобы активная была видна
  // (scrollLeft, а не scrollIntoView — тот может сдвинуть всю страницу)
  const tabRow = tabs[next].parentElement;
  const t = tabs[next];
  if (t.offsetLeft < tabRow.scrollLeft) tabRow.scrollLeft = t.offsetLeft;
  else if (t.offsetLeft + t.offsetWidth > tabRow.scrollLeft + tabRow.clientWidth) {
    tabRow.scrollLeft = t.offsetLeft + t.offsetWidth - tabRow.clientWidth;
  }
  cardIndex.textContent = `//0${next + 1}`;

  // старый контент: исчезает со сдвигом 8px (200ms), потом новый проявляется (300ms)
  clearTimeout(switching);
  panels.forEach((p, i) => { if (i !== prev) { p.hidden = true; p.classList.remove('is-leaving', 'is-entering'); } });
  const oldPanel = panels[prev];
  oldPanel.classList.remove('is-entering');
  oldPanel.classList.add('is-leaving');

  switching = setTimeout(() => {
    oldPanel.hidden = true;
    oldPanel.classList.remove('is-leaving');
    cardBody.scrollTop = 0;
    const newPanel = panels[next];
    newPanel.hidden = false;
    newPanel.classList.add('is-entering');
    newPanel.addEventListener('animationend', () => newPanel.classList.remove('is-entering'), { once: true });
    if (next === 0) runBars();                   // при каждом открытии «Модулей» бары заполняются заново
  }, 200);
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(i));
  // стрелки ←/→ переключают вкладки с клавиатуры
  tab.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') selectTab((activeTab + 1) % tabs.length, { focus: true });
    if (e.key === 'ArrowLeft') selectTab((activeTab + tabs.length - 1) % tabs.length, { focus: true });
  });
});

// ============ Экран загрузки ============
const BOOT_LINES = [
  '> запуск Евгений.exe v30.0',
  '> загрузка модулей… ок',
  '> проверка обновлений… найдено 3',
  '> предупреждение: версия beta',
  '> готово',
];
const CHAR_MS = 25;
const LINE_PAUSE_MS = 250;
const END_PAUSE_MS = 400;
const FADE_MS = 600;

const root = document.documentElement;
const boot = document.getElementById('boot');
const bootLines = document.getElementById('boot-lines');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bootFinished = false;

// Карточка появляется (анимация из шаблона) и сразу заполняются бары
function revealCard() {
  root.classList.remove('is-booting');
  if (activeTab === 0) runBars();
}

function finishBoot() {
  if (bootFinished) return;
  bootFinished = true;
  try { sessionStorage.setItem('evg-booted', '1'); } catch { /* приватный режим — не страшно */ }
  boot.classList.add('is-done');                 // растворяется за 600ms
  setTimeout(revealCard, FADE_MS);
}

async function typeBoot() {
  if (reduceMotion) {                            // без печати: все строки сразу, секунда на прочтение
    BOOT_LINES.forEach((t) => {
      const line = document.createElement('div');
      line.className = 'boot__line';
      line.textContent = t;
      bootLines.append(line);
    });
    await wait(1000);
    finishBoot();
    return;
  }
  const cursor = document.createElement('span');
  cursor.className = 'boot__cursor';
  for (let i = 0; i < BOOT_LINES.length; i++) {
    const line = document.createElement('div');
    line.className = 'boot__line';
    const text = document.createTextNode('');
    line.append(text, cursor);
    bootLines.append(line);
    for (const ch of BOOT_LINES[i]) {
      if (bootFinished) return;
      text.data += ch;
      await wait(CHAR_MS);
    }
    await wait(i < BOOT_LINES.length - 1 ? LINE_PAUSE_MS : END_PAUSE_MS);
  }
  finishBoot();
}

if (root.classList.contains('is-booting')) {
  boot.addEventListener('click', finishBoot);    // тап — пропустить
  typeBoot();
} else {
  revealCard();
}

// ============ Фон: второй (размытый) слой видео на десктопе ============
// Тот же файл, запускается вместе с основным и подтягивается к нему,
// если разойдутся больше чем на 0.3 сек.
const mainVideo = document.getElementById('bg-video');
const blurVideo = document.getElementById('bg-video-blur');
const desktop = window.matchMedia('(min-width: 768px)');

function attachBlur() {
  if (!desktop.matches || blurVideo.src) return;   // на мобильном не грузим лишнее
  blurVideo.src = mainVideo.currentSrc || mainVideo.src;
  blurVideo.preload = 'auto';
  blurVideo.currentTime = mainVideo.currentTime;
  if (!mainVideo.paused) blurVideo.play().catch(() => {});
}

function syncBlur() {
  if (!blurVideo.src) return;
  if (Math.abs(blurVideo.currentTime - mainVideo.currentTime) > 0.3) {
    blurVideo.currentTime = mainVideo.currentTime;
  }
}

mainVideo.addEventListener('play', () => { if (blurVideo.src) blurVideo.play().catch(() => {}); });
mainVideo.addEventListener('pause', () => { if (blurVideo.src) blurVideo.pause(); });
mainVideo.addEventListener('timeupdate', syncBlur);
desktop.addEventListener('change', attachBlur);
attachBlur();

// ============ Если автозапуск видео заблокирован ============
// iPhone в режиме энергосбережения не даёт видео стартовать само.
// Тогда виден poster.jpg, а при первом касании экрана пробуем запустить ещё раз.
function tryPlay() {
  [mainVideo, blurVideo].forEach((v) => {
    if (!v.src || !v.paused) return;
    try {
      const p = v.play();
      if (p) p.catch(() => {});
    } catch { /* браузер снова отказал — остаётся постер */ }
  });
}
['touchstart', 'pointerdown'].forEach((type) =>
  document.addEventListener(type, tryPlay, { once: true, passive: true, capture: true }));
