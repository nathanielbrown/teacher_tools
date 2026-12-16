import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { downloadCSV, downloadJSON, downloadBlob, downloadDataUrl } from '../utils/export';

describe('export utilities', () => {
  const createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>(() => 'blob:mock-url');
  const revokeObjectURL = vi.fn<(url: string) => void>();
  let clickSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
  });

  it('downloads data URLs via a temporary anchor element', () => {
    downloadDataUrl('data:text/plain,hello', 'sample.txt');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a')).toBeNull();
  });

  it('creates and immediately revokes object URLs for Blobs and JSON', () => {
    downloadBlob(new Blob(['abc'], { type: 'text/plain' }), 'a.txt');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');

    downloadJSON({ ok: true }, 'backup.json');
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
  });

  it('escapes quotes in CSV strings and skips empty datasets', async () => {
    downloadCSV([], 'empty.csv');
    expect(createObjectURL).not.toHaveBeenCalled();

    let capturedBlob: Blob | null = null;
    createObjectURL.mockImplementation((blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob;
      return 'blob:csv';
    });

    downloadCSV([{ name: 'Alice "Ace"', score: 10 }], 'scores.csv');
    expect(capturedBlob).not.toBeNull();
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(capturedBlob!);
    });
    expect(text).toBe('name,score\n"Alice ""Ace""",10');
  });
});
