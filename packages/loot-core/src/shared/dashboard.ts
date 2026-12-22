import type { NewDashboardWidgetEntity } from '#types/models';

// The dashboard a new budget starts with, and what "Reset to default"
// restores: the few numbers most people check, with room to add more widgets.
export const DEFAULT_DASHBOARD_STATE: NewDashboardWidgetEntity[] = [
  // Top row: money in, money out, and what was kept, this year so far.
  {
    type: 'summary-card',
    width: 4,
    height: 2,
    x: 0,
    y: 0,
    meta: {
      name: 'Income',
      content: JSON.stringify({
        type: 'sum',
        fontSize: 20,
      }),
      timeFrame: {
        start: '2024-01-01',
        end: '2024-12-31',
        mode: 'yearToDate',
      },
      conditions: [
        {
          field: 'amount',
          op: 'gt',
          value: 0,
        },
        {
          field: 'account',
          op: 'onBudget',
          value: '',
        },
        {
          field: 'transfer',
          op: 'is',
          value: false,
        },
      ],
      conditionsOp: 'and',
    },
  },
  {
    type: 'summary-card',
    width: 4,
    height: 2,
    x: 4,
    y: 0,
    meta: {
      name: 'Expenses',
      content: JSON.stringify({
        type: 'sum',
        fontSize: 20,
      }),
      timeFrame: {
        start: '2024-01-01',
        end: '2024-12-31',
        mode: 'yearToDate',
      },
      conditions: [
        {
          field: 'amount',
          op: 'lt',
          value: 0,
        },
        {
          field: 'account',
          op: 'onBudget',
          value: '',
        },
        {
          field: 'transfer',
          op: 'is',
          value: false,
        },
      ],
      conditionsOp: 'and',
    },
  },
  {
    type: 'summary-card',
    width: 4,
    height: 2,
    x: 8,
    y: 0,
    meta: {
      name: 'Net Savings',
      content: JSON.stringify({
        type: 'sum',
        fontSize: 20,
      }),
      timeFrame: {
        start: '2024-01-01',
        end: '2024-12-31',
        mode: 'yearToDate',
      },
      conditions: [
        {
          field: 'account',
          op: 'onBudget',
          value: '',
        },
        {
          field: 'transfer',
          op: 'is',
          value: false,
        },
      ],
      conditionsOp: 'and',
    },
  },
  // Second row: where the money stands and how it moved.
  {
    type: 'net-worth-card',
    width: 6,
    height: 3,
    x: 0,
    y: 2,
    meta: null,
  },
  {
    type: 'cash-flow-card',
    width: 6,
    height: 3,
    x: 6,
    y: 2,
    meta: {
      timeFrame: {
        start: '2024-01-01',
        end: '2024-12-31',
        mode: 'yearToDate',
      },
    },
  },
  // Third row: this month's spending against the budget.
  {
    type: 'spending-card',
    width: 12,
    height: 3,
    x: 0,
    y: 5,
    meta: {
      name: 'Spending vs. Budget',
      mode: 'budget',
    },
  },
  // Fourth row: money in and out on each day of the month.
  {
    type: 'calendar-card',
    width: 12,
    height: 4,
    x: 0,
    y: 8,
    meta: {
      name: 'Transaction Calendar',
      timeFrame: {
        start: '2024-01-01',
        end: '2024-03-31',
        mode: 'sliding-window',
      },
      conditions: [{ field: 'transfer', op: 'is', value: false }],
      conditionsOp: 'and',
    },
  },
];
