import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  output,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatRadioModule } from '@angular/material/radio';
import { MatSliderModule } from '@angular/material/slider';
import type {
  FieldValue,
  FormFieldDefinition,
} from '../../../../../libs/contracts/src/ui-primitives';

/** Material controls implement Signal Forms' value/touch contract; no second form framework is involved. */
@Component({
  selector: 'shop-field-control',
  imports: [
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatSlideToggleModule,
    MatRadioModule,
    MatSliderModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', '(focusout)': 'touch.emit()' },
  template: `
    @let field = definition();
    @switch (field.control) {
      @case ('Checkbox') {
        <mat-checkbox
          [checked]="value() === true"
          [disabled]="disabled()"
          (change)="value.set($event.checked)"
          >{{ field.label }}</mat-checkbox
        >
      }
      @case ('Switch') {
        <mat-slide-toggle
          [checked]="value() === true"
          [disabled]="disabled()"
          (change)="value.set($event.checked)"
          >{{ field.label }}</mat-slide-toggle
        >
      }
      @case ('RadioGroup') {
        <p [id]="fieldId() + '_label'">{{ field.label }}</p>
        <mat-radio-group
          [attr.aria-labelledby]="fieldId() + '_label'"
          [value]="value()"
          [disabled]="disabled()"
          (change)="value.set($event.value)"
        >
          @for (option of field.options ?? []; track option.value) {
            <mat-radio-button [value]="option.value">{{
              option.label
            }}</mat-radio-button>
          }
        </mat-radio-group>
      }
      @case ('Slider') {
        <label [for]="fieldId()">{{ field.label }}: {{ value() }}</label>
        <mat-slider
          [min]="field.min ?? 0"
          [max]="field.max ?? 100"
          [disabled]="disabled()"
          discrete
        >
          <input
            matSliderThumb
            [id]="fieldId()"
            [value]="numberValue()"
            (valueChange)="value.set($event)"
          />
        </mat-slider>
      }
      @default {
        <mat-form-field appearance="outline" class="w-full">
          <mat-label>{{ field.label }}</mat-label>
          @switch (field.control) {
            @case ('Select') {
              <mat-select
                [id]="fieldId()"
                [value]="value()"
                [disabled]="disabled()"
                [required]="field.required"
                (selectionChange)="value.set($event.value)"
              >
                @for (option of field.options ?? []; track option.value) {
                  <mat-option [value]="option.value">{{
                    option.label
                  }}</mat-option>
                }
              </mat-select>
            }
            @case ('MultiSelect') {
              <mat-select
                multiple
                [id]="fieldId()"
                [value]="value()"
                [disabled]="disabled()"
                [required]="field.required"
                (selectionChange)="value.set($event.value)"
              >
                @for (option of field.options ?? []; track option.value) {
                  <mat-option [value]="option.value">{{
                    option.label
                  }}</mat-option>
                }
              </mat-select>
            }
            @case ('TextArea') {
              <textarea
                matInput
                [id]="fieldId()"
                [value]="value()"
                [disabled]="disabled()"
                [required]="field.required"
                (input)="readText($event)"
              ></textarea>
            }
            @default {
              <input
                matInput
                [id]="fieldId()"
                [type]="
                  field.control === 'NumberInput'
                    ? 'number'
                    : field.control === 'DatePicker'
                      ? 'date'
                      : 'text'
                "
                [value]="value()"
                [disabled]="disabled()"
                [required]="field.required"
                [attr.min]="field.min"
                [attr.max]="field.max"
                (input)="readText($event)"
              />
            }
          }
        </mat-form-field>
      }
    }
  `,
})
export class FieldControl implements FormValueControl<FieldValue> {
  readonly definition = input.required<FormFieldDefinition>();
  readonly fieldId = input.required<string>();
  readonly value = model<FieldValue>('');
  readonly disabled = input(false);
  readonly touch = output<void>();
  protected numberValue() {
    const value = this.value();
    return typeof value === 'number' ? value : 0;
  }
  protected readText(event: Event) {
    const target = event.target;
    if (!(
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
    ))
      return;
    this.value.set(
      this.definition().control === 'NumberInput'
        ? Number(target.value)
        : target.value,
    );
  }
}
