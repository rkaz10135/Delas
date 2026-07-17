import { Bot, Context, session, SessionFlavor } from "grammy";
import type { Api } from "grammy";
import type { SessionData } from "./types.js";
import {
  mainMenuKeyboard,
  buyMenuKeyboard,
  ucPackagesKeyboard,
  paymentMethodKeyboard,
  adminOrderKeyboard,
  broadcastConfirmKeyboard,
  adminPanelKeyboard,
  adminListKeyboard,
} from "./keyboards.js";
import { formatPackageLabel, UC_BASE } from "./packages.js";
import {
  trackUser,
  getAllUserIds,
  getUserCount,
  getUCPackages,
  getPackageById,
  getCurrentUCPrices,
  updateUCPrices,
  createOrder,
  getOrder,
  updateOrder,
  getAllOrders,
  getRequisites,
  setRequisites,
  initAdmins,
  isAdminId,
  getRootAdminId,
  getAdmins,
  addAdmin,
  removeAdmin,
} from "./store.js";
import { createCryptoBotInvoice } from "./payments/cryptobot.js";
import { createLavaInvoice } from "./payments/lava.js";
import { logger } from "../lib/logger.js";

type BotContext = Context & SessionFlavor<SessionData>;

const ADMIN_ID = Number(process.env["ADMIN_ID"] || "0");
const REVIEWS_LINK = process.env["REVIEWS_LINK"] || "https://t.me/alone_us_otziv";
const SUPPORT_USERNAME = process.env["SUPPORT_USERNAME"] || "@rather_n1";

// ─── Премиум-эмодзи (все три набора) ─────────────────────────────────────────
// Работают только в тексте сообщений с parse_mode: HTML
// В кнопках — через .icon() в keyboards.ts
const E = {
  // ── Method_UZ_UC — UC / деньги / оплата / общее ──
  fire:       `<tg-emoji emoji-id="5309829172820981326">🔥</tg-emoji>`,
  game:       `<tg-emoji emoji-id="5240043831230999683">🎮</tg-emoji>`,
  rocket:     `<tg-emoji emoji-id="5343941044331357178">🚀</tg-emoji>`,
  money:      `<tg-emoji emoji-id="5240033914151510928">💵</tg-emoji>`,
  heart:      `<tg-emoji emoji-id="5341329691330487377">❤️</tg-emoji>`,
  card:       `<tg-emoji emoji-id="5242339014509338484">💳</tg-emoji>`,
  smile:      `<tg-emoji emoji-id="5341374981760623926">😊</tg-emoji>`,
  like:       `<tg-emoji emoji-id="5309900946019463356">👍</tg-emoji>`,
  // ── primeASTARTA_by_TgEmodziBot — PUBG / VIP / успех ──
  gem:        `<tg-emoji emoji-id="5411239578382123177">💎</tg-emoji>`,
  crown:      `<tg-emoji emoji-id="5408978132071891887">👑</tg-emoji>`,
  star:       `<tg-emoji emoji-id="5408865737072723534">🌟</tg-emoji>`,
  check:      `<tg-emoji emoji-id="5408975945933538339">✅</tg-emoji>`,
  cart:       `<tg-emoji emoji-id="5411296443749121873">🛒</tg-emoji>`,
  gun:        `<tg-emoji emoji-id="5411467246008549857">🔫</tg-emoji>`,
  pubgGame:   `<tg-emoji emoji-id="5312471814658605731">🎮</tg-emoji>`,
  trophy:     `<tg-emoji emoji-id="5409095620902275464">🏆</tg-emoji>`,
  // ── GamingPack_M — Steam / общий гейминг ──
  joystick:   `<tg-emoji emoji-id="5811984366678576535">🕹</tg-emoji>`,
  controller: `<tg-emoji emoji-id="5811944913108998557">🎮</tg-emoji>`,
} as const;

function initialSession(): SessionData {
  return { step: "idle", selectedPackage: null, orderId: null };
}

function isAdmin(ctx: BotContext): boolean {
  return ctx.from?.id !== undefined && isAdminId(ctx.from.id);
}

export function createBot(): Bot<BotContext> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  // Инициализируем список администраторов (корневой берётся из env)
  initAdmins(ADMIN_ID);

  const bot = new Bot<BotContext>(token);
  bot.use(session<SessionData, BotContext>({ initial: initialSession }));
  bot.use(async (ctx, next) => {
    if (ctx.from?.id) trackUser(ctx.from.id);
    await next();
  });

  // ─── /start ──────────────────────────────────────────────────────────────
  bot.command("start", async (ctx) => {
    ctx.session = initialSession();
    const name = ctx.from?.first_name ?? "друг";
    await ctx.reply(
      `Добро пожаловать, <b>${name}</b>! ${E.fire}\n\n` +
        `${E.pubgGame} Автоматический бот пополнения <b>UC для PUBG Mobile</b>.\n` +
        `${E.rocket} Мгновенная доставка UC на ваш аккаунт <b>24/7</b>.\n` +
        `${E.money} Выгодные цены и большой выбор пакетов UC.\n` +
        `${E.heart} Покупки полностью защищены — чек по запросу.`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  // ─── /admin ───────────────────────────────────────────────────────────────
  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.reply("⛔ Нет доступа."); return; }
    ctx.session = initialSession();
    const stats = getAllOrders();
    const completed = stats.filter((o) => o.status === "completed").length;
    const pending = stats.filter((o) =>
      ["pending", "awaiting_screenshot", "awaiting_approval"].includes(o.status),
    ).length;
    await ctx.reply(
      `⚙️ <b>Панель администратора</b>\n\n` +
        `👥 Пользователей: <b>${getUserCount()}</b>\n` +
        `📦 Заказов всего: <b>${stats.length}</b>\n` +
        `${E.check} Выполнено: <b>${completed}</b>\n` +
        `⏳ В ожидании: <b>${pending}</b>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin: рассылка ─────────────────────────────────────────────────────
  bot.callbackQuery("admin:broadcast", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    ctx.session = { ...initialSession(), step: "awaiting_broadcast_msg" };
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `📢 <b>Рассылка</b>\n\n` +
        `Отправьте любое сообщение — текст, фото, видео, стикер.\n` +
        `Поддерживаются ссылки, форматирование и премиум-эмодзи.\n\n` +
        `<i>Для отмены отправьте /admin</i>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: реквизиты ────────────────────────────────────────────────────
  bot.callbackQuery("admin:requisites", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    ctx.session = { ...initialSession(), step: "awaiting_requisites" };
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `${E.card} <b>Реквизиты для оплаты</b>\n\n` +
        `Текущие реквизиты:\n<code>${getRequisites()}</code>\n\n` +
        `Отправьте новый текст реквизитов.\n` +
        `<i>Для отмены отправьте /admin</i>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: изменить цены UC ──────────────────────────────────────────────
  bot.callbackQuery("admin:prices", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    ctx.session = { ...initialSession(), step: "awaiting_prices" };
    await ctx.answerCallbackQuery();

    const pkgs = getUCPackages();
    const priceList = pkgs.map((p, i) => `${i + 1}. ${p.uc} UC → <b>${p.price}₽</b>`).join("\n");
    const example = getCurrentUCPrices().join(",");

    await ctx.reply(
      `${E.money} <b>Изменить цены UC</b>\n\n` +
        `<b>Текущие цены (${pkgs.length} пакетов):</b>\n${priceList}\n\n` +
        `Отправьте новые цены через запятую — <b>${pkgs.length} чисел</b> в том же порядке:\n` +
        `<code>${example}</code>\n\n` +
        `<i>Для отмены отправьте /admin</i>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: статистика ───────────────────────────────────────────────────
  bot.callbackQuery("admin:stats", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const all = getAllOrders();
    const byStatus = all.reduce<Record<string, number>>((acc, o) => {
      acc[o.status] = (acc[o.status] ?? 0) + 1;
      return acc;
    }, {});
    const totalRub = all
      .filter((o) => o.status === "completed")
      .reduce((s, o) => s + o.package.price, 0);
    await ctx.reply(
      `${E.trophy} <b>Статистика</b>\n\n` +
        `👥 Пользователей: <b>${getUserCount()}</b>\n` +
        `📦 Заказов: <b>${all.length}</b>\n` +
        `${E.check} Выполнено: <b>${byStatus["completed"] ?? 0}</b>\n` +
        `⏳ Ожидают: <b>${(byStatus["awaiting_approval"] ?? 0) + (byStatus["awaiting_screenshot"] ?? 0)}</b>\n` +
        `❌ Отклонено: <b>${byStatus["rejected"] ?? 0}</b>\n` +
        `${E.money} Оборот (выполненные): <b>${totalRub.toLocaleString("ru-RU")}₽</b>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: список администраторов ──────────────────────────────────────
  bot.callbackQuery("admin:admins", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const admins = getAdmins();
    const rootId = getRootAdminId();
    const lines = admins.map((id) =>
      id === rootId ? `👑 <code>${id}</code> — владелец` : `👤 <code>${id}</code>`,
    ).join("\n");
    await ctx.reply(
      `${E.crown} <b>Администраторы</b>\n\n${lines}\n\n` +
        `Чтобы добавить — нажмите кнопку ниже.\n` +
        `Чтобы удалить — нажмите ❌ рядом с нужным ID.`,
      { parse_mode: "HTML", reply_markup: adminListKeyboard(admins, rootId) },
    );
  });

  // ─── Admin: добавить администратора ─────────────────────────────────────
  bot.callbackQuery("admin:add", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    ctx.session = { ...initialSession(), step: "awaiting_new_admin" };
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `${E.crown} <b>Добавить администратора</b>\n\n` +
        `Отправьте <b>Telegram ID</b> нового администратора (только цифры),\n` +
        `либо <b>перешлите</b> любое его сообщение в этот чат.\n\n` +
        `<i>Для отмены отправьте /admin</i>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: удалить администратора ──────────────────────────────────────
  bot.callbackQuery(/^admin:rm:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    const targetId = Number(ctx.match[1]);
    const removed = removeAdmin(targetId);
    if (!removed) {
      await ctx.answerCallbackQuery("Нельзя удалить владельца");
      return;
    }
    await ctx.answerCallbackQuery(`Удалён: ${targetId}`);
    // Обновляем список в том же сообщении
    const admins = getAdmins();
    const rootId = getRootAdminId();
    const lines = admins.map((id) =>
      id === rootId ? `👑 <code>${id}</code> — владелец` : `👤 <code>${id}</code>`,
    ).join("\n");
    await ctx.editMessageText(
      `${E.crown} <b>Администраторы</b>\n\n${lines}\n\n` +
        `Чтобы добавить — нажмите кнопку ниже.\n` +
        `Чтобы удалить — нажмите ❌ рядом с нужным ID.`,
      { parse_mode: "HTML", reply_markup: adminListKeyboard(admins, rootId) },
    );
    // Уведомляем удалённого
    try {
      await ctx.api.sendMessage(targetId,
        `⛔ <b>Вы были удалены из администраторов бота.</b>`,
        { parse_mode: "HTML" },
      );
    } catch { /* пользователь мог заблокировать бота */ }
  });

  // ─── Admin: заглушка для кнопок-отображений ─────────────────────────────
  bot.callbackQuery("admin:noop", async (ctx) => {
    await ctx.answerCallbackQuery();
  });

  // ─── Admin: назад в панель ───────────────────────────────────────────────
  bot.callbackQuery("admin:back", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const stats = getAllOrders();
    const completed = stats.filter((o) => o.status === "completed").length;
    const pending = stats.filter((o) =>
      ["pending", "awaiting_screenshot", "awaiting_approval"].includes(o.status),
    ).length;
    await ctx.editMessageText(
      `⚙️ <b>Панель администратора</b>\n\n` +
        `👥 Пользователей: <b>${getUserCount()}</b>\n` +
        `📦 Заказов всего: <b>${stats.length}</b>\n` +
        `${E.check} Выполнено: <b>${completed}</b>\n` +
        `⏳ В ожидании: <b>${pending}</b>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin: получить сообщение для рассылки ───────────────────────────────
  bot.on("message", async (ctx, next) => {
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_broadcast_msg") {
      await next(); return;
    }
    ctx.session = initialSession();
    const fromChatId = ctx.chat.id;
    const msgId = ctx.message.message_id;
    await ctx.reply(
      `📢 Сообщение получено.\n\nРазослать <b>${getUserCount()}</b> пользователям?`,
      { parse_mode: "HTML", reply_markup: broadcastConfirmKeyboard(fromChatId, msgId) },
    );
  });

  // ─── Admin: подтвердить рассылку ─────────────────────────────────────────
  bot.callbackQuery(/^broadcast:confirm:(\d+):(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    const fromChatId = Number(ctx.match[1]);
    const msgId = Number(ctx.match[2]);
    await ctx.answerCallbackQuery("Рассылка запущена...");
    await ctx.editMessageText("⏳ Рассылка начата...");
    const ids = getAllUserIds();
    let ok = 0; let fail = 0;
    for (const uid of ids) {
      try { await ctx.api.copyMessage(uid, fromChatId, msgId); ok++; }
      catch { fail++; }
      await new Promise((r) => setTimeout(r, 50));
    }
    await ctx.reply(
      `📢 <b>Рассылка завершена</b>\n\n${E.check} Отправлено: ${ok}\n❌ Ошибок: ${fail}`,
      { parse_mode: "HTML" },
    );
  });

  bot.callbackQuery("broadcast:cancel", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery("Отменено");
    await ctx.editMessageText("❌ Рассылка отменена.");
  });

  // ─── Admin: установить реквизиты ─────────────────────────────────────────
  bot.on("message:text", async (ctx, next) => {
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_requisites") { await next(); return; }
    const text = ctx.message.text.trim();
    setRequisites(text);
    ctx.session = initialSession();
    await ctx.reply(
      `${E.check} Реквизиты обновлены:\n\n<code>${text}</code>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin: установить цены UC ────────────────────────────────────────────
  bot.on("message:text", async (ctx, next) => {
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_prices") { await next(); return; }
    const text = ctx.message.text.trim();
    const parts = text.split(/[,\s]+/).map((s) => Number(s.trim())).filter((n) => !isNaN(n));

    if (parts.length !== UC_BASE.length) {
      await ctx.reply(
        `❌ Неверное количество цен.\n` +
          `Нужно <b>${UC_BASE.length}</b> чисел, вы прислали <b>${parts.length}</b>.\n\n` +
          `Попробуйте ещё раз или отправьте /admin для отмены.`,
        { parse_mode: "HTML" },
      );
      return;
    }
    if (parts.some((p) => p <= 0)) {
      await ctx.reply("❌ Все цены должны быть положительными числами. Попробуйте ещё раз:");
      return;
    }

    updateUCPrices(parts);
    ctx.session = initialSession();

    const pkgs = getUCPackages();
    const priceList = pkgs.map((p, i) => `${i + 1}. ${p.uc} UC → <b>${p.price}₽</b>`).join("\n");
    await ctx.reply(
      `${E.check} <b>Цены обновлены!</b>\n\n${priceList}`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin: добавить администратора (ввод ID или пересылка) ─────────────
  bot.on("message", async (ctx, next) => {
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_new_admin") { await next(); return; }

    let newId: number | null = null;

    // Способ 1: пересланное сообщение
    const fwd = ctx.message.forward_origin;
    if (fwd && fwd.type === "user") {
      newId = fwd.sender_user.id;
    }

    // Способ 2: текстовый ID
    if (!newId && "text" in ctx.message) {
      const n = Number(ctx.message.text?.trim());
      if (Number.isInteger(n) && n > 0) newId = n;
    }

    if (!newId) {
      await ctx.reply(
        `❌ Не удалось определить пользователя.\n\n` +
          `Отправьте <b>числовой Telegram ID</b> или <b>перешлите</b> сообщение нужного человека.\n` +
          `<i>Для отмены — /admin</i>`,
        { parse_mode: "HTML" },
      );
      return;
    }

    ctx.session = initialSession();
    const added = addAdmin(newId);

    if (!added) {
      await ctx.reply(
        `ℹ️ Пользователь <code>${newId}</code> уже является администратором.`,
        { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
      );
      return;
    }

    const admins = getAdmins();
    const rootId = getRootAdminId();
    await ctx.reply(
      `${E.check} Администратор <code>${newId}</code> добавлен!`,
      { parse_mode: "HTML", reply_markup: adminListKeyboard(admins, rootId) },
    );

    // Уведомляем нового администратора
    try {
      await ctx.api.sendMessage(
        newId,
        `${E.crown} <b>Вы назначены администратором бота!</b>\n\n` +
          `Используйте /admin для доступа к панели управления.`,
        { parse_mode: "HTML" },
      );
    } catch { /* пользователь мог не запускать бота */ }
  });

  // ─── Admin: одобрить / отклонить заказ ───────────────────────────────────
  bot.callbackQuery(/^order:(approve|reject):(.+)$/, async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    const action = ctx.match[1] as "approve" | "reject";
    const orderId = ctx.match[2];
    const order = getOrder(orderId);
    if (!order) { await ctx.answerCallbackQuery("Заказ не найден"); return; }

    if (action === "approve") {
      updateOrder(orderId, { status: "completed" });
      await ctx.answerCallbackQuery("✅ Выдано");
      await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      await ctx.reply(`${E.check} Заказ <b>#${orderId}</b> — ВЫДАН`, { parse_mode: "HTML" });
      try {
        await ctx.api.sendMessage(
          order.userId,
          `${E.like} <b>Ваш заказ выполнен!</b>\n\n` +
            `📦 ${formatPackageLabel(order.package)}\n` +
            `${E.pubgGame} PUBG ID: <code>${order.pubgId}</code>\n` +
            `🔖 Заказ: <b>#${orderId}</b>\n\n` +
            `${E.rocket} UC зачислены на ваш аккаунт. ${E.heart} Спасибо за покупку!`,
          { parse_mode: "HTML" },
        );
      } catch { /* user may have blocked the bot */ }
    } else {
      updateOrder(orderId, { status: "rejected" });
      await ctx.answerCallbackQuery("❌ Отклонено");
      await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      await ctx.reply(`❌ Заказ <b>#${orderId}</b> — ОТКЛОНЁН`, { parse_mode: "HTML" });
      try {
        await ctx.api.sendMessage(
          order.userId,
          `❌ <b>Ваш заказ отклонён</b>\n\n` +
            `🔖 Заказ: <b>#${orderId}</b>\n\n` +
            `Если это ошибка — обратитесь к оператору: ${SUPPORT_USERNAME}`,
          { parse_mode: "HTML" },
        );
      } catch { /* user may have blocked the bot */ }
    }
  });

  // ─── Главное меню ─────────────────────────────────────────────────────────
  bot.hears("Купить UC / VIP / ПП", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply(
      `${E.game} Выберите категорию:`,
      { parse_mode: "HTML", reply_markup: buyMenuKeyboard() },
    );
  });

  bot.hears("Купить UC", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply(
      `${E.rocket} Пополнение происходит автоматически в течение <b>1–5 минут</b>.\n` +
        `📌 Пополнение доступно на все регионы, кроме Китая, Кореи, Тайваня и Вьетнама.\n\n` +
        `${E.money} Выберите пакет UC:`,
      { parse_mode: "HTML", reply_markup: ucPackagesKeyboard() },
    );
  });

  bot.hears("VIP", async (ctx) => {
    await ctx.reply(
      `${E.crown} <b>VIP-пакеты</b>\n\nДля уточнения актуальных цен и наличия VIP обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: buyMenuKeyboard() },
    );
  });

  bot.hears("Боевой пропуск (ПП)", async (ctx) => {
    await ctx.reply(
      `${E.star} <b>Боевой пропуск</b>\n\nДля уточнения актуальных цен обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: buyMenuKeyboard() },
    );
  });

  bot.hears("🐔 Купить популярность", async (ctx) => {
    await ctx.reply(
      `🐔 <b>Популярность</b>\n\nДля заказа обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("Пополнить Steam", async (ctx) => {
    await ctx.reply(
      `${E.controller} <b>Пополнение Steam</b>\n\nДля заказа обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("Все игры", async (ctx) => {
    await ctx.reply(
      `${E.joystick} <b>Все игры</b>\n\nДля уточнения списка игр и цен обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("Помощь", async (ctx) => {
    await ctx.reply(
      `${E.smile} <b>Часто задаваемые вопросы</b>\n\n` +
        `<b>1)</b> Зачисление идёт до 3 минут. Пакеты разбиваются:\n` +
        `  • 180 UC = 60 + 60 + 60\n` +
        `  • 720 UC = 660 + 60\n\n` +
        `В «подарок за покупку» засчитает часть:\n` +
        `  • С 325 UC → 300 • С 660 UC → 600\n` +
        `  • С 1800 UC → 1500 • С 3850 UC → 3000\n` +
        `  • С 8100 UC → 6000\n\n` +
        `<b>2)</b> Мы оплачиваем комиссию платёжной системы, поэтому цены чуть выше.\n\n` +
        `<b>3)</b> Более <b>100 000 заказов</b> выполнено — 100% клиентов получили UC. ${E.like}\n` +
        `Проблемы? Пишите: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("Отзывы", async (ctx) => {
    await ctx.reply(
      `${E.heart} <b>Отзывы</b> — ${REVIEWS_LINK}\n🔧 <b>Тех. поддержка</b> — ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("◀️ Назад в меню", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply(
      `${E.smile} Главное меню:`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  // ─── Выбор пакета UC ──────────────────────────────────────────────────────
  bot.callbackQuery(/^buy_uc:(.+)$/, async (ctx) => {
    const pkg = getPackageById(ctx.match[1]);
    if (!pkg) { await ctx.answerCallbackQuery("Пакет не найден"); return; }
    ctx.session.selectedPackage = pkg;
    ctx.session.step = "awaiting_pubg_id";
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `${E.money} Вы выбрали: ${formatPackageLabel(pkg)}\n\n` +
        `Введите ваш <b>PUBG Mobile ID</b> (только цифры):`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Ввод PUBG ID ─────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx, next) => {
    if (ctx.session.step !== "awaiting_pubg_id") { await next(); return; }
    const text = ctx.message.text.trim();
    if (!/^\d{5,15}$/.test(text)) {
      await ctx.reply("❌ Неверный формат ID. Введите только цифры (без пробелов):");
      return;
    }
    const pkg = ctx.session.selectedPackage;
    if (!pkg) {
      ctx.session = initialSession();
      await ctx.reply(`${E.smile} Произошла ошибка. Начните заново.`,
        { parse_mode: "HTML", reply_markup: mainMenuKeyboard() });
      return;
    }
    const order = createOrder(ctx.from.id, ctx.from.username, ctx.from.first_name, text, pkg, "manual");
    ctx.session.orderId = order.id;
    ctx.session.step = "awaiting_payment_method";
    await ctx.reply(
      `${E.check} PUBG ID принят: <code>${text}</code>\n` +
        `📦 Пакет: ${formatPackageLabel(pkg)}\n` +
        `🔖 Заказ: <b>#${order.id}</b>\n\n` +
        `${E.card} Выберите способ оплаты:`,
      { parse_mode: "HTML", reply_markup: paymentMethodKeyboard(order.id) },
    );
  });

  // ─── Выбор способа оплаты ─────────────────────────────────────────────────
  bot.callbackQuery(/^pay:(cryptobot|lava|manual|cancel):(.+)$/, async (ctx) => {
    const method = ctx.match[1] as "cryptobot" | "lava" | "manual" | "cancel";
    const orderId = ctx.match[2];
    const order = getOrder(orderId);
    if (!order) { await ctx.answerCallbackQuery("Заказ не найден"); return; }

    if (method === "cancel") {
      ctx.session = initialSession();
      updateOrder(orderId, { status: "cancelled" });
      await ctx.answerCallbackQuery("Заказ отменён");
      await ctx.editMessageText("❌ Заказ отменён.");
      await ctx.reply(`${E.smile} Главное меню:`, { parse_mode: "HTML", reply_markup: mainMenuKeyboard() });
      return;
    }

    await ctx.answerCallbackQuery("Обрабатываем...");

    if (method === "cryptobot") {
      const invoice = await createCryptoBotInvoice(order.package, orderId, order.pubgId);
      if (!invoice) {
        await ctx.editMessageText(
          `⚠️ CryptoBot недоступен. Попробуйте другой способ или обратитесь к ${SUPPORT_USERNAME}`,
          { reply_markup: paymentMethodKeyboard(orderId) },
        );
        return;
      }
      updateOrder(orderId, { status: "pending", paymentMethod: "cryptobot", paymentUrl: invoice.url });
      await ctx.editMessageText(
        `${E.gem} <b>Оплата криптовалютой</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `${E.pubgGame} PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `${E.rocket} Нажмите кнопку ниже. UC поступят в течение <b>1–5 минут</b>.`,
        {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "💳 Оплатить", url: invoice.url }]] },
        },
      );
      await notifyAdmin(ctx.api, order, invoice.url);
      ctx.session = initialSession();
    } else if (method === "lava") {
      const invoice = await createLavaInvoice(order.package, orderId, order.pubgId);
      if (!invoice) {
        await ctx.editMessageText(
          `⚠️ Платёж через Lava недоступен. Попробуйте другой способ или обратитесь к ${SUPPORT_USERNAME}`,
          { reply_markup: paymentMethodKeyboard(orderId) },
        );
        return;
      }
      updateOrder(orderId, { status: "pending", paymentMethod: "lava", paymentUrl: invoice.url });
      await ctx.editMessageText(
        `${E.card} <b>Оплата картой / СБП</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `${E.pubgGame} PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `${E.rocket} Нажмите кнопку ниже. UC поступят в течение <b>1–5 минут</b>.`,
        {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "💳 Оплатить", url: invoice.url }]] },
        },
      );
      await notifyAdmin(ctx.api, order, invoice.url);
      ctx.session = initialSession();
    } else {
      // Manual payment
      updateOrder(orderId, { status: "awaiting_screenshot", paymentMethod: "manual" });
      ctx.session.orderId = orderId;
      ctx.session.step = "awaiting_screenshot";
      await ctx.editMessageText(
        `${E.card} <b>Ручная оплата</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `${E.pubgGame} PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n` +
          `${E.money} Сумма: <b>${order.package.price}₽</b>\n\n` +
          `<b>Реквизиты для оплаты:</b>\n<code>${getRequisites()}</code>\n\n` +
          `📸 После оплаты отправьте скриншот чека следующим сообщением.`,
        { parse_mode: "HTML" },
      );
    }
  });

  // ─── Получение скриншота чека ─────────────────────────────────────────────
  bot.on("message:photo", async (ctx, next) => {
    if (ctx.session.step !== "awaiting_screenshot") { await next(); return; }
    const orderId = ctx.session.orderId;
    if (!orderId) { await next(); return; }
    const order = getOrder(orderId);
    if (!order) { await next(); return; }
    const photo = ctx.message.photo.at(-1);
    if (!photo) { await next(); return; }

    updateOrder(orderId, { status: "awaiting_approval", screenshotFileId: photo.file_id });
    ctx.session = initialSession();

    await ctx.reply(
      `${E.like} Чек получен! Ожидайте подтверждения от администратора.\n` +
        `🔖 Заказ: <b>#${orderId}</b>\n\n` +
        `${E.rocket} Обычно до 10 минут. Долго нет ответа — ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );

    if (ADMIN_ID) {
      const userTag = order.username ? `@${order.username}` : `${order.firstName ?? ""} (ID: ${order.userId})`;
      await ctx.api.sendPhoto(ADMIN_ID, photo.file_id, {
        caption:
          `${E.card} <b>Чек к оплате — Заказ #${orderId}</b>\n\n` +
          `👤 Покупатель: ${userTag}\n` +
          `${E.pubgGame} PUBG ID: <code>${order.pubgId}</code>\n` +
          `📦 Пакет: ${formatPackageLabel(order.package)}\n` +
          `${E.money} Сумма: <b>${order.package.price}₽</b>\n` +
          `${E.gun} Игра: PUBG Mobile`,
        parse_mode: "HTML",
        reply_markup: adminOrderKeyboard(orderId),
      });
    }
  });

  // ─── Не фото, когда ждём чек ──────────────────────────────────────────────
  bot.on("message", async (ctx, next) => {
    if (ctx.session.step !== "awaiting_screenshot") { await next(); return; }
    await ctx.reply(
      `📸 Пожалуйста, отправьте скриншот чека об оплате в виде <b>фото</b> (не файла).`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Отмена заказа ────────────────────────────────────────────────────────
  bot.callbackQuery("cancel_order", async (ctx) => {
    ctx.session = initialSession();
    await ctx.answerCallbackQuery("Отменено");
    await ctx.editMessageText("❌ Операция отменена.");
    await ctx.reply(`${E.smile} Главное меню:`, { parse_mode: "HTML", reply_markup: mainMenuKeyboard() });
  });

  // ─── Fallback ─────────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    if (ctx.session.step === "idle") {
      await ctx.reply(`${E.smile} Используйте кнопки меню ниже:`,
        { parse_mode: "HTML", reply_markup: mainMenuKeyboard() });
    }
  });

  bot.catch((err) => { logger.error({ err: err.error }, "Bot error"); });
  return bot;
}

async function notifyAdmin(
  api: Api,
  order: {
    id: string; userId: number; username?: string; firstName?: string;
    pubgId: string; package: { uc: number; price: number }; paymentMethod: string;
  },
  paymentUrl?: string,
): Promise<void> {
  if (!ADMIN_ID) return;
  const eCart    = `<tg-emoji emoji-id="5411296443749121873">🛒</tg-emoji>`;
  const eGame    = `<tg-emoji emoji-id="5312471814658605731">🎮</tg-emoji>`;
  const eMoney   = `<tg-emoji emoji-id="5240033914151510928">💵</tg-emoji>`;
  const eCard    = `<tg-emoji emoji-id="5242339014509338484">💳</tg-emoji>`;
  const eRocket  = `<tg-emoji emoji-id="5343941044331357178">🚀</tg-emoji>`;
  const eGun     = `<tg-emoji emoji-id="5411467246008549857">🔫</tg-emoji>`;
  try {
    const userTag = order.username ? `@${order.username}` : `${order.firstName ?? ""} (ID: ${order.userId})`;
    await api.sendMessage(
      ADMIN_ID,
      `${eCart} <b>Новый заказ #${order.id}</b>\n\n` +
        `👤 Покупатель: ${userTag}\n` +
        `${eGame} PUBG ID: <code>${order.pubgId}</code>\n` +
        `📦 Пакет: ${order.package.uc} UC\n` +
        `${eMoney} Сумма: ${order.package.price}₽\n` +
        `${eGun} Игра: PUBG Mobile\n` +
        `${eCard} Оплата: ${order.paymentMethod}\n` +
        (paymentUrl ? `${eRocket} Ссылка: ${paymentUrl}` : ""),
      { parse_mode: "HTML" },
    );
  } catch { /* ignore */ }
}
