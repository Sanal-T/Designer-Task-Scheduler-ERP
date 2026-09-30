import * as XLSX from 'xlsx';

/**
 * Exports a 2D Array of data to a genuine Microsoft Excel (.xlsx) workbook file.
 * 
 * @param {string} filename - Base name of the file (without extension)
 * @param {string} sheetName - Title of the primary sheet (max 31 chars)
 * @param {Array<Array<any>>} data - 2D array of headers and row cells
 */
export function exportAoaToExcel(filename, sheetName, data) {
  if (!data || data.length === 0) return;

  const ws = XLSX.utils.aoa_to_sheet(data);

  // Auto-calculate column widths with minimum and maximum bounds
  const colWidths = data.reduce((widths, row) => {
    row.forEach((val, i) => {
      // Handle multi-line strings by considering the longest single line
      const strVal = String(val ?? '');
      const maxLineLen = strVal.split('\n').reduce((m, line) => Math.max(m, line.trim().length), 0);
      widths[i] = Math.max(widths[i] || 12, Math.min(maxLineLen + 4, 65));
    });
    return widths;
  }, []);

  ws['!cols'] = colWidths.map(w => ({ wch: w }));

  const wb = XLSX.utils.book_new();
  const safeSheetName = (sheetName || 'Report').substring(0, 31).replace(/[\\/?*[\]]/g, '');
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  let cleanFilename = filename || 'Report.xlsx';
  if (!cleanFilename.toLowerCase().endsWith('.xlsx')) {
    cleanFilename = cleanFilename.replace(/\.[a-zA-Z0-9]+$/, '') + '.xlsx';
  }
  XLSX.writeFile(wb, cleanFilename, { bookType: 'xlsx', compression: true });
}

/**
 * Exports multiple sheets into a single Microsoft Excel (.xlsx) workbook.
 * 
 * @param {string} filename - Base name of the file
 * @param {Array<{ name: string, data: Array<Array<any>> }>} sheets - Array of sheet objects
 */
export function exportMultipleSheetsToExcel(filename, sheets) {
  if (!sheets || sheets.length === 0) return;

  const wb = XLSX.utils.book_new();

  sheets.forEach((sheet, idx) => {
    if (!sheet.data || sheet.data.length === 0) return;
    const ws = XLSX.utils.aoa_to_sheet(sheet.data);
    const colWidths = sheet.data.reduce((widths, row) => {
      row.forEach((val, i) => {
        const len = String(val ?? '').length;
        widths[i] = Math.max(widths[i] || 12, Math.min(len + 4, 60));
      });
      return widths;
    }, []);
    ws['!cols'] = colWidths.map(w => ({ wch: w }));
    const safeSheetName = (sheet.name || `Sheet${idx + 1}`).substring(0, 31).replace(/[\\/?*[\]]/g, '');
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  const cleanFilename = (filename || 'Report').endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, cleanFilename);
}
