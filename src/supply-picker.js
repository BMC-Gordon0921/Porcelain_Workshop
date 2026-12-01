function choiceGroup(title,options,initial,images,localize){
  const cards=options.map(option=> {
    const selected=option===initial;
    const detail=option.lesson?'':`第 ${option.level} 单 · `;
    return `<button class="supply-choice${selected?' current':''}" type="button" data-supply-choice="${option.design}" aria-pressed="${selected}">
      <img src="${images[option.design]}" alt=""/>
      <span class="sc-name">${localize(option.name)}</span>
      <span class="sc-meta">${detail}效率时限 ${option.minutes} 分</span>
    </button>`;
  }).join('');
  return `<section class="supply-group" aria-label="${title}"><h3>${title}</h3><div class="supply-choices">${cards}</div></section>`;
}

export function supplyPickerMarkup(options,initial,images,localize){
  const lessons=options.filter(option=>option.lesson);
  const orders=options.filter(option=>!option.lesson);
  return `<div class="supply-layout supply-layout-picker">
    <section class="supply-preview" aria-label="当前选择">
      <span class="board-label">参考图</span>
      <img id="supply-choice-image" src="${images[initial.design]}" alt=""/>
      <div id="supply-selection" aria-live="polite" aria-atomic="true">
        <h3 id="supply-choice-name">${localize(initial.name)}</h3>
        <p id="supply-choice-limit">效率时限 ${initial.minutes} 分</p>
      </div>
    </section>
    <div class="supply-details supply-picker">
      ${choiceGroup('非遗体验课',lessons,initial,images,localize)}
      ${choiceGroup('本站订单',orders,initial,images,localize)}
    </div>
  </div>`;
}
