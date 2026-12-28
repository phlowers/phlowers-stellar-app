/** Version to display: `0.0.00` when the build version placeholder was not substituted. */
export function displayedAppVersion(version: string): string {
  return version.includes('VERSION') ? '0.0.00' : version;
}
