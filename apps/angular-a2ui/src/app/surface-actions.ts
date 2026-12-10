import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import type { UiActionRequest } from '../../../../libs/contracts/src/composition';

@Injectable({ providedIn: 'root' })
export class SurfaceActions {
  readonly actions = new Subject<UiActionRequest>();
}
