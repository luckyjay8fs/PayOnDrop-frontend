"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import {
  compressImageForMobile,
  formatFileSize,
} from "@/lib/compressImage";

interface ItemPhotoPickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  maxFiles: number;
  helperText?: string;
}

export function ItemPhotoPicker({
  files,
  onChange,
  maxFiles,
  helperText,
}: ItemPhotoPickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      for (const item of previews) {
        URL.revokeObjectURL(item.url);
      }
    };
  }, [previews]);

  async function handleAppend(incoming: FileList | null) {
    if (!incoming || incoming.length === 0) return;
    setSizeError(null);
    setProcessing(true);

    try {
      const remainingSlots = Math.max(0, maxFiles - files.length);
      const candidates = Array.from(incoming).slice(0, remainingSlots);
      const processed: File[] = [];

      for (const candidate of candidates) {
        try {
          const ready = await compressImageForMobile(candidate);
          processed.push(ready);
        } catch (err) {
          setSizeError(
            err instanceof Error
              ? err.message
              : "Photo exceeds the 2 MB limit."
          );
        }
      }

      if (processed.length > 0) {
        onChange([...files, ...processed].slice(0, maxFiles));
      }
    } finally {
      setProcessing(false);
    }
  }

  function handleRemove(index: number) {
    setSizeError(null);
    onChange(files.filter((_, i) => i !== index));
  }

  const atLimit = files.length >= maxFiles;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={atLimit || processing}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C853]/40 bg-[#00C853]/15 px-3 py-2 text-xs font-semibold text-[#00C853] transition hover:bg-[#00C853]/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {processing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="h-3.5 w-3.5" />
          )}
          Take Photo
        </button>

        <button
          type="button"
          disabled={atLimit || processing}
          onClick={() => galleryInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-neutral-700 hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          Choose Photos
        </button>

        <span className="text-[11px] font-medium text-slate-400">
          {files.length}/{maxFiles} · Max 2 MB/photo
        </span>
      </div>

      {/* Hidden camera capture input for mobile rear camera */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          void handleAppend(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Hidden gallery / file picker input */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          void handleAppend(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {sizeError && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
          {sizeError}
        </p>
      )}

      {previews.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {previews.map((item, idx) => (
            <div
              key={`${item.file.name}-${item.file.size}-${idx}`}
              className="group relative h-16 w-16 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={`Selected item photo ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-0.5 left-0.5 rounded bg-slate-900/75 px-1 py-0.5 text-[9px] font-medium text-white">
                {formatFileSize(item.file.size)}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Remove photo ${idx + 1}`}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-rose-600"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {helperText && (
        <p className="text-[11px] text-slate-500">{helperText}</p>
      )}
    </div>
  );
}
