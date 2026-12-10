import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ApprovalView } from '../../../../../libs/contracts/src/shop';

@Component({
  selector: 'shop-approval-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .approval {
      background: #fff8eb;
      border-bottom: 1px solid #f2dfb4;
    }
    .approval .eyebrow {
      margin-bottom: 0.4rem;
      color: #83550a;
    }
    .approval ul {
      padding-left: 1.2rem;
      margin: 0.55rem 0;
    }
  `,
  template: `
    <section class="result-card approval">
      <h3>{{ data().title }}</h3>
      <ul>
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
