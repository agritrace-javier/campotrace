// Las referencias persistentes son nombres opacos. La sesión y la ruta nunca se guardan en photos.
export const PHOTO_BUCKET = "lot-photos";
export const PHOTO_TTL = 300;
const pattern = /^ctphoto:v1:(ct16_[a-f0-9]{32}\.(?:jpg|jpeg|png|webp|heif|heic|gif|avif))$/;

export function isStoredPhoto(value: string): boolean {
  return pattern.test(value);
}
export function selectedPhoto(value: string): boolean {
  return /^(?:file:\/\/|content:\/\/|blob:|data:image\/(?:jpeg|jpg|png|webp|heif|heic|gif|avif);base64,)/i.test(value);
}
export function photoPath(org: string | undefined, id: string, ref: string): string | null {
  const match = pattern.exec(ref);
  if (!org || !match || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(org)
      || !/^[A-Z0-9][A-Z0-9_-]{0,127}$/.test(id)) return null;
  return org.toLowerCase() + "/" + id + "/" + match[1];
}
export function newPhotoRef(mime: string): string {
  const ext = mime.split(";")[0].toLowerCase().replace(/^image\//, "");
  if (!/^image\//i.test(mime) || !/^(jpeg|jpg|png|webp|heif|heic|gif|avif)$/.test(ext)) {
    throw new Error("Formato de imagen no admitido / Unsupported image format");
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  const name = Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
  return "ctphoto:v1:ct16_" + name + "." + ext;
}
type Signer = (path: string, seconds: number) => Promise<{
  data: {signedUrl: string} | null;
  error: unknown;
}>;
export async function signPhoto(path: string, base: string, sign: Signer): Promise<string> {
  const error = new Error("Foto no disponible / Photo unavailable");
  const root = base.replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/i.test(root)) throw error;
  const {data, error: failure} = await sign(path, PHOTO_TTL);
  const prefix = root + "/storage/v1/object/sign/" + PHOTO_BUCKET + "/" + path + "?";
  if (failure || !data?.signedUrl?.startsWith(prefix) ||
      !/[?&]token=[^&#]+/.test(data.signedUrl)) throw error;
  return data.signedUrl;
}
