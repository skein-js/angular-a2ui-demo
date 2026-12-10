import { AngularCatalog, createComponentImplementation } from '@a2ui/angular';
import { shopCatalogId } from '../../../../libs/contracts/src/shop';
import { ShopResult, shopResultDefinition } from './shop-result';

export const shopCatalog = new AngularCatalog(shopCatalogId, '1.0', [
  createComponentImplementation(shopResultDefinition, ShopResult),
]);
