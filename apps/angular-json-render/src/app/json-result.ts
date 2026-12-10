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
  template: `
    @if (spec(); as current) {
      <json-render
        [spec]="current"
        [catalog]="catalog"
        [registry]="registry"
        validate="strict"
        [onAction]="handle"
      />
    } @else {
      <p role="status">This result couldn’t be displayed.</p>
    }
  `,
})
export class JsonResult {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  protected readonly catalog = catalog;
  protected readonly registry = registry;
  protected readonly spec = computed(() => {
    const wire = this.result().wire;
    if (!catalog.validate(wire).success) return null;
    // The catalog's parsed projection omits `on`. Preserve the validated input;
    // the renderer's strict mode also checks its event bindings and element tree.
    return wire as Spec;
  });
  // The spec binds a component event to a named action. The app’s chat validates the action details.
  protected readonly handle = (
    action: string,
    params?: Record<string, unknown>,
  ) => {
    if (action === 'open_category') this.selected.emit({ action, ...params });
  };
}
