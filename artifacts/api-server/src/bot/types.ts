export interface UCPackage {
  id: string;
  uc: number;
  price: number; // RUB
}

export interface SessionData {
  step: "idle" | "awaiting_pubg_id" | "awaiting_payment_method";
  selectedPackage: UCPackage | null;
  orderId: string | null;
}

export interface Order {
  id: string;
  userId: number;
  username?: string;
  pubgId: string;
  package: UCPackage;
  paymentMethod: "cryptobot" | "lava" | "manual";
  status: "pending" | "paid" | "completed" | "cancelled";
  paymentUrl?: string;
  createdAt: Date;
}
