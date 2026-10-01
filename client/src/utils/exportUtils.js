import * as XLSX from 'xlsx';

// Production Standard Task Excel (.xlsx) Export Utility
export function exportTasksToExcel(tasks, filename, onNotify) {
  if (!tasks || tasks.length === 0) {
    if (typeof onNotify === 'function') {
      onNotify('No task records available to export.');
    } else {
      console.warn('No task records available to export.');
    }
    return;
  }

  const defaultFilename = filename || `Production_Schedule_${new Date().toISOString().split('T')[0]}.xlsx`;
  const cleanFilename = defaultFilename.endsWith('.xlsx') ? defaultFilename : defaultFilename.replace(/\.csv$/, '.xlsx');

  const headers = [
    'Task ID',
    'Title',
    'Assigned Designer',
    'Designer Specialization',
    'Priority',
    'Status',
    'Scheduled Date',
    'Deadline',
    'Total Active Working Seconds',
    'Total Active Time Formatted',
    'Timer Status',
    'Assigned By Manager',
    'Description'
  ];

  const formatSeconds = (sec = 0) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${hrs > 0 ? hrs + 'h ' : ''}${mins}m ${s}s`;
  };

  const rows = tasks.map(t => [
    t.id,
    t.title || '',
    t.user_name || '',
    t.user_specialization || '',
    (t.priority || 'medium').toUpperCase(),
    t.status || 'pending',
    t.task_date || '',
    t.deadline_at || '',
    t.total_active_seconds || 0,
    formatSeconds(t.total_active_seconds || 0),
    t.timer_status || 'idle',
    t.assigned_by_name || '',
    (t.description || '').replace(/\n/g, ' ')
  ]);

  const aoaData = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoaData);

  // Auto-calculate column widths
  const colWidths = aoaData.reduce((widths, row) => {
    row.forEach((val, i) => {
      const len = String(val ?? '').length;
      widths[i] = Math.max(widths[i] || 12, Math.min(len + 4, 60));
    });
    return widths;
  }, []);
  ws['!cols'] = colWidths.map(w => ({ wch: w }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Production Schedule');
  XLSX.writeFile(wb, cleanFilename);
}

// Backward-compatible alias
export const exportTasksToCsv = exportTasksToExcel;
