import { ocrResponseSchema } from "@/lib/billing/validation";
import type { OcrResponse } from "@/lib/types/ocr";
import type { HouseId, SheetsHouseConfig } from "@/lib/types/billing";
import { HOUSE_IDS } from "@/lib/types/billing";

export function normalizeGeminiOcrJson(value: unknown): OcrResponse {
  if (!value || typeof value !== "object") {
    return ocrResponseSchema.parse(value);
  }

  const response = value as Record<string, unknown>;
  const houses = Array.isArray(response.houses)
    ? response.houses.map((house) => {
      if (!house || typeof house !== "object") return house;
      const draft = house as Record<string, unknown>;
      return {
        ...draft,
        elecCost: normalizeVietnameseNumber(draft.elecCost),
        newWater: normalizeVietnameseNumber(draft.newWater),
      };
    })
    : response.houses;

  return ocrResponseSchema.parse({
    ...response,
    houses,
  });
}

export function normalizeVietnameseNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  }
  if (typeof value !== "string") return undefined;

  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;

  const multiplier = normalized.includes("tr") ? 1_000_000
    : normalized.includes("triệu") ? 1_000_000
    : /(?:^|\d)k(?:\b|$)/.test(normalized) ? 1_000
    : 1;

  const digits = normalized
    .replace(/triệu|tr|nghìn|ngàn|\bk\b|đ|vnd/gi, "")
    .replace(/\s/g, "");

  if (!digits) return undefined;
  const signless = digits.replace(/[^\d.,]/g, "");
  if (!signless) return undefined;

  let numberText = signless;
  if (signless.includes(".") || signless.includes(",")) {
    const lastDot = signless.lastIndexOf(".");
    const lastComma = signless.lastIndexOf(",");
    const decimalSeparator = lastDot > lastComma ? "." : ",";
    const parts = signless.split(/[.,]/);
    if (parts.length > 2) {
      numberText = parts.join("");
    } else if (parts[1].length === 3) {
      numberText = parts.join("");
    } else {
      numberText = `${parts[0]}.${parts[1]}`;
    }
  }

  const parsed = Number(numberText) * multiplier;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function normalizeElectricCost(value: unknown): number | undefined {
  return normalizeVietnameseNumber(value);
}

export function normalizeOcrName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function mapOcrHouseName(
  name: unknown,
  houses: SheetsHouseConfig[],
): HouseId | undefined {
  const normalizedName = normalizeOcrName(name);
  if (!normalizedName) return undefined;

  for (const house of houses) {
    const candidates = [
      house.houseName,
      ...(house.aliases ?? []),
      ...((house as SheetsHouseConfig & { aliasNames?: string[] }).aliasNames ?? []),
    ];
    if (candidates.some((candidate) => normalizeOcrName(candidate) === normalizedName)) {
      return house.houseId;
    }
  }

  const compactName = normalizedName.replace(/\s/g, "");
  for (const house of houses) {
    const candidates = [
      house.houseName,
      ...(house.aliases ?? []),
      ...((house as SheetsHouseConfig & { aliasNames?: string[] }).aliasNames ?? []),
    ];
    if (candidates.some((candidate) => {
      const normalizedCandidate = normalizeOcrName(candidate).replace(/\s/g, "");
      return normalizedCandidate.length > 1 &&
        (compactName.includes(normalizedCandidate) || normalizedCandidate.includes(compactName));
    })) {
      return house.houseId;
    }
  }

  return undefined;
}

export function buildGeminiRequest(period: string) {
  return {
    systemInstruction: {
      parts: [{
        text: "Bóc dữ liệu hóa đơn tiền điện và nước từ một ảnh sổ tay tiếng Việt. Chỉ trả JSON hợp lệ theo schema.",
      }],
    },
    contents: [{
      role: "user",
      parts: [{
        text: `Period: ${period}. Mỗi dòng/căn nhà có thể có tên nhà, tiền điện và số nước mới. Chuẩn hóa tiền điện sang số nguyên VND. Không được tự đoán houseId nếu không map được tên.`,
      }],
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          ok: { type: "boolean", enum: [true] },
          period: { type: "string" },
          houses: {
            type: "array",
            items: {
              type: "object",
              properties: {
                houseId: { type: "string", enum: [...HOUSE_IDS] },
                houseName: { type: "string" },
                elecCost: { type: "number" },
                newWater: { type: "number" },
                lowConfidence: { type: "boolean" },
                missingFields: { type: "array", items: { type: "string" } },
              },
              required: ["houseId", "houseName", "elecCost", "newWater"],
            },
          },
          missingHouseIds: {
            type: "array",
            items: { type: "string", enum: [...HOUSE_IDS] },
          },
        },
        required: ["ok", "period", "houses"],
      },
    },
  };
}

export function mapGeminiOcrToHouses(
  rawValue: unknown,
  period: string,
  houses: SheetsHouseConfig[],
): OcrResponse {
  if (!rawValue || typeof rawValue !== "object") {
    throw new Error("Gemini returned invalid JSON");
  }

  const raw = rawValue as {
    period?: unknown;
    houses?: unknown[];
  };
  const drafts = new Map<HouseId, OcrResponse["houses"][number]>();

  if (Array.isArray(raw.houses)) {
    for (const item of raw.houses) {
      if (!item || typeof item !== "object") continue;
      const house = item as Record<string, unknown>;
      const idFromValue = typeof house.houseId === "string" &&
        HOUSE_IDS.includes(house.houseId as HouseId)
        ? house.houseId as HouseId
        : mapOcrHouseName(house.houseName, houses);

      if (!idFromValue) continue;
      const config = houses.find((candidate) => candidate.houseId === idFromValue);
      if (!config) continue;

      const elecCost = normalizeElectricCost(house.elecCost);
      const newWater = normalizeVietnameseNumber(house.newWater);
      const missingFields: string[] = [];
      if (elecCost === undefined) missingFields.push("elecCost");
      if (newWater === undefined) missingFields.push("newWater");

      drafts.set(idFromValue, {
        houseId: idFromValue,
        houseName: config.houseName,
        elecCost: elecCost ?? 0,
        newWater: newWater ?? 0,
        lowConfidence: house.lowConfidence === true || elecCost === undefined || newWater === undefined,
        missingFields: missingFields.length ? missingFields : undefined,
      });
    }
  }

  const missingHouseIds = HOUSE_IDS.filter((houseId) => !drafts.has(houseId));
  for (const houseId of missingHouseIds) {
    const config = houses.find((house) => house.houseId === houseId);
    if (!config) continue;
    drafts.set(houseId, {
      houseId,
      houseName: config.houseName,
      elecCost: 0,
      newWater: 0,
      lowConfidence: true,
      missingFields: ["elecCost", "newWater"],
    });
  }

  return normalizeGeminiOcrJson({
    ok: true,
    period: typeof raw.period === "string" ? raw.period : period,
    houses: HOUSE_IDS.map((houseId) => drafts.get(houseId)).filter(
      (house): house is OcrResponse["houses"][number] => Boolean(house),
    ),
    missingHouseIds,
  });
}

export function extractGeminiJson(responseBody: unknown): unknown {
  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Gemini returned an invalid response");
  }
  const body = responseBody as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = body.candidates?.[0]?.content?.parts
    ?.filter((part) => typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();
  if (!text) throw new Error("Gemini returned no JSON content");

  try {
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini returned invalid JSON");
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

export async function callGeminiOcr(
  image: File,
  period: string,
  houses: SheetsHouseConfig[],
  fetcher: typeof fetch = fetch,
): Promise<OcrResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const imageBytes = new Uint8Array(await image.arrayBuffer());
  const requestBody = buildGeminiRequest(period);
  const body = {
    ...requestBody,
    contents: [
      {
        role: "user",
        parts: [
          ...requestBody.contents[0].parts,
          { inlineData: { mimeType: image.type, data: toBase64(imageBytes) } },
        ],
      },
    ],
  };

  const timeoutMs = Math.max(1_000, Number(process.env.GEMINI_TIMEOUT_MS || 30_000));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      throw new Error(`Gemini returned HTTP ${response.status}`);
    }
    const raw = extractGeminiJson(await response.json());
    return mapGeminiOcrToHouses(raw, period, houses);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Gemini OCR timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
