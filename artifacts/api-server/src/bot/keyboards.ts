import { InlineKeyboard, Keyboard } from "grammy";
import { UC_PACKAGES, formatPackageLabel } from "./packages.js";

// ─── Emoji IDs из набора Method_UZ_UC (для .icon() на кнопках) ───────────────
const I = {
  fire:   "5309829172820981326", // 🔥
  game:   "5240043831230999683", // 🎮
  rocket: "5343941044331357178", // 🚀
  money:  "5240033914151510928", // 💵
  heart:  "5341329691330487377", // ❤️
  card:   "5242339014509338484", // 💳
  smile:  "5341374981760623926", // 😊
  like:   "5309900946019463356", // 👍
} as const;

// Главное меню (reply keyboard — текст без emoji, иконка через .icon())
export function mainMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("Купить UC / VIP / ПП").icon(I.game).row()
    .text("🐔 Купить популярность").text("💠 Пополнить Steam").row()
    .text("Все игры").icon(I.game).row()
    .text("Помощь").icon(I.smile).text("Отзывы").icon(I.heart)
    .resized()
    .persistent();
}

// Меню покупки (reply keyboard)
export function buyMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("Купить UC").icon(I.money).row()
    .text("💎 VIP").text("🎫 Боевой пропуск (ПП)").row()
    .text("◀️ Назад в меню")
    .resized()
    .persistent();
}

// Список UC-пакетов (inline)
export function ucPackagesKeyboard(): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  UC_PACKAGES.forEach((pkg, index) => {
    keyboard.text(formatPackageLabel(pkg), `buy_uc:${pkg.id}`);
    if (index % 2 === 1) keyboard.row();
  });
  if (UC_PACKAGES.length % 2 !== 0) keyboard.row();
  return keyboard;
}

// Выбор способа оплаты (inline)
export function paymentMethodKeyboard(orderId: string): InlineKeyboard {
  const hasCryptoBot = !!process.env["CRYPTO_BOT_TOKEN"];
  const hasLava = !!(process.env["LAVA_SHOP_ID"] && process.env["LAVA_API_KEY"]);
  const kb = new InlineKeyboard();
  if (hasCryptoBot) kb.text("Оплатить криптой (CryptoBot)", `pay:cryptobot:${orderId}`).icon(I.fire).row();
  if (hasLava)      kb.text("Оплатить картой / СБП (Lava)", `pay:lava:${orderId}`).icon(I.card).row();
  kb.text("Ручная оплата (реквизиты)", `pay:manual:${orderId}`).icon(I.money).row();
  kb.text("❌ Отмена", `pay:cancel:${orderId}`);
  return kb;
}

// Кнопки одобрения / отклонения заказа (inline, для админа)
export function adminOrderKeyboard(orderId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("Выдать", `order:approve:${orderId}`).icon(I.like)
    .text("❌ Отказать", `order:reject:${orderId}`);
}

// Подтверждение рассылки (inline)
export function broadcastConfirmKeyboard(fromChatId: number, msgId: number): InlineKeyboard {
  return new InlineKeyboard()
    .text("Разослать", `broadcast:confirm:${fromChatId}:${msgId}`).icon(I.rocket)
    .text("❌ Отмена", "broadcast:cancel");
}

// Панель администратора (inline)
export function adminPanelKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("Рассылка", "admin:broadcast").icon(I.fire).row()
    .text("Реквизиты", "admin:requisites").icon(I.card).row()
    .text("Статистика", "admin:stats").icon(I.money);
}
