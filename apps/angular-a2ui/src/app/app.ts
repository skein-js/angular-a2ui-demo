import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  type OnDestroy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { A2uiRendererService, SurfaceComponent } from '@a2ui/angular';
import { shopSurfaceId, type Reply } from '../../../../libs/contracts/src/shop';
import { ShopChat } from '../../../../libs/chat-ui/src/chat';
import { SurfaceActions } from './app.config';

@Component({
  selector: 'shop-a2ui-result',
  imports: [SurfaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<a2ui-v09-surface [surfaceId]="surfaceId()" />',
})
class A2uiResult implements OnDestroy {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  protected readonly surfaceId = computed(() =>
    shopSurfaceId(this.result().id),
  );
  private readonly renderer = inject(A2uiRendererService);
  private mountedSurface?: string;

  constructor() {
    inject(SurfaceActions)
      .category.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event.replyId === this.result().id) this.selected.emit(event);
      });
    effect(() => {
      const messages = this.result().wire;
      if (!Array.isArray(messages)) return;
      const surfaceId = this.surfaceId();
      // The first message creates the surface. Later replies for this ID only update it.
      if (surfaceId === this.mountedSurface) {
        this.renderer.processMessages(messages.slice(1));
        return;
      }
      this.removeSurface();
      this.renderer.processMessages(messages);
      this.mountedSurface = surfaceId;
    });
  }

  ngOnDestroy() {
    this.removeSurface();
  }

  private removeSurface() {
    if (!this.mountedSurface) return;
    this.renderer.processMessages([
      { version: '1.0', deleteSurface: { surfaceId: this.mountedSurface } },
    ]);
  }
}

@Component({
  selector: 'shop-root',
  imports: [ShopChat, A2uiResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="a2ui" label="A2UI v1.0">
      <ng-template #resultRenderer let-reply let-category="category">
        <shop-a2ui-result [result]="reply" (selected)="category($event)" />
      </ng-template>
    </shop-chat>
  `,
})
export class App {}
