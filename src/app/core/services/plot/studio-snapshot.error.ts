import { StudioSnapshotErrorCode } from './studio-snapshot.constantes';

/** Error a rejected studio snapshot carries; `code` tells why. */
export class StudioSnapshotError extends Error {
  constructor(
    readonly code: StudioSnapshotErrorCode,
    message: string,
    options?: { cause?: unknown }
  ) {
    super(message, options);
    this.name = 'StudioSnapshotError';
  }
}
