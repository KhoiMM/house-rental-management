import { NextRequest, NextResponse } from "next/server";
import { periodSchema } from "@/lib/billing/validation";
import { callGeminiOcr } from "@/lib/gemini/gemini";
import { getSheetsConfig } from "@/lib/googleSheets/googleSheets";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid multipart form data" }, { status: 400 });
  }

  const image = formData.get("image");
  const period = formData.get("period");

  if (!(image instanceof File)) {
    return NextResponse.json({ ok: false, error: "Missing image" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(image.type)) {
    return NextResponse.json({ ok: false, error: "Image type must be JPEG, PNG or WebP" }, { status: 400 });
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ ok: false, error: "Image exceeds 10 MB" }, { status: 400 });
  }
  if (image.size === 0) {
    return NextResponse.json({ ok: false, error: "Image is empty" }, { status: 400 });
  }
  if (typeof period !== "string") {
    return NextResponse.json({ ok: false, error: "Missing period" }, { status: 400 });
  }

  const parsedPeriod = periodSchema.safeParse(period);
  if (!parsedPeriod.success) {
    return NextResponse.json({ ok: false, error: "Invalid period" }, { status: 400 });
  }

  try {
    const config = await getSheetsConfig();
    const result = await callGeminiOcr(image, parsedPeriod.data, config.houses);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "OCR service failed";
    const status = message.includes("GEMINI_API_KEY")
      ? 500
      : message.includes("timed out")
        ? 504
        : 502;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
