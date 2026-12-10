import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { approval } from '../../../../../libs/contracts/src/shop';
import { ApprovalSummary } from '../cards/approval-summary';

@Component({
  selector: 'shop-json-approval',
  imports: [ApprovalSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-approval-summary [data]="data()" />',
})
export class ApprovalElement {
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    approval.parse(this.context.props()['data']),
  );
}
