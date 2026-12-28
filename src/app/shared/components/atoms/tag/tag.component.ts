import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PossibleIconNames } from '@shared/model/icon.model';
import { TagColor } from '@shared/model/tags.model';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-tag',
  imports: [IconComponent],
  templateUrl: './tag.component.html',
  styleUrl: './tag.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Small label component used to display colored tags with text and an optional leading icon. */
export class TagComponent {
  /** Text displayed inside the tag. */
  text = input.required<string>();
  /** Color variant of the tag. */
  type = input<TagColor>('neutral');
  /** Decorative icon shown before the text. */
  icon = input<PossibleIconNames>();
  /** Dark background with white text; only styled for the `success` and `tertiary` colors. */
  filled = input(false);
}
