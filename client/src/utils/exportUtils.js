// Production Standard Task CSV Export Utility
export function exportTasksToCsv(tasks, filename = `Task_Production_Report_${new Date().toISOString().split('T')[0]}.csv`) {
  if (!tasks || tasks.length === 0) {
    alert('No task records available to export.');
    return;
  }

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
    `"${(t.title || '').replace(/"/g, '""')}"`,
    `"${(t.user_name || '').replace(/"/g, '""')}"`,
    `"${(t.user_specialization || '').replace(/"/g, '""')}"`,
    t.priority || 'medium',
    t.status || 'pending',
    t.task_date || '',
    t.deadline_at || '',
    t.total_active_seconds || 0,
    `"${formatSeconds(t.total_active_seconds || 0)}"`,
    t.timer_status || 'idle',
    `"${(t.assigned_by_name || '').replace(/"/g, '""')}"`,
    `"${(t.description || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
