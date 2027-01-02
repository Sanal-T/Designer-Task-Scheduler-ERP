import pdfMake from 'pdfmake/build/pdfmake.js';
import fonts from 'pdfmake/build/vfs_fonts.js';
import { groupReport } from './projectReport.js';
import { formatDurationExact as duration, formatDateDDMMYYYY } from './timeUtils.js';

pdfMake.addVirtualFileSystem(fonts);

const ink = '#17283D';
const teal = '#0E655E';
const muted = '#43566B';

function reportTable(title, headings, widths, rows) {
  return {
    margin: [0, 0, 0, 16],
    table: {
      widths,
      headerRows: 2,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body: [
        [{ text: title, colSpan: headings.length, fontSize: 12, bold: true, color: 'white' },
          ...headings.slice(1).map(() => ({}))],
        headings.map(text => ({ text, bold: true, color: ink })),
        ...rows
      ]
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 5,
      paddingRight: () => 5,
      paddingTop: () => 6,
      paddingBottom: () => 6,
      fillColor: row => row === 0 ? teal : row === 1 ? '#DCEFEB' : row % 2 ? '#F1F5F9' : '#FFFFFF'
    }
  };
}

export function createDailyReportPdf({ period, sections, seconds, search }) {
  const title = 'Design Time Tracker Daily Report';
  return pdfMake.createPdf({
    info: { title: title + ' - ' + period },
    pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [30, 30, 30, 36],
    defaultStyle: { fontSize: 9, color: ink },
    footer: (page, pages) => ({
      columns: [period + ' (IST)', { text: `Page ${page} of ${pages}`, alignment: 'right' }],
      margin: [30, 8, 30, 0], fontSize: 8, color: muted
    }),
    content: [
      { text: title, fontSize: 21, bold: true },
      { columns: [period + ' (IST)', { text: 'Total logged   ' + duration(seconds), alignment: 'right' }],
        margin: [0, 5, 0, 14], color: teal, fontSize: 12, bold: true },
      ...(search?.trim() ? [{ text: 'Search filter: ' + search.trim(), margin: [0, 0, 0, 10] }] : []),
      ...sections.map(group => reportTable(
        `${formatDateDDMMYYYY(group.date)}   /   ${group.designer}   /   ${duration(group.seconds)}`,
        ['Task / Client', 'Activity', 'Start', 'End', 'Duration', 'Status'],
        ['*', 145, 75, 75, 75, 75],
        group.entries.map(entry => [
          [entry.taskTitle, entry.clientName].filter(Boolean).join(' · '),
          entry.activityType || 'General work', entry.startTime, entry.endTime, entry.durationStr,
          entry.isLive ? 'Working' : entry.status === 'completed' ? 'Delivered' : 'Paused'
        ])
      ))
    ]
  });
}

export function createProjectReportPdf({ period, monthly, project, designer, rows, totals, groups, by }) {
  const byDesigner = by === 'designer';
  const title = `${monthly ? 'Monthly' : 'Daily'} Design Work Report${byDesigner ? ' by Designer' : ''}`;
  const displayPeriod = monthly ? period : (formatDateDDMMYYYY(period) || period);
  const counts = group => [group.tasks, group.completed, duration(group.seconds)];
  const summary = (title, label, summaryGroups, total) => reportTable(
    title, [label, 'Tasks', 'Completed in period', 'Work time'],
    ['*', 43, 92, 75],
    [
      ...summaryGroups.map(group => [group.name, ...counts(group)]),
      ['Total', ...counts(total)].map(text => ({ text, bold: true, fillColor: '#DCEFEB' }))
    ]
  );

  const metrics = [
    ['Projects', totals.projects], ['Designers', totals.designers], ['Tasks', totals.tasks],
    ['Completed in period', totals.completed], ['Work time', duration(totals.seconds)]
  ];

  return pdfMake.createPdf({
    info: { title: `${title} - ${displayPeriod}` },
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [30, 30, 30, 36],
    defaultStyle: { fontSize: 9, color: ink },
    footer: (page, pages) => ({
      margin: [30, 8, 30, 0],
      color: muted,
      fontSize: 8,
      columns: [`${title}  /  ${displayPeriod} (IST)`, { text: `Page ${page} of ${pages}`, alignment: 'right' }]
    }),
    content: [
      { text: title, fontSize: 25, bold: true, margin: [0, 0, 0, 4] },
      { text: `${displayPeriod} (IST)`, fontSize: 12, bold: true, color: teal, margin: [0, 0, 0, 8] },
      { columns: [`Project: ${project}`, `Designer: ${designer}`], columnGap: 16, color: muted, margin: [0, 0, 0, 14] },
      {
        margin: [0, 0, 0, 16],
        columns: metrics.map(([label, value]) => ({
          width: '*',
          layout: 'noBorders',
          table: {
            widths: ['*'],
            body: [[{
              fillColor: '#E7F4F1',
              stack: [
                { text: label, color: muted, margin: [7, 6, 7, 3] },
                { text: value, bold: true, fontSize: 14, color: teal, margin: [7, 0, 7, 6] }
              ]
            }]]
          }
        })),
        columnGap: 8
      },
      ...(byDesigner ? groups.map(group => summary(group.name, 'Project', groupReport(group.rows, 'project'), group)) : [
        summary('By project', 'Project', groups, totals),
        summary('By designer', 'Designer', groupReport(rows, 'designer'), totals),
        reportTable('Task details',
          ['Project', 'Designer', 'Task / ID', 'Scheduled', 'Current status', 'Completed on',
            'Completed by designer in period', 'Work time'],
          [63, 61, '*', 47, 44, 47, 53, 51],
          groups.flatMap(group => group.rows.map(row => [
            row.project, row.designer, {
              stack: [row.task.title || 'Untitled task', { text: `#${row.task.id}`, color: muted, fontSize: 8 }]
            }, formatDateDDMMYYYY(row.scheduled) || '-',
            row.task.status, formatDateDDMMYYYY(row.completed) || '-', row.finished ? 'Yes' : 'No', duration(row.seconds)
          ]))
        )
      ])
    ]
  });
}

export function downloadProjectReport(report) {
  const prefix = report.by === 'designer' ? 'Design_Report_By_Designer' : 'Design_Report';
  return createProjectReportPdf(report).download(`${prefix}_${report.period}.pdf`);
}

export function createWorkPdf(title, stamp, heading, rows) {
  return pdfMake.createPdf({
    defaultStyle: { fontSize: 10, color: ink },
    content: [
      { text: title, bold: true, fontSize: 18 },
      { text: 'All dates · ' + stamp, color: muted, margin: [0, 5, 0, 16] },
      reportTable('Project hours', heading, ['*', '*', 72, 88], rows)
    ]
  });
}
