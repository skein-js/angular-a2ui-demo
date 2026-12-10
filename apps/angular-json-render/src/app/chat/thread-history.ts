import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { Client } from '@langchain/langgraph-sdk';
import { shopShortcuts } from './shop-shortcuts';

export interface ThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
}

const pageSize = 25;

function threadTitle(value: unknown) {
  if (typeof value !== 'string') return '';
  const prompt = value.replace(/\s+/g, ' ').trim();
  return (
    shopShortcuts.find(([, question]) => prompt === question)?.[0] ?? prompt
  );
}

// ShopChat provides this service so its sidebar state follows the chat shell lifecycle.
@Injectable()
export class ThreadHistory {
  private readonly rows = signal<ThreadSummary[]>([]);
  private readonly active = signal<ThreadSummary | null>(null);
  private readonly pending = signal(false);
  private readonly failed = signal(false);
  private readonly more = signal(false);
  private requestVersion = 0;
  private offset = 0;

  readonly loading = this.pending.asReadonly();
  readonly unavailable = this.failed.asReadonly();
  readonly hasMore = this.more.asReadonly();
  readonly entries = computed(() => {
    const rows = this.rows();
    const active = this.active();
    // A thread opened by URL can be older than the first page.
    return active && !rows.some(({ id }) => id === active.id)
      ? [active, ...rows]
      : rows;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.requestVersion += 1;
    });
  }

  setActive(id: string, updatedAt: string, prompt?: string) {
    const title = threadTitle(prompt);
    this.active.set(title ? { id, title, updatedAt } : null);
  }

  clearActive() {
    this.active.set(null);
  }

  async load(threads: Pick<Client['threads'], 'search'>, append: boolean) {
    if (append && this.pending()) return;
    const version = ++this.requestVersion;
    const offset = append ? this.offset : 0;
    this.pending.set(true);
    this.failed.set(false);

    try {
      // Ask Skein for sidebar fields only so opening the list does not load each transcript.
      const results = await threads.search({
        metadata: { graph_id: 'shop-json-render' },
        limit: pageSize + 1,
        offset,
        sortBy: 'updated_at',
        sortOrder: 'desc',
        select: ['thread_id', 'updated_at'],
        extract: {
          title: 'values.messages[0].kwargs.content',
          hidden: 'metadata.sidebar_hidden',
        },
      });
      if (version !== this.requestVersion) return;

      const page = results.slice(0, pageSize);
      const existing = append ? this.rows() : [];
      const seen = new Set(existing.map(({ id }) => id));
      const added = page.flatMap((thread) => {
        if (seen.has(thread.thread_id) || thread.extracted?.['hidden'] === true)
          return [];
        const title = threadTitle(thread.extracted?.['title']);
        return title
          ? [{ id: thread.thread_id, title, updatedAt: thread.updated_at }]
          : [];
      });
      this.rows.set([...existing, ...added]);
      // Use the server page size because hidden and empty threads still consume positions.
      this.offset = offset + page.length;
      this.more.set(results.length > pageSize);
    } catch {
      if (version === this.requestVersion) this.failed.set(true);
    } finally {
      if (version === this.requestVersion) this.pending.set(false);
    }
  }
}
