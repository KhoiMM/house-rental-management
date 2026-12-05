import type { BillingSaveRequest, HouseBillingResult } from "@/lib/types/billing";
import { billingSaveRequestSchema } from "./validation";

export const BILLING_DRAFT_KEY = "rental-billing-draft";

export interface BillingDraft {
  period: string;
  houses: HouseBillingResult[];
  meterResetConfirmedHouseIds: string[];
}

let memoryDraft: BillingDraft | null = null;

export function saveBillingDraft(draft: BillingDraft): boolean {
  memoryDraft = draft;
  try {
    sessionStorage.setItem(BILLING_DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadBillingDraft(): BillingDraft | null {
  try {
    const stored = sessionStorage.getItem(BILLING_DRAFT_KEY);
    if (!stored) return memoryDraft;
    const parsed = JSON.parse(stored) as Partial<BillingDraft>;
    const request = billingSaveRequestSchema.safeParse({
      period: parsed.period,
      houses: parsed.houses,
    });
    if (!request.success) return memoryDraft;
    return {
      period: request.data.period,
      houses: request.data.houses,
      meterResetConfirmedHouseIds: Array.isArray(parsed.meterResetConfirmedHouseIds)
        ? parsed.meterResetConfirmedHouseIds
        : [],
    };
  } catch {
    return memoryDraft;
  }
}

export function clearBillingDraft(): void {
  memoryDraft = null;
  try {
    sessionStorage.removeItem(BILLING_DRAFT_KEY);
  } catch {
    // Keep the in-memory fallback when Storage is unavailable.
  }
}

export function toBillingSaveRequest(draft: BillingDraft): BillingSaveRequest {
  return { period: draft.period, houses: draft.houses };
}
