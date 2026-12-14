import { afterEach, describe, expect, it, vi } from "vitest";
import { savePrivateFile, readPrivateFile } from "../../src/lib/storage/private-storage";

const document = { clinicId: "synthetic", extension: "pdf", buffer: Buffer.from("%PDF-1.4") };
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("production document storage guard", () => {
  it("never falls back to temporary Vercel storage outside demo mode", async () => {
    for (const key of ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) vi.stubEnv(key, undefined);
    vi.stubEnv("VERCEL", "1"); vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    await expect(savePrivateFile(document)).rejects.toThrow("Persistent private storage");
  });
  it("does not upload or download from an existing public bucket", async () => {
    vi.stubEnv("SUPABASE_URL", "https://storage.example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic-key");
    const send = vi.fn<(url: string) => Promise<Response>>().mockResolvedValue(Response.json({ public: true }));
    vi.stubGlobal("fetch", send);
    await expect(savePrivateFile(document)).rejects.toThrow("not confirmed private");
    await expect(readPrivateFile("synthetic/test.pdf")).rejects.toThrow("not confirmed private");
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.every(([url]) => String(url).endsWith("/bucket/dentora-private"))).toBe(true);
  });
  it("uploads only after the bucket responds as private", async () => {
    vi.stubEnv("SUPABASE_URL", "https://storage.example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic-key");
    const send = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(Response.json({ public: false }))
      .mockResolvedValueOnce(Response.json({}, { status: 201 }));
    vi.stubGlobal("fetch", send);
    await expect(savePrivateFile(document)).resolves.toMatch(/^synthetic\/.+\.pdf$/);
    expect(send.mock.calls[1][1]?.method).toBe("POST");
  });

});
