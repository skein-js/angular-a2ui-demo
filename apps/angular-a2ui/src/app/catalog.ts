import { AngularCatalog, createComponentImplementation } from '@a2ui/angular';
import { primitiveCatalogId } from '../../../../libs/contracts/src/composition';
import { primitiveDefinition } from './primitives/a2ui-definition';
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

export const shopCatalog = new AngularCatalog(primitiveCatalogId, '1.0', [
  createComponentImplementation(primitiveDefinition('Row'), RowElement),
  createComponentImplementation(primitiveDefinition('Column'), ColumnElement),
  createComponentImplementation(primitiveDefinition('Grid'), GridElement),
  createComponentImplementation(primitiveDefinition('Card'), CardElement),
  createComponentImplementation(primitiveDefinition('Tabs'), TabsElement),
  createComponentImplementation(
    primitiveDefinition('Accordion'),
    AccordionElement,
  ),
  createComponentImplementation(primitiveDefinition('Heading'), HeadingElement),
  createComponentImplementation(primitiveDefinition('Text'), TextElement),
  createComponentImplementation(primitiveDefinition('Divider'), DividerElement),
  createComponentImplementation(primitiveDefinition('Badge'), BadgeElement),
  createComponentImplementation(primitiveDefinition('Alert'), AlertElement),
  createComponentImplementation(primitiveDefinition('List'), ListElement),
  createComponentImplementation(
    primitiveDefinition('Statistic'),
    StatisticElement,
  ),
  createComponentImplementation(primitiveDefinition('Table'), TableElement),
  createComponentImplementation(primitiveDefinition('Chart'), ChartElement),
  createComponentImplementation(primitiveDefinition('Button'), ButtonElement),
  createComponentImplementation(primitiveDefinition('Form'), FormElement),
  createComponentImplementation(
    primitiveDefinition('TextInput'),
    TextInputElement,
  ),
  createComponentImplementation(
    primitiveDefinition('NumberInput'),
    NumberInputElement,
  ),
  createComponentImplementation(
    primitiveDefinition('TextArea'),
    TextAreaElement,
  ),
  createComponentImplementation(primitiveDefinition('Select'), SelectElement),
  createComponentImplementation(
    primitiveDefinition('MultiSelect'),
    MultiSelectElement,
  ),
  createComponentImplementation(
    primitiveDefinition('RadioGroup'),
    RadioGroupElement,
  ),
  createComponentImplementation(
    primitiveDefinition('Checkbox'),
    CheckboxElement,
  ),
  createComponentImplementation(primitiveDefinition('Switch'), SwitchElement),
  createComponentImplementation(
    primitiveDefinition('DatePicker'),
    DatePickerElement,
  ),
  createComponentImplementation(primitiveDefinition('Slider'), SliderElement),
]);
