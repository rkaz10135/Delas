# UC Shop Bot

Telegram-бот для продажи UC (PUBG Mobile) с автоматической оплатой через CryptoBot и Lava (карты/СБП).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — запустить сервер + бот (порт 5000)
- `pnpm run typecheck` — полная проверка типов
- `pnpm run build` — сборка всех пакетов

## Required Secrets

- `TELEGRAM_BOT_TOKEN` — токен бота от @BotFather
- `CRYPTO_BOT_TOKEN` — токен API от @CryptoBot
- `LAVA_SHOP_ID` — ID магазина Lava (опционально)
- `LAVA_API_KEY` — секретный ключ Lava (опционально)

## Required Env Vars

- `ADMIN_ID` — Telegram ID администратора (уведомления о заказах)
- `REVIEWS_LINK` — ссылка на канал с отзывами
- `SUPPORT_USERNAME` — username техподдержки
- `MANUAL_REQUISITES` — реквизиты для ручной оплаты (опционально)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Bot: Grammy (Telegram Bot Framework)
- Payments: CryptoBot API (крипта) + Lava (карты/СБП)
- Build: esbuild (ESM bundle)

## Where things live

- `artifacts/api-server/src/bot/` — весь код бота
  - `bot.ts` — главный файл бота, все хэндлеры
  - `packages.ts` — список UC-пакетов с ценами
  - `keyboards.ts` — клавиатуры (reply + inline)
  - `orders.ts` — хранилище заказов (in-memory)
  - `payments/cryptobot.ts` — интеграция CryptoBot
  - `payments/lava.ts` — интеграция Lava

## Bot Flow

1. `/start` → приветствие + главное меню
2. 🎮 Купить UC / VIP / ПП → подменю
3. 💰 Купить UC → список пакетов (23 пакета)
4. Выбор пакета → ввод PUBG ID → выбор оплаты
5. CryptoBot / Lava / Ручная → ссылка на оплату
6. Уведомление администратору о каждом заказе

## User preferences

_Populate as you build._

## Gotchas

- grammy externalized в esbuild (не бандлится) из-за native module `platform.node`
- Сессии хранятся в памяти — при перезапуске сервера сбрасываются
