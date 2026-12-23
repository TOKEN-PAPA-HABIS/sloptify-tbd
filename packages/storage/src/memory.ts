import type { Storage } from "./index";

/** Keeps files in memory, for tests. `files` is what the bucket would hold. */
export function createMemoryStorage() {
  const files = new Map<string, { bytes: Uint8Array; mime: string }>();
  const storage: Storage = {
    signUpload: async (key, { mime }) => ({
      url: `memory:${key}`,
      method: "PUT",
      headers: { "content-type": mime },
      expiresAt: new Date(Date.now() + 60_000),
    }),
    signDownload: async (key) => `memory:${key}`,
    size: async (key) => files.get(key)?.bytes.byteLength ?? null,
    read: async (key) => files.get(key)?.bytes ?? null,
    write: async (key, bytes, mime) => void files.set(key, { bytes, mime }),
    delete: async (...keys) => keys.forEach((key) => files.delete(key)),
  };
  return {
    ...storage,
    files,
    /** What the browser does with a signed upload. It does not check the type or the size. */
    upload(url: string, bytes: Uint8Array, mime = "application/octet-stream") {
      files.set(url.slice("memory:".length), { bytes, mime });
    },
  };
}
