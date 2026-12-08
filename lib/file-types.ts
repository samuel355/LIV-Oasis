const allowedExtensions = [".pdf", ".doc", ".docx"];
const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

export function isAllowedAttachment(fileName: string, mimeType: string) {
  if (mimeType.startsWith("video/") || mimeType.startsWith("audio/")) return false;
  const extension = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
  return mimeType.startsWith("image/") || allowedExtensions.includes(extension) || allowedMimeTypes.has(mimeType);
}

export const attachmentAccept = "image/*,.pdf,.doc,.docx";
