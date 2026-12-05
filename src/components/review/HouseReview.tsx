"use client";

import type { HouseBillingResult, HouseId } from "@/lib/types/billing";
import { HouseReviewCard } from "./HouseReviewCard";

export interface HouseReviewProps {
  period?: string;
  houses?: HouseBillingResult[];
  meterResetConfirmedHouseIds?: HouseId[];
  onHouseChange?: (houseId: HouseId, patch: Partial<HouseBillingResult>) => void;
  onMeterResetConfirmed?: (houseId: HouseId, confirmed: boolean) => void;
}

export function HouseReview({
  period = "",
  houses = [],
  meterResetConfirmedHouseIds = [],
  onHouseChange,
  onMeterResetConfirmed,
}: HouseReviewProps) {
  return (
    <section aria-label="Xem lại dữ liệu nhà" className="space-y-4">
      {period && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Kỳ tính tiền</p>
          <p aria-label="Kỳ tính tiền" className="mt-1 font-semibold text-slate-900">{period}</p>
        </div>
      )}

      {houses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
          Chưa có dữ liệu nhà để xem lại.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {houses.map((house) => (
            <HouseReviewCard
              key={house.houseId}
              house={house}
              meterResetConfirmed={meterResetConfirmedHouseIds.includes(house.houseId)}
              onChange={onHouseChange}
              onMeterResetConfirmed={onMeterResetConfirmed}
            />
          ))}
        </div>
      )}
    </section>
  );
}
