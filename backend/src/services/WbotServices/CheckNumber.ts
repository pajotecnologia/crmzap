import { WASocket } from "baileys";
import AppError from "../../errors/AppError";
import GetDefaultWhatsApp from "../../helpers/GetDefaultWhatsApp";
import { getWbot } from "../../libs/wbot";
import Whatsapp from "../../models/Whatsapp";
import logger from "../../utils/logger";
import { Session } from "../../libs/wbot";

interface IOnWhatsapp {
  jid: string;
  exists: boolean;
  lid: string;
}

const toJid = (num: string) =>
  num.includes("@") ? num : `${num}@s.whatsapp.net`;

const withBrazilCountryCodeIfMissing = (rawDigits: string): string => {
  const digits = String(rawDigits || "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
};

const isSocketUnavailableError = (err: any): boolean => {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg === "err_wapp_not_initialized" ||
    msg.includes("connection closed") ||
    msg.includes("not open") ||
    msg.includes("websocket") ||
    msg.includes("timed out")
  );
};

const checker = async (number: string, wbot: Session): Promise<IOnWhatsapp> => {
  const digits = String(number || "").replace(/\D/g, "");
  const candidates =
    !number.includes("@") && (digits.length === 10 || digits.length === 11)
      ? [`55${digits}`, digits]
      : [number];

  let lastResult: any = null;
  for (const candidate of candidates) {
    const result = await wbot.onWhatsApp(toJid(candidate));
    if (!result) {
      logger.error({ number: candidate }, "Failed to check number on whatsapp");
      throw new AppError("ERR_INVALID_NUMBER", 400);
    }
    lastResult = result;
    if (result?.[0]?.exists) {
      const lid = (result as any).lid ?? (result[0] as any)?.lid ?? null;
      return {
        jid: result[0]?.jid,
        exists: true,
        lid
      };
    }
  }

  if (!lastResult?.[0]?.exists) {
    throw new AppError("ERR_CHECK_NUMBER", 404);
  }

  return {
    jid: lastResult[0]?.jid,
    exists: true,
    lid: (lastResult as any).lid ?? null
  };
};

const CheckContactNumber = async (
  number: string,
  companyId: number,
  isGroup: boolean = false,
  userId?: number,
  whatsapp?: Whatsapp | null
): Promise<IOnWhatsapp> => {
  const cleanDigits = withBrazilCountryCodeIfMissing(number);

  let whatsappList: Whatsapp | null = null;
  try {
    whatsappList = whatsapp || (await GetDefaultWhatsApp(companyId, userId));
  } catch (err: any) {
    if (String(err?.message || "").startsWith("ERR_NO_DEF_WAPP_FOUND")) {
      return { jid: toJid(cleanDigits || number), exists: true, lid: null };
    }
    throw err;
  }

  if (whatsappList.channel === "whatsapp_oficial") {
    return { jid: toJid(cleanDigits || number), exists: true, lid: null };
  }

  let wbot: Session;
  try {
    wbot = await getWbot(whatsappList.id);
  } catch (err: any) {
    if (isSocketUnavailableError(err)) {
      return { jid: `${cleanDigits}@s.whatsapp.net`, exists: true, lid: null };
    }
    throw err;
  }

  const wsState = (wbot as any)?.ws?.readyState;
  if (typeof wsState === "number" && wsState !== 1) {
    return { jid: `${cleanDigits}@s.whatsapp.net`, exists: true, lid: null };
  }

  if (isGroup) {
    const meta = await wbot.groupMetadata(number);
    return { jid: meta.id, exists: true, lid: null };
  }

  try {
    return await checker(number, wbot);
  } catch (err: any) {
    if (isSocketUnavailableError(err)) {
      return { jid: `${cleanDigits}@s.whatsapp.net`, exists: true, lid: null };
    }
    throw err;
  }
};

export default CheckContactNumber;
