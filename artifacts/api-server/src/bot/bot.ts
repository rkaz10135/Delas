import { Bot, Context, session, SessionFlavor } from "grammy";
import type { SessionData } from "./types.js";
import {
  mainMenuKeyboard,
  buyMenuKeyboard,
  ucPackagesKeyboard,
  paymentMethodKeyboard,
} from "./keyboards.js";
import { getPackageById, formatPackageLabel } from "./packages.js";
import { createOrder, getOrder, updateOrderStatus } from "./orders.js";
import { createCryptoBotInvoice } from "./payments/cryptobot.js";
import { createLavaInvoice } from "./payments/lava.js";
import { logger } from "../lib/logger.js";
import type { Api } from "grammy";

// Grammy custom context type
type BotContext = Context & SessionFlavor<SessionData>;

const ADMIN_ID = Number(process.env["ADMIN_ID"] || "0");
const REVIEWS_LINK = process.env["REVIEWS_LINK"] || "https://t.me/alone_us_otziv";
const SUPPORT_USERNAME = process.env["SUPPORT_USERNAME"] || "@rather_n1";
const MANUAL_REQUISITES =
  process.env["MANUAL_REQUISITES"] ||
  "Реквизиты для оплаты уточняйте у оператора: " + SUPPORT_USERNAME;

function initialSession(): SessionData {
  return { step: "idle", selectedPackage: null, orderId: null };
}

export function createBot(): Bot<BotContext> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  const bot = new Bot<BotContext>(token);

  bot.use(session<SessionData, BotContext>({ initial: initialSession }));

  // ─── /start ────────────────────────────────────────────────────────────────
  bot.command("start", async (ctx) => {
    ctx.session = initialSession();
    const name = ctx.from?.first_name ?? "друг";
    await ctx.reply(
      `Добро пожаловать, ${name}! 🔥\n\n` +
        `Это автоматический бот пополнения UC для PUBG Mobile.\n` +
        `Я мгновенно доставлю UC на ваш аккаунт 24/7.\n` +
        `Ваши покупки полностью защищены, вы также можете запросить чек на любое пополнение.`,
      { reply_markup: mainMenuKeyboard() },
    );
  });

  // ─── Купить UC / VIP / ПП ──────────────────────────────────────────────────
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

  // ─── VIP / ПП (заглушки) ──────────────────────────────────────────────────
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

  // ─── Популярность / Steam / Все игры (заглушки) ──────────────────────────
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

  // ─── Помощь ─────────────────────────────────────────────────────────────────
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

  // ─── Отзывы ─────────────────────────────────────────────────────────────────
  bot.hears("📝 Отзывы", async (ctx) => {
    await ctx.reply(
      `📋 Отзывы — ${REVIEWS_LINK}\n🔧 Тех.поддержка — ${SUPPORT_USERNAME}`,
      { reply_markup: mainMenuKeyboard() },
    );
  });

  // ─── Назад в меню ────────────────────────────────────────────────────────────
  bot.hears("◀️ Назад в меню", async (ctx) => {
    ctx.session = initialSession();
    await ctx.reply("Главное меню:", { reply_markup: mainMenuKeyboard() });
  });

  // ─── Выбор пакета UC (inline callback) ──────────────────────────────────────
  bot.callbackQuery(/^buy_uc:(.+)$/, async (ctx) => {
    const pkgId = ctx.match[1];
    const pkg = getPackageById(pkgId);
    if (!pkg) {
      await ctx.answerCallbackQuery("Пакет не найден");
      return;
    }

    ctx.session.selectedPackage = pkg;
    ctx.session.step = "awaiting_pubg_id";

    await ctx.answerCallbackQuery();
    await ctx.reply(
      `Вы выбрали: <b>${formatPackageLabel(pkg)}</b>\n\n` +
        `Введите ваш <b>PUBG Mobile ID</b> (только цифры):`,
      { parse_mode: "HTML" },
    );
  });

  // ─── Ввод PUBG ID ────────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx, next) => {
    if (ctx.session.step !== "awaiting_pubg_id") {
      await next();
      return;
    }

    const text = ctx.message.text.trim();

    if (!/^\d{5,15}$/.test(text)) {
      await ctx.reply("❌ Неверный формат ID. Введите только цифры (без пробелов):");
      return;
    }

    const pkg = ctx.session.selectedPackage;
    if (!pkg) {
      ctx.session = initialSession();
      await ctx.reply("Произошла ошибка. Начните заново.", {
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    const order = createOrder(ctx.from.id, ctx.from.username, text, pkg, "manual");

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

  // ─── Выбор способа оплаты ────────────────────────────────────────────────────
  bot.callbackQuery(/^pay:(cryptobot|lava|manual|cancel):(.+)$/, async (ctx) => {
    const method = ctx.match[1] as "cryptobot" | "lava" | "manual" | "cancel";
    const orderId = ctx.match[2];
    const order = getOrder(orderId);

    if (!order) {
      await ctx.answerCallbackQuery("Заказ не найден");
      return;
    }

    if (method === "cancel") {
      ctx.session = initialSession();
      updateOrderStatus(orderId, "cancelled");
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
          `⚠️ CryptoBot недоступен. Попробуйте другой способ оплаты или обратитесь к ${SUPPORT_USERNAME}`,
          { reply_markup: paymentMethodKeyboard(orderId) },
        );
        return;
      }
      updateOrderStatus(orderId, "pending", invoice.url);
      order.paymentMethod = "cryptobot";

      await ctx.editMessageText(
        `💎 <b>Оплата криптовалютой</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `Нажмите кнопку ниже для оплаты. После оплаты UC поступят автоматически в течение 1–5 минут.`,
        {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "💳 Оплатить", url: invoice.url }]] },
        },
      );
      await notifyAdmin(ctx.api, order, invoice.url);
    } else if (method === "lava") {
      const invoice = await createLavaInvoice(order.package, orderId, order.pubgId);
      if (!invoice) {
        await ctx.editMessageText(
          `⚠️ Платёж через Lava недоступен. Попробуйте другой способ или обратитесь к ${SUPPORT_USERNAME}`,
          { reply_markup: paymentMethodKeyboard(orderId) },
        );
        return;
      }
      updateOrderStatus(orderId, "pending", invoice.url);
      order.paymentMethod = "lava";

      await ctx.editMessageText(
        `💳 <b>Оплата картой / СБП</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n\n` +
          `Нажмите кнопку ниже для оплаты. После оплаты UC поступят автоматически в течение 1–5 минут.`,
        {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "💳 Оплатить", url: invoice.url }]] },
        },
      );
      await notifyAdmin(ctx.api, order, invoice.url);
    } else {
      // Manual payment
      order.paymentMethod = "manual";
      await ctx.editMessageText(
        `👤 <b>Ручная оплата</b>\n\n` +
          `📦 ${formatPackageLabel(order.package)}\n` +
          `👤 PUBG ID: <code>${order.pubgId}</code>\n` +
          `🔖 Заказ: <b>#${orderId}</b>\n` +
          `💰 Сумма: <b>${order.package.price}₽</b>\n\n` +
          `${MANUAL_REQUISITES}\n\n` +
          `После отправки оплаты сообщите оператору номер заказа <b>#${orderId}</b>`,
        { parse_mode: "HTML" },
      );
      await notifyAdmin(ctx.api, order);
    }

    ctx.session = initialSession();
    await ctx.reply(`Если возникнут вопросы — пишите ${SUPPORT_USERNAME}`, {
      reply_markup: mainMenuKeyboard(),
    });
  });

  // ─── cancel_order ─────────────────────────────────────────────────────────────
  bot.callbackQuery("cancel_order", async (ctx) => {
    ctx.session = initialSession();
    await ctx.answerCallbackQuery("Отменено");
    await ctx.editMessageText("❌ Операция отменена.");
    await ctx.reply("Главное меню:", { reply_markup: mainMenuKeyboard() });
  });

  // ─── /admin ───────────────────────────────────────────────────────────────────
  bot.command("admin", async (ctx) => {
    if (ctx.from?.id !== ADMIN_ID) {
      await ctx.reply("⛔ Нет доступа.");
      return;
    }
    await ctx.reply(`⚙️ <b>Панель администратора</b>\n\nБот запущен и работает ✅`, {
      parse_mode: "HTML",
    });
  });

  // ─── Fallback ─────────────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    await ctx.reply("Используйте кнопки меню ниже 👇", {
      reply_markup: mainMenuKeyboard(),
    });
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
    pubgId: string;
    package: { uc: number; price: number };
    paymentMethod: string;
  },
  paymentUrl?: string,
): Promise<void> {
  if (!ADMIN_ID) return;
  try {
    const userTag = order.username ? `@${order.username}` : `ID ${order.userId}`;
    const text =
      `🛒 <b>Новый заказ #${order.id}</b>\n\n` +
      `👤 Пользователь: ${userTag}\n` +
      `🎮 PUBG ID: <code>${order.pubgId}</code>\n` +
      `📦 Пакет: ${order.package.uc} UC\n` +
      `💰 Сумма: ${order.package.price}₽\n` +
      `💳 Оплата: ${order.paymentMethod}\n` +
      (paymentUrl ? `🔗 Ссылка: ${paymentUrl}` : "📋 Ожидает ручной оплаты");
    await api.sendMessage(ADMIN_ID, text, { parse_mode: "HTML" });
  } catch {
    // Don't fail if admin notification fails
  }
}
