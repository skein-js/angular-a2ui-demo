import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ApprovalView } from '../../../../../libs/contracts/src/shop';

@Component({
  selector: 'shop-approval-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="min-w-0 p-4 [&_li]:my-[0.15rem] border-b border-approval-line bg-approval"
    >
      <h3>{{ data().title }}</h3>
      <ul class="my-[0.55rem] list-disc pl-[1.2rem]">
        @for (line of data().details; track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    </section>
  `,
})
export class ApprovalSummary {
  readonly data = input.required<ApprovalView>();
}
