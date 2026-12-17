import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from './icon';

/** Square tile with an initial (categories, accounts) or an icon (entries, cards). */
@Component({
  selector: 'pe-tile',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tile', '[style.width.px]': 'size()', '[style.height.px]': 'size()', '[style.opacity]': 'dim() ? .5 : 1' },
  template: `@if (icon()) { <pe-icon [name]="icon()!" [size]="size() * .45" /> } @else { <span [style.font-size.px]="size() * .4">{{ (text() || '?')[0].toUpperCase() }}</span> }`,
})
export class Tile {
  readonly text = input<string>('');
  readonly icon = input<string | null>(null);
  readonly size = input(40);
  readonly dim = input(false);
}
