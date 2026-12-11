import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { TabsModule } from 'primeng/tabs';
import { InstructionManualComponent } from '@features/documentation/presentation/components/instruction-manual/instruction-manual.component';
import { MarkdownContentComponent } from '@features/documentation/presentation/components/markdown-content/markdown-content.component';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { environment } from '@src/environments/environment';
import { DOCUMENTATION_TABS } from './documentation.constantes';

/**
 * Documentation portal page: an introduction card and three tabs ("User manual" opened by default, "Information
 * notice" and "Accessibility"). The manual has its own component; the two other tabs display a markdown document
 * of `public/content/documentation` through the shared markdown component.
 */
@Component({
  selector: 'app-documentation',
  imports: [TranslocoPipe, TabsModule, CardComponent, InstructionManualComponent, MarkdownContentComponent],
  templateUrl: './documentation.component.html',
  styleUrl: './documentation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DocumentationComponent {
  readonly appName = environment.appName;
  readonly tabs = DOCUMENTATION_TABS;
}
