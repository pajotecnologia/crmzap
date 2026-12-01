import crypto from "crypto";
import logger from "../utils/logger";
import {
  getInstagramAppSecret,
  getMetaAppSecret
} from "./getMetaAppCredentials";

export interface WebhookSignatureResult {
  ok: boolean;
  skipped: boolean;
  reason?: string;
}

const matchesHmacSha256 = (
  secret: string,
  rawBody: string,
  signatureHeader: string
): boolean => {
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const expectedBuf = Buffer.from(expected);
  const receivedBuf = Buffer.from(signatureHeader);
  return (
    expectedBuf.length === receivedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, receivedBuf)
  );
};

export const verifyMetaWebhookSignature = (req: {
  headers: Record<string, unknown>;
  rawBody?: string;
}): WebhookSignatureResult => {
  if (process.env.META_WEBHOOK_SKIP_SIGNATURE === "true") {
    return { ok: true, skipped: true, reason: "META_WEBHOOK_SKIP_SIGNATURE" };
  }

  const secrets = Array.from(
    new Set([getMetaAppSecret(), getInstagramAppSecret()].filter(Boolean))
  );
  const signatureHeader = String(req.headers["x-hub-signature-256"] || "");

  if (!secrets.length) {
    logger.warn(
      "[WABA Webhook] FACEBOOK_APP_SECRET/INSTAGRAM_APP_SECRET não definidos — assinatura não validada"
    );
    return { ok: true, skipped: true, reason: "no_app_secret" };
  }

  if (!signatureHeader) {
    return { ok: true, skipped: true, reason: "no_signature_header" };
  }

  const rawBody = req.rawBody;
  if (typeof rawBody !== "string" || !rawBody.length) {
    logger.warn("[WABA Webhook] rawBody ausente — assinatura não validada");
    return { ok: true, skipped: true, reason: "no_raw_body" };
  }

  try {
    const matched = secrets.some((secret) =>
      matchesHmacSha256(secret, rawBody, signatureHeader)
    );
    if (!matched) {
      const strict = process.env.META_WEBHOOK_STRICT_SIGNATURE === "true";
      logger.error(
        `[WABA Webhook] Assinatura inválida (FACEBOOK_APP_SECRET/INSTAGRAM_APP_SECRET incorreto?). strict=${strict}`
      );
      if (!strict) {
        return {
          ok: true,
          skipped: true,
          reason: "signature_mismatch_lenient"
        };
      }
      return { ok: false, skipped: false, reason: "signature_mismatch" };
    }
  } catch {
    return { ok: false, skipped: false, reason: "signature_compare_error" };
  }

  return { ok: true, skipped: false };
};
