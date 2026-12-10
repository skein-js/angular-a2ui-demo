import { ChangeDetectionStrategy, Component } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';

@Component({
  selector: 'shop-json-category',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<button class="border-line bg-white text-accent" type="button" (click)="context.emit(\'press\')">{{ context.props().label }}</button>',
})
export class CategoryButton {
  protected readonly context = injectRenderContext<{ label: string }>();
}
