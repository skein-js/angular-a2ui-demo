import type { Proposal, Receipt } from '../../../../libs/contracts/src/shop.js';
import type { ChangeDescription, ShopQuery } from './records.js';
import {
  describePurchase,
  applyPurchase,
  describePrice,
  applyPrice,
  describeReserve,
  applyReserve,
} from './products.js';
import {
  describeReceive,
  applyReceive,
  describeCancel,
  applyCancel,
} from './orders.js';
import {
  describeReport,
  applyReport,
  describeReview,
  applyReview,
} from './reports.js';

/** Narrow the proposal by kind, then send it to the operation that owns its review and write. */
export function describeChange(
  db: ShopQuery,
  change: Proposal,
): Promise<ChangeDescription> {
  switch (change.kind) {
    case 'price':
      return describePrice(db, change);
    case 'receive':
      return describeReceive(db, change);
    case 'review':
      return describeReview(db, change);
    case 'report':
      return describeReport(change);
    case 'cancel':
      return describeCancel(db, change);
    case 'reserve':
      return describeReserve(db, change);
    case 'purchase':
      return describePurchase(db, change);
  }
}

export function applyChange(
  db: ShopQuery,
  change: Proposal,
  observed: string,
): Promise<Receipt> {
  switch (change.kind) {
    case 'purchase':
      return applyPurchase(db, change, observed);
    case 'receive':
      return applyReceive(db, change);
    case 'price':
      return applyPrice(db, change, observed);
    case 'reserve':
      return applyReserve(db, change, observed);
    case 'cancel':
      return applyCancel(db, change);
    case 'report':
      return applyReport(db, change, observed);
    case 'review':
      return applyReview(db, change);
  }
}
