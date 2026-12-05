import { NextResponse } from "next/server";
import { getSheetsConfig } from "@/lib/googleSheets/googleSheets";

export async function GET() {
  try {
    return NextResponse.json(await getSheetsConfig());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load Google Sheets config";
    return NextResponse.json(
      { ok: false, errors: [{ message }] },
      { status: 502 },
    );
  }
}
