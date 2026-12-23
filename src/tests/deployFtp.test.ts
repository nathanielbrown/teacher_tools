import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'fs/promises';
import os from 'os';
import path from 'path';
import { uploadDirWithOverwrite } from '../../deploy-ftp.js';

const createMockClient = () => {
  const calls: string[] = [];
  return {
    calls,
    remove: vi.fn(async (remotePath: string, ignoreErrorCodes?: boolean) => {
      calls.push(`remove:${remotePath}:${String(Boolean(ignoreErrorCodes))}`);
      return { code: 250, message: 'Deleted' };
    }),
    uploadFrom: vi.fn(async (_localPath: string, remotePath: string) => {
      calls.push(`uploadFrom:${remotePath}`);
      return { code: 226, message: 'Complete' };
    }),
    ensureDir: vi.fn(async (dirName: string) => {
      calls.push(`ensureDir:${dirName}`);
    }),
    removeDir: vi.fn(async (dirName: string) => {
      calls.push(`removeDir:${dirName}`);
    }),
    cdup: vi.fn(async () => {
      calls.push('cdup');
      return { code: 250, message: 'OK' };
    }),
  };
};

describe('uploadDirWithOverwrite', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'deploy-ftp-test-'));
    await mkdir(path.join(tempDir, 'assets'));
    await writeFile(path.join(tempDir, 'index.html'), '<html></html>');
    await writeFile(path.join(tempDir, 'assets', 'app.js'), 'console.log(1);');
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('removes existing remote files before uploading by default across root and subdirectories', async () => {
    const client = createMockClient();

    await uploadDirWithOverwrite(client, tempDir);

    const indexRemoveIdx = client.calls.indexOf('remove:index.html:true');
    const indexUploadIdx = client.calls.indexOf('uploadFrom:index.html');
    expect(indexRemoveIdx).toBeGreaterThanOrEqual(0);
    expect(indexUploadIdx).toBe(indexRemoveIdx + 1);

    const ensureAssetsIdx = client.calls.indexOf('ensureDir:assets');
    const assetRemoveIdx = client.calls.indexOf('remove:app.js:true');
    const assetUploadIdx = client.calls.indexOf('uploadFrom:app.js');
    const cdupIdx = client.calls.indexOf('cdup');
    expect(ensureAssetsIdx).toBeGreaterThanOrEqual(0);
    expect(assetRemoveIdx).toBeGreaterThan(ensureAssetsIdx);
    expect(assetUploadIdx).toBe(assetRemoveIdx + 1);
    expect(cdupIdx).toBeGreaterThan(assetUploadIdx);
  });

  it('skips removing remote files when removeExisting is false', async () => {
    const client = createMockClient();

    await uploadDirWithOverwrite(client, tempDir, { removeExisting: false });

    expect(client.remove).not.toHaveBeenCalled();
    expect(client.uploadFrom).toHaveBeenCalledTimes(2);
    expect(client.ensureDir).toHaveBeenCalledWith('assets');
    expect(client.cdup).toHaveBeenCalledTimes(1);
  });

  it('recovers when a remote file collides with a local directory', async () => {
    const client = createMockClient();
    const ftp550Error = Object.assign(new Error('Not a directory'), { code: 550 });
    client.ensureDir
      .mockImplementationOnce(async (dirName: string) => {
        client.calls.push(`ensureDir:${dirName}:fail`);
        throw ftp550Error;
      });

    await uploadDirWithOverwrite(client, tempDir);

    const failIdx = client.calls.indexOf('ensureDir:assets:fail');
    const removeIdx = client.calls.indexOf('remove:assets:true');
    const retryIdx = client.calls.indexOf('ensureDir:assets');
    expect(failIdx).toBeGreaterThanOrEqual(0);
    expect(removeIdx).toBe(failIdx + 1);
    expect(retryIdx).toBe(removeIdx + 1);
    expect(client.uploadFrom).toHaveBeenCalledTimes(2);
  });

  it('recovers when a remote directory collides with a local file', async () => {
    const client = createMockClient();
    const ftp550Error = Object.assign(new Error('Is a directory'), { code: 550 });
    let failedOnce = false;
    client.uploadFrom.mockImplementation(async (_localPath: string, remotePath: string) => {
      if (remotePath === 'index.html' && !failedOnce) {
        failedOnce = true;
        client.calls.push(`uploadFrom:${remotePath}:fail`);
        throw ftp550Error;
      }
      client.calls.push(`uploadFrom:${remotePath}`);
      return { code: 226, message: 'Complete' };
    });

    await uploadDirWithOverwrite(client, tempDir);

    const failIdx = client.calls.indexOf('uploadFrom:index.html:fail');
    const removeDirIdx = client.calls.indexOf('removeDir:index.html');
    const retryIdx = client.calls.indexOf('uploadFrom:index.html');
    expect(failIdx).toBeGreaterThanOrEqual(0);
    expect(removeDirIdx).toBe(failIdx + 1);
    expect(retryIdx).toBe(removeDirIdx + 1);
  });
});
