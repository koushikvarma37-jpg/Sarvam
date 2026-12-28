// Checks an uploaded photo before it is sent to Sarvam. Returns an error message, or null if it's fine.

export const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/tiff", "application/pdf"]);

/**
 * @param {unknown} photo  the "photo" field from the form
 * @returns {{ error: string, status: number } | null}
 */
export function validatePhoto(photo) {
  if (!photo || typeof photo !== "object" || typeof (/** @type {any} */ (photo).size) !== "number") {
    return { error: "Attach a photo of the lab record page.", status: 400 };
  }
  const p = /** @type {{ type: string, size: number }} */ (photo);
  if (!ALLOWED.has(p.type)) return { error: "Use a JPEG, PNG, TIFF or PDF.", status: 400 };
  if (p.size === 0) return { error: "The photo is empty. Try taking it again.", status: 400 };
  if (p.size > MAX_BYTES) return { error: "Photo is over 10 MB. Try a smaller one.", status: 413 };
  return null;
}
