"use client";

interface SelectImageProps {
  onImageSelected?: (file: File) => void;
}

export function SelectImage({ onImageSelected }: SelectImageProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">Chọn ảnh sổ tay</span>
      <input
        aria-label="Chọn ảnh sổ tay"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onImageSelected?.(file);
        }}
      />
    </label>
  );
}
