export const maxVideoBytes = 4_000_000;
export const maxVideoSeconds = 60;
export const videoTypes = ["video/mp4", "video/webm"] as const;

export function videoType(file: File) {
  if (file.type) return file.type;
  if (/\.mp4$/i.test(file.name)) return "video/mp4";
  if (/\.webm$/i.test(file.name)) return "video/webm";
  return "";
}
