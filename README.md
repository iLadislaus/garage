# Garage

Учёт расходов на машину и ТО по пробегу. PWA для iPhone (добавить на экран «Домой»), стиль Liquid Glass.

Утверждённый дизайн: макет Garage Liquid Glass (артефакт в проекте). Код переносится по шагам.

## Стек

- Фронтенд: Vite + чистый JS, без фреймворка. Экраны собираются из шаблонных строк, как в макете.
- Хостинг: Cloudflare Pages, API в `functions/api` (Pages Functions).
- База: Cloudflare D1 `garage`, схема в `migrations/`.
- Вход: Google (OpenID Connect), сессия в HttpOnly cookie. У каждого пользователя свой гараж; по ссылке-приглашению можно вести один гараж вдвоём.
- Push: Web Push для iOS 16.4+ (следующие шаги).

## Запуск

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # сборка в dist/
npm run pages:dev    # сборка + локальный Cloudflare Pages с API
```

Локально с базой: `npx wrangler d1 migrations apply garage --local`, затем `.dev.vars` с `DEV_LOGIN=1`
(вход без Google через `POST /api/auth/dev`, работает только на localhost).

## Где живёт

- Сайт: **https://iladislaus.github.io/garage/** (GitHub Pages, `.github/workflows/pages.yml`, собирается при каждом слиянии в main).
- API, вход через Google и база: **https://garage-3km.pages.dev** (Cloudflare Pages + D1). Там же работает и копия сайта.
- Сайт на GitHub ходит в API по `VITE_API_BASE`; разрешённые домены в `ALLOWED_ORIGINS` (`wrangler.toml`).
  Сессия передаётся токеном в заголовке `Authorization`, потому что cookie чужого домена Safari не отправляет.

## Публикация (Cloudflare Pages)

1. Google Cloud → APIs & Services → Credentials → Create OAuth client ID, тип «Web application».
   Authorized redirect URI: `https://<домен>/api/auth/google`.
2. Cloudflare → Pages → подключить репозиторий: build `npm run build`, output `dist`.
3. Pages → Settings → Bindings: D1 `garage` как `DB`. Variables: `GOOGLE_CLIENT_ID`.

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
  data/demo.js       демо-данные (пока не вошли)
  data/store.js      данные на устройстве (localStorage)
  data/sync.js       синхронизация с API, вход, приглашения
  data/categories.js категории трат
  cars/carImage.js   картинки машин
functions/api/health.js     GET /api/health
functions/api/auth/         вход через Google, выход
functions/api/me.js         кто вошёл и кто в гараже
functions/api/invites/      ссылка-приглашение в гараж
functions/api/data.js       все данные гаража; cars/, expenses/, prefs.js — изменения
server/                     проверка токена Google, сессии, запросы к D1
migrations/                 схема D1
functions/api/vin/[vin].js  GET /api/vin/:vin (NHTSA vPIC)
public/              иконки, manifest, service worker
```

## Шаги

- [x] 1. Каркас PWA и экран «Общее»
- [x] 2. Добавление трат (лист с категориями, АЗС, мойка, шиномонтаж), пока в памяти телефона
- [x] 3. База D1 и API, вход через Google, общий гараж по приглашению
- [x] 4. Гараж: машины, VIN вручную, пробег, регламент (сканер VIN позже)
- [x] 5. Аналитика
- [x] 6. Я: настройки, мои АЗС, экспорт
- [ ] 7. Push-уведомления на iPhone
