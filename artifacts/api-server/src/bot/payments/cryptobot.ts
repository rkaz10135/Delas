import axios from "axios";
import type { UCPackage } from "../types.js";

const CRYPTO_BOT_API = "https://pay.crypt.bot/api";

interface CryptoBotInvoice {
  invoice_id: number;
  hash: string;
  currency_type: string;
  fiat: string;
  amount: string;
  pay_url: string;
  status: string;
}

interface CryptoBotResponse {
  ok: boolean;
  result?: CryptoBotInvoice;
  error?: { name: string; code: number };
}

export async function createCryptoBotInvoice(
  pkg: UCPackage,
  orderId: string,
  pubgId: string,
): Promise<{ url: string; invoiceId: number } | null> {
  const token = process.env["CRYPTO_BOT_TOKEN"];
  if (!token) return null;

  try {
    const response = await axios.post<CryptoBotResponse>(
      `${CRYPTO_BOT_API}/createInvoice`,
      {
        currency_type: "fiat",
        fiat: "RUB",
        amount: pkg.price.toFixed(2),
        description: `Покупка ${pkg.uc} UC для PUBG Mobile\nID игрока: ${pubgId}\nЗаказ: #${orderId}`,
        payload: JSON.stringify({ orderId, pubgId, ucAmount: pkg.uc }),
        expires_in: 3600,
        allow_comments: false,
        allow_anonymous: true,
      },
      {
        headers: {
          "Crypto-Pay-API-Token": token,
          "Content-Type": "application/json",
        },
      },
    );

    if (response.data.ok && response.data.result) {
      return {
        url: response.data.result.pay_url,
        invoiceId: response.data.result.invoice_id,
      };
    }
    return null;
  } catch {
    return null;
  }
}
