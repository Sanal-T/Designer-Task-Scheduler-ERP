import pdfMake from 'pdfmake/build/pdfmake.js';
import fonts from 'pdfmake/build/vfs_fonts.js';
import { formatDateDDMMYYYY, formatDurationExact, getEffectiveRunningDelta } from './timeUtils.js';

pdfMake.addVirtualFileSystem(fonts);

const INK = '#0f172a';
const MUTED = '#475569';
const ACCENT = '#b45309';
const BORDER = '#cbd5e1';

const isDropped = (status) =>
  ['dropped', 'drop works', 'quote - dropped'].includes(String(status || '').trim().toLowerCase());

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateRangeLabel(fromDate, toDate) {
  const from = formatDateDDMMYYYY(fromDate);
  const to = formatDateDDMMYYYY(toDate);
  if (from && to) return from === to ? from : `${from} to ${to}`;
  if (from) return `From ${from}`;
  if (to) return `Up to ${to}`;
  return 'All Dates';
}

function formatDesignApproval(item) {
  if (item.design_approved_date) return `Approved (${formatDateDDMMYYYY(item.design_approved_date)})`;
  if (item.design_assigned_date) return `In Progress (${formatDateDDMMYYYY(item.design_assigned_date)})`;
  return 'Pending';
}

function formatTaskTimeText(item) {
  if (!item?.linked_task_id) return '';
  const base = Number(item.task_total_active_seconds || 0);
  const running = item.task_timer_status === 'running' && item.task_active_started_at;
  const total = running ? base + getEffectiveRunningDelta(item.task_active_started_at) : base;
  if (running) return `Time: ${formatDurationExact(total)} (Running)`;
  if (total > 0) return `Time: ${formatDurationExact(total)}`;
  return 'Time: Not started';
}

function formatQuoteAndJc(item) {
  const parts = [];
  if (item.quotation_number) {
    const amt = Number(item.quotation_amount || 0);
    parts.push(amt > 0 ? `${item.quotation_number} (Rs.${amt.toLocaleString()})` : item.quotation_number);
  }
  if (item.job_card_no) {
    parts.push(`JC: ${item.job_card_no}`);
  }
  return parts.length > 0 ? parts.join('\n') : '-';
}

function formatStatusText(item) {
  const st = item.status || '-';
  if (isDropped(st) && item.drop_reason) {
    return `${st}\nReason: ${item.drop_reason}`;
  }
  return st;
}

function buildFilterSummary(filters = {}) {
  const {
    divisionLabel = 'All Divisions',
    statusLabel = 'All Statuses',
    fromDate = '',
    toDate = '',
    searchQuery = '',
    sortLabel = '',
    columnFilterCount = 0,
    totalCount = 0
  } = filters;

  const items = [
    { label: 'Division', value: divisionLabel },
    { label: 'Workflow Status', value: statusLabel },
    { label: 'Date Range', value: formatDateRangeLabel(fromDate, toDate) },
    { label: 'Records', value: String(totalCount) }
  ];
  if (searchQuery && searchQuery.trim()) {
    items.push({ label: 'Search', value: searchQuery.trim() });
  }
  if (columnFilterCount > 0) {
    items.push({ label: 'Column Filters', value: `${columnFilterCount} active` });
  }
  if (sortLabel) {
    items.push({ label: 'Sorted By', value: sortLabel });
  }
  return items;
}

function buildFileSlug(filters = {}) {
  const sanitize = (s) =>
    String(s || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'All';

  const parts = ['InterExt_Enquiries'];
  if (filters.statusLabel && filters.statusLabel !== 'All Statuses') {
    parts.push(sanitize(filters.statusLabel));
  }
  if (filters.divisionLabel && filters.divisionLabel !== 'All Divisions') {
    parts.push(sanitize(filters.divisionLabel));
  }
  if (filters.fromDate || filters.toDate) {
    parts.push(sanitize(formatDateRangeLabel(filters.fromDate, filters.toDate)));
  } else {
    parts.push(new Date().toISOString().split('T')[0]);
  }
  return `${parts.join('_')}.pdf`;
}

function buildEnquiryRows(enquiries) {
  return enquiries.map((item) => {
    const projectLine = [item.project_name || '-', item.site_location ? `Site: ${item.site_location}` : '']
      .filter(Boolean)
      .join('\n');
    const clientLine = [item.client_name || '-', item.client_phone || '']
      .filter(Boolean)
      .join('\n');
    const refLine = [item.priority || 'Normal', item.reference || 'Direct Enquiry'].join('\n');
    const timeText = formatTaskTimeText(item);
    const designLine = [item.designer_name || 'Unassigned', formatDesignApproval(item), timeText].filter(Boolean).join('\n');

    return [
      String(item.sl_no ?? '-'),
      formatDateDDMMYYYY(item.start_date) || '-',
      item.department || '-',
      projectLine,
      clientLine,
      refLine,
      designLine,
      formatQuoteAndJc(item),
      formatStatusText(item),
      item.remarks || '-'
    ];
  });
}

export function createEnquiriesPdf(enquiries, filters = {}) {
  const summaryItems = buildFilterSummary({ ...filters, totalCount: enquiries.length });
  const generatedAt = new Date().toLocaleString('en-GB');
  const headers = [
    'SL #',
    'Date',
    'Division',
    'Project & Site',
    'Client & Contact',
    'Priority & Ref',
    'Designer & Time',
    'Quote / JC',
    'Workflow Status',
    'Remarks'
  ];

  const rows = buildEnquiryRows(enquiries);

  const docDefinition = {
    info: {
      title: `Enquiries Register - ${filters.statusLabel || 'Filtered Report'}`
    },
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [20, 22, 20, 28],
    defaultStyle: {
      fontSize: 7.5,
      color: INK,
      lineHeight: 1.2
    },
    footer: (page, pages) => ({
      margin: [20, 6, 20, 0],
      fontSize: 7.5,
      color: MUTED,
      columns: [
        `Enquiries Register — Filtered Detailed Report  |  Generated: ${generatedAt}`,
        { text: `Page ${page} of ${pages}`, alignment: 'right' }
      ]
    }),
    content: [
      {
        columns: [
          {
            stack: [
              { text: 'ENQUIRIES REGISTER — FILTERED DETAILED REPORT', fontSize: 14, bold: true, color: INK },
              { text: 'InterExt Design & Operations Pipeline', fontSize: 8.5, color: ACCENT, bold: true, margin: [0, 2, 0, 0] }
            ]
          },
          {
            text: `Generated: ${generatedAt}`,
            alignment: 'right',
            fontSize: 8,
            color: MUTED,
            margin: [0, 4, 0, 0]
          }
        ],
        margin: [0, 0, 0, 8]
      },
      {
        margin: [0, 0, 0, 10],
        table: {
          widths: summaryItems.map(() => '*'),
          body: [
            summaryItems.map((entry) => ({
              fillColor: '#f8fafc',
              margin: [4, 4, 4, 4],
              stack: [
                { text: entry.label.toUpperCase(), fontSize: 6.5, bold: true, color: MUTED },
                { text: entry.value, fontSize: 8.5, bold: true, color: INK, margin: [0, 1, 0, 0] }
              ]
            }))
          ]
        },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => BORDER,
          vLineColor: () => BORDER
        }
      },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: [26, 48, 48, '*', 85, 65, 78, 72, 82, '*'],
          body: [
            headers.map((h) => ({
              text: h,
              bold: true,
              fontSize: 7.5,
              color: '#ffffff',
              fillColor: '#1e293b',
              margin: [2, 4, 2, 4]
            })),
            ...rows.map((cells, idx) =>
              cells.map((cell, colIdx) => ({
                text: cell,
                fillColor: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                bold: colIdx === 0 || colIdx === 8,
                margin: [2, 3, 2, 3]
              }))
            )
          ]
        },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => BORDER,
          vLineColor: () => BORDER
        }
      }
    ]
  };

  return pdfMake.createPdf(docDefinition);
}

export function exportEnquiriesPdf(enquiries, filters = {}) {
  return createEnquiriesPdf(enquiries, filters).download(buildFileSlug(filters));
}

export function printEnquiriesReport(enquiries, filters = {}) {
  const summaryItems = buildFilterSummary({ ...filters, totalCount: enquiries.length });
  const generatedAt = new Date().toLocaleString('en-GB');

  const summaryHtml = summaryItems
    .map(
      (item) => `
      <div class="meta-box">
        <div class="meta-label">${escapeHtml(item.label)}</div>
        <div class="meta-value">${escapeHtml(item.value)}</div>
      </div>`
    )
    .join('');

  const rowsHtml = enquiries
    .map((item) => {
      const quoteAmt = Number(item.quotation_amount || 0);
      const quoteText = item.quotation_number
        ? `${escapeHtml(item.quotation_number)}${quoteAmt > 0 ? `<br><span class="sub">Rs.${quoteAmt.toLocaleString()}</span>` : ''}`
        : '-';
      const jcText = item.job_card_no ? `<div class="sub">JC: ${escapeHtml(item.job_card_no)}</div>` : '';
      const dropReasonHtml =
        isDropped(item.status) && item.drop_reason
          ? `<div class="drop-reason">Reason: ${escapeHtml(item.drop_reason)}</div>`
          : '';

      return `
        <tr>
          <td class="num">${escapeHtml(item.sl_no ?? '-')}</td>
          <td class="nowrap">${escapeHtml(formatDateDDMMYYYY(item.start_date) || '-')}</td>
          <td>${escapeHtml(item.department || '-')}</td>
          <td>
            <div class="strong">${escapeHtml(item.project_name || '-')}</div>
            ${item.site_location ? `<div class="sub">Site: ${escapeHtml(item.site_location)}</div>` : ''}
          </td>
          <td>
            <div class="strong">${escapeHtml(item.client_name || '-')}</div>
            ${item.client_phone ? `<div class="sub">${escapeHtml(item.client_phone)}</div>` : ''}
          </td>
          <td>
            <div>${escapeHtml(item.priority || 'Normal')}</div>
            <div class="sub">${escapeHtml(item.reference || 'Direct Enquiry')}</div>
          </td>
          <td>
            <div>${escapeHtml(item.designer_name || 'Unassigned')}</div>
            <div class="sub">${escapeHtml(formatDesignApproval(item))}</div>
            ${formatTaskTimeText(item) ? `<div class="sub strong">${escapeHtml(formatTaskTimeText(item))}</div>` : ''}
          </td>
          <td>${quoteText}${jcText}</td>
          <td>
            <div class="strong">${escapeHtml(item.status || '-')}</div>
            ${dropReasonHtml}
          </td>
          <td>${escapeHtml(item.remarks || '-')}</td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Enquiries Register — Filtered Detailed Report</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 10px;
      line-height: 1.35;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .title { font-size: 15px; font-weight: 800; letter-spacing: 0.2px; }
    .subtitle { font-size: 10px; font-weight: 700; color: #b45309; margin-top: 2px; }
    .generated { font-size: 9px; color: #475569; }
    .meta-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
    }
    .meta-box {
      flex: 1 1 120px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      border-radius: 4px;
      padding: 4px 7px;
    }
    .meta-label { font-size: 8px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .meta-value { font-size: 10px; font-weight: 700; color: #0f172a; margin-top: 1px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 4px 5px;
      vertical-align: top;
      text-align: left;
      word-wrap: break-word;
      overflow-wrap: anywhere;
    }
    th {
      background: #1e293b;
      color: #ffffff;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .num { text-align: center; font-weight: 700; }
    .nowrap { white-space: nowrap; }
    .strong { font-weight: 700; }
    .sub { font-size: 8.5px; color: #475569; margin-top: 1px; }
    .drop-reason { font-size: 8.5px; color: #6b21a8; margin-top: 2px; font-weight: 600; }
    .footer {
      margin-top: 10px;
      padding-top: 6px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">ENQUIRIES REGISTER — FILTERED DETAILED REPORT</div>
      <div class="subtitle">InterExt Design &amp; Operations Pipeline</div>
    </div>
    <div class="generated">Generated: ${escapeHtml(generatedAt)}</div>
  </div>
  <div class="meta-grid">${summaryHtml}</div>
  <table>
    <thead>
      <tr>
        <th style="width: 34px; text-align: center;">SL #</th>
        <th style="width: 66px;">Date</th>
        <th style="width: 64px;">Division</th>
        <th style="width: 15%;">Project &amp; Site</th>
        <th style="width: 12%;">Client &amp; Contact</th>
        <th style="width: 9%;">Priority &amp; Ref</th>
        <th style="width: 11%;">Designer &amp; Time</th>
        <th style="width: 10%;">Quote / JC</th>
        <th style="width: 11%;">Workflow Status</th>
        <th>Remarks</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="footer">
    <span>Designers Task Scheduler &amp; Operations System</span>
    <span>Total Enquiries: ${enquiries.length}</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow.focus();
  setTimeout(() => {
    iframe.contentWindow.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 2000);
  }, 300);
}
