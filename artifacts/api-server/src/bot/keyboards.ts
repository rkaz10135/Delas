import { InlineKeyboard, Keyboard } from "grammy";
import { getUCPackages } from "./store.js";
import { formatPackageBtnLabel, ucIconId } from "./packages.js";

// ─── Emoji IDs для .icon() на кнопках ────────────────────────────────────────
const I = {
  // Method_UZ_UC — UC / деньги / оплата / общее
  fire:       "5309829172820981326", // 🔥
  game:       "5240043831230999683", // 🎮
  rocket:     "5343941044331357178", // 🚀
  money:      "5240033914151510928", // 💵
  heart:      "5341329691330487377", // ❤️
  card:       "5242339014509338484", // 💳
  smile:      "5341374981760623926", // 😊
  like:       "5309900946019463356", // 👍
  // primeASTARTA_by_TgEmodziBot — PUBG / VIP / успех
  gem:        "5411239578382123177", // 💎
  crown:      "5408978132071891887", // 👑
  star:       "5408865737072723534", // 🌟
  check:      "5408975945933538339", // ✅
  priceEdit:  "5409351390499720550", // 💵 UC (primeASTARTA)
  // GamingPack_M — Steam / общий гейминг
  joystick:   "5811984366678576535", // 🕹
  controller: "5811944913108998557", // 🎮
} as const;

// ─── Главное меню ─────────────────────────────────────────────────────────────
export function mainMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("Купить UC / VIP / ПП").icon(I.game).row()
    .text("🐔 Купить популярность").text("Пополнить Steam").icon(I.controller).row()
    .text("Все игры").icon(I.joystick).row()
    .text("Помощь").icon(I.smile).text("Отзывы").icon(I.heart)
    .resized()
    .persistent();
}

// ─── Меню покупки ─────────────────────────────────────────────────────────────
export function buyMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("Купить UC").icon(I.money).row()
    .text("VIP").icon(I.crown).text("Боевой пропуск (ПП)").icon(I.star).row()
    .text("◀️ Назад в меню")
    .resized()
    .persistent();
}

// ─── Список UC-пакетов (inline) ───────────────────────────────────────────────
export function ucPackagesKeyboard(): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const packages = getUCPackages();
  packages.forEach((pkg, index) => {
    keyboard.text(formatPackageBtnLabel(pkg), `buy_uc:${pkg.id}`).icon(ucIconId(pkg.uc));
    if (index % 2 === 1) keyboard.row();
  });
  if (packages.length % 2 !== 0) keyboard.row();
  return keyboard;
}

// ─── Выбор способа оплаты (inline) ───────────────────────────────────────────
export function paymentMethodKeyboard(orderId: string): InlineKeyboard {
  const hasCryptoBot = !!process.env["CRYPTO_BOT_TOKEN"];
  const hasLava = !!(process.env["LAVA_SHOP_ID"] && process.env["LAVA_API_KEY"]);
  const kb = new InlineKeyboard();
  if (hasCryptoBot) kb.text("Оплатить криптой (CryptoBot)", `pay:cryptobot:${orderId}`).icon(I.gem).row();
  if (hasLava)      kb.text("Оплатить картой / СБП (Lava)", `pay:lava:${orderId}`).icon(I.card).row();
  kb.text("Ручная оплата (реквизиты)", `pay:manual:${orderId}`).icon(I.money).row();
  kb.text("❌ Отмена", `pay:cancel:${orderId}`);
  return kb;
}

// ─── Кнопки одобрения / отклонения заказа (admin) ────────────────────────────
export function adminOrderKeyboard(orderId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("Выдать", `order:approve:${orderId}`).icon(I.check)
    .text("❌ Отказать", `order:reject:${orderId}`);
}

// ─── Подтверждение рассылки (inline) ─────────────────────────────────────────
export function broadcastConfirmKeyboard(fromChatId: number, msgId: number): InlineKeyboard {
  return new InlineKeyboard()
    .text("Разослать", `broadcast:confirm:${fromChatId}:${msgId}`).icon(I.rocket)
    .text("❌ Отмена", "broadcast:cancel");
}

// ─── Панель администратора (inline) ───────────────────────────────────────────
export function adminPanelKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("Рассылка", "admin:broadcast").icon(I.fire).row()
    .text("Реквизиты", "admin:requisites").icon(I.card).row()
    .text("Изменить цены UC", "admin:prices").icon(I.priceEdit).row()
    .text("Администраторы", "admin:admins").icon(I.crown).row()
    .text("Статистика", "admin:stats").icon(I.money);
}

// ─── Управление администраторами (inline) ─────────────────────────────────────
// rootAdminId — не получает кнопку «Удалить»
export function adminListKeyboard(admins: number[], rootAdminId: number): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const id of admins) {
    const label = id === rootAdminId ? `👑 ${id} (владелец)` : `👤 ${id}`;
    if (id === rootAdminId) {
      // Владелца нельзя удалить — просто отображаем
      kb.text(label, `admin:noop`).row();
    } else {
      kb.text(label, `admin:noop`).text("❌ Удалить", `admin:rm:${id}`).row();
    }
  }
  kb.text("Добавить администратора", "admin:add").icon(I.like).row();
  kb.text("◀️ Назад", "admin:back");
  return kb;
}
