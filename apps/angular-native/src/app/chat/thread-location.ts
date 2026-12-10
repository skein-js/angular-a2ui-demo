import { Injectable } from '@angular/core';
import { z } from 'zod';
import type { Renderer } from '../../../../../libs/contracts/src/shop';

const threadId = z.uuid();
const threadParam = 'thread';

@Injectable()
export class ThreadLocation {
  private storageKey = '';

  initialize(format: Renderer): string | null {
    this.storageKey = 'shop-thread-' + format;
    const params = new URL(window.location.href).searchParams;
    // Shared links take precedence over the last chat opened in this renderer.
    const saved = params.has(threadParam)
      ? params.get(threadParam)
      : localStorage.getItem(this.storageKey);
    return threadId.safeParse(saved).data ?? null;
  }

  fromUrl(): string | null {
    const value = new URL(window.location.href).searchParams.get(threadParam);
    return threadId.safeParse(value).data ?? null;
  }

  remember(id: string | null): void {
    if (id) localStorage.setItem(this.storageKey, id);
    else localStorage.removeItem(this.storageKey);
  }

  writeUrl(id: string | null, replace = false): void {
    const url = new URL(window.location.href);
    if (url.searchParams.get(threadParam) === id) return;
    if (id) url.searchParams.set(threadParam, id);
    else url.searchParams.delete(threadParam);
    if (replace) window.history.replaceState(window.history.state, '', url);
    else window.history.pushState(window.history.state, '', url);
  }
}
