import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TopbarComponent } from '../topbar/topbar.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { RouterModule } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from '@src/environments/environment';
import { SidebarNavigation } from './logged-layout.interfaces';

@Component({
  selector: 'app-logged-layout',
  imports: [RouterModule, TopbarComponent, SidebarComponent],
  templateUrl: './logged-layout.component.html',
  styleUrl: './logged-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Main layout component for authenticated pages, including the sidebar and topbar. */
export class LoggedLayoutComponent {
  /** Name of the built application, used as the sidebar logo text. */
  readonly appName = environment.appName;
  private readonly translocoService = inject(TranslocoService);
  private readonly _activeLang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  public readonly sideBarNav = computed<SidebarNavigation>(() => {
    this._activeLang(); // re-compute when language changes
    return {
      main: [
        {
          id: 'sideB-home',
          label: this.translocoService.translate('common.home-label'),
          route: '/',
          icon: 'home'
        },
        {
          id: 'sideB-studies',
          label: this.translocoService.translate('common.studies-label'),
          route: '/studies',
          icon: 'folder'
        },
        {
          id: 'sideB-tools',
          label: this.translocoService.translate('common.tools-label'),
          route: '/tools',
          icon: 'build'
        }
      ],
      footer: [
        {
          id: 'sideB-documentation',
          label: this.translocoService.translate('common.documentation-label'),
          shortLabel: this.translocoService.translate('common.documentation-short-label'),
          route: '/documentation',
          icon: 'help'
        },
        {
          id: 'sideB-usrPref',
          label: this.translocoService.translate('common.version-update-label'),
          shortLabel: this.translocoService.translate('shared.logged-layout.ver-maj'),
          route: '/admin',
          icon: 'settings'
        }
      ]
    };
  });
}
