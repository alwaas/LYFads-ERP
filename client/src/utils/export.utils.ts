/**
 * Enterprise Data Export Utilities (Excel & PDF)
 */

export function exportToExcel(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const sanitize = (val: any): string => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return '"' + str + '"';
  };

  const csvContent = [
    headers.map(sanitize).join(","),
    ...rows.map((row) => row.map(sanitize).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const safeName = filename.endsWith(".csv") ? filename : filename + ".csv";
  link.setAttribute("download", safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPDF(
  title: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Please allow popups to generate and print PDF reports.");
    return;
  }

  const generatedDate = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const headerCells = headers.map((h) => '<th>' + h + '</th>').join("");
  const bodyRows = rows
    .map(
      (row) =>
        '<tr>' +
        row
          .map((cell) => '<td>' + (cell !== null && cell !== undefined ? String(cell) : "-") + '</td>')
          .join("") +
        '</tr>'
    )
    .join("");

  const html =
    '<!DOCTYPE html>' +
    '<html><head><meta charset="utf-8" />' +
    '<title>' + title + ' - LYFads ERP Report</title>' +
    '<style>' +
    '@page { size: A4 landscape; margin: 15mm; }' +
    'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; padding: 20px; font-size: 12px; }' +
    '.header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }' +
    '.logo { font-size: 20px; font-weight: 800; color: #1e293b; }' +
    '.logo span { color: #2563eb; }' +
    '.meta { text-align: right; font-size: 11px; color: #64748b; }' +
    'h1 { font-size: 16px; margin: 0 0 4px 0; color: #0f172a; }' +
    'table { width: 100%; border-collapse: collapse; margin-top: 10px; }' +
    'th { background-color: #f1f5f9; color: #334155; font-weight: 700; text-align: left; padding: 8px 10px; border: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; }' +
    'td { padding: 8px 10px; border: 1px solid #e2e8f0; font-size: 11px; color: #334155; }' +
    'tr:nth-child(even) { background-color: #f8fafc; }' +
    '.footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; }' +
    '</style></head><body>' +
    '<div class="header">' +
    '<div><div class="logo">LYFads <span>ERP</span></div><h1>' + title + '</h1></div>' +
    '<div class="meta"><div>Generated: ' + generatedDate + '</div><div>Confidential • Enterprise Multi-Tenant</div></div>' +
    '</div>' +
    '<table><thead><tr>' + headerCells + '</tr></thead><tbody>' + bodyRows + '</tbody></table>' +
    '<div class="footer"><div>Total Records: ' + rows.length + '</div><div>LYFads ERP SaaS Platform • Verified Data Snapshot</div></div>' +
    '<script>window.onload = function() { window.print(); };</script>' +
    '</body></html>';

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
