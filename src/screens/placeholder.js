const NOTE = {
  'Гараж': 'Список машин, добавление по VIN и полный регламент.',
  'Аналитика': 'Графики трат по месяцам и годам, доли категорий.',
  'Я': 'Уведомления, оформление, мои АЗС, экспорт.',
};

export const placeholder = (title) => () => `<div class="ttl st" style="--i:0"><h1>${title}</h1></div>
  <div class="card glass st empty" style="--i:1"><b>Скоро</b><span class="lbl">${NOTE[title] || ''}<br>Этот экран переносим следующим шагом.</span></div>`;
