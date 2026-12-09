import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  ViewEncapsulation
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { MarkdownComponent } from 'ngx-markdown';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { DocumentationContentService } from '@features/documentation/infrastructure/services/documentation-content.service';
import { DocumentationContentName } from '@features/documentation/infrastructure/services/documentation-content.interfaces';
import { LoggerService } from '@services/logger/logger.service';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { MarkdownContentState } from './markdown-content.interfaces';
import { LOADING_MARKDOWN_STATE } from './markdown-content.constantes';

/**
 * Card displaying a markdown document of the documentation page, in the language of the app. Used by the tabs whose
 * content is a markdown file (information notice, accessibility) so each one stays customizable by editing its file.
 */
@Component({
  selector: 'app-markdown-content',
  imports: [TranslocoPipe, CardComponent, MarkdownComponent],
  templateUrl: './markdown-content.component.html',
  styleUrl: './markdown-content.component.scss',
  // The rendered markdown is injected as HTML, so its elements are only reachable by non-scoped styles.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MarkdownContentComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly transloco = inject(TranslocoService);
  private readonly contentService = inject(DocumentationContentService);
  private readonly logger = inject(LoggerService);

  /** Markdown document to display. */
  readonly contentName = input.required<DocumentationContentName>();

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang()
  });

  readonly state = toSignal(
    toObservable(computed(() => ({ name: this.contentName(), lang: this.activeLang() }))).pipe(
      switchMap(({ name, lang }) =>
        this.contentService.getContent(name, lang).pipe(
          map((markdown): MarkdownContentState => ({ status: 'ready', markdown })),
          catchError((error: unknown) => {
            this.logger.error(`Unable to load the documentation content "${name}"`, error);
            return of<MarkdownContentState>({ status: 'error', markdown: '' });
          }),
          startWith(LOADING_MARKDOWN_STATE)
        )
      )
    ),
    { initialValue: LOADING_MARKDOWN_STATE }
  );

  /** Opens the links to other sites in a new tab, which markdown cannot express. */
  openExternalLinksInNewTab(): void {
    this.host.nativeElement.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link) => {
       if (['http:', 'https:'].includes(link.protocol) && link.origin !== globalThis.location.origin) {
         link.target = '_blank';
         link.rel = 'noopener noreferrer';
       }
    });
  }
}
