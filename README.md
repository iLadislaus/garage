# Garage

Учёт расходов на машину и ТО по пробегу. PWA для iPhone (добавить на экран «Домой»), стиль Liquid Glass.

Утверждённый дизайн: макет Garage Liquid Glass (артефакт в проекте). Код переносится по шагам.

## Стек

- Фронтенд: Vite + чистый JS, без фреймворка. Экраны собираются из шаблонных строк, как в макете.
- Хостинг: Cloudflare Pages, API в `functions/api` (Pages Functions).
- База: Cloudflare D1 `garage` (ещё не создана, привязка закомментирована в `wrangler.toml`).
- Push: Web Push для iOS 16.4+ (следующие шаги).

## Запуск

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # сборка в dist/
npm run pages:dev    # сборка + локальный Cloudflare Pages с API
```

## Картинки машин

`src/cars/carImage.js` выбирает картинку так:

1. IMAGIN.studio по марке, модели, году и цвету, если задан `VITE_IMAGIN_CUSTOMER` (см. `.env.example`). Ключ платный, пока не куплен.
2. Своя картинка машины из `public/cars/` (сейчас `sonata-grey.png`).
3. Нарисованный силуэт в цвет кузова.

## Структура

```
src/
  main.js            оболочка: обои, док с «линзой», переключение экранов, «остров»
  styles/app.css     материал стекла, анимации
  screens/home.js    экран «Общее»
  screens/me.js      экран «Я»: уведомления, тема, каталог АЗС, CSV
  screens/garage.js  экран «Гараж»
  screens/stats.js   экран «Аналитика»
  sheets/addExpense.js лист «Новая трата»
  sheets/addCar.js   добавление машины по VIN и пробег
  data/plan.js       шаблоны регламента ТО и расчёт остатка
  data/vin.js        проверка и расшифровка VIN (локально + NHTSA)
  data/stations.js   мои АЗС, топливо, услуги мойки
  data/demo.js       демо-данные (заменим на D1)
  data/store.js      выбранная машина и тема (localStorage)
  data/categories.js категории трат
  cars/carImage.js   картинки машин
functions/api/health.js     GET /api/health
functions/api/vin/[vin].js  GET /api/vin/:vin (NHTSA vPIC)
public/              иконки, manifest, service worker
```

## Шаги

- [x] 1. Каркас PWA и экран «Общее»
- [x] 2. Добавление трат (лист с категориями, АЗС, мойка, шиномонтаж), пока в памяти телефона
- [ ] 3. База D1 и API
- [x] 4. Гараж: машины, VIN вручную, пробег, регламент (сканер VIN позже)
- [x] 5. Аналитика
- [x] 6. Я: настройки, мои АЗС, экспорт
- [ ] 7. Push-уведомления на iPhone
