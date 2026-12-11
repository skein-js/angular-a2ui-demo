/** These send concrete shop requests; writes still require the owner's approval. */
export const shopShortcuts = [
  {
    label: 'November expenses',
    prompt: 'Where did the shop’s money go in November?',
    icon: '◔',
  },
  {
    label: 'Low stock',
    prompt: 'Which products need replenishing?',
    icon: '▤',
  },
  {
    label: 'Compare rice suppliers',
    prompt: 'Compare supplier offers for 2 kg rice.',
    icon: '⇄',
  },
  {
    label: 'Draft rice order',
    prompt:
      'Create a purchase order for 24 bags of 2 kg rice from East Market Wholesale.',
    icon: '+',
  },
  {
    label: 'Unpaid invoices',
    prompt:
      'Show unpaid supplier invoices and their balances, ordered by due date.',
    icon: '▧',
  },
  {
    label: 'Compare monthly sales',
    prompt: 'Compare October and November revenue and gross profit.',
    icon: '↗',
  },
  {
    label: 'Review budgets',
    prompt:
      'Compare November expenses with budgets and highlight overspending.',
    icon: '◎',
  },
  {
    label: 'Find customer orders',
    prompt:
      'Help me find a customer order to review or cancel. Ask for the customer or order ID.',
    icon: '⌕',
  },
  {
    label: 'Receive a delivery',
    prompt:
      'Help me receive a purchase order. Ask for the order ID, check its status, and prepare it for approval.',
    icon: '↓',
  },
] as const;
