import axios from "axios";
import crypto from "node:crypto";
import type { UCPackage } from "../types.js";

const LAVA_API = "https://api.lava.ru";

interface LavaResponse {
  status: number;
  data?: {
    id: string;
    url: string;
    amount: number;
    expired: string;
    status: number;
    shop_id: string;
    order_id: string;
    comment?: string;
  };
  error?: string;
}

function signLava(body: string, secretKey: string): string {
  return crypto.createHmac("sha256", secretKey).update(body).digest("hex");
}

export async function createLavaInvoice(
  pkg: UCPackage,
  orderId: string,
  pubgId: string,
  hookUrl?: string,
): Promise<{ url: string; invoiceId: string } | null> {
  const shopId = process.env["LAVA_SHOP_ID"];
  const apiKey = process.env["LAVA_API_KEY"];
  if (!shopId || !apiKey) return null;

  const payload = {
    shop_id: shopId,
    sum: pkg.price,
    order_id: orderId,
    comment: `${pkg.uc} UC для PUBG (ID: ${pubgId})`,
    expire: 3600,
    ...(hookUrl ? { hook_url: hookUrl } : {}),
  };

  const bodyStr = JSON.stringify(payload);
  const sign = signLava(bodyStr, apiKey);

  try {
    const response = await axios.post<LavaResponse>(
      `${LAVA_API}/business/invoice/create`,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          Signature: sign,
          Accept: "application/json",
        },
      },
    );

    if (response.data.status === 1 && response.data.data) {
      return {
        url: response.data.data.url,
        invoiceId: response.data.data.id,
      };
    }
    return null;
  } catch {
    return null;
  }
}
