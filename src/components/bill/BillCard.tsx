import type { Ref } from "react";
import type { HouseBillingResult } from "@/lib/types/billing";

function formatMoney(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value);
}

export interface BillCardProps {
  house: HouseBillingResult;
  period: string;
  captureRef?: Ref<HTMLElement>;
}

export function BillCard({ house, period, captureRef }: BillCardProps) {
  const items = [
    { label: "Tiền nhà", value: `${formatMoney(house.baseRent)} đ` },
    { label: "Tiền điện", value: `${formatMoney(house.elecCost)} đ` },
    { label: "Nước cũ", value: formatNumber(house.oldWater) },
    { label: "Nước mới", value: formatNumber(house.newWater) },
    { label: "Nước sử dụng", value: `${formatNumber(house.waterUsed)} m³` },
    { label: "Đơn giá nước", value: `${formatMoney(house.waterUnitPrice)} đ/m³` },
    { label: "Tiền nước", value: `${formatMoney(house.waterCost)} đ` },
  ];

  return (
    <article
      ref={captureRef}
      aria-label={`Thẻ hóa đơn ${house.houseName}`}
      data-bill-card
      className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm"
    >
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-xl font-bold">{house.houseName}</h3>
          <p className="mt-1 text-sm text-slate-500">{house.houseId}</p>
        </div>
        <p className="shrink-0 rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-800">
          {period}
        </p>
      </header>

      <dl className="space-y-3 py-4">
        {items.map((item) => (
          <div key={item.label} className="flex items-start justify-between gap-4 text-sm">
            <dt className="text-slate-600">{item.label}</dt>
            <dd className="text-right font-medium tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>

      <footer className="flex items-center justify-between gap-4 border-t-2 border-slate-900 pt-4">
        <p className="font-bold">Tổng cộng</p>
        <p className="text-xl font-bold tabular-nums">{formatMoney(house.totalCost)} đ</p>
      </footer>
    </article>
  );
}
