/**
 * Data and file export utility functions.
 */

/**
 * Triggers a browser download for a data URI or object URL.
 */
export const downloadDataUrl = (url: string, filename: string): void => {
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Triggers a browser download for a Blob and revokes the temporary object URL.
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  URL.revokeObjectURL(url);
};

/**
 * Exports a canvas element as a PNG download if available.
 */
export const downloadCanvasPng = (
  canvas: HTMLCanvasElement | null | undefined,
  filename: string
): boolean => {
  if (!canvas || typeof canvas.toDataURL !== 'function') return false;
  downloadDataUrl(canvas.toDataURL('image/png'), filename);
  return true;
};

/**
 * Reads a user-selected File as UTF-8 text.
 */
export const readFileAsText = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as text'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsText(file);
  });

/**
 * Triggers a download of formatted JSON data.
 */
export const downloadJSON = (data: unknown, filename = 'export.json'): void => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, filename);
};

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection by prefixing dangerous leading characters.
 */
const neutralizeCsvFormula = (value: string): string =>
  FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;

/**
 * Formats a CSV header cell, neutralizing formula prefixes and quoting when required.
 */
const formatCsvHeader = (key: string): string => {
  const safe = neutralizeCsvFormula(key);
  if (safe !== key || /[,"\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
};

/**
 * Triggers a download of a CSV file.
 */
export const downloadCSV = <T extends object>(data: T[], filename = 'export.csv'): void => {
  if (!data || data.length === 0) return;

  const headers = Object.keys(data[0]).map(formatCsvHeader).join(',');
  const rows = data.map((obj) =>
    Object.values(obj)
      .map((val) => {
        if (typeof val === 'string') {
          return `"${neutralizeCsvFormula(val).replace(/"/g, '""')}"`;
        }
        if (val === null || val === undefined) {
          return '';
        }
        return String(val);
      })
      .join(',')
  );

  const csvContent = [headers, ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
};
