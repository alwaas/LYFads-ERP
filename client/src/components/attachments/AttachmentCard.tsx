import { useState } from "react";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import type { Attachment } from "../../types/attachment";

type Props = {
  attachment: Attachment;
  onDelete?: (id: string) => void;
};

function AttachmentCard({ attachment, onDelete }: Props) {
  const [imageError, setImageError] = useState(false);

  const apiUrl = (
    import.meta.env.VITE_API_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");

  // Use reliable backend endpoints for viewing & downloading
  const viewUrl = `${apiUrl}/api/v1/attachments/${attachment.id}/view`;
  const downloadUrl = `${apiUrl}/api/v1/attachments/${attachment.id}/download`;

  const isImage = attachment.mimeType.startsWith("image/");
  const isPdf = attachment.mimeType === "application/pdf";

  const fileSize =
    attachment.fileSize < 1024 * 1024
      ? `${(attachment.fileSize / 1024).toFixed(1)} KB`
      : `${(attachment.fileSize / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      {/* Preview */}
      <div className="flex h-44 items-center justify-center overflow-hidden bg-slate-100 relative">
        {isImage && !imageError ? (
          <img
            src={viewUrl}
            alt={attachment.originalName}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => {
              setImageError(true);
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
            <div className="rounded-lg bg-white px-4 py-3 text-sm font-bold shadow-sm">
              {isPdf ? "PDF DOCUMENT" : "FILE"}
            </div>

            {imageError && (
              <span className="text-xs text-slate-400">
                Preview placeholder
              </span>
            )}
          </div>
        )}
      </div>

      {/* Details */}
      <div className="p-4">
        <h3
          className="truncate font-semibold text-slate-900 text-sm"
          title={attachment.originalName}
        >
          {attachment.originalName}
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          {fileSize} &bull; {attachment.mimeType}
        </p>

        <p className="mt-1 text-xs text-slate-400">
          {new Date(attachment.createdAt).toLocaleDateString()}
        </p>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 shadow-2xs"
          >
            <ExternalLink size={13} />
            Open
          </a>

          <a
            href={downloadUrl}
            download={attachment.originalName}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 shadow-2xs"
          >
            <Download size={13} />
            Download
          </a>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(attachment.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 px-2.5 py-1.5 text-xs font-semibold transition"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default AttachmentCard;