"use client";

import { useEffect, useMemo, useState } from "react";
import { HouseReview } from "@/components/review/HouseReview";
import { SelectImage } from "@/components/selectImage/SelectImage";
import { calculateBilling } from "@/lib/billing/billing";
import { loadBillingDraft, saveBillingDraft } from "@/lib/billing/draft";
import { periodSchema, validateHouseBilling } from "@/lib/billing/validation";
import type { OcrResponse } from "@/lib/types/ocr";
import type {
  HouseBillingResult,
  HouseId,
  SheetsConfigResponse,
  SheetsHouseConfig,
} from "@/lib/types/billing";
import { HOUSE_IDS } from "@/lib/types/billing";

function currentPeriod() {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
}

function formatHistoryPeriod(period: string) {
  if (!period) return "chưa có";
  if (/^(0[1-9]|1[0-2])\/\d{4}$/.test(period)) return period;

  const date = new Date(period);
  if (Number.isNaN(date.getTime())) return period;

  return new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function buildHouseResults(
  period: string,
  houses: SheetsHouseConfig[],
  ocr?: OcrResponse,
): HouseBillingResult[] {
  const ocrById = new Map(ocr?.houses.map((house) => [house.houseId, house]));
  return houses.map((config) =>
    calculateBilling({
      houseId: config.houseId,
      houseName: config.houseName,
      baseRent: config.baseRent,
      elecCost: ocrById.get(config.houseId)?.elecCost ?? 0,
      oldWater: config.lastNewWater,
      newWater: ocrById.get(config.houseId)?.newWater ?? config.lastNewWater,
      waterUnitPrice: config.waterUnitPrice,
    }, period),
  );
}

export default function Home() {
  const [config, setConfig] = useState<SheetsConfigResponse | null>(null);
  const [period, setPeriod] = useState("");
  const [houses, setHouses] = useState<HouseBillingResult[]>([]);
  const [meterResetConfirmedHouseIds, setMeterResetConfirmedHouseIds] = useState<HouseId[]>([]);
  const [loading, setLoading] = useState(true);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/config")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? body.errors?.[0]?.message ?? "Không thể tải cấu hình.");
        return body as SheetsConfigResponse;
      })
      .then((nextConfig) => {
        if (!active) return;
        setConfig(nextConfig);
        const draft = loadBillingDraft();
        const draftById = new Map(draft?.houses.map((house) => [house.houseId, house]));
        const initial = buildHouseResults(draft?.period ?? currentPeriod(), nextConfig.houses);
        const restored = initial.map((house) => {
          const saved = draftById.get(house.houseId);
          return saved
            ? { ...house, elecCost: saved.elecCost, newWater: saved.newWater }
            : house;
        });
        setPeriod(draft?.period ?? currentPeriod());
        setHouses(restored);
        setMeterResetConfirmedHouseIds(
          (draft?.meterResetConfirmedHouseIds ?? []).filter((id): id is HouseId =>
            HOUSE_IDS.includes(id as HouseId),
          ),
        );
      })
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : "Không thể tải cấu hình.");
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (houses.length !== 8) return;
    saveBillingDraft({ period, houses, meterResetConfirmedHouseIds });
  }, [period, houses, meterResetConfirmedHouseIds]);

  async function processImage(file: File) {
    if (!config) {
      setMessage("Cấu hình nhà chưa sẵn sàng.");
      return;
    }
    setOcrLoading(true);
    setMessage("");
    try {
      const formData = new FormData();
      formData.set("image", file);
      formData.set("period", period);
      const response = await fetch("/api/ocr", { method: "POST", body: formData });
      const body = await response.json() as OcrResponse | { ok: false; error: string };
      if (!response.ok || body.ok !== true) {
        throw new Error("error" in body ? body.error : "Không thể đọc ảnh.");
      }
      setPeriod(body.period);
      setHouses(buildHouseResults(body.period, config.houses, body));
      setMeterResetConfirmedHouseIds([]);
      setMessage("Đã đọc ảnh. Vui lòng kiểm tra lại 8 căn nhà.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể đọc ảnh.");
    } finally {
      setOcrLoading(false);
    }
  }

  function updateHouse(houseId: HouseId, patch: Partial<HouseBillingResult>) {
    setHouses((current) => {
      return current.map((house) =>
        house.houseId === houseId ? calculateBilling({ ...house, ...patch }, period) : house,
      );
    });
  }

  function updateMeterReset(houseId: HouseId, confirmed: boolean) {
    setMeterResetConfirmedHouseIds((current) =>
      confirmed
        ? Array.from(new Set([...current, houseId]))
        : current.filter((id) => id !== houseId),
    );
  }

  const validationErrors = useMemo(() => {
    if (houses.length !== 8) return ["Vui lòng có đủ 8 căn nhà."];
    const ids = new Set(houses.map((house) => house.houseId));
    if (ids.size !== 8) return ["Mỗi căn nhà chỉ được xuất hiện một lần."];
    if (!periodSchema.safeParse(period).success) return ["Kỳ tính tiền phải có dạng MM/YYYY."];
    const errors: string[] = [];
    houses.forEach((house) => {
      const houseErrors = validateHouseBilling(
        house,
        meterResetConfirmedHouseIds.includes(house.houseId),
      );
      Object.values(houseErrors).forEach((error) => {
        if (error) errors.push(`${house.houseName}: ${error}`);
      });
    });
    return errors;
  }, [houses, period, meterResetConfirmedHouseIds]);

  async function save() {
    setMessage("");
    if (validationErrors.length > 0) {
      setMessage(validationErrors[0]);
      return;
    }
    try {
      const response = await fetch("/api/billing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ period, houses }),
      });
      const body = await response.json();
      if (!response.ok || body.ok !== true) {
        throw new Error(body.errors?.[0]?.message ?? "Không thể lưu lịch sử.");
      }
      setMessage(`Đã lưu thành công ${body.savedCount ?? 8} căn nhà.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể lưu lịch sử.");
    }
  }

  if (loading) {
    return (
      <main className="min-h-dvh bg-slate-50">
        <header className="border-b border-slate-200 bg-white px-4 py-4">
          <h1 className="text-xl font-semibold text-slate-900">Quản lý tiền nhà</h1>
        </header>
        <p className="px-4 py-10 text-center text-sm text-slate-600">Đang tải cấu hình nhà...</p>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-slate-50 pb-28">
      <header className="border-b border-slate-200 bg-white px-4 py-4">
        <h1 className="text-xl font-semibold text-slate-900">Quản lý tiền nhà</h1>
      </header>

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <SelectImage onImageSelected={processImage} onHistoryToggle={() => setHistoryOpen((open) => !open)} />
          {ocrLoading && <p className="mt-3 text-sm text-sky-700">Đang đọc ảnh bằng Gemini...</p>}

          {historyOpen && config && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <h2 className="mb-2 font-medium text-slate-900">Lịch sử gần nhất</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {config.houses.map((house) => (
                  <p key={house.houseId} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-900">
                    <strong className="text-slate-900">{house.houseName}</strong>: kỳ {formatHistoryPeriod(house.lastPeriod)} — nước {house.lastNewWater}
                  </p>
                ))}
              </div>
            </div>
          )}
        </section>

        {message && (
          <p role="status" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800">
            {message}
          </p>
        )}

        {houses.length > 0 && (
          <HouseReview
            period={period}
            houses={houses}
            meterResetConfirmedHouseIds={meterResetConfirmedHouseIds}
            onHouseChange={updateHouse}
            onMeterResetConfirmed={updateMeterReset}
          />
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p className="hidden min-w-0 flex-1 text-sm text-slate-600 sm:block">
            {validationErrors.length > 0 ? `${validationErrors.length} trường cần kiểm tra` : "Dữ liệu 8 căn nhà hợp lệ"}
          </p>
          <button
            type="button"
            onClick={save}
            disabled={ocrLoading || loading}
            className="ml-auto min-h-12 flex-1 rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
          >
            Lưu lịch sử
          </button>
        </div>
      </div>
    </main>
  );
}
