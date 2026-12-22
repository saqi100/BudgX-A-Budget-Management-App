import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';
import type { Step } from 'react-joyride';

import * as monthUtils from '@actual-app/core/shared/months';

import { Link } from '#components/common/Link';

import type { TourId } from './TourProvider';

export const ADD_ACCOUNT_STEP_ID = 'add-account';

export type TourStepDeps = {
  navigate: (to: string) => void;
  budgetType: 'envelope' | 'tracking';
  isNarrowWidth: boolean;
};

/** BudgX's own pages, shown as centred cards so they work on any screen. */
function getFeatureSteps(): Step[] {
  const feature = (id: string, title: ReactNode, content: ReactNode): Step => ({
    id,
    target: 'body',
    placement: 'center',
    title,
    content,
  });
  return [
    feature(
      'feature-cards',
      <Trans>Credit Cards</Trans>,
      <Trans>
        See every card's credit used, limit and amount due. Choose the bank
        account you pay each card from, and bill payments are recorded as
        transfers, never as spending twice.
      </Trans>,
    ),
    feature(
      'feature-loans',
      <Trans>Loans</Trans>,
      <Trans>
        Add home, car or personal loans from your loan papers. BudgX works out
        the EMI schedule, what you have paid and what you still owe.
      </Trans>,
    ),
    feature(
      'feature-savings-fire',
      <Trans>Savings &amp; FIRE</Trans>,
      <Trans>
        Track deposits, PPF, mutual funds and more toward your goals. The FIRE
        calculator shows how much you need invested to stop depending on a
        salary, and at what age you could get there.
      </Trans>,
    ),
    feature(
      'feature-reports',
      <Trans>Reports</Trans>,
      <Trans>
        See where your money goes, income against spending and your net worth
        over time. Transfers and card payments are left out, so the numbers are
        real.
      </Trans>,
    ),
    feature(
      'feature-account',
      <Trans>Private to your account</Trans>,
      <Trans>
        Your budget is saved to your account a few seconds after each change, so
        it follows you to any device where you sign in.
      </Trans>,
    ),
  ];
}

function getDisplayedMonths(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-testid="selected-budget-month"]',
    ),
  )
    .map(element => element.dataset.month)
    .filter((month): month is string => Boolean(month));
}

// The budget summaries strip also renders the month before and after the
// displayed months (clipped by its container) so it can animate between
// months, so a summary being in the DOM does not mean it is on screen. Only
// target the current month while the month picker shows it as displayed, and
// otherwise fall back to the first displayed month.
function findBudgetSummary(): HTMLElement | null {
  const displayedMonths = getDisplayedMonths();
  const currentMonth = monthUtils.currentMonth();
  const month =
    displayedMonths.length === 0 || displayedMonths.includes(currentMonth)
      ? currentMonth
      : displayedMonths[0];

  return (
    document.querySelector<HTMLElement>(
      `[data-testid="budget-summary"][data-month="${month}"]`,
    ) ?? document.querySelector<HTMLElement>('[data-testid="budget-summary"]')
  );
}

// Must resolve within joyride's 5s beforeTimeout
function waitForElement(selector: string, timeoutMs = 4000): Promise<void> {
  return new Promise(resolve => {
    const start = Date.now();
    function check() {
      if (document.querySelector(selector) || Date.now() - start > timeoutMs) {
        resolve();
        return;
      }
      requestAnimationFrame(check);
    }
    check();
  });
}

/** Opens a screen and taps a sub-tab so each step shows the feature in use. */
function openScreen(
  navigate: TourStepDeps['navigate'],
  path: string,
  selector: string,
  tabIndex?: number,
) {
  return async () => {
    if (window.location.pathname !== path) {
      navigate(path);
    }
    await waitForElement(selector);
    if (tabIndex != null) {
      document
        .querySelectorAll<HTMLElement>(`${selector} [role="tab"]`)
        [tabIndex]?.click();
    }
  };
}

function getPhoneSteps(navigate: TourStepDeps['navigate']): Step[] {
  const budgetSwitch = '[data-testid="budget-view-switch"]';
  const accountsSwitch = '[data-testid="accounts-view-switch"]';
  const reportsSwitch = '[data-testid="reports-view-switch"]';
  return [
    {
      id: 'mobile-home',
      target: '[data-testid="home-hero"]',
      placement: 'bottom',
      before: openScreen(navigate, '/home', '[data-testid="home-hero"]'),
      title: <Trans>Home</Trans>,
      content: (
        <Trans>
          <strong>Left to spend</strong> is what is still free in this month's
          plan, and how much that is per day. Overspending shows up here with a{' '}
          <strong>Fix it</strong> button.
        </Trans>
      ),
    },
    {
      id: 'mobile-month',
      target: '[data-testid="mobile-month-selector"]',
      placement: 'bottom',
      before: openScreen(navigate, '/budget/details', budgetSwitch, 0),
      title: <Trans>Pick a month</Trans>,
      content: (
        <Trans>
          Use the arrows to move between months, or tap the month name to jump
          to any month. Every budget is planned month by month.
        </Trans>
      ),
    },
    {
      id: 'mobile-expenses',
      target: budgetSwitch,
      placement: 'bottom',
      before: openScreen(navigate, '/budget/details', budgetSwitch, 0),
      title: <Trans>Expenses</Trans>,
      content: (
        <Trans>
          Now on <strong>Expenses</strong>: your groups and categories. Tap an
          amount to set a budget, <strong>+ Add spending</strong> to record
          money spent, <strong>+ Category</strong> or{' '}
          <strong>+ Add group</strong> to add your own.
        </Trans>
      ),
    },
    {
      id: 'mobile-income',
      target: budgetSwitch,
      placement: 'bottom',
      before: openScreen(navigate, '/budget/details', budgetSwitch, 1),
      title: <Trans>Income</Trans>,
      content: (
        <Trans>
          <strong>Income</strong> lists salary and other money coming in. Use{' '}
          <strong>+ Add income source</strong> for rent, freelance work or
          interest.
        </Trans>
      ),
    },
    {
      id: 'mobile-accounts',
      target: accountsSwitch,
      placement: 'bottom',
      before: openScreen(navigate, '/accounts', accountsSwitch, 1),
      title: <Trans>Accounts</Trans>,
      content: (
        <Trans>
          We opened <strong>Cards</strong>: credit used, limit and amount due.
          <strong> Bank</strong> holds your accounts and <strong>Loans</strong>{' '}
          works out EMIs and what you still owe.
        </Trans>
      ),
    },
    {
      id: 'mobile-add',
      target: 'a[href="/add"]',
      placement: 'top',
      title: <Trans>Add money in or out</Trans>,
      content: (
        <Trans>
          Tap <strong>+</strong>, type the amount, pick a category and save.
          <strong> Activity</strong> lists everything you added, with search.
        </Trans>
      ),
    },
    {
      id: 'mobile-savings',
      target: '[data-testid="savings-view"] [role="tablist"]',
      placement: 'bottom',
      before: openScreen(
        navigate,
        '/savings',
        '[data-testid="savings-view"]',
        1,
      ),
      title: <Trans>Savings &amp; FIRE</Trans>,
      content: (
        <Trans>
          This is the <strong>FIRE</strong> calculator: how much you need
          invested to stop depending on a salary. <strong>Savings</strong>{' '}
          tracks deposits, PPF and funds toward your goals.
        </Trans>
      ),
    },
    {
      id: 'mobile-summary',
      target: reportsSwitch,
      placement: 'bottom',
      before: openScreen(navigate, '/reports', reportsSwitch, 0),
      title: <Trans>Insights</Trans>,
      content: (
        <Trans>
          <strong>Insights</strong> opens on <strong>Summary</strong>: your
          month at a glance, with a ring showing how much of your income is
          spent, left to spend and saved. <strong>Detailed</strong> has the
          charts and a calendar of money in and out each day.
        </Trans>
      ),
    },
    {
      id: 'mobile-help',
      target: 'body',
      placement: 'center',
      before: openScreen(navigate, '/home', '[data-testid="home-hero"]'),
      title: <Trans>You are all set</Trans>,
      content: (
        <Trans>
          Open <strong>More</strong> for accounts, bank statements, settings and
          the help guide. Your budget saves to your account automatically.
        </Trans>
      ),
    },
  ];
}

function getBudgetTourSteps({
  navigate,
  budgetType,
  isNarrowWidth,
}: TourStepDeps): Step[] {
  const welcome: Step = {
    id: 'welcome',
    target: 'body',
    placement: 'center',
    title: <Trans>Welcome to {{ appName: 'BudgX' }}!</Trans>,
    content: (
      <Trans>
        {{ appName: 'BudgX' }} is a smart app for budgeting and managing your
        finances. This short tour shows you around in a couple of minutes. Skip
        it any time, and replay it later from Help.
      </Trans>
    ),
  };

  if (isNarrowWidth) {
    return [welcome, ...getPhoneSteps(navigate)];
  }

  return [
    welcome,
    {
      id: 'budget-table',
      target: '[data-testid="budget-table"]',
      scrollTarget: '[data-testid="budget-table-scroll-container"]',
      placement: 'center',
      before: async () => {
        if (window.location.pathname !== '/budget') {
          navigate('/budget');
        }
        await waitForElement('[data-testid="budget-table"]');
      },
      title: <Trans>Your Budget</Trans>,
      content:
        budgetType === 'tracking' ? (
          <Trans>
            In a tracking budget, the amounts you budget are targets for your
            income and spending rather than envelopes of money. This approach is
            called{' '}
            <Link variant="external" to="/help/#budgeting">
              tracking budgeting
            </Link>
            . If you prefer, you can switch to{' '}
            <Link variant="external" to="/help/#budgeting">
              envelope budgeting
            </Link>{' '}
            in the settings.
          </Trans>
        ) : (
          <Trans>
            Categories in {{ appName: 'BudgX' }} work like virtual envelopes:
            you assign the money you already have to them, then spend from each
            envelope. This approach is called{' '}
            <Link variant="external" to="/help/#budgeting">
              envelope budgeting
            </Link>
            . If you prefer, you can switch to{' '}
            <Link variant="external" to="/help/#budgeting">
              tracking budgeting
            </Link>{' '}
            in the settings.
          </Trans>
        ),
    },
    {
      ...(budgetType === 'tracking'
        ? {
            title: <Trans>Saved This Month</Trans>,
            content: (
              <Trans>
                This summary compares your income and expenses to show how much
                you saved this month. Rather than rolling funds over, a tracking
                budget plans each month on its own.
              </Trans>
            ),
          }
        : {
            title: <Trans>To Budget</Trans>,
            content: (
              <Trans>
                The <strong>To Budget</strong> amount shows the money you have
                not assigned to a category yet. Aim to bring it to zero, so that
                all of your money has a job.
              </Trans>
            ),
          }),
      id: 'budget-summary',
      target: findBudgetSummary,
      placement: 'bottom',
    },
    {
      id: 'category',
      target: '[data-testid="category-name"]',
      placement: 'bottom',
      title: <Trans>Categories</Trans>,
      content: (
        <Trans>
          Each row in the budget is a category. Click the{' '}
          <strong>Budgeted</strong> amount to assign money to a category, and
          keep an eye on the <strong>Balance</strong> column to see how much is
          left to spend.
        </Trans>
      ),
    },
    {
      id: 'month-picker',
      target: '[data-testid="selected-budget-month"]',
      placement: 'bottom',
      title: <Trans>Month by Month</Trans>,
      content: (
        <Trans>
          Every month gets its own budget. Use the month picker to move between
          months, and the calendar icons on the left to choose how many months
          are shown side by side.
        </Trans>
      ),
    },
    {
      id: 'sidebar-navigation',
      target: '[data-testid="sidebar-primary-buttons"]',
      placement: 'right',
      title: <Trans>Getting Around</Trans>,
      content: (
        <Trans>
          Commonly used pages live in the sidebar, like your budget, reports,
          and scheduled transactions. Other less common ones are in{' '}
          <strong>Settings</strong>, such as the payees, rules and tags pages.
          You can also change these defaults in <strong>Settings</strong>.
        </Trans>
      ),
    },
    ...getFeatureSteps(),
    {
      id: ADD_ACCOUNT_STEP_ID,
      target: '[data-testid="sidebar-add-account"]',
      placement: 'right',
      title: <Trans>Add Your Accounts</Trans>,
      content: (
        <Trans>
          Transactions live in accounts, so adding your first account is the
          best way to get started with {{ appName: 'BudgX' }}. Click here to add
          one. You can enter transactions yourself, or{' '}
          <Link variant="external" to="/help/#importing">
            import a bank statement
          </Link>
          .
        </Trans>
      ),
    },
    {
      id: 'help-menu',
      target: '[data-testid="help-menu-button"]',
      placement: 'bottom-end',
      title: <Trans>Getting Help</Trans>,
      content: (
        <Trans>
          The Help menu is always here when you need it. Use it to replay this
          tour, read the help guide, or contact support.
        </Trans>
      ),
    },
  ];
}

const tourSteps: Record<TourId, (deps: TourStepDeps) => Step[]> = {
  'budget-tour': getBudgetTourSteps,
};

export function getTourSteps(tourId: TourId, deps: TourStepDeps): Step[] {
  return tourSteps[tourId](deps);
}
