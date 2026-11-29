import { ocrResponseSchema } from "@/lib/billing/validation";
import type { OcrResponse } from "@/lib/types/ocr";

export function normalizeGeminiOcrJson(value: unknown): OcrResponse {
  return ocrResponseSchema.parse(value);
}
