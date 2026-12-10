import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Dialog } from 'primeng/dialog';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { TangentAimingHeaderComponent } from './tangent-aiming-header.component';

describe('TangentAimingHeader component', () => {
  let fixture: ComponentFixture<TangentAimingHeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.tangent-aiming-mandatory-msg': 'All data are mandatory',
              'field-measuring.parameter-help.titles.tangent-aiming-exterior': 'Exterior diagram title'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        TangentAimingHeaderComponent
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(TangentAimingHeaderComponent);
    fixture.componentRef.setInput('mandatoryId', 'mandatory-test');
    fixture.componentRef.setInput('calculationMethod', 'tangente-aiming-exterior');
    fixture.detectChanges();
  });

  it('should render an enabled help button that opens the diagram of the variant, not draggable', async () => {
    const button = fixture.nativeElement.querySelector('[data-testid="help-btn"]') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(fixture.componentInstance.isHelpOpen()).toBe(false);

    button.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.isHelpOpen()).toBe(true);
    expect(document.body.querySelector('[data-testid="parameter-help-image"]')?.getAttribute('src')).toBe(
      'img/parameter-help-tangent-aiming-exterior-en.svg'
    );
    expect((fixture.debugElement.query(By.directive(Dialog)).componentInstance as Dialog).draggable).toBe(false);
  });

  it('should show the title of the variant diagram in a tooltip when hovering the help button', () => {
    const button = fixture.nativeElement.querySelector('[data-testid="help-btn"]') as HTMLButtonElement;

    button.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(document.body.querySelector('.p-tooltip')?.textContent).toContain('Exterior diagram title');
  });

  it('should render the mandatory message with the given id', () => {
    const message = fixture.nativeElement.querySelector('#mandatory-test') as HTMLElement;
    expect(message.textContent).toContain('All data are mandatory');
  });
});
