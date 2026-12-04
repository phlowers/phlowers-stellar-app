/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { Toast } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import type { Mock } from 'vitest';
import { BOTTOM_RIGHT_TOAST_KEY } from '@services/notification/notification.constantes';
import { AppComponent } from './app.component';
import { NotificationService } from '@services/notification/notification.service';
import { OnlineService } from '@services/online/online.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { StorageService } from '@services/storage/storage.service';
import { BehaviorSubject } from 'rxjs';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { AuthService } from '@services/auth/auth.service';
import { LoggerService } from '@services/logger/logger.service';
import { User } from '@shared/domain';
import { CatalogUpdateService } from '@shared/catalog/services/catalog-update.service';
import type { CatalogImportProgress } from '@shared/catalog/services/catalog-update.interfaces';
import { TranslocoTestingModule } from '@jsverse/transloco';

class Worker {
  url: string;
  onmessage: (msg: string) => void;
  constructor(stringUrl: string) {
    this.url = stringUrl;
    this.onmessage = () => {
      // Mock worker message handler - no-op for tests
    };
  }

  postMessage(msg: string) {
    this.onmessage(msg);
  }
}

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: ComponentFixture<AppComponent>;
  let mockNotificationService: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let mockStorageService: StorageService;
  let mockWorkerService: WorkerPythonService;
  let mockCatalogUpdateService: { updateCatalogsIfNeeded: ReturnType<typeof vi.fn> } & Pick<
    CatalogUpdateService,
    'fetchingManifest' | 'importProgress'
  >;

  const mockDb = {
    users: {
      toArray: vi.fn(),
      get: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
      clear: vi.fn(),
      add: vi.fn()
    },
    metadata: {
      get: vi.fn().mockResolvedValue(null),
      put: vi.fn().mockResolvedValue(undefined)
    }
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    // @ts-expect-error worker
    globalThis.Worker = Worker;

    mockNotificationService = {
      success: vi.fn(),
      error: vi.fn()
    };

    mockDb.users.toArray = vi.fn().mockResolvedValue([]);
    mockDb.users.add = vi.fn();
    mockDb.users.clear = vi.fn();

    mockStorageService = {
      setPersistentStorage: vi.fn().mockResolvedValue(undefined),
      createDatabase: vi.fn().mockResolvedValue(undefined),
      ready$: new BehaviorSubject<boolean>(false),
      db: mockDb
    } as unknown as StorageService;

    mockWorkerService = {
      setup: vi.fn()
    } as unknown as WorkerPythonService;

    await TestBed.configureTestingModule({
      imports: [
        AppComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: {
            availableLangs: ['en'],
            defaultLang: 'en'
          },
          preloadLangs: true
        })
      ],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();
    TestBed.overrideProvider(WorkerPythonService, { useValue: mockWorkerService });
    TestBed.overrideProvider(StorageService, { useValue: mockStorageService });
    TestBed.overrideProvider(NotificationService, { useValue: mockNotificationService });
    TestBed.overrideProvider(AuthService, { useValue: { currentUser: signal<User | null>(null) } });
    mockCatalogUpdateService = {
      updateCatalogsIfNeeded: vi.fn().mockResolvedValue(undefined),
      fetchingManifest: signal(false),
      importProgress: signal(null)
    };
    TestBed.overrideProvider(CatalogUpdateService, { useValue: mockCatalogUpdateService });
    TestBed.overrideComponent(AppComponent, { set: { template: '' } });
    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
  });

  it('should create the app', () => {
    expect(component).toBeTruthy();
  });

  it('should have the correct title', () => {
    expect(component.title).toEqual('phlowers-stellar-app');
  });

  describe('ngOnInit — deferred startup work', () => {
    it('should call workerService.setup() once the browser is idle', async () => {
      component.ngOnInit();
      // Heavy startup work (Pyodide worker) is deferred via
      // requestIdleCallback (falls back to setTimeout(0) under jsdom) so it
      // never competes with the critical rendering path — flush it here.
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockWorkerService.setup).toHaveBeenCalledTimes(1);
    });
  });
});

describe('AppComponent - HTML rendering', () => {
  let fixture: ComponentFixture<AppComponent>;
  let mockNotification: { success: Mock; error: Mock; info: Mock; warning: Mock; release: Mock };
  let importProgress: ReturnType<typeof signal<CatalogImportProgress | null>>;
  let fetchingManifest: ReturnType<typeof signal<boolean>>;

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    // @ts-expect-error worker
    globalThis.Worker = Worker;

    await TestBed.configureTestingModule({
      imports: [
        AppComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        })
      ],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();
    TestBed.overrideProvider(WorkerPythonService, {
      useValue: { setup: vi.fn() }
    });
    TestBed.overrideProvider(StorageService, {
      useValue: {
        setPersistentStorage: vi.fn().mockResolvedValue(undefined),
        createDatabase: vi.fn().mockResolvedValue(undefined),
        ready$: new BehaviorSubject<boolean>(true),
        db: {
          users: {
            toArray: vi.fn().mockResolvedValue([]),
            get: vi.fn().mockResolvedValue(undefined),
            put: vi.fn(),
            clear: vi.fn()
          },
          metadata: { get: vi.fn().mockResolvedValue(null), put: vi.fn().mockResolvedValue(undefined) }
        }
      }
    });
    TestBed.overrideProvider(OnlineService, {
      useValue: { online$: new BehaviorSubject<boolean>(true) }
    });
    mockNotification = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), release: vi.fn() };
    TestBed.overrideProvider(NotificationService, { useValue: mockNotification });
    TestBed.overrideProvider(MessageService, { useValue: new MessageService() });
    TestBed.overrideProvider(AuthService, { useValue: { currentUser: signal<User | null>(null) } });
    importProgress = signal<CatalogImportProgress | null>(null);
    fetchingManifest = signal(false);
    TestBed.overrideProvider(CatalogUpdateService, {
      useValue: { updateCatalogsIfNeeded: vi.fn().mockResolvedValue(undefined), importProgress, fetchingManifest }
    });

    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  it('should show the catalog import progress only while catalogs are being imported', () => {
    expect(getByTestId('catalog-import-progress')).toBeNull();

    importProgress.set({ receivedBytes: 1000, totalBytes: 4000 });
    fixture.detectChanges();
    expect(getByTestId('catalog-import-progress')).toBeTruthy();

    importProgress.set(null);
    fixture.detectChanges();
    expect(getByTestId('catalog-import-progress')).toBeNull();
  });

  it('should show the startup screen, without figures, while the catalog manifest is fetched', () => {
    fetchingManifest.set(true);
    fixture.detectChanges();
    expect(getByTestId('catalog-import-progress')).toBeTruthy();
    expect(getByTestId('catalog-import-progress-detail')).toBeNull();

    fetchingManifest.set(false);
    fixture.detectChanges();
    expect(getByTestId('catalog-import-progress')).toBeNull();
  });

  describe('routed page under the catalog loader', () => {
    // Stands for a field of the routed page, e.g. the login email: the outlet renders nothing here.
    const addRoutedField = (): HTMLInputElement => {
      const field = document.createElement('input');
      getByTestId('routed-content')!.appendChild(field);
      return field;
    };

    it('should make the routed page inert while the catalog loader is shown', () => {
      const routedContent = getByTestId('routed-content')!;
      expect(routedContent.inert).toBe(false);

      fetchingManifest.set(true);
      fixture.detectChanges();
      expect(routedContent.inert).toBe(true);

      fetchingManifest.set(false);
      importProgress.set({ receivedBytes: 1000, totalBytes: 4000 });
      fixture.detectChanges();
      expect(routedContent.inert).toBe(true);

      importProgress.set(null);
      fixture.detectChanges();
      expect(routedContent.inert).toBe(false);
    });

    it('should give the focus back to the routed page once the catalog loader is gone', () => {
      const field = addRoutedField();
      field.focus();

      fetchingManifest.set(true);
      fixture.detectChanges();
      // What the browser does to the focus of an inert page (jsdom does not implement inert).
      field.blur();
      expect(document.activeElement).toBe(document.body);

      fetchingManifest.set(false);
      fixture.detectChanges();
      expect(document.activeElement).toBe(field);
    });

    it('should leave the focus where the user moved it while the catalog loader was shown', () => {
      const field = addRoutedField();
      field.focus();
      fetchingManifest.set(true);
      fixture.detectChanges();
      field.blur();
      // Stands for a toast button, outside the inert page.
      const toastButton = document.createElement('button');
      fixture.nativeElement.appendChild(toastButton);
      toastButton.focus();

      fetchingManifest.set(false);
      fixture.detectChanges();
      expect(document.activeElement).toBe(toastButton);
    });
  });

  it('should render app-toast', () => {
    const el = getByTestId('app-toast');
    expect(el).toBeTruthy();
  });

  it('should render a single bottom-right toast for info, warning and warning lists', () => {
    const toasts = fixture.debugElement.queryAll(By.directive(Toast));

    expect(getByTestId('app-toast-secondary')).toBeTruthy();
    expect(toasts.map((t) => (t.componentInstance as Toast).position)).toEqual(['top-center', 'bottom-right']);
    expect((toasts[1].componentInstance as Toast).key).toBe(BOTTOM_RIGHT_TOAST_KEY);
  });

  it('should release the closed bottom-right toast so it can be displayed again', () => {
    const message = { key: BOTTOM_RIGHT_TOAST_KEY, severity: 'warn', summary: 'S', detail: 'D' };
    const toast = fixture.debugElement.query(By.css('[data-testid="app-toast-secondary"]'));

    toast.triggerEventHandler('onClose', { message });

    expect(mockNotification.release).toHaveBeenCalledWith(message);
  });

  it('should render a warning list as a bulleted list and an info toast with its detail', async () => {
    const messageService = TestBed.inject(MessageService);
    messageService.add({
      key: BOTTOM_RIGHT_TOAST_KEY,
      severity: 'warn',
      summary: 'List',
      data: { warnings: ['first', 'second'] },
      life: 60000
    });
    messageService.add({
      key: BOTTOM_RIGHT_TOAST_KEY,
      severity: 'info',
      summary: 'Note',
      detail: 'Plain detail',
      life: 60000
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(Array.from(root.querySelectorAll('.p-toast-detail li')).map((li) => li.textContent?.trim())).toEqual([
      'first',
      'second'
    ]);
    expect(root.textContent).toContain('Plain detail');
  });

  it.each([['update-dialog'], ['update-now-btn'], ['update-later-btn']])(
    'should never render the former update modal element %s',
    (testId: string) => {
      expect(getByTestId(testId)).toBeNull();
      expect(fixture.nativeElement.querySelector('p-dialog, p-progressbar')).toBeNull();
    }
  );

  describe('HTML rendering - login dialog removed', () => {
    it.each([['user-login-dialog'], ['email-input'], ['user-save-btn']])('should NOT render %s', (testId: string) => {
      const el = getByTestId(testId);
      expect(el).toBeNull();
    });
  });
});

describe('AppComponent - catalog updates after authentication', () => {
  let fixture: ComponentFixture<AppComponent>;
  let currentUser: ReturnType<typeof signal<User | null>>;
  let mockCatalogUpdateService: { updateCatalogsIfNeeded: ReturnType<typeof vi.fn> } & Pick<
    CatalogUpdateService,
    'fetchingManifest' | 'importProgress'
  >;
  let loggerError: ReturnType<typeof vi.fn>;

  const setup = async () => {
    currentUser = signal<User | null>(null);
    loggerError = vi.fn();

    // @ts-expect-error worker
    globalThis.Worker = Worker;

    await TestBed.configureTestingModule({
      imports: [
        AppComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        })
      ],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    TestBed.overrideProvider(WorkerPythonService, { useValue: { setup: vi.fn() } });
    TestBed.overrideProvider(StorageService, {
      useValue: {
        setPersistentStorage: vi.fn().mockResolvedValue(undefined),
        createDatabase: vi.fn().mockResolvedValue(undefined),
        ready$: new BehaviorSubject<boolean>(true),
        db: {
          users: {
            toArray: vi.fn().mockResolvedValue([]),
            get: vi.fn().mockResolvedValue(undefined),
            put: vi.fn(),
            clear: vi.fn()
          },
          metadata: { get: vi.fn().mockResolvedValue(null), put: vi.fn().mockResolvedValue(undefined) }
        }
      }
    });
    TestBed.overrideProvider(NotificationService, {
      useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }
    });
    TestBed.overrideProvider(AuthService, { useValue: { currentUser } });
    TestBed.overrideProvider(LoggerService, { useValue: { error: loggerError, warn: vi.fn(), info: vi.fn() } });
    mockCatalogUpdateService = {
      updateCatalogsIfNeeded: vi.fn().mockResolvedValue(undefined),
      fetchingManifest: signal(false),
      importProgress: signal(null)
    };
    TestBed.overrideProvider(CatalogUpdateService, { useValue: mockCatalogUpdateService });
    TestBed.overrideComponent(AppComponent, { set: { template: '' } });

    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await setup();
  });

  it('should never trigger catalog updates while the user is not authenticated', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockCatalogUpdateService.updateCatalogsIfNeeded).not.toHaveBeenCalled();
  });

  it('should trigger catalog updates exactly once when the user becomes authenticated', async () => {
    currentUser.set({ email: 'user@example.com' } as User);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockCatalogUpdateService.updateCatalogsIfNeeded).toHaveBeenCalledTimes(1);
  });

  it('should log a failed catalog update and retry on the next authentication change', async () => {
    mockCatalogUpdateService.updateCatalogsIfNeeded.mockRejectedValueOnce(new Error('offline'));
    currentUser.set({ email: 'user@example.com' } as User);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(loggerError).toHaveBeenCalledWith('Catalog update failed', expect.any(Error));

    currentUser.set({ email: 'other@example.com' } as User);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockCatalogUpdateService.updateCatalogsIfNeeded).toHaveBeenCalledTimes(2);
  });
});
