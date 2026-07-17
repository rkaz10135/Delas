import { randomUUID } from "node:crypto";
import type { Order, UCPackage } from "./types.js";
import { UC_BASE } from "./packages.js";

// ─── Admin management ─────────────────────────────────────────────────────────
// rootAdminId — владелец, его нельзя удалить
let rootAdminId = 0;
const extraAdmins = new Set<number>();

export function initAdmins(rootId: number): void {
  rootAdminId = rootId;
}

export function isAdminId(userId: number): boolean {
  return userId === rootAdminId || extraAdmins.has(userId);
}

export function getRootAdminId(): number {
  return rootAdminId;
}

export function getAdmins(): number[] {
  return [rootAdminId, ...Array.from(extraAdmins)];
}

export function addAdmin(userId: number): boolean {
  if (userId === rootAdminId || extraAdmins.has(userId)) return false;
  extraAdmins.add(userId);
  return true;
}

export function removeAdmin(userId: number): boolean {
  if (userId === rootAdminId) return false; // нельзя удалить владельца
  return extraAdmins.delete(userId);
}

// ─── User tracking ────────────────────────────────────────────────────────────
const userIds = new Set<number>();

export function trackUser(userId: number): void {
  userIds.add(userId);
}

export function getAllUserIds(): number[] {
  return Array.from(userIds);
}

export function getUserCount(): number {
  return userIds.size;
}

// ─── UC Packages (цены редактируются администратором) ─────────────────────────
let ucPrices: number[] = UC_BASE.map((b) => b.defaultPrice);

export function getUCPackages(): UCPackage[] {
  return UC_BASE.map((b, i) => ({ id: b.id, uc: b.uc, price: ucPrices[i] ?? b.defaultPrice }));
}

export function getPackageById(id: string): UCPackage | undefined {
  return getUCPackages().find((p) => p.id === id);
}

export function getCurrentUCPrices(): number[] {
  return [...ucPrices];
}

export function updateUCPrices(prices: number[]): void {
  ucPrices = prices;
}

// ─── Orders ───────────────────────────────────────────────────────────────────
const orders = new Map<string, Order>();

export function createOrder(
  userId: number,
  username: string | undefined,
  firstName: string | undefined,
  pubgId: string,
  pkg: UCPackage,
  paymentMethod: Order["paymentMethod"],
): Order {
  const order: Order = {
    id: randomUUID().slice(0, 8).toUpperCase(),
    userId,
    username,
    firstName,
    pubgId,
    package: pkg,
    paymentMethod,
    status: "pending",
    createdAt: new Date(),
  };
  orders.set(order.id, order);
  return order;
}

export function getOrder(id: string): Order | undefined {
  return orders.get(id);
}

export function updateOrder(id: string, patch: Partial<Order>): void {
  const order = orders.get(id);
  if (order) Object.assign(order, patch);
}

export function getAllOrders(): Order[] {
  return Array.from(orders.values());
}

// ─── Requisites (payment details set by admin) ────────────────────────────────
let requisites = process.env["MANUAL_REQUISITES"] ?? "Реквизиты ещё не настроены. Обратитесь к оператору.";

export function getRequisites(): string {
  return requisites;
}

export function setRequisites(text: string): void {
  requisites = text;
}
