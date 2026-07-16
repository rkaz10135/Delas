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
  | "awaiting_requisites";

export interface SessionData {
  step: SessionStep;
  selectedPackage: UCPackage | null;
  orderId: string | null;
  // For broadcast: store the message to copy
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
