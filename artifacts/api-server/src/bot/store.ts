import { randomUUID } from "node:crypto";
import type { Order, UCPackage } from "./types.js";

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
