import * as XLSX from 'xlsx';

/**
 * Exports a 2D Array of data to a genuine Microsoft Excel (.xlsx) workbook file.
 * Polymorphic: supports both signatures:
 *   1. exportAoaToExcel(data, filename, sheetName)
 *   2. exportAoaToExcel(filename, sheetName, data)
 */
export function exportAoaToExcel(arg1, arg2, arg3) {
  let filename = 'Report.xlsx';
  let sheetName = 'Report';
  let data = null;

  if (Array.isArray(arg1)) {
    // Called as exportAoaToExcel(data, filename, sheetName)
    data = arg1;
    filename = typeof arg2 === 'string' ? arg2 : 'Report.xlsx';
    sheetName = typeof arg3 === 'string' ? arg3 : 'Sheet1';
  } else {
    // Called as exportAoaToExcel(filename, sheetName, data)
    filename = typeof arg1 === 'string' ? arg1 : 'Report.xlsx';
    sheetName = typeof arg2 === 'string' ? arg2 : 'Sheet1';
    data = Array.isArray(arg3) ? arg3 : (Array.isArray(arg2) ? arg2 : null);
  }

  if (!data || data.length === 0) {
    console.warn('exportAoaToExcel: No data to export');
    return;
  }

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
