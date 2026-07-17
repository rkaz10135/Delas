export interface UCPackage {
  id: string;
  uc: number;
  price: number; // RUB
}

export type SessionStep =
  | "idle"
  | "awaiting_pubg_id"
  | "awaiting_payment_method"
  | "awaiting_screenshot"
  | "awaiting_broadcast_msg"
  | "awaiting_requisites"
  | "awaiting_prices"
  | "awaiting_new_admin";

export interface SessionData {
  step: SessionStep;
  selectedPackage: UCPackage | null;
  orderId: string | null;
  broadcastFromChatId?: number;
  broadcastMessageId?: number;
}

export interface Order {
  id: string;
  userId: number;
  username?: string;
  firstName?: string;
  pubgId: string;
  package: UCPackage;
  paymentMethod: "cryptobot" | "lava" | "manual";
  status: "pending" | "awaiting_screenshot" | "awaiting_approval" | "paid" | "completed" | "cancelled" | "rejected";
  paymentUrl?: string;
  screenshotFileId?: string;
  createdAt: Date;
}
