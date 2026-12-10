import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import type { z } from 'zod';
import type { categoryAction } from '../../../../libs/contracts/src/shop';

@Injectable({ providedIn: 'root' })
export class SurfaceActions {
  readonly category = new Subject<z.infer<typeof categoryAction>>();
}
