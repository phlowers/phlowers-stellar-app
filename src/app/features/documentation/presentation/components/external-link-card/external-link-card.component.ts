import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { ExternalLink } from '@features/documentation/infrastructure/services/documentation-content.interfaces';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';

/**
 * Card of the documentation page linking to a resource outside the app: a title, a description written in markdown
 * and a button opening the link in a new tab. Its content comes from `external-links.<lang>.json`.
 */
@Component({
  selector: 'app-external-link-card',
  imports: [CardComponent, ButtonComponent, IconComponent, MarkdownComponent],
  templateUrl: './external-link-card.component.html',
  styleUrl: './external-link-card.component.scss',
  // The rendered markdown is injected as HTML, so its elements are only reachable by non-scoped styles.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExternalLinkCardComponent {
  /** Link to display. */
  readonly link = input.required<ExternalLink>();
}
