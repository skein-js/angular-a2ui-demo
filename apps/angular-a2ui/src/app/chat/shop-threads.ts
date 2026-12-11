import { ThreadActions } from './thread-actions';
import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';

import type { ThreadSummary } from './thread-history';

@Component({
  selector: 'shop-threads',
  imports: [DatePipe, ThreadActions],
  host: {
    class:
      'block min-w-0 min-h-0 border-e border-line bg-sidebar max-[640px]:border-e-0 max-[640px]:border-b',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="flex h-full flex-col gap-3 px-[0.85rem] py-[1.2rem] max-[640px]:gap-[0.4rem] max-[640px]:px-[0.85rem] max-[640px]:py-[0.55rem]"
      aria-label="Chat threads"
    >
      <div class="flex items-center gap-2 max-[640px]:justify-between">
        <button
          class="border-line bg-white text-accent w-full text-start whitespace-nowrap max-[640px]:w-auto [&>span]:me-1 [&>span]:text-[1.1em] [&>span]:leading-none"
          type="button"
          [disabled]="busy()"
          (click)="newChat.emit()"
        >
          <span aria-hidden="true">+</span> New chat
        </button>
        <button
          #historyToggle
          class="border-line bg-white text-accent hidden max-[640px]:inline-block"
          type="button"
          aria-controls="shop-thread-list"
          [attr.aria-expanded]="expanded()"
          (click)="expanded.update((open) => !open)"
        >
          Threads
        </button>
      </div>
      <h2 class="px-2 text-[0.82rem] text-muted max-[640px]:hidden">Threads</h2>
      <nav
        id="shop-thread-list"
        aria-label="Saved conversations"
        class="min-h-0 overflow-auto p-1 max-[640px]:max-h-48 max-[640px]:data-[expanded=false]:hidden"
        [attr.data-expanded]="expanded()"
        [attr.aria-busy]="loading()"
      >
        <ul class="m-0 grid list-none gap-1 p-0">
          @for (thread of threads(); track thread.id) {
            <li class="relative min-w-0">
              <button
                class="block w-full min-w-0 pr-10 border-transparent bg-transparent px-[0.65rem] py-[0.55rem] text-start text-[0.88rem] font-[550] text-ink hover:bg-sidebar-hover aria-current:border-selected-line aria-current:bg-wash aria-current:font-[750] aria-current:text-accent aria-disabled:cursor-default aria-disabled:opacity-65"
                type="button"
                [attr.aria-current]="thread.id === activeId() ? 'true' : null"
                [attr.aria-disabled]="busy()"
                [title]="thread.title"
                (click)="open(thread.id, historyToggle)"
              >
                <span class="line-clamp-2 wrap-anywhere">{{
                  thread.title
                }}</span>
                <span class="block text-xs font-[550] text-muted">{{
                  thread.updatedAt | date: 'MMM d, h:mm a'
                }}</span>
              </button>
              <shop-thread-actions
                [thread]="thread"
                [busy]="busy()"
                (renamed)="renamed.emit($event)"
                (deleted)="deleted.emit($event)"
              />
            </li>
          }
        </ul>
        @if (managementError()) {
          <p class="text-sm text-error p-2" role="alert">
            {{ managementError() }}
          </p>
        }
        @if (unavailable()) {
          <p class="text-[0.88rem] text-muted px-1 py-[0.15rem]" role="status">
            Couldn’t load threads.
          </p>
          <button
            class="border-line bg-white text-accent mt-2 text-[0.82rem]"
            type="button"
            (click)="retry.emit()"
          >
            Retry threads
          </button>
        } @else if (loading() && !threads().length) {
          <p class="text-[0.88rem] text-muted px-1 py-[0.15rem]" role="status">
            Loading threads…
          </p>
        } @else if (!threads().length) {
          <p class="text-[0.88rem] text-muted px-1 py-[0.15rem]">
            Your conversations will appear here.
          </p>
        }
        @if (hasMore() && !unavailable()) {
          <button
            class="border-line bg-white text-accent mt-2 text-[0.82rem]"
            type="button"
            [disabled]="loading()"
            (click)="loadMore.emit()"
          >
            Load more
          </button>
        }
      </nav>
    </aside>
  `,
})
export class ShopThreads {
  readonly managementError = input('');
  readonly renamed = output<{ id: string; title: string }>();
  readonly deleted = output<string>();
  readonly threads = input.required<readonly ThreadSummary[]>();
  readonly activeId = input<string | null>(null);
  readonly busy = input(false);
  readonly loading = input(false);
  readonly unavailable = input(false);
  readonly hasMore = input(false);
  readonly retry = output<void>();
  readonly loadMore = output<void>();
  readonly newChat = output<void>();
  readonly selected = output<string>();
  protected readonly expanded = signal(false);
  protected open(id: string, toggle: HTMLButtonElement) {
    if (this.busy()) return;
    if (this.expanded()) {
      this.expanded.set(false);
      toggle.focus();
    }
    this.selected.emit(id);
  }
}
