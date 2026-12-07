import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Dialog } from 'primeng/dialog';
import { of } from 'rxjs';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { ToolsComponent } from './tools.component';
import { TOOLS } from './tools.constantes';

describe('ToolsComponent', () => {
  let component: ToolsComponent;
  let fixture: ComponentFixture<ToolsComponent>;

  const getAllByTestId = (testId: string): HTMLElement[] =>
    Array.from(document.body.querySelectorAll(`[data-testid="${testId}"]`));
  const getByTestId = (testId: string): HTMLElement | null => document.body.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.tools-label': 'Tools',
              'common.import.action.open': 'Open',
              'tools.aria-open-tool': 'Open tool {{ tool }}',
              'tools.coming-soon': 'Coming soon',
              'tools.items.ist-reduction.title': 'Tool A',
              'tools.items.ist-reduction.description': 'Description A',
              'tools.items.wind-pressure.title': 'Tool B',
              'tools.items.wind-pressure.description': 'Description B',
              'tools.items.support-explorer.title': 'Tool C',
              'tools.items.support-explorer.description': 'Description C',
              'common.calculate': 'Calculate',
              'common.report': 'Report',
              'common.results': 'Results:',
              'tools.wind-pressure.gust-label': 'Gust',
              'tools.wind-pressure.diagram-alt': 'Diagram'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        ToolsComponent
      ],
      providers: [
        { provide: WorkerPythonService, useValue: { runTask: vi.fn(), ready$: of(true) } },
        { provide: NotificationService, useValue: { error: vi.fn() } },
        { provide: LoggerService, useValue: { error: vi.fn() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ToolsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('HTML rendering - tools list', () => {
    it('should render the tools page section with an accessible label', () => {
      const page = getByTestId('tools-page');

      expect(page?.tagName).toBe('SECTION');
      expect(page?.getAttribute('aria-label')).toBe('Tools');
    });

    it('should render one card per tool', () => {
      expect(getAllByTestId('tool-card').length).toBe(TOOLS.length);
    });

    it('should render translated title, description and open action on each card', () => {
      const firstCard = getAllByTestId('tool-card')[0];

      expect(firstCard.textContent).toContain('Tool A');
      expect(firstCard.textContent).toContain('Description A');
      expect(firstCard.querySelector('[data-testid="card-info-button"]')?.getAttribute('aria-label')).toBe(
        'Open tool Tool A'
      );
    });

    it('should expose the tool accent color as a CSS custom property', () => {
      const firstCard = getAllByTestId('tool-card')[0];

      expect(firstCard.style.getPropertyValue('--tool-accent')).toBe(TOOLS[0].accentColor);
    });
  });

  describe('Tool dialog', () => {
    it('should not close the dialog on mask click', () => {
      expect(fixture.debugElement.query(By.directive(Dialog)).componentInstance.dismissableMask).toBe(false);
    });

    it('should not display the dialog content initially', () => {
      expect(component.selectedTool()).toBeNull();
      expect(getByTestId('tool-dialog-content')).toBeNull();
    });

    const clickCardButton = (index: number): void => {
      const card = getAllByTestId('tool-card')[index];
      card.querySelector<HTMLButtonElement>('[data-testid="card-info-button"]')?.click();
      fixture.detectChanges();
    };

    it('AC1: should open the wind conversion form for the wind-pressure tool', () => {
      clickCardButton(1);

      expect(component.selectedTool()).toBe(TOOLS[1]);
      expect(getByTestId('wind-pressure-form')).not.toBeNull();
      expect(getByTestId('tool-dialog-content')?.textContent).not.toContain('Coming soon');
    });

    it('should show the coming soon placeholder for the other tools', () => {
      clickCardButton(0);

      expect(component.selectedTool()).toBe(TOOLS[0]);
      expect(getByTestId('tool-dialog-content')?.textContent).toContain('Coming soon');
      expect(getByTestId('wind-pressure-form')).toBeNull();
    });

    it('AC1: should only close from the close button or Escape, not from a click on the mask', () => {
      const dialog: Dialog = fixture.debugElement.query(By.directive(Dialog)).componentInstance;

      expect(dialog.dismissableMask).toBe(false);
      expect(dialog.closable).toBe(true);
      expect(dialog.closeOnEscape).toBe(true);
    });

    it('AC1: should close the dialog to resume the work in progress', () => {
      clickCardButton(1);

      component.onVisibleChange(false);
      fixture.detectChanges();

      expect(component.selectedTool()).toBeNull();
      expect(getByTestId('wind-pressure-form')).toBeNull();
    });

    it('should clear the selected tool when the dialog is hidden', () => {
      component.openTool(TOOLS[0]);

      component.onVisibleChange(false);

      expect(component.selectedTool()).toBeNull();
    });

    it('should keep the selected tool when visibility changes to true', () => {
      component.openTool(TOOLS[2]);

      component.onVisibleChange(true);

      expect(component.selectedTool()).toBe(TOOLS[2]);
    });
  });
});
