import { StationImportService } from './station-import.service';

describe('StationImportService', () => {
  let service: StationImportService;

  beforeEach(() => {
    service = new StationImportService();
  });

  it('should report nothing supplied before any import', () => {
    expect(service.consumeCoordinatesSupplied('a')).toBe(false);
  });

  it('should report the coordinates supplied for the marked measure only once', () => {
    service.markCoordinatesSupplied('a');

    expect(service.consumeCoordinatesSupplied('a')).toBe(true);
    expect(service.consumeCoordinatesSupplied('a')).toBe(false);
  });

  it('should drop the record when it is read for another measure', () => {
    service.markCoordinatesSupplied('a');

    expect(service.consumeCoordinatesSupplied('b')).toBe(false);
    expect(service.consumeCoordinatesSupplied('a')).toBe(false);
  });
});
