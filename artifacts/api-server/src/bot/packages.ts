import type { UCPackage } from "./types.js";

export const UC_PACKAGES: UCPackage[] = [
  { id: "uc_60", uc: 60, price: 74 },
  { id: "uc_120", uc: 120, price: 148 },
  { id: "uc_325", uc: 325, price: 381 },
  { id: "uc_385", uc: 385, price: 460 },
  { id: "uc_660", uc: 660, price: 765 },
  { id: "uc_720", uc: 720, price: 842 },
  { id: "uc_985", uc: 985, price: 1146 },
  { id: "uc_1320", uc: 1320, price: 1530 },
  { id: "uc_1800", uc: 1800, price: 1938 },
  { id: "uc_2125", uc: 2125, price: 2303 },
  { id: "uc_2460", uc: 2460, price: 2685 },
  { id: "uc_3850", uc: 3850, price: 3828 },
  { id: "uc_4510", uc: 4510, price: 4596 },
  { id: "uc_5650", uc: 5650, price: 5748 },
  { id: "uc_8100", uc: 8100, price: 7631 },
  { id: "uc_9900", uc: 9900, price: 9588 },
  { id: "uc_11950", uc: 11950, price: 11508 },
  { id: "uc_16200", uc: 16200, price: 15262 },
  { id: "uc_24300", uc: 24300, price: 22893 },
  { id: "uc_32400", uc: 32400, price: 30524 },
  { id: "uc_40500", uc: 40500, price: 38155 },
  { id: "uc_48600", uc: 48600, price: 45786 },
  { id: "uc_81000", uc: 81000, price: 76310 },
];

export function getPackageById(id: string): UCPackage | undefined {
  return UC_PACKAGES.find((p) => p.id === id);
}

export function formatPackageLabel(pkg: UCPackage): string {
  return `🎮 ${pkg.uc} UC — ${pkg.price}₽`;
}
