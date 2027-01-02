import { formatDurationExact as duration } from './timeUtils.js';

export async function buildWorkExport(report, format) {
  const heading = ['Designer', 'Task', 'Status', 'Duration'];
  const rows = report.designers.flatMap(person => [
    ...person.rows.map(r => [person.name, r.name, r.status, r.seconds]),
    [person.name, 'Subtotal', '', person.seconds]
  ]);
  rows.push(['Project total', '', '', report.seconds]);
  const stamp = new Date(report.asOf).toLocaleString();
  if (format === 'xlsx') {
    const XLSX = await import('xlsx');
    const sheet = XLSX.utils.aoa_to_sheet([[report.title, stamp], heading,
      ...rows.map(([designer, task, status, seconds]) => [designer, task, status, seconds / 86400])]);
    rows.forEach((_,i) => { sheet['D' + (i+3)].z = '[h]:mm:ss'; });
    sheet['!cols'] = [32,40,20,18].map(wch => ({ wch }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Project hours');
    return book;
  }
  const { createWorkPdf } = await import('./projectReportPdf.js');
  return createWorkPdf(report.title, stamp, heading, rows.map(([d,t,s,n]) => [d,t,s,duration(n)]));
}

export async function exportWork(report, format, id) {
  const file = await buildWorkExport(report, format);
  const name = 'Project_' + id + '.' + format;
  if (format === 'pdf') return file.download(name);
  const XLSX = await import('xlsx');
  return XLSX.writeFile(file, name);
}
