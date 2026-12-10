import { defineCatalog } from '@json-render/core';
import type { ComponentRegistry } from 'ngx-json-render';
import { schema } from 'ngx-json-render/schema';
import {
  primitiveSchemas,
  containerNames,
  dataset,
  fieldValue,
  type PrimitiveName,
} from '../../../../libs/contracts/src/ui-primitives';
import { uiActionRequest } from '../../../../libs/contracts/src/composition';
import { RowElement } from './primitives/row-element';
import { ColumnElement } from './primitives/column-element';
import { GridElement } from './primitives/grid-element';
import { CardElement } from './primitives/card-element';
import { TabsElement } from './primitives/tabs-element';
import { AccordionElement } from './primitives/accordion-element';
import { HeadingElement } from './primitives/heading-element';
import { TextElement } from './primitives/text-element';
import { DividerElement } from './primitives/divider-element';
import { BadgeElement } from './primitives/badge-element';
import { AlertElement } from './primitives/alert-element';
import { ListElement } from './primitives/list-element';
import { StatisticElement } from './primitives/statistic-element';
import { TableElement } from './primitives/table-element';
import { ChartElement } from './primitives/chart-element';
import { ButtonElement } from './primitives/button-element';
import { FormElement } from './primitives/form-element';
import { TextInputElement } from './primitives/text-input-element';
import { NumberInputElement } from './primitives/number-input-element';
import { TextAreaElement } from './primitives/text-area-element';
import { SelectElement } from './primitives/select-element';
import { MultiSelectElement } from './primitives/multi-select-element';
import { RadioGroupElement } from './primitives/radio-group-element';
import { CheckboxElement } from './primitives/checkbox-element';
import { SwitchElement } from './primitives/switch-element';
import { DatePickerElement } from './primitives/date-picker-element';
import { SliderElement } from './primitives/slider-element';

// Descriptions come from Zod; prompt guidance and runtime props share one source of truth.
export const catalog = defineCatalog(schema, {
  components: Object.fromEntries(
    Object.entries(primitiveSchemas).map(([name, props]) => [
      name,
      {
        props: props.extend({
          data: dataset.optional(),
          value: fieldValue.optional(),
        }),
        slots: containerNames.includes(name as PrimitiveName)
          ? ['default']
          : [],
        description: props.description ?? name,
      },
    ]),
  ),
  actions: {
    shop_action: {
      params: uiActionRequest,
      description: 'Submit a saved shop action with validated form values.',
    },
  },
});
export const registry = {
  Row: RowElement,
  Column: ColumnElement,
  Grid: GridElement,
  Card: CardElement,
  Tabs: TabsElement,
  Accordion: AccordionElement,
  Heading: HeadingElement,
  Text: TextElement,
  Divider: DividerElement,
  Badge: BadgeElement,
  Alert: AlertElement,
  List: ListElement,
  Statistic: StatisticElement,
  Table: TableElement,
  Chart: ChartElement,
  Button: ButtonElement,
  Form: FormElement,
  TextInput: TextInputElement,
  NumberInput: NumberInputElement,
  TextArea: TextAreaElement,
  Select: SelectElement,
  MultiSelect: MultiSelectElement,
  RadioGroup: RadioGroupElement,
  Checkbox: CheckboxElement,
  Switch: SwitchElement,
  DatePicker: DatePickerElement,
  Slider: SliderElement,
} satisfies ComponentRegistry;
