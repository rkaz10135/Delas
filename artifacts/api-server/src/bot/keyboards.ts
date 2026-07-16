import { InlineKeyboard, Keyboard } from "grammy";
import { UC_PACKAGES, formatPackageLabel } from "./packages.js";

export function mainMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("🎮 Купить UC / VIP / ПП").row()
    .text("🐔 Купить популярность").text("💠 Пополнить Steam").row()
    .text("🎮 Все игры").row()
    .text("❓ Помощь").text("📝 Отзывы")
    .resized()
    .persistent();
}

export function buyMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text("💰 Купить UC").row()
    .text("💎 VIP").text("🎫 Боевой пропуск (ПП)").row()
    .text("◀️ Назад в меню")
    .resized()
    .persistent();
}

export function ucPackagesKeyboard(): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  UC_PACKAGES.forEach((pkg, index) => {
    keyboard.text(formatPackageLabel(pkg), `buy_uc:${pkg.id}`);
    if (index % 2 === 1) keyboard.row();
  });
  // If odd number, add row after last
  if (UC_PACKAGES.length % 2 !== 0) keyboard.row();
  return keyboard;
}

export function paymentMethodKeyboard(orderId: string): InlineKeyboard {
  const hasCryptoBot = !!process.env["CRYPTO_BOT_TOKEN"];
  const hasLava = !!(process.env["LAVA_SHOP_ID"] && process.env["LAVA_API_KEY"]);

  const kb = new InlineKeyboard();

  if (hasCryptoBot) {
    kb.text("💎 Оплатить криптой (CryptoBot)", `pay:cryptobot:${orderId}`).row();
  }
  if (hasLava) {
    kb.text("💳 Оплатить картой / СБП (Lava)", `pay:lava:${orderId}`).row();
  }
  kb.text("👤 Ручная оплата (реквизиты)", `pay:manual:${orderId}`).row();
  kb.text("❌ Отмена", `pay:cancel:${orderId}`);

  return kb;
}

export function cancelKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text("❌ Отмена", "cancel_order");
}
