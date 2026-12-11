import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Dialog } from 'primeng/dialog';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { ParameterHelpDialogComponent } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help-dialog.component';

describe('ParameterHelpDialogComponent', () => {
  let fixture: ComponentFixture<ParameterHelpDialogComponent>;

  const getImage = () => document.body.querySelector('[data-testid="parameter-help-image"]') as HTMLImageElement | null;
  const getPrimeDialog = () => fixture.debugElement.query(By.directive(Dialog)).componentInstance as Dialog;
  const getHeader = () => document.body.querySelector('.parameter-help__header') as HTMLElement | null;

  const render = async (method: FieldMeasure['calculationMethod'], visible = true, draggable?: boolean) => {
    fixture = TestBed.createComponent(ParameterHelpDialogComponent);
    fixture.componentRef.setInput('calculationMethod', method);
    fixture.componentRef.setInput('visible', visible);
    if (draggable !== undefined) fixture.componentRef.setInput('draggable', draggable);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'field-measuring.parameter-help.close-aria-label': 'close help',
              'field-measuring.parameter-help.titles.pep':
                'Cable measurements for parameter calculation by the PEP method',
              'field-measuring.parameter-help.image-alts.pep': 'PEP diagram'
            },
            fr: {}
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        ParameterHelpDialogComponent
      ]
    }).compileComponents();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it.each([
    ['papoto', 'img/parameter-help-papoto-en.svg'],
    ['tangente-aiming', 'img/parameter-help-tangent-aiming-support-en.svg'],
    ['tangente-aiming-exterior', 'img/parameter-help-tangent-aiming-exterior-en.svg'],
    ['tangente-aiming-interior', 'img/parameter-help-tangent-aiming-interior-en.svg'],
    ['pep', 'img/parameter-help-pep-en.svg']
  ] as [FieldMeasure['calculationMethod'], string][])('shows only the diagram of %s', async (method, expected) => {
    await render(method);

    expect(document.body.querySelectorAll('[data-testid="parameter-help-image"]')).toHaveLength(1);
    expect(getImage()?.getAttribute('src')).toBe(expected);
  });

  it('renders nothing while the dialog is closed', async () => {
    await render('pep', false);

    expect(getImage()).toBeNull();
  });

  it('shows the translated title and alt of the method', async () => {
    await render('pep');

    expect(getHeader()?.textContent).toContain('Cable measurements for parameter calculation by the PEP method');
    expect(getImage()?.alt).toBe('PEP diagram');
  });

  it('names the dialog after its visible title', async () => {
    await render('pep');

    const labelledBy = document.body.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby');

    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain(
      'Cable measurements for parameter calculation by the PEP method'
    );
  });

  it('switches to the French diagram when the active language becomes fr', async () => {
    await render('pep');

    TestBed.inject(TranslocoService).setActiveLang('fr');
    fixture.detectChanges();

    expect(getImage()?.getAttribute('src')).toBe('img/parameter-help-pep-fr.svg');
  });

  it('closes with the close button', async () => {
    await render('pep');

    (document.body.querySelector('.p-dialog-close-button[aria-label="close help"]') as HTMLElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('is not draggable by default', async () => {
    await render('pep');

    expect(fixture.componentInstance.draggable()).toBe(false);
    expect(getHeader()?.classList.contains('parameter-help__header--draggable')).toBe(false);
    expect(getPrimeDialog().draggable).toBe(false);
  });

  it('is draggable when requested', async () => {
    await render('papoto', true, true);

    expect(getHeader()?.classList.contains('parameter-help__header--draggable')).toBe(true);
    expect(getPrimeDialog().draggable).toBe(true);
  });
});
