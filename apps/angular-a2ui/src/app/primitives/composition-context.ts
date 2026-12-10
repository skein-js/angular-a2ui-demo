import { Injectable, computed, signal } from '@angular/core';
import type { Reply } from '../../../../../libs/contracts/src/shop';

/** One instance per reply: different messages never share editable form values. */
@Injectable()
export class CompositionContext {
  readonly result = signal<Reply | null>(null);
  readonly busy = signal(false);
  readonly disabled = computed(
    () => this.busy() || this.result()?.interactive === false,
  );
  action(id: string) {
    return this.result()?.ui?.actions.find((action) => action.id === id);
  }
  fields(id: string) {
    return this.result()?.ui?.fields[id] ?? [];
  }
}
