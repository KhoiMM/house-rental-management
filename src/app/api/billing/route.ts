import { NextRequest, NextResponse } from "next/server";
import { billingSaveRequestSchema } from "@/lib/billing/validation";
import { saveBillingToSheets } from "@/lib/googleSheets/googleSheets";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        savedCount: 0,
        updatedPeriod: "",
        errors: [{ code: "invalid_payload", message: "Request body must be valid JSON" }],
      },
      { status: 400 },
    );
  }

  const result = billingSaveRequestSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { ok: false, errors: result.error.issues.map((issue) => ({ message: issue.message })) },
      { status: 400 },
    );
  }

  try {
    const saveResult = await saveBillingToSheets(result.data);
    return NextResponse.json(saveResult, { status: saveResult.ok ? 200 : 502 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save billing history";
    return NextResponse.json(
      { ok: false, savedCount: 0, updatedPeriod: result.data.period, errors: [{ message }] },
      { status: 502 },
    );
  }
}
