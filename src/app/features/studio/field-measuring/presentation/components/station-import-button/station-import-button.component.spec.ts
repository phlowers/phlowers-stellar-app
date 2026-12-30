import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef, signal } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { createTestMeasureData } from '@features/studio/field-measuring/presentation/helpers';
import { buildStationFileMock } from '@features/studio/field-measuring/presentation/mock-data';
import { StationImportButtonComponent } from './station-import-button.component';

const ERROR_MESSAGE = 'Measurement file to import is not compliant.';

const VALID_FILE = JSON.stringify(
  buildStationFileMock({
    site_and_orientation: { latitude_deg: 45.5, longitude_deg: 2.25, azimuth_deg: 90 },
    climate_data: { ambient_temperature_degC: 12.5 },
    pep: { horizontal_length_left_to_right_m: 321 }
  })
);

describe('StationImportButtonComponent', () => {
  let fixture: ComponentFixture<StationImportButtonComponent>;
  let componentRef: ComponentRef<StationImportButtonComponent>;
  let component: StationImportButtonComponent;
  const logger = { error: vi.fn() };
  const notification = { error: vi.fn() };

  const getButton = () =>
    fixture.nativeElement.querySelector('[data-testid="station-import-btn"]') as HTMLButtonElement;
  const getInput = () =>
    fixture.nativeElement.querySelector('[data-testid="station-import-input"]') as HTMLInputElement;

  /** Selects a file in the hidden input and waits for the asynchronous import to settle. */
  const selectFile = async (file: Pick<File, 'text'> | null) => {
    Object.defineProperty(getInput(), 'files', { value: file ? [file] : [], configurable: true });
    getInput().dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  const selectContent = (content: string) => selectFile({ text: () => Promise.resolve(content) });

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'field-measuring.shared.import-station-data': "Import the station's data",
              'field-measuring.notifications.station-import-error': ERROR_MESSAGE
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        StationImportButtonComponent
      ],
      providers: [
        { provide: PlotSpanService, useValue: { section: signal({ supports: [{ number: 'S1' }, { number: 'S2' }] }) } },
        { provide: LoggerService, useValue: logger },
        { provide: NotificationService, useValue: notification }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(StationImportButtonComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    componentRef.setInput('measureData', createTestMeasureData({ latitude: 1, longitude: 2, azimuth: 3 }));
    fixture.detectChanges();
  });

  it('should render an enabled button labelled with the translated text', () => {
    expect(getButton().disabled).toBe(false);
    expect(getButton().textContent?.trim()).toBe("Import the station's data");
  });

  it('should open the file picker without changing the measure when the button is clicked', () => {
    const before = component.measureData();
    const pickerSpy = vi.spyOn(getInput(), 'click');

    getButton().click();

    expect(pickerSpy).toHaveBeenCalledOnce();
    expect(component.measureData()).toBe(before);
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('should reset the input value on click so that the same file can be selected again', () => {
    Object.defineProperty(getInput(), 'value', { value: 'C:\\fakepath\\file.json', writable: true });

    getInput().dispatchEvent(new Event('click'));

    expect(getInput().value).toBe('');
  });

  it('should inject the mapped fields into the measure when the file is compliant', async () => {
    await selectContent(VALID_FILE);

    expect(component.measureData()).toMatchObject({
      latitude: 45.5,
      longitude: 2.25,
      azimuth: 90,
      ambientTemperature: 12.5,
      lengthBetweenSightGD: 321
    });
    expect(notification.error).not.toHaveBeenCalled();
  });

  it.each([
    ['not a JSON', '{not json'],
    ['a latitude out of range', JSON.stringify(buildStationFileMock({ site_and_orientation: { latitude_deg: 123 } }))],
    [
      'an ambient temperature out of the form range',
      JSON.stringify(buildStationFileMock({ climate_data: { ambient_temperature_degC: 150 } }))
    ],
    ['no known section', JSON.stringify({ unrelated: {} })],
    ['a single empty section', JSON.stringify({ pep: {} })]
  ])('should show the translated error and keep the measure untouched for %s', async (_label, content) => {
    const before = component.measureData();

    await selectContent(content);

    expect(notification.error).toHaveBeenCalledExactlyOnceWith(ERROR_MESSAGE);
    expect(logger.error).toHaveBeenCalledOnce();
    expect(component.measureData()).toBe(before);
  });

  it('should show the error and keep the measure untouched when the file cannot be read', async () => {
    const before = component.measureData();
    const readError = new Error('read failure');

    await selectFile({ text: () => Promise.reject(readError) });

    expect(notification.error).toHaveBeenCalledExactlyOnceWith(ERROR_MESSAGE);
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), readError);
    expect(component.measureData()).toBe(before);
  });

  it('should ignore a change event without any file', async () => {
    const before = component.measureData();

    await selectFile(null);

    expect(notification.error).not.toHaveBeenCalled();
    expect(component.measureData()).toBe(before);
  });
});
