// Sniff real file type from magic bytes instead of trusting the client's claim.
export function detectFileType(buf: Buffer): "pdf" | "jpeg" | "png" | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
}

export const MIME: Record<"pdf" | "jpeg" | "png", string> = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
};
