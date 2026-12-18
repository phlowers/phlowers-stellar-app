import { displayedAppVersion } from './app-config.helpers';

describe('displayedAppVersion', () => {
  it('keeps a real version as is', () => {
    expect(displayedAppVersion('01.03.00')).toBe('01.03.00');
  });

  it('falls back to 0.0.00 when the build placeholder was not substituted', () => {
    expect(displayedAppVersion('{BUILD_VERSION}')).toBe('0.0.00');
  });
});
