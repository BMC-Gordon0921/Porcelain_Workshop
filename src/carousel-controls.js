// 轮播指示区：左右箭头 + 小圆点 + 「n / N」计数器。
// 数字序号只出现在 .terra-counter，圆点本身不显示序号。
export function createCarouselControls(host, playback, {names = [], previous = '上一件', next = '下一件', onChange} = {}) {
  const count = names.length || playback.count || 0;
  const controls = document.createElement('nav');
  controls.className = 'carousel-controls';
  controls.setAttribute('aria-label', '切换展示');

  const dots = names
    .map((name, i) => `<button type="button" class="terra-dot" data-carousel-index="${i}" aria-label="第 ${i + 1} 件：${name}"></button>`)
    .join('');

  controls.innerHTML = `
    <button type="button" class="terra-arrow" data-carousel-prev aria-label="${previous}">‹</button>
    <div class="carousel-dots" role="group" aria-label="展品列表">${dots}</div>
    <span class="terra-counter" aria-hidden="true">1 / ${count}</span>
    <button type="button" class="terra-arrow" data-carousel-next aria-label="${next}">›</button>
  `;
  host.append(controls);

  const counter = controls.querySelector('.terra-counter');
  const prev = controls.querySelector('[data-carousel-prev]');
  const nextButton = controls.querySelector('[data-carousel-next]');
  const dotsBox = controls.querySelector('.carousel-dots');
  const buttons = [...controls.querySelectorAll('[data-carousel-index]')];

  function reveal(button) {
    if (!dotsBox || !button) return;
    const left = button.offsetLeft - dotsBox.offsetLeft;
    const right = left + button.offsetWidth;
    if (left < dotsBox.scrollLeft) dotsBox.scrollLeft = left;
    else if (right > dotsBox.scrollLeft + dotsBox.clientWidth) dotsBox.scrollLeft = right - dotsBox.clientWidth;
  }

  function update() {
    buttons.forEach((button, i) => {
      const active = i === playback.index;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    if (counter) counter.textContent = `${playback.index + 1} / ${count}`;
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
