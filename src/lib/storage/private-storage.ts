import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const SUPABASE_BUCKET = "dentora-private";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

function getSupabaseStorageConfig(): { url: string; serviceKey: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (url && serviceKey) {
    return { url, serviceKey };
  }
  if (url || serviceKey) {
    throw new Error("Private remote storage configuration is incomplete");
  }
  if (process.env.VERCEL && process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    throw new Error("Persistent private storage is required for non-demo Vercel deployments");
  }
  return null;
}

async function requirePrivateBucket(url: string, serviceKey: string, allowCreate = false): Promise<void> {
  const root = `${url}/storage/v1/bucket`;
  const headers = { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey };
  const get = () => fetch(`${root}/${SUPABASE_BUCKET}`, { headers, cache: "no-store" });
  let settings = await get();
  if (settings.status === 404 && allowCreate) {
    const created = await fetch(root, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: SUPABASE_BUCKET, name: SUPABASE_BUCKET, public: false }),
    });
    if (!created.ok) {
      const data = await created.json().catch(() => null);
      if (created.status !== 409 && !String(data?.message ?? "").toLowerCase().includes("already exists")) {
        throw new Error(`Failed to provision private storage bucket (${created.status})`);
      }
    }
    settings = await get();
  }
  const bucket = await settings.json().catch(() => null);
  if (!settings.ok || bucket?.public !== false) {
    throw new Error("Document bucket was not confirmed private");
  }
}

function validateStorageKey(storageKey: string): string {
  if (!storageKey || storageKey.includes("..") || !/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(storageKey)) {
    throw new Error("Invalid storage path");
  }
  return storageKey;
}

function getStorageRoot(): string {
  const configured = process.env.STORAGE_ROOT || (process.env.VERCEL ? "/tmp/dentora-storage" : "./storage");
  return path.resolve(process.cwd(), configured);
}

export function detectMimeByMagicBytes(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PDF: %PDF
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function validateUploadBuffer(params: {
  buffer: Buffer;
  declaredMimeType: string;
}): { ok: true; mimeType: string } | { ok: false; error: string } {
  if (params.buffer.length === 0) {
    return { ok: false, error: "Empty file is not permitted" };
  }
  if (params.buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "File exceeds 15 MB maximum upload limit" };
  }
  if (!ALLOWED_MIME_TYPES.has(params.declaredMimeType)) {
    return { ok: false, error: "Unsupported file type (allowed: PNG, JPEG, WebP, PDF)" };
  }
  const detected = detectMimeByMagicBytes(params.buffer);
  if (!detected || detected !== params.declaredMimeType) {
    return { ok: false, error: "File signature does not match declared MIME type" };
  }
  return { ok: true, mimeType: detected };
}

export async function savePrivateFile(params: {
  clinicId: string;
  buffer: Buffer;
  extension: string;
}): Promise<string> {
  const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "bin";
  const safeClinicDir = params.clinicId.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileKey = `${safeClinicDir}/${crypto.randomUUID()}.${safeExt}`;

  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    await requirePrivateBucket(supabase.url, supabase.serviceKey, true);
    const mime = detectMimeByMagicBytes(params.buffer) || "application/octet-stream";
    const res = await fetch(`${supabase.url}/storage/v1/object/${SUPABASE_BUCKET}/${fileKey}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${supabase.serviceKey}`,
        apikey: supabase.serviceKey,
        "Content-Type": mime,
        "x-upsert": "true",
      },
      body: new Uint8Array(params.buffer),
    });
    if (!res.ok) {
      throw new Error(`Failed to upload private file (${res.status})`);
    }
    return fileKey;
  }

  const fullPath = path.resolve(getStorageRoot(), fileKey);

  if (!fullPath.startsWith(getStorageRoot() + path.sep)) {
    throw new Error("Invalid storage path");
  }

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, params.buffer);
  return fileKey;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const safeKey = validateStorageKey(storageKey);
  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    await requirePrivateBucket(supabase.url, supabase.serviceKey);
    const res = await fetch(`${supabase.url}/storage/v1/object/${SUPABASE_BUCKET}/${safeKey}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${supabase.serviceKey}`,
        apikey: supabase.serviceKey,
      },
    });
    if (!res.ok) {
      throw new Error(`Failed to read private file (${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  const root = getStorageRoot();
  const fullPath = path.resolve(root, safeKey);
  if (!fullPath.startsWith(root + path.sep)) {
    throw new Error("Invalid storage path");
  }
  return fs.readFile(fullPath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  const safeKey = validateStorageKey(storageKey);
  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    await requirePrivateBucket(supabase.url, supabase.serviceKey);
    await fetch(`${supabase.url}/storage/v1/object/${SUPABASE_BUCKET}/${safeKey}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${supabase.serviceKey}`,
        apikey: supabase.serviceKey,
      },
    }).catch(() => undefined);
    return;
  }

  const root = getStorageRoot();
  const fullPath = path.resolve(root, safeKey);
  if (!fullPath.startsWith(root + path.sep)) {
    throw new Error("Invalid storage path");
  }
  await fs.unlink(fullPath).catch(() => undefined);
}
