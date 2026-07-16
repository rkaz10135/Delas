import { randomUUID } from "node:crypto";
import type { Order, UCPackage } from "./types.js";

// In-memory order store
const orders = new Map<string, Order>();

export function createOrder(
  userId: number,
  username: string | undefined,
  pubgId: string,
  pkg: UCPackage,
  paymentMethod: Order["paymentMethod"],
): Order {
  const order: Order = {
    id: randomUUID().slice(0, 8).toUpperCase(),
    userId,
    username,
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

export function updateOrderStatus(id: string, status: Order["status"], paymentUrl?: string): void {
  const order = orders.get(id);
  if (order) {
    order.status = status;
    if (paymentUrl) order.paymentUrl = paymentUrl;
  }
}

export function getOrdersByUser(userId: number): Order[] {
  return Array.from(orders.values()).filter((o) => o.userId === userId);
}
