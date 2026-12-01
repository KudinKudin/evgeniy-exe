// Карточка — это «окно» на преломлённую копию фонового видео.
// Каждый кадр перерисовываем видео в canvas внутри карточки,
// а SVG-фильтр (#liquid-glass-refraction) преломляет его при отрисовке.

const card = document.querySelector('[data-glass-card]');
const video = document.getElementById('bg-video');
const container = document.getElementById('dup-video-container');
const canvas = document.getElementById('dup-image');

// Копия остаётся 1× даже на retina: стоимость SVG-фильтра растёт с числом пикселей,
// а сквозь стекло видно мягкое преломление — 4× работы фильтра ничего не дают.
const DUP_PIXEL_RATIO = 1;

// Десктоп (≥768px): фон — это два слоя (размытый cover + чёткий contain по центру).
// Рисуем в canvas ту же композицию, чтобы стекло преломляло то, что реально видно.
const desktop = window.matchMedia('(min-width: 768px)');
const BLUR_PX = 40;
const BLUR_SCALE = 1.1;

// В Safari canvas и фильтр не запускаем вовсе: карточка получает .is-fallback
// (обычное матовое стекло через backdrop-filter, см. styles.css).
const isWebKit = document.documentElement.classList.contains('is-webkit');
if (isWebKit && card) card.classList.add('is-fallback');

if (!isWebKit && card && video && container && canvas) {
  const ctx = canvas.getContext('2d');

  const frame = () => {
    requestAnimationFrame(frame);

    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const iw = video.videoWidth, ih = video.videoHeight;
    if (!iw || !ih) return;

    // Копия размером с ЭКРАН, а не с карточку — намеренно. Фильтр сдвигает каждый
    // цветовой канал на разное расстояние, поэтому на краях отфильтрованного элемента
    // видны резкие цветные полосы. При размере экрана эти полосы оказываются за
    // пределами карточки, и внутри видно только чистое преломление.
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    container.style.left = `${-rect.left}px`;
    container.style.top = `${-rect.top}px`;
    container.style.width = `${vw}px`;
    container.style.height = `${vh}px`;

    const w = Math.round(vw * DUP_PIXEL_RATIO);
    const h = Math.round(vh * DUP_PIXEL_RATIO);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    try {
      if (desktop.matches) {
        ctx.clearRect(0, 0, w, h);

        // 1) нижний слой: cover, увеличен в 1.1 раза от центра, размыт на 40px
        const cover = Math.max(vw / iw, vh / ih);
        const sw = vw / cover, sh = vh / cover;
        const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
        const bw = w * BLUR_SCALE, bh = h * BLUR_SCALE;
        ctx.filter = `blur(${BLUR_PX * DUP_PIXEL_RATIO}px)`;
        ctx.drawImage(video, sx, sy, sw, sh, (w - bw) / 2, (h - bh) / 2, bw, bh);

        // 2) верхний слой: contain, по центру
        ctx.filter = 'none';
        const contain = Math.min(vw / iw, vh / ih) * DUP_PIXEL_RATIO;
        const dw = iw * contain, dh = ih * contain;
        ctx.drawImage(video, 0, 0, iw, ih, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        // мобильный: одно видео, object-fit: cover
        ctx.filter = 'none';
        const cover = Math.max(vw / iw, vh / ih);
        const sw = vw / cover, sh = vh / cover;
        const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
      }
    } catch {
      // кадр может быть ещё не готов к отрисовке — просто пропускаем
    }
  };

  requestAnimationFrame(frame);
}
