// 轮播指示区：左右箭头 + 一列可横滑的条目 + 「n / N」计数器 + 底部进度条。
// 传了 thumbs（缩略图地址）就用小图卡片，没传就用原来的小圆点（工坊四站沿用圆点）。
export function createCarouselControls(host, playback, {
  names = [],
  previous = '上一件',
  next = '下一件',
  thumbs = null,
  onChange,
} = {}) {
  const count = names.length || playback.count || 0;
  const controls = document.createElement('nav');
  controls.className = 'carousel-controls';
  controls.setAttribute('aria-label', '切换展示');

  const items = names
    .map((name, i) => {
      const src = Array.isArray(thumbs) ? thumbs[i] : null;
      const label = `第 ${i + 1} 件：${name}`;
      if (!src) return `<button type="button" class="terra-dot" data-carousel-index="${i}" aria-label="${label}"></button>`;
      // 缩略图只是装饰，名称留在按钮的 aria-label 上
      return `<button type="button" class="terra-dot terra-thumb" data-carousel-index="${i}" aria-label="${label}" title="${name}">`
        + `<img src="${src}" alt="" loading="lazy" decoding="async"></button>`;
    })
    .join('');

  controls.innerHTML = `
    <button type="button" class="terra-arrow" data-carousel-prev aria-label="${previous}">‹</button>
    <div class="carousel-dots${thumbs ? ' is-thumbs' : ''}" role="group" aria-label="展品列表">${items}</div>
    <span class="terra-counter" aria-hidden="true">1 / ${count}</span>
    <button type="button" class="terra-arrow" data-carousel-next aria-label="${next}">›</button>
    <span class="carousel-progress" aria-hidden="true"><i></i></span>
  `;
  host.append(controls);

  const counter = controls.querySelector('.terra-counter');
  const progress = controls.querySelector('.carousel-progress i');
  const prev = controls.querySelector('[data-carousel-prev]');
  const nextButton = controls.querySelector('[data-carousel-next]');
  const dotsBox = controls.querySelector('.carousel-dots');
  const buttons = [...controls.querySelectorAll('[data-carousel-index]')];

  // 当前项滚到中间：小圆点靠边露出来就够，缩略图卡片尽量居中，扫一眼知道自己在第几件
  function reveal(button) {
    if (!dotsBox || !button) return;
    const centered = button.offsetLeft - dotsBox.offsetLeft - (dotsBox.clientWidth - button.offsetWidth) / 2;
    const left = button.offsetLeft - dotsBox.offsetLeft;
    const right = left + button.offsetWidth;
    if (thumbs && dotsBox.scrollWidth > dotsBox.clientWidth) {
      dotsBox.scrollLeft = Math.max(0, centered);
    } else if (left < dotsBox.scrollLeft) {
      dotsBox.scrollLeft = left;
    } else if (right > dotsBox.scrollLeft + dotsBox.clientWidth) {
      dotsBox.scrollLeft = right - dotsBox.clientWidth;
    }
  }

  function update() {
    buttons.forEach((button, i) => {
      const active = i === playback.index;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    if (counter) counter.textContent = `${playback.index + 1} / ${count}`;
    if (progress) progress.style.width = `${count ? ((playback.index + 1) / count) * 100 : 0}%`;
    reveal(buttons[playback.index]);
  }

  function show(index) {
    playback.show(index);
    onChange?.(playback.index);
    update();
  }

  prev.addEventListener('click', () => show(playback.index - 1));
  nextButton.addEventListener('click', () => show(playback.index + 1));
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => show(i));
  });

  controls.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(playback.index + (event.key === 'ArrowRight' ? 1 : -1));
    buttons[playback.index]?.focus();
  });

  update();

  return {
    update,
    show,
    dispose() {
      controls.remove();
    },
  };
}
