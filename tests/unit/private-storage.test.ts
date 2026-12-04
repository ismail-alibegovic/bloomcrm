import { describe, it, expect } from "vitest";
import { detectMimeByMagicBytes, validateUploadBuffer } from "@/lib/storage/private-storage";

describe("private storage upload validation", () => {
  it("accepts genuine PNG and PDF signatures and rejects spoofed buffers", () => {
    const pngBuf = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    );
    expect(detectMimeByMagicBytes(pngBuf)).toBe("image/png");
    expect(validateUploadBuffer({ buffer: pngBuf, declaredMimeType: "image/png" }).ok).toBe(true);

    // Spoofed executable pretending to be PNG
    const fakeBuf = Buffer.from("MZ900000executable", "utf8");
    expect(validateUploadBuffer({ buffer: fakeBuf, declaredMimeType: "image/png" }).ok).toBe(false);

    // Valid PDF signature
    const pdfBuf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "utf8");
    expect(validateUploadBuffer({ buffer: pdfBuf, declaredMimeType: "application/pdf" }).ok).toBe(true);

    // Unsupported SVG
    const svgBuf = Buffer.from("<svg><script>alert(1)</script></svg>", "utf8");
    expect(validateUploadBuffer({ buffer: svgBuf, declaredMimeType: "image/svg+xml" }).ok).toBe(false);
  });
});
