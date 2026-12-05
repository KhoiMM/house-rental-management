import type {
  BillingSaveRequest,
  BillingSaveResponse,
  HouseId,
  SheetsConfigResponse,
} from "@/lib/types/billing";
import { HOUSE_IDS } from "@/lib/types/billing";

export function toAppsScriptPayload(request: BillingSaveRequest) {
  return {
    period: request.period,
    houses: request.houses.map((house) => ({
      houseId: house.houseId,
      houseName: house.houseName,
      baseRent: house.baseRent,
      elecCost: house.elecCost,
      oldWater: house.oldWater,
      newWater: house.newWater,
      waterUsed: house.waterUsed,
      waterUnitPrice: house.waterUnitPrice,
      waterCost: house.waterCost,
      totalCost: house.totalCost,
    })),
  };
}

export function getSheetsWebAppUrl(): string {
  const url = process.env.SHEETS_WEBAPP_URL?.trim();
  const deploymentId = process.env.SHEETS_DEPLOYMENT_ID?.trim();
  if (!url && !deploymentId) {
    throw new Error("SHEETS_WEBAPP_URL is not configured");
  }

  const resolvedUrl = url || `https://script.google.com/macros/s/${deploymentId}/exec`;
  if (deploymentId) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(resolvedUrl);
    } catch {
      throw new Error("SHEETS_WEBAPP_URL is not a valid URL");
    }

    const deploymentPath = parsedUrl.pathname.match(/^\/macros\/s\/([^/]+)\/exec\/?$/);
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "script.google.com" ||
      !deploymentPath ||
      deploymentPath[1] !== deploymentId
    ) {
      throw new Error("SHEETS_DEPLOYMENT_ID does not match SHEETS_WEBAPP_URL");
    }
  }

  return resolvedUrl;
}

export function validateSheetsConfig(data: unknown): SheetsConfigResponse {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid Google Sheets response");
  }

  const response = data as Partial<SheetsConfigResponse>;
  if (response.ok !== true || typeof response.waterUnitPrice !== "number" ||
      !Array.isArray(response.houses)) {
    throw new Error("Invalid Google Sheets config response");
  }
  if (response.houses.length !== 8) {
    throw new Error("Google Sheets must return exactly 8 house configs");
  }

  const ids = new Set<HouseId>();
  for (const house of response.houses) {
    if (!HOUSE_IDS.includes(house.houseId) || ids.has(house.houseId)) {
      throw new Error("Google Sheets returned duplicate or invalid houseId");
    }
    ids.add(house.houseId);
  }

  return response as SheetsConfigResponse;
}

export async function getSheetsConfig(fetcher: typeof fetch = fetch): Promise<SheetsConfigResponse> {
  const response = await fetcher(getSheetsWebAppUrl(), {
    method: "GET",
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Google Sheets returned HTTP ${response.status}`);
  }
  return validateSheetsConfig(await response.json());
}

export async function saveBillingToSheets(
  request: BillingSaveRequest,
  fetcher: typeof fetch = fetch,
): Promise<BillingSaveResponse> {
  const response = await fetcher(getSheetsWebAppUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(toAppsScriptPayload(request)),
  });

  const body = await response.json().catch(() => null) as Partial<BillingSaveResponse> | null;
  if (!response.ok && body?.ok !== false) {
    throw new Error(`Google Sheets returned HTTP ${response.status}`);
  }
  if (!body || typeof body.ok !== "boolean") {
    throw new Error("Invalid Google Sheets save response");
  }

  return body as BillingSaveResponse;
}
