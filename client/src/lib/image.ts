const MAX_SIDE = 1000;
const MAX_CHARS = 500_000;

/** Shrinks a phone photo in the browser before upload. */
export async function resizeImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("یک فایل عکس انتخاب کنید.");
  const source = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("این عکس باز نشد. عکس JPG یا PNG انتخاب کنید."));
      element.src = source;
    });
    let side = MAX_SIDE;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("مرورگر نتوانست عکس را آماده کند.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/jpeg", 0.82);
      if (result.length <= MAX_CHARS) return result;
      side = Math.round(side * 0.8);
    }
    throw new Error("حجم این عکس زیاد است. عکس دیگری انتخاب کنید.");
  } finally {
    URL.revokeObjectURL(source);
  }
}
