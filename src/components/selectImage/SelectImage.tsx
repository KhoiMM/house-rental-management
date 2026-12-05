"use client";

import { useEffect, useState } from "react";

interface SelectImageProps {
  onImageSelected?: (file: File) => void;
  onHistoryToggle?: () => void;
}

export function SelectImage({ onImageSelected, onHistoryToggle }: SelectImageProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (previewUrl && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  return (
    <section className="space-y-3">
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Chọn ảnh sổ tay</span>
        <input
          aria-label="Chọn ảnh sổ tay"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="block w-full rounded-lg border border-slate-300 bg-white text-sm file:mr-3 file:border-0 file:bg-sky-600 file:px-4 file:py-3 file:text-white"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
              setError("Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.");
              return;
            }
            if (file.size > 10 * 1024 * 1024) {
              setError("Ảnh vượt quá giới hạn 10 MB.");
              return;
            }
            setError("");
            if (typeof URL.createObjectURL === "function") {
              const nextUrl = URL.createObjectURL(file);
              setPreviewUrl((current) => {
                if (current && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(current);
                return nextUrl;
              });
            }
            onImageSelected?.(file);
          }}
        />
      </label>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {previewUrl && (
        <figure className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Xem trước ảnh sổ tay" className="max-h-72 w-full object-contain" />
        </figure>
      )}

      {onHistoryToggle && (
        <button
          type="button"
          onClick={onHistoryToggle}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
        >
          Xem lịch sử gần nhất
        </button>
      )}
    </section>
  );
}
