import { expect, test } from 'vitest';
import { GeminiArguments } from '../../src/workflow/gemini-arguments';

test('reconstructs typed arguments, array members, and split strings without prototype writes', () => {
  const args = new GeminiArguments();
  args.add({ jsonPath: '$.emptyComponents[]' });
  args.add({ jsonPath: '$.components[0]', stringValue: 'Heading' });
  args.add({ jsonPath: '$.components[]' });
  args.add({ jsonPath: '$.quantity', numberValue: 0 });
  args.add({ jsonPath: '$.approved', boolValue: false });
  args.add({ jsonPath: '$.expenseId', nullValue: null });
  args.add({ jsonPath: '$.title', stringValue: 'Nairo', willContinue: true });
  args.add({ jsonPath: '$.title', stringValue: 'bi' });
  expect(args.values).toEqual({
    emptyComponents: [],
    components: ['Heading'],
    quantity: 0,
    approved: false,
    expenseId: null,
    title: 'Nairobi',
  });
  expect(() =>
    args.add({ jsonPath: '$.__proto__.polluted', boolValue: true }),
  ).toThrow('Unsafe');
  expect(() =>
    args.add({ jsonPath: '$.components[100000]', stringValue: 'Heading' }),
  ).toThrow('too large');
});

test('requires the final string fragment before completing a tool call', () => {
  const args = new GeminiArguments();
  args.add({ jsonPath: '$.title', stringValue: 'Monthly', willContinue: true });
  expect(() => args.complete()).toThrow('incomplete string arguments');
  args.add({ jsonPath: '$.title', stringValue: ' report' });
  expect(args.complete()).toEqual({ title: 'Monthly report' });
});
