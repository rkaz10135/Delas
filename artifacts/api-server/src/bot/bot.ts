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
} from "./keyboards.js";
import { getPackageById, formatPackageLabel } from "./packages.js";
import {
  trackUser,
  getAllUserIds,
  getUserCount,
  createOrder,
  getOrder,
  updateOrder,
  getAllOrders,
  getRequisites,
  setRequisites,
} from "./store.js";
import { createCryptoBotInvoice } from "./payments/cryptobot.js";
import { createLavaInvoice } from "./payments/lava.js";
import { logger } from "../lib/logger.js";

type BotContext = Context & SessionFlavor<SessionData>;

const ADMIN_ID = Number(process.env["ADMIN_ID"] || "0");
const REVIEWS_LINK = process.env["REVIEWS_LINK"] || "https://t.me/alone_us_otziv";
const SUPPORT_USERNAME = process.env["SUPPORT_USERNAME"] || "@rather_n1";

function initialSession(): SessionData {
  return {
    step: "idle",
    selectedPackage: null,
    orderId: null,
  };
}

function isAdmin(ctx: BotContext): boolean {
  return ctx.from?.id === ADMIN_ID;
}

export function createBot(): Bot<BotContext> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  const bot = new Bot<BotContext>(token);

  bot.use(session<SessionData, BotContext>({ initial: initialSession }));

  // Track every user who interacts with the bot
  bot.use(async (ctx, next) => {
    if (ctx.from?.id) trackUser(ctx.from.id);
    await next();
  });

  // ─── /start ────────────────────────────────────────────────────────────────
  bot.command("start", async (ctx) => {
    ctx.session = initialSession();
    const name = ctx.from?.first_name ?? "друг";
    await ctx.reply(
      `Добро пожаловать, <b>${name}</b>! <tg-emoji emoji-id="5309829172820981326">🔥</tg-emoji>\n\n` +
        `<tg-emoji emoji-id="5240043831230999683">🎮</tg-emoji> Автоматический бот пополнения <b>UC для PUBG Mobile</b>.\n` +
        `<tg-emoji emoji-id="5343941044331357178">🚀</tg-emoji> Мгновенная доставка UC на ваш аккаунт <b>24/7</b>.\n` +
        `<tg-emoji emoji-id="5240033914151510928">💵</tg-emoji> Выгодные цены и большой выбор пакетов UC.\n` +
        `<tg-emoji emoji-id="5341329691330487377">❤️</tg-emoji> Покупки полностью защищены — чек по запросу.`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  // ─── /admin — панель администратора ──────────────────────────────────────
  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      await ctx.reply("⛔ Нет доступа.");
      return;
    }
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
        `✅ Выполнено: <b>${completed}</b>\n` +
        `⏳ В ожидании: <b>${pending}</b>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin panel inline buttons ──────────────────────────────────────────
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

  bot.callbackQuery("admin:requisites", async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    ctx.session = { ...initialSession(), step: "awaiting_requisites" };
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `💳 <b>Реквизиты для оплаты</b>\n\n` +
        `Текущие реквизиты:\n<code>${getRequisites()}</code>\n\n` +
        `Отправьте новый текст реквизитов (можно с эмодзи и форматированием).\n` +
        `<i>Для отмены отправьте /admin</i>`,
      { parse_mode: "HTML" },
    );
  });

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
      `📊 <b>Статистика</b>\n\n` +
        `👥 Пользователей: <b>${getUserCount()}</b>\n` +
        `📦 Заказов: <b>${all.length}</b>\n` +
        `✅ Выполнено: <b>${byStatus["completed"] ?? 0}</b>\n` +
        `⏳ Ожидают: <b>${(byStatus["awaiting_approval"] ?? 0) + (byStatus["awaiting_screenshot"] ?? 0)}</b>\n` +
        `❌ Отклонено: <b>${byStatus["rejected"] ?? 0}</b>\n` +
        `💰 Оборот (выполненные): <b>${totalRub.toLocaleString("ru-RU")}₽</b>`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Admin: получить сообщение для рассылки ───────────────────────────────
  bot.on("message", async (ctx, next) => {
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_broadcast_msg") {
      await next();
      return;
    }
    ctx.session = initialSession();
    const fromChatId = ctx.chat.id;
    const msgId = ctx.message.message_id;

    await ctx.reply(
      `📢 Сообщение получено.\n\nРазослать <b>${getUserCount()}</b> пользователям?`,
      {
        parse_mode: "HTML",
        reply_markup: broadcastConfirmKeyboard(fromChatId, msgId),
      },
    );
  });

  // ─── Admin: подтвердить рассылку ──────────────────────────────────────────
  bot.callbackQuery(/^broadcast:confirm:(\d+):(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    const fromChatId = Number(ctx.match[1]);
    const msgId = Number(ctx.match[2]);

    await ctx.answerCallbackQuery("Рассылка запущена...");
    await ctx.editMessageText("⏳ Рассылка начата...");

    const ids = getAllUserIds();
    let ok = 0;
    let fail = 0;

    for (const uid of ids) {
      try {
        await ctx.api.copyMessage(uid, fromChatId, msgId);
        ok++;
      } catch {
        fail++;
      }
      // Small delay to avoid Telegram flood limits
      await new Promise((r) => setTimeout(r, 50));
    }

    await ctx.reply(
      `📢 <b>Рассылка завершена</b>\n\n✅ Отправлено: ${ok}\n❌ Ошибок: ${fail}`,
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
    if (!isAdmin(ctx) || ctx.session.step !== "awaiting_requisites") {
      await next();
      return;
    }
    const text = ctx.message.text.trim();
    setRequisites(text);
    ctx.session = initialSession();
    await ctx.reply(
      `✅ Реквизиты обновлены:\n\n<code>${text}</code>`,
      { parse_mode: "HTML", reply_markup: adminPanelKeyboard() },
    );
  });

  // ─── Admin: подтвердить / отклонить заказ ────────────────────────────────
  bot.callbackQuery(/^order:(approve|reject):(.+)$/, async (ctx) => {
    if (!isAdmin(ctx)) { await ctx.answerCallbackQuery("⛔"); return; }
    const action = ctx.match[1] as "approve" | "reject";
    const orderId = ctx.match[2];
    const order = getOrder(orderId);

    if (!order) {
      await ctx.answerCallbackQuery("Заказ не найден");
      return;
    }

    if (action === "approve") {
      updateOrder(orderId, { status: "completed" });
      await ctx.answerCallbackQuery("✅ Выдано");
      await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      await ctx.reply(`✅ Заказ <b>#${orderId}</b> — ВЫДАН`, { parse_mode: "HTML" });

      try {
        await ctx.api.sendMessage(
          order.userId,
          `✅ <b>Ваш заказ выполнен!</b>\n\n` +
            `📦 ${formatPackageLabel(order.package)}\n` +
            `🎮 PUBG ID: <code>${order.pubgId}</code>\n` +
            `🔖 Заказ: <b>#${orderId}</b>\n\n` +
            `UC зачислены на ваш аккаунт. Спасибо за покупку! 🎮`,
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
  bot.hears("🎮 Купить UC / VIP / ПП", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply("Выберите категорию:", { reply_markup: buyMenuKeyboard() });
  });

  bot.hears("💰 Купить UC", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply(
      "✅ Пополнение происходит автоматически в течение 1–5 минут.\n" +
        "📌 Пополнение доступно на все регионы, кроме Китая, Кореи, Тайваня и Вьетнама.\n\n" +
        "Выберите пакет UC:",
      { reply_markup: ucPackagesKeyboard() },
    );
  });

  bot.hears("💎 VIP", async (ctx) => {
    await ctx.reply(
      `💎 <b>VIP-пакеты</b>\n\nДля уточнения актуальных цен и наличия VIP обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: buyMenuKeyboard() },
    );
  });

  bot.hears("🎫 Боевой пропуск (ПП)", async (ctx) => {
    await ctx.reply(
      `🎫 <b>Боевой пропуск</b>\n\nДля уточнения актуальных цен обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: buyMenuKeyboard() },
    );
  });

  bot.hears("🐔 Купить популярность", async (ctx) => {
    await ctx.reply(
      `🐔 <b>Популярность</b>\n\nДля заказа обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("💠 Пополнить Steam", async (ctx) => {
    await ctx.reply(
      `💠 <b>Пополнение Steam</b>\n\nДля заказа обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("🎮 Все игры", async (ctx) => {
    await ctx.reply(
      `🎮 <b>Все игры</b>\n\nДля уточнения списка игр и цен обращайтесь к оператору: ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("❓ Помощь", async (ctx) => {
    await ctx.reply(
      `1) Зачисление может идти до 3 минут, если вы приобрели 720UC, то сначала вам придёт 660UC, а потом 60UC, также с другими паками, например: 180UC = 60 UC + 60 UC + 60 UC\n\n` +
        `На аккаунт приходят все UC\n` +
        `В «подарок за покупку» засчитает часть\n` +
        `С 325 юс засчитывается 300\n` +
        `С 660 юс засчитывается 600\n` +
        `С 1800 юс засчитывается 1500\n` +
        `С 3850 юс засчитывается 3000\n` +
        `С 8100 юс засчитывается 6000\n\n` +
        `2) Мы платим комиссию за использование платёжной системы, поэтому цены могут быть чуть выше\n\n` +
        `3) Более 100.000 заказов были сделаны через бота и 100% людей получили свои UC, если у вас что-то произошло, просто напишите ${SUPPORT_USERNAME}`,
      { reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("📝 Отзывы", async (ctx) => {
    await ctx.reply(
      `📋 Отзывы — ${REVIEWS_LINK}\n🔧 Тех.поддержка — ${SUPPORT_USERNAME}`,
      { reply_markup: mainMenuKeyboard() },
    );
  });

  bot.hears("◀️ Назад в меню", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply("Главное меню:", { reply_markup: mainMenuKeyboard() });
  });

  // ─── Выбор пакета UC ──────────────────────────────────────────────────────
  bot.callbackQuery(/^buy_uc:(.+)$/, async (ctx) => {
    const pkg = getPackageById(ctx.match[1]);
    if (!pkg) { await ctx.answerCallbackQuery("Пакет не найден"); return; }

    ctx.session.selectedPackage = pkg;
    ctx.session.step = "awaiting_pubg_id";
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `Вы выбрали: <b>${formatPackageLabel(pkg)}</b>\n\n` +
        `Введите ваш <b>PUBG Mobile ID</b> (только цифры):`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Ввод PUBG ID ────────────────────────────────────────────────────────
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
      await ctx.reply("Произошла ошибка. Начните заново.", { reply_markup: mainMenuKeyboard() });
      return;
    }
    const order = createOrder(
      ctx.from.id,
      ctx.from.username,
      ctx.from.first_name,
      text,
      pkg,
      "manual",
    );
    ctx.session.orderId = order.id;
    ctx.session.step = "awaiting_payment_method";
    await ctx.reply(
      `✅ PUBG ID принят: <code>${text}</code>\n` +
        `📦 Пакет: <b>${formatPackageLabel(pkg)}</b>\n` +
        `🔖 Заказ: <b>#${order.id}</b>\n\n` +
        `Выберите способ оплаты:`,
      { parse_mode: "HTML", reply_markup: paymentMethodKeyboard(order.id) },
    );
  });

  // ─── Выбор способа оплаты ────────────────────────────────────────────────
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
      await ctx.reply("Главное меню:", { reply_markup: mainMenuKeyboard() });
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
        `💎 <b>Оплата криптовалютой</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `Нажмите кнопку ниже для оплаты. После оплаты UC поступят в течение 1–5 минут.`,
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
        `💳 <b>Оплата картой / СБП</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `Нажмите кнопку ниже для оплаты. После оплаты UC поступят в течение 1–5 минут.`,
        {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "💳 Оплатить", url: invoice.url }]] },
        },
      );
      await notifyAdmin(ctx.api, order, invoice.url);
      ctx.session = initialSession();
    } else {
      // Manual payment — show requisites, ask for screenshot
      updateOrder(orderId, { status: "awaiting_screenshot", paymentMethod: "manual" });
      ctx.session.orderId = orderId;
      ctx.session.step = "awaiting_screenshot";

      await ctx.editMessageText(
        `👤 <b>Ручная оплата</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n` +
          `💰 Сумма: <b>${order.package.price}₽</b>\n\n` +
          `<b>Реквизиты для оплаты:</b>\n` +
          `<code>${getRequisites()}</code>\n\n` +
          `После оплаты отправьте скриншот чека следующим сообщением.`,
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

    updateOrder(orderId, {
      status: "awaiting_approval",
      screenshotFileId: photo.file_id,
    });
    ctx.session = initialSession();

    // Confirm to user
    await ctx.reply(
      `✅ Чек получен! Ожидайте подтверждения от администратора.\n` +
        `🔖 Заказ: <b>#${orderId}</b>\n\n` +
        `Обычно это занимает до 10 минут. Если долго нет ответа — ${SUPPORT_USERNAME}`,
      { parse_mode: "HTML", reply_markup: mainMenuKeyboard() },
    );

    // Notify admin with screenshot + buttons
    if (ADMIN_ID) {
      const userTag = order.username ? `@${order.username}` : `${order.firstName ?? ""} (ID: ${order.userId})`;
      await ctx.api.sendPhoto(
        ADMIN_ID,
        photo.file_id,
        {
          caption:
            `💳 <b>Чек к оплате — Заказ #${orderId}</b>\n\n` +
            `👤 Покупатель: ${userTag}\n` +
            `🎮 PUBG ID: <code>${order.pubgId}</code>\n` +
            `📦 Пакет: <b>${formatPackageLabel(order.package)}</b>\n` +
            `💰 Сумма: <b>${order.package.price}₽</b>\n` +
            `🎯 Игра: PUBG Mobile`,
          parse_mode: "HTML",
          reply_markup: adminOrderKeyboard(orderId),
        },
      );
    }
  });

  // ─── Если пользователь отправил не фото когда ждём чек ───────────────────
  bot.on("message", async (ctx, next) => {
    if (ctx.session.step !== "awaiting_screenshot") { await next(); return; }
    await ctx.reply(
      `📸 Пожалуйста, отправьте скриншот чека об оплате в виде <b>фото</b> (не файла).`,
      { parse_mode: "HTML" },
    );
  });

  // ─── cancel_order ────────────────────────────────────────────────────────
  bot.callbackQuery("cancel_order", async (ctx) => {
    ctx.session = initialSession();
    await ctx.answerCallbackQuery("Отменено");
    await ctx.editMessageText("❌ Операция отменена.");
    await ctx.reply("Главное меню:", { reply_markup: mainMenuKeyboard() });
  });

  // ─── Fallback: текст вне диалога ─────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    if (ctx.session.step === "idle") {
      await ctx.reply("Используйте кнопки меню ниже 👇", { reply_markup: mainMenuKeyboard() });
    }
  });

  bot.catch((err) => {
    logger.error({ err: err.error }, "Bot error");
  });

  return bot;
}

async function notifyAdmin(
  api: Api,
  order: {
    id: string;
    userId: number;
    username?: string;
    firstName?: string;
    pubgId: string;
    package: { uc: number; price: number };
    paymentMethod: string;
  },
  paymentUrl?: string,
): Promise<void> {
  if (!ADMIN_ID) return;
  try {
    const userTag = order.username ? `@${order.username}` : `${order.firstName ?? ""} (ID: ${order.userId})`;
    await api.sendMessage(
      ADMIN_ID,
      `🛒 <b>Новый заказ #${order.id}</b>\n\n` +
        `👤 Покупатель: ${userTag}\n` +
        `🎮 PUBG ID: <code>${order.pubgId}</code>\n` +
        `📦 Пакет: ${order.package.uc} UC\n` +
        `💰 Сумма: ${order.package.price}₽\n` +
        `🎯 Игра: PUBG Mobile\n` +
        `💳 Оплата: ${order.paymentMethod}\n` +
        (paymentUrl ? `🔗 Ссылка: ${paymentUrl}` : ""),
      { parse_mode: "HTML" },
    );
  } catch { /* ignore */ }
}
