import React, { useState } from 'react';
import { FileText } from 'lucide-react';

export default function DailyReportPdfButton({ date, period, groups, days, entriesFor, seconds, search }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      // Capture the same filtered sessions as the visible report before loading PDF support.
      const dates = date ? [{ date, groupedDesigners: groups }] : days;
      const sections = dates.flatMap(day => day.groupedDesigners.map(group => ({
        date: day.date, designer: group.designerName, seconds: group.totalActiveSeconds,
        entries: entriesFor(group, day.date)
      })));
      const { createDailyReportPdf } = await import('../utils/projectReportPdf');
      await createDailyReportPdf({ period, sections, seconds, search })
        .download(`Design_Daily_Report_${date || 'All_Dates'}.pdf`);
    } catch {
      window.alert('Could not export the daily report as PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <button type="button" onClick={download} disabled={busy || !groups.length}
    title="Export daily report as PDF" aria-label="Export PDF"
    className="flex items-center gap-1.5 rounded-xl border border-slate-400/40 px-3 py-1.5 text-xs font-extrabold hover:bg-slate-400/10 disabled:opacity-50">
    <FileText className="h-3.5 w-3.5 text-rose-500" />
    <span className="hidden sm:inline">{busy ? 'Exporting…' : 'Export PDF'}</span>
  </button>;
}
