import { Content, Part } from "@google/generative-ai";
import axios from "axios";
import { createGeminiClient, withGeminiTimeout } from "./GeminiClient";
import {
  isGeminiImageGenerationModel,
  resolveGeminiRuntimeModelId
} from "../utils/geminiModelCapabilities";
import { parseGeminiResponsePayload, GeminiParsedImage } from "../utils/parseGeminiResponse";
import logger from "../../../utils/logger";

export type GeminiGenerateParams = {
  apiKey: string;
  model: string;
  systemInstruction?: string;
  messages: Array<{ role: string; content: string }>;
  maxOutputTokens?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  parts?: Part[];
};

export type GeminiGenerateResult = {
  text: string;
  images: GeminiParsedImage[];
  model: string;
  latencyMs: number;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

function buildHistory(
  messages: Array<{ role: string; content: string }>
): { history: Content[]; lastUserText: string } {
  const mapped = messages
    .filter((m) => m.role !== "system" && String(m.content || "").trim().length > 0)
    .map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      text: String(m.content || "").trim()
    }));

  const lastUserIdx = mapped.map((h) => h.role).lastIndexOf("user");
  let lastUserText = lastUserIdx >= 0 ? mapped[lastUserIdx].text : "Olá";
  const rawPrior = lastUserIdx >= 0 ? mapped.slice(0, lastUserIdx) : [];

  // Coalesce turnos consecutivos do mesmo papel e garante que o histórico comece com 'user'.
  const coalesced: Array<{ role: "user" | "model"; text: string }> = [];
  for (const item of rawPrior) {
    const prev = coalesced[coalesced.length - 1];
    if (prev && prev.role === item.role) {
      prev.text = `${prev.text}\n\n${item.text}`;
    } else {
      coalesced.push({ role: item.role, text: item.text });
    }
  }

  while (coalesced.length > 0 && coalesced[0].role !== "user") {
    coalesced.shift();
  }

  if (coalesced.length > 0 && coalesced[coalesced.length - 1].role === "user") {
    const trailingUser = coalesced.pop()!;
    if (trailingUser.text && trailingUser.text !== lastUserText) {
      lastUserText = `${trailingUser.text}\n\n${lastUserText}`;
    }
  }

  const prior: Content[] = coalesced.map((item) => ({
    role: item.role,
    parts: [{ text: item.text }] as Part[]
  }));

  return { history: prior, lastUserText };
}

function buildSystemInstruction(
  params: GeminiGenerateParams
): string | undefined {
  const systemParts = params.messages
    .filter((m) => m.role === "system")
    .map((m) => String(m.content || "").trim())
    .filter(Boolean);
  const merged = [params.systemInstruction || "", ...systemParts].filter(Boolean).join("\n\n");
  return merged || undefined;
}

async function geminiGenerateViaRest(
  params: GeminiGenerateParams,
  modelId: string,
  userParts: Part[],
  prior: Content[]
): Promise<any> {
  const apiKey = String(params.apiKey || "").trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelId
  )}:generateContent`;

  const contents: Content[] = [
    ...prior,
    { role: "user", parts: userParts }
  ];

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      maxOutputTokens: params.maxOutputTokens ?? 8192,
      temperature: params.temperature ?? 1,
      topP: params.topP,
      topK: params.topK,
      responseModalities: ["TEXT", "IMAGE"]
    }
  };

  const systemInstruction = buildSystemInstruction(params);
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const { data } = await axios.post(url, body, {
    params: { key: apiKey },
    timeout: 90000,
    headers: { "Content-Type": "application/json" }
  });
  return data;
}

export async function geminiGenerateContent(
  params: GeminiGenerateParams
): Promise<GeminiGenerateResult> {
  const started = Date.now();
  const modelId = resolveGeminiRuntimeModelId(params.model);
  const imageModel = isGeminiImageGenerationModel(modelId);
  const client = createGeminiClient(params.apiKey);
  const systemInstruction = buildSystemInstruction(params);
  const { history: prior, lastUserText } = buildHistory(params.messages);

  const userParts: Part[] = params.parts?.length
    ? [...params.parts, { text: lastUserText }]
    : [{ text: lastUserText }];

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: params.maxOutputTokens ?? 8192,
    temperature: params.temperature ?? 1,
    topP: params.topP,
    topK: params.topK
  };
  if (imageModel) {
    generationConfig.responseModalities = ["TEXT", "IMAGE"];
  }

  const runSdk = async () => {
    const model = client.getGenerativeModel({
      model: modelId,
      systemInstruction: systemInstruction || undefined,
      generationConfig: generationConfig as any
    });

    if (prior.length) {
      const chat = model.startChat({ history: prior });
      const result = await chat.sendMessage(userParts);
      return result;
    }
    const result = await model.generateContent(userParts);
    return result;
  };

  try {
    let parsed: { text: string; images: GeminiParsedImage[] };

    if (imageModel) {
      try {
        const data = await withGeminiTimeout(
          geminiGenerateViaRest(params, modelId, userParts, prior)
        );
        parsed = parseGeminiResponsePayload(data);
      } catch (restErr) {
        logger.warn({
          msg: "[GEMINI-RUNTIME] REST image gen failed, trying SDK",
          model: modelId,
          err: String((restErr as Error)?.message || restErr).slice(0, 200)
        });
        const result = await withGeminiTimeout(runSdk());
        parsed = parseGeminiResponsePayload((result as any)?.response || result);
        if (!parsed.text) {
          try {
            parsed.text = String((result as any)?.response?.text?.() || "").trim();
          } catch {
            /* ignore */
          }
        }
      }
    } else {
      const result = await withGeminiTimeout(runSdk());
      parsed = parseGeminiResponsePayload((result as any)?.response || result);
      if (!parsed.text) {
        try {
          parsed.text = String((result as any)?.response?.text?.() || "").trim();
        } catch {
          /* ignore */
        }
      }
    }

    return {
      text: parsed.text,
      images: parsed.images,
      model: modelId,
      latencyMs: Date.now() - started
    };
  } catch (e) {
    const errStr = String((e as Error)?.message || e).toLowerCase();
    const isModelOrCapacityError =
      errStr.includes("not found") ||
      errStr.includes("404") ||
      errStr.includes("503") ||
      errStr.includes("unavailable") ||
      errStr.includes("high demand") ||
      errStr.includes("is no longer available");

    if (isModelOrCapacityError && modelId !== "gemini-flash-lite-latest" && !params.parts?.length) {
      logger.warn({
        msg: "[GEMINI-RUNTIME] Falha de modelo/capacidade no Gemini, acionando fallback automático para gemini-flash-lite-latest",
        originalModel: modelId,
        err: errStr.slice(0, 200)
      });
      return geminiGenerateContent({
        ...params,
        model: "gemini-flash-lite-latest"
      });
    }

    logger.warn({
      msg: "[GEMINI-RUNTIME] generate failed",
      model: modelId,
      err: String((e as Error)?.message || e).slice(0, 400)
    });
    throw e;
  }
}
