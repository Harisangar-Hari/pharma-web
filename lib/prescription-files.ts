import { writeFile, mkdir, rm } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Prescriptions are private: stored outside /public and served via a route. */
export const PRESCRIPTION_UPLOAD_DIR = path.join(
  process.cwd(),
  "private",
  "uploads",
  "prescriptions"
);

export type StoredPrescription =
  | { ok: true; id: string; fileUrl: string }
  | { ok: false; error: string };

export async function savePrescriptionUpload(
  file: File | null
): Promise<StoredPrescription> {
  if (!file || file.size === 0) {
    return { ok: false, error: "No file selected" };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "File must be under 5 MB" };
  }

  const ext = ALLOWED[file.type];
  if (!ext) {
    return { ok: false, error: "Only JPG, PNG, WEBP, or PDF allowed" };
  }

  const id = randomUUID();
  const filePath = path.join(PRESCRIPTION_UPLOAD_DIR, `${id}.${ext}`);

  try {
    await mkdir(PRESCRIPTION_UPLOAD_DIR, { recursive: true });
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()));
  } catch {
    await rm(filePath, { force: true }).catch(() => {});
    return { ok: false, error: "Could not save the prescription. Please try again." };
  }

  return { ok: true, id, fileUrl: `/api/prescriptions/${id}` };
}
