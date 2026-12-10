import { ChangeDetectionStrategy, Component } from '@angular/core';
import { JrChildren } from 'ngx-json-render';

@Component({
  selector: 'shop-json-stack',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .renderer-stack {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      padding: 0.4rem 0.8rem 0.9rem;
    }
    .renderer-stack > jr-children {
      width: 100%;
    }
  `,
  template: '<div class="renderer-stack"><jr-children /></div>',
})
export class Stack {}
