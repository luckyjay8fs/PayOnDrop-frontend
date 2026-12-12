export const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw camera/gallery ceiling
export const MAX_STORED_BYTES = 2 * 1024 * 1024; // 2 MB final limit per photo
export const MAX_DIMENSION_PX = 1200;
export const IMAGE_QUALITY = 0.8;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
}

/**
 * Compresses and resizes a mobile camera/gallery photo in the browser using <canvas>
 * to max 1200px width/height, WebP (with JPEG fallback) at 0.80 quality, while strictly
 * preserving the 2 MB final size cap.
 */
export async function compressImageForMobile(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error(
      `"${file.name}" is too large (${formatFileSize(file.size)}). Max raw file size is 15 MB.`
    );
  }

  // Already compact and under 2 MB — keep as-is
  if (file.size <= 250 * 1024) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error(`Could not read "${file.name}" as an image.`));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / Math.max(img.width || 1, img.height || 1)
    );
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (file.size <= MAX_STORED_BYTES) return file;
      throw new Error(`Could not compress "${file.name}" over 2 MB.`);
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let blob = await canvasToBlob(canvas, "image/webp", IMAGE_QUALITY);
    let outputMime = "image/webp";
    let outputExt = "webp";

    // Fallback to JPEG if WebP encoding isn't supported by the browser
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", IMAGE_QUALITY);
      outputMime = "image/jpeg";
      outputExt = "jpg";
    }

    if (!blob) {
      if (file.size <= MAX_STORED_BYTES) return file;
      throw new Error(`Failed to compress "${file.name}".`);
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "item-photo";
    const compressedFile = new File([blob], `${baseName}.${outputExt}`, {
      type: outputMime,
      lastModified: Date.now(),
    });

    const best =
      compressedFile.size < file.size || file.size > MAX_STORED_BYTES
        ? compressedFile
        : file;

    if (best.size > MAX_STORED_BYTES) {
      throw new Error(
        `"${file.name}" is still ${formatFileSize(best.size)} after compression. Max size is 2 MB per photo.`
      );
    }

    return best;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
