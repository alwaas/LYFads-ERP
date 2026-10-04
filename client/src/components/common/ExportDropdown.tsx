import { useState, useRef, useEffect } from "react";
import { Download, FileSpreadsheet, FileText, ChevronDown } from "lucide-react";
import { exportToExcel, exportToPDF } from "../../utils/export.utils";

interface ExportDropdownProps {
  title: string;
  filename?: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
  className?: string;
}

export function ExportDropdown({
  title,
  filename,
  headers,
  rows,
  className = "",
}: ExportDropdownProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fileBaseName =
    filename || title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExportExcel = () => {
    exportToExcel(fileBaseName, headers, rows);
    setOpen(false);
  };

  const handleExportPDF = () => {
    exportToPDF(title, headers, rows);
    setOpen(false);
  };

  return (
    <div className={"relative inline-block text-left " + className} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
        aria-expanded={open}
      >
        <Download size={14} className="text-slate-500" />
        <span>Export</span>
        <ChevronDown size={12} className="text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1.5 w-44 rounded-xl bg-white shadow-lg border border-slate-200 py-1 focus:outline-hidden animate-in fade-in slide-in-from-top-1">
          <button
            type="button"
            onClick={handleExportExcel}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 text-left transition cursor-pointer"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>Export Excel (.csv)</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 text-left transition cursor-pointer"
          >
            <FileText size={14} className="text-red-500" />
            <span>Export PDF (.pdf)</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default ExportDropdown;
