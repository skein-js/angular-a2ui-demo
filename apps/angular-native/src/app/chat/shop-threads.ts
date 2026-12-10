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
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside aria-label="Chat threads">
      <div class="toolbar">
        <button
          class="secondary new-chat"
          type="button"
          [disabled]="busy()"
          (click)="newChat.emit()"
        >
          <span aria-hidden="true">+</span> New chat
        </button>
        <button
          #historyToggle
          class="secondary history-toggle"
          type="button"
          aria-controls="shop-thread-list"
          [attr.aria-expanded]="expanded()"
          (click)="expanded.update((open) => !open)"
        >
          Threads
        </button>
      </div>
      <h2 class="history-heading">Threads</h2>
      <nav
        id="shop-thread-list"
        aria-label="Saved conversations"
        [class.expanded]="expanded()"
        [attr.aria-busy]="loading()"
      >
        <ul>
          @for (thread of threads(); track thread.id) {
            <li>
              <button
                class="thread"
                type="button"
                [attr.aria-current]="thread.id === activeId() ? 'true' : null"
                [attr.aria-disabled]="busy()"
                [title]="thread.title"
                (click)="open(thread.id, historyToggle)"
              >
                <span class="thread-title">{{ thread.title }}</span>
                <span class="timestamp">{{
                  thread.updatedAt | date: 'MMM d, h:mm a'
                }}</span>
              </button>
            </li>
          }
        </ul>
        @if (unavailable()) {
          <p class="empty" role="status">Couldn’t load threads.</p>
          <button
            class="secondary page-action"
            type="button"
            (click)="retry.emit()"
          >
            Retry threads
          </button>
        } @else if (loading() && !threads().length) {
          <p class="empty" role="status">Loading threads…</p>
        } @else if (!threads().length) {
          <p class="empty">Your conversations will appear here.</p>
        }
        @if (hasMore() && !unavailable()) {
          <button
            class="secondary page-action"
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
  styles: `
    :host {
      display: block;
      min-width: 0;
      min-height: 0;
      background: #f3edf8;
      border-inline-end: 1px solid var(--line);
    }
    aside {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      height: 100%;
      padding: 1.2rem 0.85rem;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .new-chat {
      width: 100%;
      text-align: start;
      white-space: nowrap;
    }
    .new-chat span {
      margin-inline-end: 0.25rem;
      font-size: 1.1em;
      line-height: 1;
    }
    .history-heading {
      padding-inline: 0.5rem;
      font-size: 0.82rem;
      color: var(--muted);
    }
    .history-toggle {
      display: none;
    }
    nav {
      min-height: 0;
      overflow: auto;
      padding: 0.25rem;
    }
    ul {
      display: grid;
      gap: 0.25rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      min-width: 0;
    }
    .thread {
      display: block;
      width: 100%;
      min-width: 0;
      padding: 0.55rem 0.65rem;
      border-color: transparent;
      background: transparent;
      color: var(--ink);
      text-align: start;
      font-size: 0.88rem;
      font-weight: 550;
    }
    .thread-title,
    .timestamp {
      display: block;
    }
    .thread-title {
      display: -webkit-box;
      overflow: hidden;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .timestamp {
      color: var(--muted);
      font-size: 0.75rem;
      font-weight: 550;
    }
    .thread:hover {
      background: #f9f3fd;
    }
    .thread[aria-current='true'] {
      background: var(--wash);
      border-color: #d7c3e6;
      color: var(--accent);
      font-weight: 750;
    }
    .thread[aria-disabled='true'] {
      opacity: 0.65;
      cursor: default;
    }
    .empty {
      padding: 0.15rem 0.25rem;
    }
    .page-action {
      margin-block-start: 0.5rem;
      font-size: 0.82rem;
    }
    @media (max-width: 640px) {
      :host {
        border-inline-end: 0;
        border-bottom: 1px solid var(--line);
      }
      aside {
        gap: 0.4rem;
        padding: 0.55rem 0.85rem;
      }
      .toolbar {
        justify-content: space-between;
      }
      .new-chat {
        width: auto;
      }
      .history-heading,
      nav:not(.expanded) {
        display: none;
      }
      .history-toggle {
        display: inline-block;
      }
      nav {
        max-height: 12rem;
      }
    }
  `,
})
export class ShopThreads {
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
