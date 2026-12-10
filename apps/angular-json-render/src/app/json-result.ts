import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { JsonRenderer, type Spec } from 'ngx-json-render';
import type { Reply } from '../../../../libs/contracts/src/shop';
import { catalog, registry } from './catalog';

@Component({
  selector: 'shop-json-result',
  imports: [JsonRenderer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<json-render [spec]="spec()" [catalog]="catalog" [registry]="registry" validate="strict" [onAction]="handle" />',
})
export class JsonResult {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  protected readonly catalog = catalog;
  protected readonly registry = registry;
  protected readonly spec = computed(() => this.result().wire as Spec);
  // The spec binds a component event to a named action. The app’s chat validates the action details.
  protected readonly handle = (
    action: string,
    params?: Record<string, unknown>,
  ) => {
    if (action === 'open_category') this.selected.emit({ action, ...params });
  };
}
