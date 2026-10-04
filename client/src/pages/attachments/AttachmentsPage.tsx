import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Paperclip,
  Search,
  Filter,
  Upload,
  Trash2,
  Download,
  ExternalLink,
  Eye,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import PageLoader from "../../components/common/PageLoader";
import AttachmentUploader from "../../components/attachments/AttachmentUploader";
import ExportDropdown from "../../components/common/ExportDropdown";
import { getAttachments, deleteAttachment } from "../../services/attachment.service";
import type { Attachment } from "../../types/attachment";

const AttachmentsPage = () => {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [showUploader, setShowUploader] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);

  const { data: attachments = [], isLoading, isError, refetch } = useQuery<Attachment[]>({
    queryKey: ["attachments"],
    queryFn: () => getAttachments(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAttachment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachments"] });
      toast.success("Attachment deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete attachment");
    },
  });

  const filteredAttachments = attachments.filter((attachment) => {
    const matchesSearch =
      attachment.originalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      attachment.mimeType.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === "all" || attachment.mimeType.startsWith(typeFilter);

    return matchesSearch && matchesType;
  });

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this attachment?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleUploadComplete = () => {
    setShowUploader(false);
    refetch();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const typeStats = {
    image: attachments.filter((a) => a.mimeType.startsWith("image/")).length,
    pdf: attachments.filter((a) => a.mimeType === "application/pdf").length,
    other: attachments.filter(
      (a) => !a.mimeType.startsWith("image/") && a.mimeType !== "application/pdf",
    ).length,
  };

  const apiUrl = (import.meta.env.VITE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

  const exportHeaders = ["File Name", "Type", "Size", "Created Date"];
  const exportRows = filteredAttachments.map((a) => [
    a.originalName,
    a.mimeType,
    formatFileSize(a.fileSize),
    new Date(a.createdAt).toLocaleDateString(),
  ]);

  if (isLoading) {
    return <PageLoader />;
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <h2 className="text-sm font-semibold text-red-800">Unable to load attachments</h2>
        <p className="mt-1 text-sm text-red-600">The attachments service could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Paperclip className="h-6 w-6 text-blue-600" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Attachments & Documents
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage, open, preview and download all files and documents
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ExportDropdown
            title="Attachments List"
            filename={`attachments-${new Date().toISOString().split("T")[0]}`}
            headers={exportHeaders}
            rows={exportRows}
          />

          <button
            onClick={() => setShowUploader(!showUploader)}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Upload Attachment
          </button>
        </div>
      </div>

      {showUploader && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Upload New Attachment</h3>
            <button
              onClick={() => setShowUploader(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <AttachmentUploader onUploaded={handleUploadComplete} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Images</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{typeStats.image}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">PDF Documents</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{typeStats.pdf}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Other Files</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{typeStats.other}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search attachments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-4 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="all">All Types</option>
                <option value="image/">Images</option>
                <option value="application/pdf">PDFs</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-6">
          {filteredAttachments.length === 0 ? (
            <div className="text-center py-12">
              <Paperclip className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                No attachments found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {searchQuery || typeFilter !== "all"
                  ? "Try adjusting your search or filters"
                  : "Upload your first attachment to get started"}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAttachments.map((attachment) => {
                const viewUrl = `${apiUrl}/api/v1/attachments/${attachment.id}/view`;
                const downloadUrl = `${apiUrl}/api/v1/attachments/${attachment.id}/download`;

                return (
                  <div
                    key={attachment.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                  >
                    <div
                      onClick={() => setPreviewAttachment(attachment)}
                      className="flex h-36 items-center justify-center overflow-hidden bg-slate-100 cursor-pointer group relative"
                      title="Click to preview"
                    >
                      {attachment.mimeType.startsWith("image/") ? (
                        <img
                          src={viewUrl}
                          alt={attachment.originalName}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                          <div className="rounded-lg bg-white px-4 py-3 text-sm font-bold shadow-sm group-hover:shadow transition">
                            {attachment.mimeType === "application/pdf" ? "PDF DOCUMENT" : "FILE"}
                          </div>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-slate-900/10 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <span className="bg-white/90 text-slate-800 text-xs font-semibold px-2.5 py-1 rounded-md shadow-sm flex items-center gap-1">
                          <Eye size={12} /> Preview
                        </span>
                      </div>
                    </div>

                    <div className="p-4">
                      <h3
                        className="truncate font-semibold text-slate-900 text-sm"
                        title={attachment.originalName}
                      >
                        {attachment.originalName}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatFileSize(attachment.fileSize)} &bull; {attachment.mimeType}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(attachment.createdAt).toLocaleDateString()}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewAttachment(attachment)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 cursor-pointer"
                        >
                          <Eye className="h-3 w-3" />
                          Preview
                        </button>

                        <a
                          href={viewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open
                        </a>

                        <a
                          href={downloadUrl}
                          download={attachment.originalName}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>

                        <button
                          onClick={() => handleDelete(attachment.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* In-Page File Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in-50">
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-2">
                <Paperclip className="h-5 w-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-sm truncate max-w-md">
                  {previewAttachment.originalName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`${apiUrl}/api/v1/attachments/${previewAttachment.id}/view`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink size={13} /> Open Tab
                </a>
                <a
                  href={`${apiUrl}/api/v1/attachments/${previewAttachment.id}/download`}
                  download={previewAttachment.originalName}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Download size={13} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 min-h-[400px]">
              {previewAttachment.mimeType === "application/pdf" ? (
                <iframe
                  src={`${apiUrl}/api/v1/attachments/${previewAttachment.id}/view`}
                  title={previewAttachment.originalName}
                  className="h-[650px] w-full rounded-lg border border-slate-200 bg-white"
                />
              ) : previewAttachment.mimeType.startsWith("image/") ? (
                <img
                  src={`${apiUrl}/api/v1/attachments/${previewAttachment.id}/view`}
                  alt={previewAttachment.originalName}
                  className="max-h-[650px] w-auto max-w-full rounded-lg object-contain shadow-sm"
                />
              ) : (
                <div className="text-center p-8">
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm">
                    <Paperclip className="h-8 w-8 text-blue-600" />
                  </div>
                  <h4 className="font-semibold text-slate-800 text-base">{previewAttachment.originalName}</h4>
                  <p className="mt-1 text-sm text-slate-500">Preview not directly embeddable for this file type.</p>
                  <a
                    href={`${apiUrl}/api/v1/attachments/${previewAttachment.id}/download`}
                    download={previewAttachment.originalName}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                  >
                    <Download size={14} /> Download File Now
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttachmentsPage;