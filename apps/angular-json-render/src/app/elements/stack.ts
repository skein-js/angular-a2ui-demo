import { ChangeDetectionStrategy, Component } from '@angular/core';
import { JrChildren } from 'ngx-json-render';

@Component({
  selector: 'shop-json-stack',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<div class="flex flex-wrap gap-[0.45rem] px-[0.8rem] pt-[0.4rem] pb-[0.9rem] [&>jr-children]:w-full"><jr-children /></div>',
})
export class Stack {}
