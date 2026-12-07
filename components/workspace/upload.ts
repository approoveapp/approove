import { localizedText, type AppLocale } from "@/lib/locale";
import { inferMediaType, isVideoMime, type MediaType } from "@/lib/media-utils";

export interface UploadedMedia {
  url: string;
  mediaType: MediaType;
}

/** Envia um arquivo pelo /api/upload e devolve o endereço público. */
export async function uploadMedia(file: File, locale: AppLocale): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/upload", { method: "POST", body: formData });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : localizedText(locale, "Erro no upload", "Upload failed"));
  }
  return { url: data.url, mediaType: isVideoMime(file.type) ? "video" : inferMediaType(data.url) };
}

export async function uploadAll(files: File[], locale: AppLocale): Promise<UploadedMedia[]> {
  return Promise.all(files.filter((file) => file.size > 0).map((file) => uploadMedia(file, locale)));
}
