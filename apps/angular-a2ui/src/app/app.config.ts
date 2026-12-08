import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideA2UI } from '@a2ui/angular';
import { Subject } from 'rxjs';
import { Injectable } from '@angular/core';
import { shopCatalog } from './catalog';

@Injectable({ providedIn: 'root' })
export class SurfaceActions {
  readonly category = new Subject<unknown>();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideA2UI(() => {
      const actions = inject(SurfaceActions);
      return {
        catalogs: [shopCatalog],
        useUniversalComponents: false,
        actionHandler: (event) => {
          if (event.name === 'open_category')
            actions.category.next({ action: event.name, ...event.context });
        },
      };
    }),
  ],
};
