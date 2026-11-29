// Builds a CSV file in the browser and downloads it. Excel opens it directly
// (the BOM makes it read the file as UTF-8, so ₹ and names show correctly).

function cell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// columns: [{ label: 'Name', value: (row) => row.name }]
export function toCsv(columns, rows) {
  const lines = [columns.map((c) => cell(c.label)).join(',')];
  rows.forEach((row) => lines.push(columns.map((c) => cell(c.value(row))).join(',')));
  return lines.join('\r\n');
}

export function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename, columns, rows) {
  downloadFile(filename, `﻿${toCsv(columns, rows)}`, 'text/csv;charset=utf-8');
}

// "Coding Club" + "members" -> "coding-club-members-2026-11-29.csv"
export function csvName(...parts) {
  const today = new Date().toISOString().slice(0, 10);
  const slug = parts.filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug}-${today}.csv`;
}
