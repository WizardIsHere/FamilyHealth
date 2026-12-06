import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

// Report files live in a PRIVATE Vercel Blob store when one is connected to the project
// (Vercel sets BLOB_STORE_ID, or BLOB_READ_WRITE_TOKEN for a static token), and on the
// local disk otherwise. Serverless disks are temporary, so production must use Blob.
// Private blobs have no public URL: only this server, with the store's credentials, can read them.
const LOCAL_DIR = path.join(import.meta.dirname, "..", "..", "uploads");
const PREFIX = "reports/";

export function usingBlob() {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

/** Keys are generated server-side; basename() keeps a bad key from escaping the folder. */
const safe = (key: string) => path.basename(key);

export async function saveReportFile(key: string, body: Buffer, contentType: string) {
  if (usingBlob()) {
    await put(PREFIX + safe(key), body, { access: "private", contentType, addRandomSuffix: false });
    return;
  }
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, safe(key)), body, { mode: 0o600 });
}

export async function readReportFile(key: string): Promise<Buffer> {
  if (usingBlob()) {
    const file = await get(PREFIX + safe(key), { access: "private", useCache: false });
    if (!file || file.statusCode !== 200 || !file.stream) throw new Error(`Report file ${safe(key)} not found`);
    return Buffer.from(await new Response(file.stream).arrayBuffer());
  }
  return readFile(path.join(LOCAL_DIR, safe(key)));
}

export async function deleteReportFiles(keys: string[]) {
  if (keys.length === 0) return;
  if (usingBlob()) {
    await del(keys.map((k) => PREFIX + safe(k)));
    return;
  }
  await Promise.all(keys.map((k) => rm(path.join(LOCAL_DIR, safe(k)), { force: true })));
}
