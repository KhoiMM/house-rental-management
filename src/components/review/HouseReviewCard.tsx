"use client";

import type { HouseBillingResult, HouseId } from "@/lib/types/billing";
import { validateHouseBilling } from "@/lib/billing/validation";

export interface HouseReviewCardProps {
  house?: HouseBillingResult;
  meterResetConfirmed?: boolean;
  onChange?: (houseId: HouseId, patch: Partial<HouseBillingResult>) => void;
  onMeterResetConfirmed?: (houseId: HouseId, confirmed: boolean) => void;
}

const formatMoney = (value: number) =>
  new Intl.NumberFormat("vi-VN").format(value);

export function HouseReviewCard({
  house,
  meterResetConfirmed = false,
  onChange,
  onMeterResetConfirmed,
}: HouseReviewCardProps) {
  if (!house) {
    return <article aria-label="Thẻ xem lại căn nhà" />;
  }

  const errors = validateHouseBilling(house, meterResetConfirmed);
  const waterUsed = house.newWater - house.oldWater;
  const waterCost = waterUsed * house.waterUnitPrice;
  const totalCost = house.baseRent + house.elecCost + waterCost;

  const updateNumber = (field: "elecCost" | "newWater", value: string) => {
    const parsed = value === "" ? Number.NaN : Number(value);
    onChange?.(house.houseId, { [field]: parsed } as Partial<HouseBillingResult>);
  };

  return (
    <article
      aria-label={`Thẻ xem lại căn nhà ${house.houseName}`}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{house.houseId}</p>
          <h2 className="text-lg font-semibold text-slate-900">{house.houseName}</h2>
        </div>
        <strong className="text-right text-base text-sky-700">{formatMoney(totalCost)} đ</strong>
      </header>

      <div className="grid grid-cols-2 gap-3 p-4">
        <label className="text-sm font-medium text-slate-700">
          Tiền nhà
          <input
            aria-label={`Tiền nhà ${house.houseName}`}
            type="number"
            value={house.baseRent}
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-base"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Tiền điện
          <input
            aria-label={`Tiền điện ${house.houseName}`}
            type="number"
            min="0"
            inputMode="numeric"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={Number.isFinite(house.elecCost) ? house.elecCost : ""}
            onChange={(event) => updateNumber("elecCost", event.target.value)}
          />
          {errors.elecCost && <span className="mt-1 block text-xs text-red-600">{errors.elecCost}</span>}
        </label>

        <label className="text-sm font-medium text-slate-700">
          Số nước cũ
          <input
            aria-label={`Số nước cũ ${house.houseName}`}
            type="number"
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-base"
            value={Number.isFinite(house.oldWater) ? house.oldWater : ""}
          />
          {errors.oldWater && <span className="mt-1 block text-xs text-red-600">{errors.oldWater}</span>}
        </label>

        <label className="text-sm font-medium text-slate-700">
          Số nước mới
          <input
            aria-label={`Số nước mới ${house.houseName}`}
            type="number"
            min="0"
            inputMode="decimal"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={Number.isFinite(house.newWater) ? house.newWater : ""}
            onChange={(event) => updateNumber("newWater", event.target.value)}
          />
          {errors.newWater && <span className="mt-1 block text-xs text-red-600">{errors.newWater}</span>}
        </label>
      </div>

      {errors.waterReset && (
        <label className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <input
            type="checkbox"
            checked={meterResetConfirmed}
            onChange={(event) => onMeterResetConfirmed?.(house.houseId, event.target.checked)}
          />
          <span>{errors.waterReset} Tôi đã thay đồng hồ.</span>
        </label>
      )}

      <dl className="grid grid-cols-2 gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 text-sm">
        <div>
          <dt className="text-slate-500">Số khối nước</dt>
          <dd className="font-semibold text-slate-900">{Number.isFinite(waterUsed) ? waterUsed : 0}</dd>
        </div>
        <div className="text-right">
          <dt className="text-slate-500">Tiền nước</dt>
          <dd className="font-semibold text-slate-900">{formatMoney(Number.isFinite(waterCost) ? waterCost : 0)} đ</dd>
        </div>
      </dl>
    </article>
  );
}
