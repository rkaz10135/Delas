import type { UCPackage } from "./types.js";

// ─── База пакетов (id + количество UC + цена по умолчанию) ───────────────────
// Цены могут быть изменены администратором через store.ts
export const UC_BASE: { id: string; uc: number; defaultPrice: number }[] = [
  { id: "uc_60",    uc: 60,    defaultPrice: 74 },
  { id: "uc_120",   uc: 120,   defaultPrice: 148 },
  { id: "uc_325",   uc: 325,   defaultPrice: 381 },
  { id: "uc_385",   uc: 385,   defaultPrice: 460 },
  { id: "uc_660",   uc: 660,   defaultPrice: 765 },
  { id: "uc_720",   uc: 720,   defaultPrice: 842 },
  { id: "uc_985",   uc: 985,   defaultPrice: 1146 },
  { id: "uc_1320",  uc: 1320,  defaultPrice: 1530 },
  { id: "uc_1800",  uc: 1800,  defaultPrice: 1938 },
  { id: "uc_2125",  uc: 2125,  defaultPrice: 2303 },
  { id: "uc_2460",  uc: 2460,  defaultPrice: 2685 },
  { id: "uc_3850",  uc: 3850,  defaultPrice: 3828 },
  { id: "uc_4510",  uc: 4510,  defaultPrice: 4596 },
  { id: "uc_5650",  uc: 5650,  defaultPrice: 5748 },
  { id: "uc_8100",  uc: 8100,  defaultPrice: 7631 },
  { id: "uc_9900",  uc: 9900,  defaultPrice: 9588 },
  { id: "uc_11950", uc: 11950, defaultPrice: 11508 },
  { id: "uc_16200", uc: 16200, defaultPrice: 15262 },
  { id: "uc_24300", uc: 24300, defaultPrice: 22893 },
  { id: "uc_32400", uc: 32400, defaultPrice: 30524 },
  { id: "uc_40500", uc: 40500, defaultPrice: 38155 },
  { id: "uc_48600", uc: 48600, defaultPrice: 45786 },
  { id: "uc_81000", uc: 81000, defaultPrice: 76310 },
];

// ─── UC premium-emoji по размеру пакета (Method_UZ_UC) ───────────────────────
// Маленький пакет = одна купюра, большой = стопка
export function ucTgEmoji(uc: number): string {
  if (uc <= 120)  return `<tg-emoji emoji-id="5240256187299014086">💵</tg-emoji>`; // одна купюра
  if (uc <= 720)  return `<tg-emoji emoji-id="5240033914151510928">💵</tg-emoji>`; // средняя
  if (uc <= 2460) return `<tg-emoji emoji-id="5240448494459692430">💵</tg-emoji>`; // больше
  return               `<tg-emoji emoji-id="5242261172522065724">💵</tg-emoji>`;   // стопка
}

// ID emoji для .icon() на кнопках клавиатуры (те же UC-иконки)
export function ucIconId(uc: number): string {
  if (uc <= 120)  return "5240256187299014086";
  if (uc <= 720)  return "5240033914151510928";
  if (uc <= 2460) return "5240448494459692430";
  return               "5242261172522065724";
}

// ─── Форматирование ──────────────────────────────────────────────────────────

// Для текста сообщений (HTML + tg-emoji)
export function formatPackageLabel(pkg: UCPackage): string {
  return `${ucTgEmoji(pkg.uc)} <b>${pkg.uc} UC</b> — ${pkg.price}₽`;
}

// Для текста кнопок клавиатуры (plain text, иконка через .icon())
export function formatPackageBtnLabel(pkg: UCPackage): string {
  return `${pkg.uc} UC — ${pkg.price}₽`;
}
