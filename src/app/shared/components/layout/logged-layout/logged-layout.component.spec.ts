import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { OnlineService } from '@services/online/online.service';
import { LoggedLayoutComponent } from './logged-layout.component';
import { SidebarItem } from '../sidebar/sidebar.model';

import { By } from '@angular/platform-browser';
import { environment } from '@src/environments/environment';
import { TranslocoTestingModule } from '@jsverse/transloco';
@Component({
  selector: 'app-topbar',
  template: ''
})
class MockTopbarComponent {}

@Component({
  selector: 'app-sidebar',
  template: ''
})
class MockSidebarComponent {
  logoIconExpanded = input<string>();
  logoIconShrank = input.required<string>();
  logoText = input.required<string>();
  appVersionDisplay = input<boolean>(true);
  mainLinks = input<SidebarItem[]>();
  footerLinks = input<SidebarItem[]>();
  expanded = input<boolean>(true);
}

describe('LoggedLayoutComponent', () => {
  let component: LoggedLayoutComponent;
  let fixture: ComponentFixture<LoggedLayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.tools-label': 'Tools',
              'common.home-label': 'Home',
              'common.studies-label': 'Studies',
              'common.documentation-label': 'Documentation',
              'common.documentation-short-label': 'Docs',
              'shared.logged-layout.ver-maj': 'Ver.MAJ',
              'common.version-update-label': 'Version / MAJ'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        LoggedLayoutComponent
      ],
      providers: [OnlineService]
    })
      .overrideComponent(LoggedLayoutComponent, {
        set: {
          imports: [MockTopbarComponent, MockSidebarComponent, RouterOutlet],
          template: `
            <app-topbar></app-topbar>
            <app-sidebar
              [logoIconExpanded]="'stellar-logo-expanded.svg'"
              [logoIconShrank]="'stellar-logo-shrank.svg'"
              [logoText]="appName"
              [mainLinks]="sideBarNav().main"
              [footerLinks]="sideBarNav().footer"
            />
            <main>
              <router-outlet></router-outlet>
            </main>
          `
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(LoggedLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have topbar, sidebar and router-outlet', () => {
    const compiled = fixture.nativeElement;
    const topbar = compiled.querySelector('app-topbar');
    const sidebar = compiled.querySelector('app-sidebar');
    const routerOutlet = compiled.querySelector('router-outlet');

    expect(topbar).toBeTruthy();
    expect(sidebar).toBeTruthy();
    expect(routerOutlet).toBeTruthy();
  });

  it('should give the application name to the sidebar as logo text', () => {
    const sidebar = fixture.debugElement.query(By.directive(MockSidebarComponent)).componentInstance;

    expect(sidebar.logoText()).toBe(environment.appName);
  });

  it('should pass correct props to sidebar component', () => {
    const sidebarNav = component.sideBarNav();

    expect(sidebarNav.main).toBeTruthy();
    expect(sidebarNav.footer).toBeTruthy();

    sidebarNav.main.forEach((item) => {
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('label');
      expect(item).toHaveProperty('icon');
      expect(item.route ?? item.externalUrl).toBeTruthy();
    });

    sidebarNav.footer.forEach((item) => {
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('label');
      expect(item).toHaveProperty('route');
      expect(item).toHaveProperty('icon');
    });
  });

  it('should include a tools entry with the wrench icon routing to /tools', () => {
    const toolsItem = component.sideBarNav().main.find((item) => item.id === 'sideB-tools');

    expect(toolsItem?.label).toBe('Tools');
    expect(toolsItem?.route).toBe('/tools');
    expect(toolsItem?.icon).toBe('build');
  });

  it('should include the version and update entry with the gear icon routing to /admin', () => {
    const versionItem = component.sideBarNav().footer.find((item) => item.id === 'sideB-usrPref');

    expect(versionItem?.label).toBe('Version / MAJ');
    expect(versionItem?.route).toBe('/admin');
    expect(versionItem?.icon).toBe('settings');
  });

  it('should put the documentation in the footer as an internal link, not in the main links', () => {
    const { main, footer } = component.sideBarNav();
    const documentationItem = footer.find((item) => item.id === 'sideB-documentation');

    expect(main.some((item) => item.id === 'sideB-documentation')).toBe(false);
    expect(documentationItem?.label).toBe('Documentation');
    expect(documentationItem?.shortLabel).toBe('Docs');
    expect(documentationItem?.route).toBe('/documentation');
    expect(documentationItem?.externalUrl).toBeUndefined();
  });
});
