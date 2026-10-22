import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../utils/escapeStack';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import {
  Eye,
  Download,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FileText,
  FileSpreadsheet,
  File,
  Search,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Table
} from 'lucide-react';

export default function FilePreviewModal({
  file,
  onClose,
  theme = 'dark',
  formatFileSize = (bytes) => `${bytes} B`
}) {
  if (!file) return null;

  const isLight = theme === 'light';
  const filename = file.original_name || '';
  const ext = filename.split('.').pop().toLowerCase();

  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp'].includes(ext);
  const isPdf = ext === 'pdf';
  const isExcel = ['xlsx', 'xls', 'csv'].includes(ext);
  const isWord = ['docx'].includes(ext);
  const isText = ['txt', 'json', 'log', 'md', 'xml'].includes(ext);

  const [isMaximized, setIsMaximized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Image zoom state
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imgDimensions, setImgDimensions] = useState(null);

  // Excel state
  const [sheets, setSheets] = useState([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [sheetData, setSheetData] = useState([]);
  const [excelSearch, setExcelSearch] = useState('');

  // Word state
  const [docxHtml, setDocxHtml] = useState('');

  // Text state
  const [textContent, setTextContent] = useState('');
  const [copiedText, setCopiedText] = useState(false);

  // Ref to hold raw parsed workbook across renders
  const workbookRef = React.useRef(null);

  // Close on Escape key press
  useEscapeKey(onClose, !!file);

  // Fetch and parse file content based on type
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);
    setZoomLevel(1);
    setExcelSearch('');
    setCopiedText(false);
    workbookRef.current = null;

    const loadContent = async () => {
      try {
        if (isExcel) {
          const res = await fetch(file.file_url);
          if (!res.ok) throw new Error(`Server returned status ${res.status}`);
          const buffer = await res.arrayBuffer();
          const wb = XLSX.read(buffer, { type: 'array' });
          if (!isMounted) return;
          workbookRef.current = wb;
          const sheetNames = wb.SheetNames || [];
          setSheets(sheetNames);
          const firstSheet = sheetNames[0] || '';
          setActiveSheet(firstSheet);
          if (firstSheet && wb.Sheets[firstSheet]) {
            const rawData = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' });
            setSheetData(rawData);
          }
        } else if (isWord) {
          const res = await fetch(file.file_url);
          if (!res.ok) throw new Error(`Server returned status ${res.status}`);
          const buffer = await res.arrayBuffer();
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          if (!isMounted) return;
          setDocxHtml(result.value || '<p class="text-slate-400 italic">This document is empty.</p>');
        } else if (isText) {
          const res = await fetch(file.file_url);
          if (!res.ok) throw new Error(`Server returned status ${res.status}`);
          const text = await res.text();
          if (!isMounted) return;
          setTextContent(text);
        }
      } catch (err) {
        console.error('Error loading file preview:', err);
        if (isMounted) setError(err.message || 'Failed to load file preview.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (isExcel || isWord || isText) {
      loadContent();
    } else {
      setLoading(false);
    }

    return () => {
      isMounted = false;
      workbookRef.current = null;
    };
  }, [file.file_url, file.original_name, isExcel, isWord, isText]);

  // Handle Excel Sheet Switching
  const handleSheetChange = (sheetName) => {
    setActiveSheet(sheetName);
    const wb = workbookRef.current;
    if (wb && wb.Sheets[sheetName]) {
      const rawData = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
      setSheetData(rawData);
    }
  };

  // Filtered Excel data
  const filteredRows = useMemo(() => {
    if (!sheetData || sheetData.length === 0) return [];
    if (!excelSearch.trim()) return sheetData;
    const term = excelSearch.toLowerCase();
    return sheetData.filter((row, idx) => {
      if (idx === 0) return true; // keep header
      return Array.isArray(row) && row.some((cell) => String(cell).toLowerCase().includes(term));
    });
  }, [sheetData, excelSearch]);

  const handleCopyText = () => {
    if (!textContent) return;
    navigator.clipboard.writeText(textContent);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const modalContent = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 md:p-6 modal-backdrop-overlay cursor-pointer animate-backdrop-fade"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`rounded-2xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden cursor-default transition-all duration-200 ${
          isMaximized
            ? 'w-[98vw] h-[96vh] max-w-none'
            : 'w-full max-w-5xl xl:max-w-6xl h-[90vh] max-h-[92vh]'
        } ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'}`}
      >
        {/* Modal Top Header */}
        <div
          className={`p-3.5 sm:p-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0 ${
            isLight ? 'border-slate-200 bg-slate-50/90' : 'border-[#30363d] bg-[#21262d]/70'
          }`}
        >
          {/* File Meta Info */}
          <div className="flex items-center space-x-3 min-w-0">
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs ${
                isImage
                  ? 'bg-purple-500/15 border-purple-500/30 text-purple-600 dark:text-purple-400'
                  : isPdf
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
                  : isExcel
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : isWord
                  ? 'bg-blue-500/15 border-blue-500/30 text-blue-600 dark:text-blue-400'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isImage && <Eye className="w-5 h-5" />}
              {isPdf && <FileText className="w-5 h-5" />}
              {isExcel && <FileSpreadsheet className="w-5 h-5" />}
              {isWord && <FileText className="w-5 h-5" />}
              {isText && <File className="w-5 h-5" />}
              {!isImage && !isPdf && !isExcel && !isWord && !isText && <File className="w-5 h-5" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-2">
                <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate" title={filename}>
                  {filename}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase tracking-wider border shrink-0 ${
                    isImage
                      ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                      : isPdf
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                      : isExcel
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : isWord
                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  }`}
                >
                  {ext.toUpperCase()}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono flex items-center space-x-1.5 mt-0.5 truncate">
                <span>{formatFileSize(file.file_size)}</span>
                <span>&bull;</span>
                <span>Uploaded by {file.uploaded_by_name || 'Staff'}</span>
                {imgDimensions && (
                  <>
                    <span>&bull;</span>
                    <span>{imgDimensions.width} &times; {imgDimensions.height} px</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center space-x-2 shrink-0 self-end md:self-center">
            {/* Image Zoom Controls */}
            {isImage && (
              <div className="flex items-center space-x-1 bg-black/10 dark:bg-black/30 p-1 rounded-xl border border-slate-200 dark:border-[#30363d]">
                <button
                  type="button"
                  onClick={() => setZoomLevel((prev) => Math.max(0.25, prev - 0.25))}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono font-bold px-1.5 text-slate-500">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((prev) => Math.min(3, prev + 0.25))}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Text Copy Button */}
            {isText && textContent && (
              <button
                type="button"
                onClick={handleCopyText}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-[#30363d] flex items-center space-x-1 transition hover:bg-slate-100 dark:hover:bg-[#21262d]"
              >
                {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
              </button>
            )}

            {/* Maximize / Restore Toggle */}
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#21262d] transition"
              title={isMaximized ? 'Restore Window Size' : 'Maximize Window'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Direct Download Button */}
            <a
              href={`/api/accounts/work-confirmed/files/${file.id}/download`}
              download={file.original_name}
              className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 flex items-center space-x-1.5 transition shadow-sm"
              title="Download File to Computer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
              title="Close Preview (Escape)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Excel Subheader Toolbar (Sheet Tabs & In-Sheet Search) */}
        {isExcel && !loading && !error && (
          <div
            className={`px-4 py-2 border-b flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0 ${
              isLight ? 'bg-slate-100/70 border-slate-200' : 'bg-[#1c2128] border-[#30363d]'
            }`}
          >
            {/* Sheet Tabs */}
            <div className="flex items-center space-x-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                <Table className="w-3.5 h-3.5 text-emerald-500" />
                <span>Sheets:</span>
              </span>
              {sheets.map((sName) => (
                <button
                  key={sName}
                  type="button"
                  onClick={() => handleSheetChange(sName)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                    activeSheet === sName
                      ? 'bg-emerald-600 text-white shadow-xs font-extrabold'
                      : isLight
                      ? 'bg-white text-slate-600 hover:bg-slate-200/80 border border-slate-200'
                      : 'bg-[#21262d] text-slate-300 hover:bg-[#30363d] border border-[#30363d]'
                  }`}
                >
                  {sName}
                </button>
              ))}
            </div>

            {/* Search within sheet */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search cell data in sheet..."
                value={excelSearch}
                onChange={(e) => setExcelSearch(e.target.value)}
                className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium border focus:outline-none transition ${
                  isLight
                    ? 'bg-white border-slate-200 focus:border-emerald-500 text-slate-900'
                    : 'bg-[#21262d] border-[#30363d] focus:border-emerald-500 text-white'
                }`}
              />
            </div>
          </div>
        )}

        {/* Modal Main Viewport */}
        <div className="flex-1 overflow-auto relative flex flex-col">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-3">
              <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
              <p className="text-xs font-bold text-slate-400">Loading document preview...</p>
            </div>
          ) : error ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-3 text-center">
              <AlertCircle className="w-12 h-12 text-rose-500" />
              <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">Unable to render preview</h4>
              <p className="text-xs text-slate-400 max-w-md">{error}</p>
              <a
                href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                download={file.original_name}
                className="mt-2 inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 transition"
              >
                <Download className="w-4 h-4" />
                <span>Download to Open Locally</span>
              </a>
            </div>
          ) : isImage ? (
            /* ========================================================= */
            /* 1. IMAGE PREVIEW                                          */
            /* ========================================================= */
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-black/90 min-h-[400px]">
              <img
                src={file.file_url}
                alt={filename}
                style={{
                  transform: `scale(${zoomLevel})`,
                  transition: 'transform 0.15s ease-out'
                }}
                onLoad={(e) => {
                  setImgDimensions({
                    width: e.target.naturalWidth,
                    height: e.target.naturalHeight
                  });
                }}
                className="max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl origin-center"
              />
            </div>
          ) : isPdf ? (
            /* ========================================================= */
            /* 2. PDF VIEWER                                             */
            /* ========================================================= */
            <div className="flex-1 w-full h-full p-2 bg-slate-900/40">
              <iframe
                src={file.file_url}
                title={filename}
                className="w-full h-full min-h-[500px] rounded-2xl border border-slate-200 dark:border-[#30363d]"
              />
            </div>
          ) : isExcel ? (
            /* ========================================================= */
            /* 3. EXCEL SPREADSHEET VIEWER                               */
            /* ========================================================= */
            <div className="flex-1 overflow-auto p-4">
              {filteredRows.length === 0 ? (
                <div className="text-center py-16 text-xs text-slate-400 italic">
                  No data found in sheet "{activeSheet}".
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#30363d] shadow-sm">
                  <table className="w-full text-xs text-left border-collapse font-sans">
                    <thead>
                      <tr className={isLight ? 'bg-slate-100/90 text-slate-700' : 'bg-[#21262d] text-slate-200'}>
                        <th className="p-2.5 border-b border-r border-slate-200 dark:border-[#30363d] font-mono text-[10px] text-slate-400 text-center w-12 sticky top-0 bg-inherit z-10">
                          #
                        </th>
                        {Array.isArray(filteredRows[0]) &&
                          filteredRows[0].map((headerVal, cIdx) => (
                            <th
                              key={cIdx}
                              className="p-2.5 border-b border-r border-slate-200 dark:border-[#30363d] font-heading font-black text-xs uppercase tracking-wider sticky top-0 bg-inherit z-10 whitespace-nowrap"
                            >
                              {String(headerVal || `Col ${cIdx + 1}`)}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.slice(1).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={`transition ${
                            rIdx % 2 === 0
                              ? isLight
                                ? 'bg-white hover:bg-slate-50'
                                : 'bg-[#161b22] hover:bg-[#1c2128]'
                              : isLight
                              ? 'bg-slate-50/50 hover:bg-slate-100/80'
                              : 'bg-[#1a1f26] hover:bg-[#21262d]'
                          }`}
                        >
                          <td className="p-2 border-b border-r border-slate-200/80 dark:border-[#30363d]/80 font-mono text-[10px] text-slate-400 text-center">
                            {rIdx + 1}
                          </td>
                          {Array.isArray(filteredRows[0]) &&
                            filteredRows[0].map((_, cIdx) => {
                              const cellVal = Array.isArray(row) ? row[cIdx] : '';
                              const isNum = typeof cellVal === 'number' || (!isNaN(cellVal) && cellVal !== '');
                              return (
                                <td
                                  key={cIdx}
                                  className={`p-2 border-b border-r border-slate-200/80 dark:border-[#30363d]/80 text-xs whitespace-nowrap ${
                                    isNum ? 'font-mono text-right' : 'font-medium'
                                  }`}
                                >
                                  {cellVal !== undefined && cellVal !== null ? String(cellVal) : ''}
                                </td>
                              );
                            })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : isWord ? (
            /* ========================================================= */
            /* 4. WORD (.DOCX) DOCUMENT VIEWER                           */
            /* ========================================================= */
            <div className="flex-1 overflow-auto p-4 sm:p-8 bg-slate-100 dark:bg-black/50">
              <div
                className="max-w-4xl mx-auto p-6 sm:p-12 bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-xl border border-slate-200 space-y-4"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          ) : isText ? (
            /* ========================================================= */
            /* 5. TEXT / LOG / JSON VIEWER                               */
            /* ========================================================= */
            <div className="flex-1 overflow-auto p-4">
              <pre
                className={`p-4 rounded-2xl font-mono text-xs overflow-auto leading-relaxed border ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#0d1117] border-[#30363d] text-slate-200'
                }`}
              >
                {textContent}
              </pre>
            </div>
          ) : (
            /* ========================================================= */
            /* 6. UNSUPPORTED ARCHIVE / FALLBACK                         */
            /* ========================================================= */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <File className="w-16 h-16 text-slate-400" />
              <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                File format ({ext.toUpperCase()})
              </h4>
              <p className="text-xs text-slate-400 max-w-sm">
                Direct in-browser visual rendering is not supported for this format. You can download the file directly to your workstation.
              </p>
              <a
                href={`/api/accounts/work-confirmed/files/${file.id}/download`}
                download={file.original_name}
                className="mt-2 inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 transition shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download File</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
