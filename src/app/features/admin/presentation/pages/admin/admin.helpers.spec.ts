import { checkResultKey, refusalReasonKey, toMegabytes, versionStatus } from './admin.helpers';
import { VersionStatusInput } from './admin.interfaces';

describe('admin helpers', () => {
  it('formats bytes as megabytes with one decimal', () => {
    expect(toMegabytes(1536 * 1024)).toBe('1.5');
    expect(toMegabytes(0)).toBe('0.0');
    expect(toMegabytes(null)).toBeNull();
  });

  it('maps a refusal reason to its i18n key', () => {
    expect(refusalReasonKey('save-data')).toBe('admin.refusal.save-data');
    expect(refusalReasonKey('downlink-unknown')).toBe('common.network-speed-unknown-label');
    expect(refusalReasonKey('api-unavailable')).toBe('common.network-speed-unknown-label');
    expect(refusalReasonKey('downlink-below-threshold')).toBe('common.network-too-slow-label');
    expect(refusalReasonKey('storage-insufficient')).toBe('common.storage-insufficient-label');
  });

  it('maps a check outcome to its toast, leaving the ones the page shows without any', () => {
    expect(checkResultKey({ allowed: true, reason: null }, true)).toBe('shared.app-update-service.check-started');
    expect(checkResultKey({ allowed: true, reason: null }, false)).toBeNull();
    expect(checkResultKey({ allowed: false, reason: 'deferred-network' }, false)).toBeNull();
    expect(checkResultKey({ allowed: false, reason: 'storage-insufficient' }, false)).toBe(
      'shared.app-update-service.storage-insufficient-detail'
    );
  });

  describe('versionStatus', () => {
    const upToDate: VersionStatusInput = {
      appState: 'ready-offline',
      download: 'none',
      online: true,
      lastCheckSucceeded: true
    };

    it.each<[string, Partial<VersionStatusInput>, string | null]>([
      ['a check found nothing newer', {}, 'up-to-date'],
      ['no check has answered yet', { lastCheckSucceeded: null }, null],
      ['the server could not be reached', { lastCheckSucceeded: false }, 'unverifiable'],
      ['the browser is offline', { online: false }, 'unverifiable'],
      ['the download failed', { download: 'failed' }, 'unverifiable'],
      ['a newer version is downloading', { download: 'downloading' }, 'downloading'],
      ['the connection is lost while downloading', { download: 'downloading', online: false }, 'waiting-network'],
      ['the download waits for a better network', { download: 'waiting-network' }, 'waiting-network'],
      ['a newer version waits while offline', { download: 'waiting-network', online: false }, 'waiting-network'],
      ['a version is downloaded', { appState: 'update-waiting' }, 'ready-to-restart'],
      [
        'a version is downloaded while offline',
        { appState: 'update-waiting', online: false, lastCheckSucceeded: false },
        'ready-to-restart'
      ]
    ])('when %s', (_case, input, expected) => {
      expect(versionStatus({ ...upToDate, ...input })).toBe(expected);
    });
  });
});
