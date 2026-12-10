import {
  type ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideA2UI } from '@a2ui/angular';
import { categoryAction } from '../../../../libs/contracts/src/shop';
import { shopCatalog } from './catalog';
import { SurfaceActions } from './surface-actions';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideA2UI(() => {
      const actions = inject(SurfaceActions);
      return {
        catalogs: [shopCatalog],
        useUniversalComponents: false,
        actionHandler: (event) => {
          const category = categoryAction.safeParse({
            ...event.context,
            action: event.name,
          });
          if (category.success) actions.category.next(category.data);
        },
      };
    }),
  ],
};
