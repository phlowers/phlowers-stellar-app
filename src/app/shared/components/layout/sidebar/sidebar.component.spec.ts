import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Component, ViewChild } from '@angular/core';
import { SidebarComponent } from './sidebar.component';
import { SidebarItem } from './sidebar.model';

import { TranslocoTestingModule } from '@jsverse/transloco';
// Create a test host component to provide inputs to our component
@Component({
  imports: [SidebarComponent],
  template: `
    <app-sidebar
      [logoIconExpanded]="logoIconExpanded"
      [logoIconShrank]="logoIconShrank"
      [logoText]="logoText"
      [mainLinks]="mainLinks"
      [footerLinks]="footerLinks"
      [expanded]="expanded"
    >
    </app-sidebar>
  `
})
class TestHostComponent {
  @ViewChild(SidebarComponent) sidebarComponent!: SidebarComponent;

  logoIconExpanded = 'logo-large.svg';
  logoIconShrank = 'logo-small.svg';
  logoText = 'Test App';
  expanded = true;

  mainLinks: SidebarItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      shortLabel: 'Dash',
      icon: 'home',
      route: '/dashboard'
    },
    {
      id: 'reports',
      label: 'Reports',
      shortLabel: 'Rep',
      icon: 'analytics',
      route: '/reports'
    }
  ];

  footerLinks: SidebarItem[] = [
    {
      id: 'settings',
      label: 'Settings',
      shortLabel: 'Set',
      icon: 'settings',
      route: '/settings'
    },
    {
      id: 'help',
      label: 'Help',
      shortLabel: 'Help',
      icon: 'help',
      route: '/help'
    }
  ];
}

describe('SidebarComponent', () => {
  let hostComponent: TestHostComponent;
  let hostFixture: ComponentFixture<TestHostComponent>;
  let component: SidebarComponent;
  let mockBodyClassList: { add: vi.Mock; remove: vi.Mock };

  beforeEach(async () => {
    // Mock document.querySelector to return a mocked body element
    mockBodyClassList = {
      add: vi.fn(),
      remove: vi.fn()
    };

    const mockBody = document.createElement('body');
    mockBody.classList.add = mockBodyClassList.add;
    mockBody.classList.remove = mockBodyClassList.remove;

    vi.spyOn(document, 'querySelector').mockReturnValue(mockBody);

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'shared.sidebar.menu': 'Menu',
              'shared.sidebar.shrink-menu': 'Shrink menu'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        TestHostComponent
      ],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => 'test'
              }
            }
          }
        }
      ]
    }).compileComponents();

    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    hostFixture.detectChanges(); // This will trigger ngOnInit lifecycle

    // Get the SidebarComponent instance from the host
    component = hostComponent.sidebarComponent;
  });

  it('should initialize with proper sidebar classes', () => {
    expect(mockBodyClassList.add).toHaveBeenCalledWith('has-sidebar');
    expect(mockBodyClassList.add).toHaveBeenCalledWith('has-sidebar--expanded');
  });

  it('should toggle menu and update DOM classes correctly', () => {
    // Initially set to expanded
    expect(component.expandedStatus()).toBe(true);

    // Toggle menu (to collapsed)
    component.toggleMenu();
    expect(component.expandedStatus()).toBe(false);
    expect(mockBodyClassList.remove).toHaveBeenCalledWith('has-sidebar--expanded');

    // Toggle menu again (back to expanded)
    component.toggleMenu();
    expect(component.expandedStatus()).toBe(true);
    expect(mockBodyClassList.add).toHaveBeenCalledWith('has-sidebar--expanded');
  });

  it('should display expanded logo when expanded', () => {
    // Menu is expanded by default in our setup
    hostFixture.detectChanges();

    const img = hostFixture.debugElement.query(By.css('.stelBar-header__link img'));
    expect(img.attributes['src']).toBe('in-app-logo/logo-large.svg');
    expect(img.attributes['alt']).toBe('Test App');
  });

  it('should display shrank logo when collapsed', () => {
    component.expandedStatus.set(false);
    hostFixture.detectChanges();

    const img = hostFixture.debugElement.query(By.css('.stelBar-header__link img'));
    expect(img.attributes['src']).toBe('in-app-logo/logo-small.svg');
    expect(img.attributes['alt']).toBe('Test App');
  });

  it('should not show the app version in the header, expanded or collapsed', () => {
    // The version lives on the "Version / MAJ" page only.
    const header = hostFixture.debugElement.query(By.css('.stelBar-header'));
    expect(header.nativeElement.querySelector('small')).toBeNull();

    component.expandedStatus.set(false);
    hostFixture.detectChanges();

    expect(header.nativeElement.querySelector('small')).toBeNull();
  });

  it('should render main links correctly', () => {
    hostFixture.detectChanges();
    const mainLinks = hostFixture.debugElement.queryAll(By.css('.stelBar-main li a'));
    expect(mainLinks.length).toBe(hostComponent.mainLinks.length);

    expect(mainLinks[0].attributes['id']).toBe('dashboard');
    expect(hostComponent.mainLinks[0].route).toBe('/dashboard');

    expect(mainLinks[1].attributes['id']).toBe('reports');
    expect(hostComponent.mainLinks[1].route).toBe('/reports');
  });

  it('should render footer links correctly', () => {
    hostFixture.detectChanges();
    const footerLinks = hostFixture.debugElement.queryAll(By.css('.stelBar-footer ul li a'));
    expect(footerLinks.length).toBe(hostComponent.footerLinks.length);

    expect(footerLinks[0].attributes['id']).toBe('settings');
    expect(hostComponent.footerLinks[0].route).toBe('/settings');

    expect(footerLinks[1].attributes['id']).toBe('help');
    expect(hostComponent.footerLinks[1].route).toBe('/help');
  });

  it('should display full labels when expanded', () => {
    // Default setup is expanded
    hostFixture.detectChanges();

    const mainLinkLabels = hostFixture.debugElement.queryAll(By.css('.stelBar-main li a span:not(.app-icon)'));
    expect(mainLinkLabels[0].nativeElement.textContent.trim()).toBe('Dashboard');
    expect(mainLinkLabels[1].nativeElement.textContent.trim()).toBe('Reports');
  });

  it('should display short labels when collapsed', () => {
    component.expandedStatus.set(false);
    hostFixture.detectChanges();

    const mainLinkLabels = hostFixture.debugElement.queryAll(By.css('.stelBar-main li a span:not(.app-icon)'));
    expect(mainLinkLabels[0].nativeElement.textContent.trim()).toBe('Dash');
    expect(mainLinkLabels[1].nativeElement.textContent.trim()).toBe('Rep');
  });

  it('should display "Shrink menu" text when expanded', () => {
    // Default setup is expanded
    hostFixture.detectChanges();

    const toggleButton = hostFixture.debugElement.query(By.css('button.stellar-sidebar__link span:not(.app-icon)'));
    expect(toggleButton.nativeElement.textContent.trim()).toBe('Shrink menu');
  });

  it('should display "Menu" text when collapsed', () => {
    component.expandedStatus.set(false);
    hostFixture.detectChanges();

    const toggleButton = hostFixture.debugElement.query(By.css('button.stellar-sidebar__link span:not(.app-icon)'));
    expect(toggleButton.nativeElement.textContent.trim()).toBe('Menu');
  });

  it('should toggle menu when button is clicked', () => {
    vi.spyOn(component, 'toggleMenu');
    const toggleButton = hostFixture.debugElement.query(By.css('button.stellar-sidebar__link'));

    toggleButton.triggerEventHandler('click', null);
    expect(component.toggleMenu).toHaveBeenCalled();
  });

  // Additional tests to verify input binding changes
  it('should respond to changes in input properties', () => {
    // Change the logo text
    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    hostComponent.logoText = 'New App Name';
    hostFixture.detectChanges();

    const logoSr = hostFixture.debugElement.query(By.css('.stelBar-header__link .sr-only'));
    expect(logoSr.nativeElement.textContent.trim()).toBe('New App Name');
  });

  it('should update displayed links when input links change', () => {
    // Add a new link to mainLinks
    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    hostComponent.mainLinks = [
      ...hostComponent.mainLinks,
      {
        id: 'new-link',
        label: 'New Link',
        shortLabel: 'New',
        icon: 'add',
        route: '/new'
      }
    ];
    hostFixture.detectChanges();

    const mainLinks = hostFixture.debugElement.queryAll(By.css('.stelBar-main li a'));
    expect(mainLinks.length).toBe(3);
    expect(mainLinks[2].attributes['id']).toBe('new-link');
  });

  it('should render an external link with target and rel when item has externalUrl', () => {
    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    hostComponent.mainLinks = [
      ...hostComponent.mainLinks,
      {
        id: 'documentation',
        label: 'Documentation',
        icon: 'help',
        externalUrl: '/docs/index.html',
        target: '_blank'
      }
    ];
    hostFixture.detectChanges();

    const externalLink = hostFixture.debugElement.query(By.css('#documentation'));
    expect(externalLink.attributes['href']).toBe('/docs/index.html');
    expect(externalLink.attributes['target']).toBe('_blank');
    expect(externalLink.attributes['rel']).toBe('noopener noreferrer');
  });

  it('should render an external link with target and rel in the footer when item has externalUrl', () => {
    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    hostComponent.footerLinks = [
      ...hostComponent.footerLinks,
      {
        id: 'footer-documentation',
        label: 'Documentation',
        icon: 'help',
        externalUrl: '/docs/index.html',
        target: '_blank'
      }
    ];
    hostFixture.detectChanges();

    const externalLink = hostFixture.debugElement.query(By.css('#footer-documentation'));
    expect(externalLink.attributes['href']).toBe('/docs/index.html');
    expect(externalLink.attributes['target']).toBe('_blank');
    expect(externalLink.attributes['rel']).toBe('noopener noreferrer');
  });

  describe('UC: should render nav links and toggle expanded/collapsed', () => {
    const getAllByTestId = (testId: string): HTMLElement[] =>
      Array.from(hostFixture.nativeElement.querySelectorAll(`[data-testid="${testId}"]`));
    const getByTestId = (testId: string): HTMLElement | null =>
      hostFixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

    it('UC-SIDEBAR1: should render nav links and toggle expanded/collapsed', () => {
      hostFixture.detectChanges();

      const navLinks = getAllByTestId('nav-link');
      expect(navLinks.length).toBe(hostComponent.mainLinks.length + hostComponent.footerLinks.length);

      const toggle = getByTestId('sidebar-toggle');
      expect(toggle).toBeTruthy();
      expect(toggle?.tagName).toBe('BUTTON');

      // Toggle should flip the expanded state
      const initialState = component.expandedStatus();
      toggle?.click();
      hostFixture.detectChanges();
      expect(component.expandedStatus()).toBe(!initialState);
    });
  });
});
