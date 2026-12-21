/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AdminComponent } from './admin';
import { AppUpdateService } from '@services/app-update/app-update.service';
import { AppUpdateState, UpdateDownloadStatus } from '@services/app-update/app-update.interfaces';
import { SwInstallRefusedMessage } from '@services/app-update/sw-messages.interfaces';
import { NotificationService } from '@services/notification/notification.service';
import { StudiesService } from '@services/studies/studies.service';
import { StorageService } from '@services/storage/storage.service';
import { ConfirmationService } from 'primeng/api';
import { BehaviorSubject, Subject } from 'rxjs';
import { DatePipe } from '@angular/common';
import { displayedAppVersion } from '@core/config/app-config.helpers';
import { AppConfigService } from '@core/config/app-config.service';
import { environment } from '@src/environments/environment';
import { VERSION_STATUS_TAGS } from './admin.constantes';
import { OnlineService } from '@services/online/online.service';
import { WINDOW } from '@core/tokens/window.token';
import { LoggerService } from '@services/logger/logger.service';
import { parseRfc9557 } from '@shared/helpers/date-time.helpers';

import { TranslocoTestingModule } from '@jsverse/transloco';
describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let appUpdateMock: {
    state: ReturnType<typeof signal<AppUpdateState>>;
    lastRefusal: ReturnType<typeof signal<SwInstallRefusedMessage | null>>;
    runningVersion: ReturnType<typeof signal<{ version: string; gitHash: string; buildDateUtc: string | null }>>;
    checkForUpdate: ReturnType<typeof vi.fn>;
    readDiagnostics: ReturnType<typeof vi.fn>;
    updateDownload: ReturnType<typeof signal<UpdateDownloadStatus>>;
    lastCheckSucceeded: ReturnType<typeof signal<boolean | null>>;
    lastSuccessfulCheck: ReturnType<typeof signal<string | null>>;
    checkDeferredByNetwork: ReturnType<typeof signal<boolean>>;
  };
  let notificationMock: {
    success: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
  let studiesServiceMock: vi.Mocked<StudiesService>;
  let storageServiceMock: vi.Mocked<StorageService>;
  let confirmationServiceMock: vi.Mocked<ConfirmationService>;
  let onlineServiceMock: vi.Mocked<OnlineService>;
  let locationAssignMock: ReturnType<typeof vi.fn>;
  let loggerMock: { error: ReturnType<typeof vi.fn>; warn: ReturnType<typeof vi.fn> };
  let windowMock: Partial<Window>;

  const MB = 1024 * 1024;
  const LAST_CHECK_FORMAT = "dd/MM/yyyy 'at' HH:mm";
  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    appUpdateMock = {
      state: signal<AppUpdateState>('ready-offline'),
      lastRefusal: signal<SwInstallRefusedMessage | null>(null),
      runningVersion: signal({ version: '1.0.0', gitHash: 'abc1234', buildDateUtc: '2024-01-01T00:00:00Z' }),
      checkForUpdate: vi.fn().mockResolvedValue({ allowed: true, reason: null }),
      readDiagnostics: vi
        .fn()
        .mockResolvedValue({ downlinkMbps: 8, thresholdMbps: 5, usageBytes: 10 * MB, quotaBytes: 100 * MB }),
      updateDownload: signal<UpdateDownloadStatus>('none'),
      lastCheckSucceeded: signal<boolean | null>(true),
      lastSuccessfulCheck: signal<string | null>(null),
      checkDeferredByNetwork: signal(false)
    };
    notificationMock = { success: vi.fn(), info: vi.fn(), error: vi.fn() };

    studiesServiceMock = {
      deleteAllStudies: vi.fn().mockResolvedValue(undefined)
    } as unknown as vi.Mocked<StudiesService>;

    storageServiceMock = {
      resetDatabase: vi.fn().mockResolvedValue(undefined)
    } as unknown as vi.Mocked<StorageService>;

    confirmationServiceMock = {
      confirm: vi.fn(),
      close: vi.fn(),
      onAccept: new Subject<void>(),
      onReject: new Subject<void>(),
      requireConfirmation$: {
        subscribe: vi.fn().mockReturnValue(new Subject<void>())
      }
    } as unknown as vi.Mocked<ConfirmationService>;

    onlineServiceMock = {
      online$: new BehaviorSubject<boolean>(true)
    } as unknown as vi.Mocked<OnlineService>;

    loggerMock = { error: vi.fn(), warn: vi.fn() };
    locationAssignMock = vi.fn();
    windowMock = { location: { assign: locationAssignMock } as unknown as Location };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { 'admin.last-check-format': LAST_CHECK_FORMAT } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        AdminComponent
      ],
      providers: [
        { provide: AppUpdateService, useValue: appUpdateMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: StudiesService, useValue: studiesServiceMock },
        { provide: StorageService, useValue: storageServiceMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: OnlineService, useValue: onlineServiceMock },
        { provide: WINDOW, useValue: windowMock },
        { provide: LoggerService, useValue: loggerMock },
        { provide: AppConfigService, useValue: { appVersion: signal('01.03.00') } }
      ]
    })
      .overrideComponent(AdminComponent, {
        set: {
          providers: [{ provide: ConfirmationService, useValue: confirmationServiceMock }, DatePipe]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Creation', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should not check for updates on creation', () => {
      expect(appUpdateMock.checkForUpdate).not.toHaveBeenCalled();
    });

    it('should have correct dependencies injected', () => {
      expect(component.appUpdateService).toBe(appUpdateMock);
      expect(component['notificationService']).toBe(notificationMock);
      expect(component['studyService']).toBe(studiesServiceMock);
      expect(component['storageService']).toBe(storageServiceMock);
      expect(component['confirmationService']).toBe(confirmationServiceMock);
    });
  });

  describe('deleteAllStudies', () => {
    it('should show confirmation dialog when called', () => {
      component.deleteAllStudies();

      expect(confirmationServiceMock.confirm).toHaveBeenCalledWith({
        message: expect.any(String),
        accept: expect.any(Function)
      });
    });

    it('should delete all studies when confirmed', async () => {
      component.deleteAllStudies();

      // Get the accept callback from the confirmation call
      const confirmCall = confirmationServiceMock.confirm.mock.calls[0][0];
      const acceptCallback = confirmCall.accept as () => Promise<boolean>;

      // Execute the accept callback
      await acceptCallback();

      expect(studiesServiceMock.deleteAllStudies).toHaveBeenCalled();
      expect(notificationMock.success).toHaveBeenCalledWith(
        'admin.delete-studies-detail',
        'admin.delete-studies-summary'
      );
    });

    it('should not delete studies when confirmation is cancelled', () => {
      component.deleteAllStudies();

      // Don't call the accept callback

      expect(studiesServiceMock.deleteAllStudies).not.toHaveBeenCalled();
      expect(notificationMock.success).not.toHaveBeenCalled();
    });
  });

  describe('resetDatabase', () => {
    it('should show confirmation dialog when called', () => {
      component.resetDatabase();

      expect(confirmationServiceMock.confirm).toHaveBeenCalledWith({
        message: expect.any(String),
        accept: expect.any(Function)
      });
    });

    it('should reset database when confirmed', async () => {
      component.resetDatabase();

      // Get the accept callback from the confirmation call
      const confirmCall = confirmationServiceMock.confirm.mock.calls[0][0];
      const acceptCallback = confirmCall.accept as () => Promise<boolean>;

      // Execute the accept callback
      await acceptCallback();

      expect(storageServiceMock.resetDatabase).toHaveBeenCalled();
      expect(notificationMock.success).toHaveBeenCalledWith(
        'admin.reset-database-detail',
        'admin.reset-database-summary'
      );
    });

    it('should not reset database when confirmation is cancelled', () => {
      component.resetDatabase();

      // Don't call the accept callback

      expect(storageServiceMock.resetDatabase).not.toHaveBeenCalled();
      expect(notificationMock.success).not.toHaveBeenCalled();
    });
  });

  describe('resetApp', () => {
    beforeEach(() => {
      vi.useFakeTimers();

      // Mock the caches API
      Object.defineProperty(globalThis, 'caches', {
        value: {
          keys: vi.fn().mockResolvedValue([]),
          delete: vi.fn().mockResolvedValue(undefined)
        },
        writable: true
      });

      // Mock navigator.serviceWorker
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          getRegistrations: vi.fn().mockResolvedValue([
            {
              unregister: vi.fn().mockResolvedValue(true)
            }
          ])
        },
        writable: true
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should show confirmation dialog when called', () => {
      component.resetApp();

      expect(confirmationServiceMock.confirm).toHaveBeenCalledWith({
        message: expect.any(String),
        accept: expect.any(Function)
      });
    });

    it('should delete the app caches (Workbox precache, runtime content, previous system) and reload when confirmed', async () => {
      // Setup caches.keys() to return a mix of app and other caches.
      const cacheNames = [
        'workbox-precache-v2-https://stellar.test/',
        'stellar-catalogs-v1',
        'stellar-documentation-content-v1',
        'app-assets',
        'app-assets-control',
        'app-assets-v-abc123',
        'app-assets-v-def456',
        'app-assets-candidate-xyz789',
        'other-cache-1',
        'other-cache-2'
      ];
      (globalThis.caches.keys as vi.Mock).mockResolvedValue(cacheNames);

      component.resetApp();

      // Get the accept callback from the confirmation call
      const confirmCall = confirmationServiceMock.confirm.mock.calls[0][0];
      const acceptCallback = confirmCall.accept as () => Promise<void>;

      // Execute the accept callback
      await acceptCallback();

      // Verify caches.keys() was called.
      expect(globalThis.caches.keys).toHaveBeenCalled();

      // Verify that only app-related caches are deleted.
      expect(globalThis.caches.delete).toHaveBeenCalledWith('workbox-precache-v2-https://stellar.test/');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('stellar-catalogs-v1');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('stellar-documentation-content-v1');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('app-assets');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('app-assets-control');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('app-assets-v-abc123');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('app-assets-v-def456');
      expect(globalThis.caches.delete).toHaveBeenCalledWith('app-assets-candidate-xyz789');

      // Verify that other caches are not deleted.
      expect(globalThis.caches.delete).not.toHaveBeenCalledWith('other-cache-1');
      expect(globalThis.caches.delete).not.toHaveBeenCalledWith('other-cache-2');

      // Verify success message and redirect.
      expect(notificationMock.success).toHaveBeenCalledWith('admin.reset-app-detail', 'admin.reset-app-summary');

      expect(vi.getTimerCount()).toBe(1);

      // Advance the timer and verify the redirect fires
      vi.advanceTimersByTime(2000);
      expect(locationAssignMock).toHaveBeenCalledWith('/');
    });

    it('should not delete any cache when confirmation is cancelled', () => {
      component.resetApp();

      // Don't call the accept callback

      expect(globalThis.caches.keys).not.toHaveBeenCalled();
      expect(globalThis.caches.delete).not.toHaveBeenCalled();
      expect(notificationMock.success).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('deletion feedback', () => {
    const accept = (): Promise<boolean> =>
      (confirmationServiceMock.confirm.mock.calls[0][0].accept as () => Promise<boolean>)();

    it.each([
      ['delete-studies-btn', () => component.deleteAllStudies(), () => studiesServiceMock.deleteAllStudies],
      ['reset-database-btn', () => component.resetDatabase(), () => storageServiceMock.resetDatabase]
    ])('reports success only once %s is done, with every action disabled meanwhile', async (testId, ask, action) => {
      let finish!: () => void;
      action().mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
      fixture.detectChanges();

      ask();
      const done = accept();
      fixture.detectChanges();

      expect(notificationMock.success).not.toHaveBeenCalled();
      expect(getByTestId(testId)!.classList).toContain('app-btn-loading');
      for (const id of ['delete-studies-btn', 'reset-database-btn', 'reset-app-btn']) {
        expect((getByTestId(id) as HTMLButtonElement).disabled).toBe(true);
      }

      finish();
      await done;
      fixture.detectChanges();

      expect(notificationMock.success).toHaveBeenCalledTimes(1);
      expect((getByTestId(testId) as HTMLButtonElement).disabled).toBe(false);
    });

    it.each([
      ['the studies', () => component.deleteAllStudies(), () => studiesServiceMock.deleteAllStudies],
      ['the database', () => component.resetDatabase(), () => storageServiceMock.resetDatabase]
    ])('reports an error, and no success, when deleting %s fails', async (_case, ask, action) => {
      action().mockRejectedValue(new Error('boom'));

      ask();
      await accept();

      expect(notificationMock.success).not.toHaveBeenCalled();
      expect(notificationMock.error).toHaveBeenCalledWith('shared.global-error-handler.unexpected-error');
      expect(loggerMock.error).toHaveBeenCalledWith(expect.any(String), expect.any(Error));
      expect(component.runningAction()).toBeNull();
    });

    it('does not reload the app when its reset fails', async () => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { getRegistrations: vi.fn().mockRejectedValue(new Error('denied')) },
        writable: true
      });
      vi.useFakeTimers();

      component.resetApp();
      await accept();

      expect(notificationMock.error).toHaveBeenCalledWith('shared.global-error-handler.unexpected-error');
      expect(vi.getTimerCount()).toBe(0);
      vi.useRealTimers();
    });
  });

  describe('version header', () => {
    const status = (): string => getByTestId('version-status')!.textContent!.trim();

    it('shows the application name with the configured version in the header', () => {
      fixture.detectChanges();

      expect(getByTestId('app-name-version')?.textContent?.trim()).toBe(`${environment.appName} v.01.03.00`);
    });

    it('shows the Stellar version in the table, not the configured version of the built application', () => {
      fixture.detectChanges();

      expect(getByTestId('admin-version')?.textContent?.trim()).toBe(displayedAppVersion(environment.version));
      expect(getByTestId('admin-version')?.textContent?.trim()).not.toBe('01.03.00');
    });

    it.each<[keyof typeof VERSION_STATUS_TAGS, () => void]>([
      ['up-to-date', () => undefined],
      ['downloading', () => appUpdateMock.updateDownload.set('downloading')],
      ['waiting-network', () => appUpdateMock.updateDownload.set('waiting-network')],
      ['ready-to-restart', () => appUpdateMock.state.set('update-waiting')],
      ['unverifiable', () => appUpdateMock.lastCheckSucceeded.set(false)]
    ])('shows the %s tag', (key, arrange) => {
      arrange();
      fixture.detectChanges();

      expect(status()).toContain(VERSION_STATUS_TAGS[key].labelKey);
      expect(getByTestId('version-status')!.querySelector('app-icon')?.textContent?.trim()).toBe(
        VERSION_STATUS_TAGS[key].icon
      );
    });

    it('shows no tag before the first check has answered', () => {
      appUpdateMock.lastCheckSucceeded.set(null);
      fixture.detectChanges();

      expect(status()).toBe('');
    });

    it('shows the date of the last successful check, which describes the check button, once there is one', () => {
      fixture.detectChanges();
      const button = getByTestId('check-app-version-btn')!;
      expect(getByTestId('last-check')).toBeNull();
      expect(button.getAttribute('aria-describedby')).toBeNull();

      const raw = '2026-11-27T18:03:00.000+01:00[Europe/Paris]';
      appUpdateMock.lastSuccessfulCheck.set(raw);
      fixture.detectChanges();

      const expected = new DatePipe('en-US').transform(parseRfc9557(raw), LAST_CHECK_FORMAT)!;
      expect(getByTestId('last-check')?.textContent).toContain(expected);
      expect(button.getAttribute('aria-describedby')).toBe(getByTestId('last-check')!.id);
    });

    it('disables the check button and explains why after a click on a slow network', async () => {
      appUpdateMock.checkForUpdate.mockImplementation(async () => {
        appUpdateMock.checkDeferredByNetwork.set(true);
        return { allowed: false, reason: 'deferred-network' };
      });
      appUpdateMock.lastSuccessfulCheck.set('2026-11-27T18:03:00.000+01:00[Europe/Paris]');
      fixture.detectChanges();

      await component.checkForUpdates();
      fixture.detectChanges();

      const button = getByTestId('check-app-version-btn') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      const [refusalId, lastCheckId] = button.getAttribute('aria-describedby')!.split(' ');
      expect(fixture.nativeElement.querySelector(`#${refusalId}`)?.textContent).toContain(
        'shared.app-update-service.update-deferred-network'
      );
      expect(lastCheckId).toBe(getByTestId('last-check')!.id);
      expect(notificationMock.info).not.toHaveBeenCalled();

      appUpdateMock.checkDeferredByNetwork.set(false);
      fixture.detectChanges();

      expect(button.disabled).toBe(false);
      expect(button.getAttribute('aria-describedby')).toBe(lastCheckId);
    });

    it('does not disable the button again for an automatic refusal that follows an allowed check', async () => {
      appUpdateMock.checkForUpdate.mockImplementation(async () => {
        appUpdateMock.checkDeferredByNetwork.set(true);
        return { allowed: false, reason: 'deferred-network' };
      });
      fixture.detectChanges();
      await component.checkForUpdates();
      fixture.detectChanges();
      const button = getByTestId('check-app-version-btn') as HTMLButtonElement;
      expect(button.disabled).toBe(true);

      // Automatic check allowed: the refusal of the click is over.
      appUpdateMock.checkDeferredByNetwork.set(false);
      fixture.detectChanges();
      expect(button.disabled).toBe(false);

      // Automatic check refused again, without any new click.
      appUpdateMock.checkDeferredByNetwork.set(true);
      fixture.detectChanges();

      expect(button.disabled).toBe(false);
      expect(button.getAttribute('aria-describedby')).toBeNull();
      expect(fixture.nativeElement.querySelector('#check-update-slow-network')).toBeNull();
    });

    it('leaves the button enabled when only an automatic check met a slow network', () => {
      appUpdateMock.checkDeferredByNetwork.set(true);
      fixture.detectChanges();

      expect((getByTestId('check-app-version-btn') as HTMLButtonElement).disabled).toBe(false);
    });

    it('shows no "check started" toast when the server could not be reached', async () => {
      appUpdateMock.lastCheckSucceeded.set(false);

      await component.checkForUpdates();

      expect(notificationMock.info).not.toHaveBeenCalled();
    });

    it('keeps the administrator settings closed when the page opens', () => {
      fixture.detectChanges();

      expect(getByTestId('admin-settings')!.hasAttribute('open')).toBe(false);
    });

    it('animates the opening and closing of the administrator settings', () => {
      fixture.detectChanges();

      expect(getByTestId('admin-settings')!.classList).toContain('collapsible-details');
    });

    it.each([
      ['[data-testid="delete-studies-btn"]', 'admin.delete-studies-description'],
      ['[data-testid="reset-database-btn"]', 'admin.reset-database-description'],
      ['[data-testid="reset-app-btn"]', 'admin.reset-app-description'],
      ['#activateDebugLogs', 'admin.python-logs-description']
    ])('describes %s with the text next to it', async (selector, textKey) => {
      fixture.detectChanges();
      await fixture.whenStable();

      const id = fixture.nativeElement.querySelector(selector).getAttribute('aria-describedby');

      expect(fixture.nativeElement.querySelector(`#${id}`)?.textContent?.trim()).toBe(textKey);
    });
  });

  describe('application version card', () => {
    it('never renders an apply/force update button', async () => {
      appUpdateMock.state.set('update-waiting');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(getByTestId('force-update-btn')).toBeNull();
      expect(getByTestId('admin-pending-version')?.textContent).toContain(
        'shared.app-update-service.update-waiting-summary'
      );
    });

    it('shows the running version, the offline status and no pending version', async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('abc1234');
      expect(getByTestId('admin-offline-status')?.textContent).toContain('common.ready');
      expect(getByTestId('admin-pending-version')?.textContent).toContain('admin.no-pending-version');
      expect(getByTestId('admin-last-refusal')).toBeNull();
    });

    it('shows the measured downlink against the threshold, and the storage usage and quota', async () => {
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.diagnostics()).toEqual({
        downlinkMbps: 8,
        thresholdMbps: 5,
        usageBytes: 10 * MB,
        quotaBytes: 100 * MB
      });
      expect(component.downlinkText()).toBe('admin.downlink-value');
      expect(component.storageText()).toBe('admin.storage-value');
    });

    it('reports unavailable measurements', async () => {
      appUpdateMock.readDiagnostics.mockResolvedValue({
        downlinkMbps: null,
        thresholdMbps: 5,
        usageBytes: null,
        quotaBytes: null
      });
      const newFixture = TestBed.createComponent(AdminComponent);
      newFixture.detectChanges();
      await newFixture.whenStable();

      expect(newFixture.componentInstance.downlinkText()).toBe('admin.not-available');
      expect(newFixture.componentInstance.storageText()).toBe('admin.not-available');
    });

    it('shows why the last update was postponed', async () => {
      appUpdateMock.lastRefusal.set({
        type: 'SW_INSTALL_REFUSED',
        reason: 'downlink-below-threshold',
        downlinkMbps: 1,
        requiredBytes: null,
        freeBytes: null
      });
      fixture.detectChanges();
      await fixture.whenStable();

      expect(getByTestId('admin-last-refusal')?.textContent).toContain('common.network-too-slow-label');
    });

    it('the check button asks the service for an update check and reports the outcome', async () => {
      fixture.detectChanges();
      await fixture.whenStable();

      getByTestId('check-app-version-btn')!.click();
      await fixture.whenStable();

      expect(appUpdateMock.checkForUpdate).toHaveBeenCalledTimes(1);
      expect(notificationMock.info).toHaveBeenCalledWith('shared.app-update-service.check-started');
      expect(appUpdateMock.readDiagnostics).toHaveBeenCalledTimes(2);
      expect(component.checking()).toBe(false);
    });

    it('reports a check deferred by the storage rule', async () => {
      appUpdateMock.checkForUpdate.mockResolvedValue({ allowed: false, reason: 'storage-insufficient' });

      await component.checkForUpdates();

      expect(notificationMock.info).toHaveBeenCalledWith('shared.app-update-service.storage-insufficient-detail');
    });
  });

  describe('formatBuildDate', () => {
    it('should return null when the value is missing', () => {
      expect(component.formatBuildDate(undefined)).toBeNull();
    });

    it('should format a valid ISO date string', () => {
      expect(component.formatBuildDate('2024-01-01T10:30:00Z')).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    });

    it('should return the raw value when it cannot be parsed as a date (e.g. an unsubstituted {BUILD_TIME} placeholder)', () => {
      expect(component.formatBuildDate('{BUILD_TIME}')).toBe('{BUILD_TIME}');
    });
  });
});
