import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  type OnDestroy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  A2UI_RENDERER_CONFIG,
  A2uiRendererService,
  SurfaceComponent,
} from '@a2ui/angular';
import { shopSurfaceId, type Reply } from '../../../../libs/contracts/src/shop';
import { uiActionRequest } from '../../../../libs/contracts/src/composition';
import { shopCatalog } from './catalog';
import { SurfaceActions } from './surface-actions';
import { CompositionContext } from './primitives/composition-context';
import { ApprovalSummary } from './cards/approval-summary';
import { DataTable } from './cards/data-table';

@Component({
  selector: 'shop-a2ui-result',
  imports: [SurfaceComponent, ApprovalSummary, DataTable],
  // Each result owns its renderer and surfaces. This also keeps the catalog in the deferred bundle.
  providers: [
    CompositionContext,
    SurfaceActions,
    A2uiRendererService,
    {
      provide: A2UI_RENDERER_CONFIG,
      useFactory: () => {
        const actions = inject(SurfaceActions);
        return {
          catalogs: [shopCatalog],
          useUniversalComponents: false,
          actionHandler: (event: { name: string; context: unknown }) => {
            const action = uiActionRequest.safeParse(event.context);
            if (event.name === 'shop_action' && action.success)
              actions.actions.next(action.data);
          },
        };
      },
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let view = result().view;
    @if (result().ui) {
      @if (error()) {
        <p role="status">This result couldn’t be displayed.</p>
      } @else {
        <div class="shop-generated-ui p-4">
          <a2ui-v09-surface [surfaceId]="surfaceId()" />
        </div>
      }
    } @else if (view?.kind === 'approval') {
      <shop-approval-summary [data]="view.data" />
    } @else if (view?.kind === 'table') {
      <shop-data-table [data]="view.data" />
    }
  `,
})
export class A2uiResult implements OnDestroy {
  readonly result = input.required<Reply>();
  readonly busy = input(false);
  readonly selected = output<unknown>();
  protected readonly surfaceId = computed(() =>
    shopSurfaceId(this.result().id),
  );
  protected readonly error = signal(false);
  private readonly context = inject(CompositionContext);
  private readonly renderer = inject(A2uiRendererService);
  private mountedSurface?: string;
  private mountedWire = '';
  constructor() {
    inject(SurfaceActions)
      .actions.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event.replyId === this.result().id && !this.context.disabled())
          this.selected.emit(event);
      });
    effect(() => {
      this.context.result.set(this.result());
      this.context.busy.set(this.busy());
    });
    effect(() => {
      const reply = this.result();
      if (!reply.ui || !Array.isArray(reply.wire)) return;
      const id = this.surfaceId();
      const wireKey = JSON.stringify(reply.wire);
      // Preserve the surface during previews, and leave unchanged history/form state alone.
      if (id === this.mountedSurface && wireKey === this.mountedWire) return;
      const updating = id === this.mountedSurface;
      if (!updating) this.removeSurface();
      try {
        this.renderer.processMessages(
          updating ? reply.wire.slice(1) : reply.wire,
        );
        this.mountedWire = wireKey;
        this.mountedSurface = id;
        this.error.set(false);
      } catch {
        this.error.set(true);
      }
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
    this.mountedSurface = undefined;
    this.mountedWire = '';
  }
}
