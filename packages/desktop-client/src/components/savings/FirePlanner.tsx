import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import type { AccountEntity } from '@actual-app/core/types/models';

import { Link } from '#components/common/Link';
import { FIRE_SETTINGS_KEY } from '#components/creditcards/keys';
import {
  card,
  Field,
  moneyToText,
  parseMoney,
  readJson,
  row,
  today,
} from '#components/creditcards/shared';
import { ProgressTrack, StatGrid, StatTile } from '#components/creditcards/ui';
import { useFormat } from '#hooks/useFormat';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { aqlQuery } from '#queries/aqlQuery';

import { calculateFire } from './fire';
import { FireChart } from './FireChart';
import { savingType } from './savingTypes';

import type { SavingMeta } from './index';

type FireSettings = {
  monthlyExpenses?: number | null; // cents
  currentAge?: number | null;
  targetAge?: number | null;
  withdrawalRate?: number | null;
  inflation?: number | null;
  expectedReturn?: number | null; // null = weighted average of savings
  monthlyInvestment?: number | null; // null = sum of savings' monthly amounts
  yearlyStepUp?: number | null;
  subtractLoans?: boolean;
};

const DEFAULTS = {
  withdrawalRate: 3.5,
  inflation: 6,
  targetAge: 45,
  yearlyStepUp: 0,
};

/** Average monthly categorized spending over the last 12 months (cents). */
async function averageMonthlySpending() {
  const end = today();
  const start = new Date(Date.now() - 365 * 86400000)
    .toISOString()
    .slice(0, 10);
  const { data } = await aqlQuery(
    q('transactions')
      .filter({
        date: { $gte: start, $lte: end },
        'account.offbudget': false,
        'category.is_income': false,
        category: { $ne: null },
        amount: { $lt: 0 },
      })
      .calculate({ $sum: '$amount' }),
  );
  return Math.round(-Number(data ?? 0) / 12);
}

export function FirePlanner({
  savings,
  balances,
  loanTotal,
}: {
  savings: Array<{ account: AccountEntity; meta: SavingMeta }>;
  balances: Record<string, number>;
  loanTotal: number; // negative
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [pref, setPref] = useSyncedPref(FIRE_SETTINGS_KEY);
  const saved = readJson<FireSettings>(pref) ?? {};
  const [editing, setEditing] = useState(
    !saved.monthlyExpenses || !saved.currentAge,
  );
  const [estimating, setEstimating] = useState(false);

  const counted = savings.filter(s => s.meta.countForFire);
  const countedTotal = counted.reduce(
    (sum, s) => sum + Math.max(0, balances[s.account.id] ?? 0),
    0,
  );
  const weightedReturn =
    countedTotal > 0
      ? counted.reduce(
          (sum, s) =>
            sum +
            Math.max(0, balances[s.account.id] ?? 0) *
              (s.meta.returnPercent ?? savingType(s.meta.type).defaultReturn),
          0,
        ) / countedTotal
      : 10;
  const sumMonthly = counted.reduce((sum, s) => sum + (s.meta.monthly ?? 0), 0);

  // Form fields (text), seeded from saved settings.
  const [expenses, setExpenses] = useState(moneyToText(saved.monthlyExpenses));
  const [age, setAge] = useState(saved.currentAge?.toString() ?? '');
  const [targetAge, setTargetAge] = useState(
    String(saved.targetAge ?? DEFAULTS.targetAge),
  );
  const [swr, setSwr] = useState(
    String(saved.withdrawalRate ?? DEFAULTS.withdrawalRate),
  );
  const [inflation, setInflation] = useState(
    String(saved.inflation ?? DEFAULTS.inflation),
  );
  const [ret, setRet] = useState(saved.expectedReturn?.toString() ?? '');
  const [invest, setInvest] = useState(moneyToText(saved.monthlyInvestment));
  const [stepUp, setStepUp] = useState(
    String(saved.yearlyStepUp ?? DEFAULTS.yearlyStepUp),
  );
  const [subtractLoans, setSubtractLoans] = useState(
    saved.subtractLoans ?? false,
  );
  const [error, setError] = useState('');

  const estimate = async () => {
    setEstimating(true);
    try {
      setExpenses(moneyToText(await averageMonthlySpending()));
    } finally {
      setEstimating(false);
    }
  };

  const save = () => {
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    const settings: FireSettings = {
      monthlyExpenses: parseMoney(expenses) ?? null,
      currentAge: num(age),
      targetAge: num(targetAge),
      withdrawalRate: num(swr),
      inflation: num(inflation),
      expectedReturn: num(ret),
      monthlyInvestment: invest.trim() ? (parseMoney(invest) ?? null) : null,
      yearlyStepUp: num(stepUp),
      subtractLoans,
    };
    const bad = [
      settings.currentAge,
      settings.targetAge,
      settings.withdrawalRate,
      settings.inflation,
      settings.expectedReturn,
      settings.yearlyStepUp,
    ].some(v => v != null && !Number.isFinite(v));
    if (
      !settings.monthlyExpenses ||
      !settings.currentAge ||
      bad ||
      parseMoney(expenses) === undefined
    ) {
      return setError(t('Enter your monthly expenses and age as numbers.'));
    }
    if ((settings.withdrawalRate ?? 0) <= 0) {
      return setError(t('The withdrawal rate must be above 0%.'));
    }
    setError('');
    setPref(JSON.stringify(settings));
    setEditing(false);
  };

  const ready = Boolean(saved.monthlyExpenses && saved.currentAge);
  const currentSavings = countedTotal + (saved.subtractLoans ? loanTotal : 0);
  const result = ready
    ? calculateFire({
        monthlyExpenses: saved.monthlyExpenses ?? 0,
        currentAge: saved.currentAge ?? 30,
        targetAge: saved.targetAge ?? DEFAULTS.targetAge,
        withdrawalRate: saved.withdrawalRate ?? DEFAULTS.withdrawalRate,
        inflation: saved.inflation ?? DEFAULTS.inflation,
        expectedReturn:
          saved.expectedReturn ?? Math.round(weightedReturn * 10) / 10,
        currentSavings: Math.max(0, currentSavings),
        monthlyInvestment: saved.monthlyInvestment ?? sumMonthly,
        yearlyStepUp: saved.yearlyStepUp ?? DEFAULTS.yearlyStepUp,
      })
    : null;
  const money = (v: number) => format(v, 'financial-no-decimals');
  const years = (y: number) =>
    y < 1
      ? t('{{months}} months', { months: Math.ceil(y * 12) })
      : t('{{years}} years', { years: Math.round(y * 10) / 10 });

  return (
    <View style={card}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: 600, fontSize: 16 }}>
          <Trans>FIRE calculator</Trans>
        </Text>
        {!editing && (
          <Button onPress={() => setEditing(true)}>
            <Trans>Change assumptions</Trans>
          </Button>
        )}
      </View>

      <details style={{ color: theme.pageTextLight, lineHeight: 1.5 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          <Trans>How FIRE works</Trans>
        </summary>
        <View style={{ gap: 8, marginTop: 8 }}>
          <Text>
            <Trans>
              FIRE means Financial Independence, Retire Early: having enough
              invested that it pays your living costs for life, so working
              becomes a choice.
            </Trans>
          </Text>
          <Text>
            <Trans>
              Your FIRE number is your yearly expenses divided by the safe
              withdrawal rate. For example, ₹50,000 a month is ₹6,00,000 a year;
              at 3.5% you need about ₹1.71 crore. Inflation raises this number
              every year.
            </Trans>
          </Text>
          <Text>
            <Trans>
              Savings marked "Count toward my FIRE number" are added up. Each
              month BudgX grows them by the expected return and adds what you
              invest, raising that amount yearly by your step-up. The month your
              savings pass the FIRE number is your FIRE age.
            </Trans>
          </Text>
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>
              These are estimates from your assumptions, not financial advice.
            </Trans>{' '}
            <Link variant="external" to="/help/#savings-fire">
              <Trans>Read the full guide</Trans>
            </Link>
          </Text>
        </View>
      </details>

      {editing && (
        <View style={{ gap: 12 }}>
          <View style={row}>
            <Field label={t('Monthly expenses today')}>
              <Input
                value={expenses}
                onChangeValue={setExpenses}
                inputMode="decimal"
              />
            </Field>
            <Button onPress={estimate} isDisabled={estimating}>
              {estimating ? t('Calculating…') : t('Use my last 12 months')}
            </Button>
            <Field label={t('Your age')}>
              <Input value={age} onChangeValue={setAge} inputMode="numeric" />
            </Field>
            <Field label={t('Retire by age')}>
              <Input
                value={targetAge}
                onChangeValue={setTargetAge}
                inputMode="numeric"
              />
            </Field>
          </View>
          <View style={row}>
            <Field label={t('Safe withdrawal rate (%)')}>
              <Input value={swr} onChangeValue={setSwr} inputMode="decimal" />
            </Field>
            <Field label={t('Inflation (%)')}>
              <Input
                value={inflation}
                onChangeValue={setInflation}
                inputMode="decimal"
              />
            </Field>
            <Field label={t('Expected return (%)')}>
              <Input
                value={ret}
                onChangeValue={setRet}
                inputMode="decimal"
                placeholder={t('{{rate}} (your savings mix)', {
                  rate: Math.round(weightedReturn * 10) / 10,
                })}
              />
            </Field>
            <Field label={t('Invested each month')}>
              <Input
                value={invest}
                onChangeValue={setInvest}
                inputMode="decimal"
                placeholder={t('{{amount}} (from your savings)', {
                  amount: moneyToText(sumMonthly) || '0',
                })}
              />
            </Field>
            <Field label={t('Yearly step-up (%)')}>
              <Input
                value={stepUp}
                onChangeValue={setStepUp}
                inputMode="decimal"
              />
            </Field>
          </View>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={subtractLoans}
              onChange={e => setSubtractLoans(e.target.checked)}
            />
            <Trans>Subtract what I still owe on loans</Trans>
          </label>
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>
              "Use my last 12 months" averages categorized spending on budget
              accounts. A 3.5% withdrawal rate is a common, cautious choice for
              India, where inflation is higher; 4% is the classic rule.
            </Trans>
          </Text>
          {error && <Text style={{ color: theme.errorText }}>{error}</Text>}
          <View style={row}>
            <Button variant="primary" onPress={save}>
              <Trans>Calculate</Trans>
            </Button>
            {ready && (
              <Button onPress={() => setEditing(false)}>
                <Trans>Cancel</Trans>
              </Button>
            )}
          </View>
        </View>
      )}

      {!editing && result && (
        <View style={{ gap: 14 }}>
          <StatGrid>
            <StatTile
              accent
              label={t("Your FIRE number (today's money)")}
              value={money(result.fireNumber)}
            />
            <StatTile
              label={t('At age {{age}}, with inflation', {
                age: saved.targetAge ?? DEFAULTS.targetAge,
              })}
              value={money(result.fireNumberAtTarget)}
            />
            <StatTile
              label={t('Saved toward it')}
              value={money(Math.max(0, currentSavings))}
            />
            <StatTile
              label={t('FIRE age at this rate')}
              value={
                result.fireAge == null
                  ? '—'
                  : String(Math.floor(result.fireAge))
              }
              hint={
                result.yearsToFire != null && result.yearsToFire > 0
                  ? t('in {{time}}', { time: years(result.yearsToFire) })
                  : undefined
              }
            />
          </StatGrid>
          <View style={{ gap: 6 }}>
            <ProgressTrack
              percent={result.progress * 100}
              label={t('Progress to FIRE')}
            />
            <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
              {t('{{percent}}% of the way to FIRE', {
                percent: Math.round(result.progress * 1000) / 10,
              })}
            </Text>
          </View>
          <FireChart
            data={result.yearly}
            targetAge={saved.targetAge ?? DEFAULTS.targetAge}
          />
          <View style={{ gap: 6 }}>
            <Text>
              {result.fireAge == null
                ? t(
                    "At this rate you won't reach FIRE within 60 years. Invest more each month or lower expenses.",
                  )
                : result.yearsToFire === 0
                  ? t('You have reached FIRE. 🎉')
                  : t(
                      'At this rate you reach FIRE in {{time}}, at about age {{age}}.',
                      {
                        time: years(result.yearsToFire ?? 0),
                        age: Math.floor(result.fireAge),
                      },
                    )}
            </Text>
            {result.monthlyNeededForTarget != null &&
              result.yearsToFire !== 0 && (
                <Text>
                  {t('To retire by {{age}}, invest about {{amount}} a month.', {
                    age: saved.targetAge ?? DEFAULTS.targetAge,
                    amount: money(result.monthlyNeededForTarget),
                  })}
                </Text>
              )}
            <Text>
              {result.hasCoastFire
                ? t(
                    "You've hit Coast FIRE: with no more investing, today's savings grow to your target by {{age}}.",
                    {
                      age: saved.targetAge ?? DEFAULTS.targetAge,
                    },
                  )
                : t(
                    'Coast FIRE number: {{amount}}. Reach it and your savings grow to your target by {{age}} with no more investing.',
                    {
                      amount: money(result.coastFireNumber),
                      age: saved.targetAge ?? DEFAULTS.targetAge,
                    },
                  )}
            </Text>
            <Text style={{ color: theme.pageTextSubdued }}>
              {t(
                'Lean FIRE (70% of expenses): {{lean}} · Fat FIRE (150%): {{fat}}',
                {
                  lean: money(result.leanFireNumber),
                  fat: money(result.fatFireNumber),
                },
              )}
            </Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text style={{ fontWeight: 600 }}>
              <Trans>Projection</Trans>
            </Text>
            <View
              style={{
                ...row,
                flexWrap: 'nowrap',
                color: theme.pageTextSubdued,
              }}
            >
              <Text style={{ width: 60 }}>
                <Trans>Age</Trans>
              </Text>
              <Text style={{ width: 170, textAlign: 'right' }}>
                <Trans>Your savings</Trans>
              </Text>
              <Text style={{ width: 170, textAlign: 'right' }}>
                <Trans>FIRE number then</Trans>
              </Text>
            </View>
            {result.projection.map(p => (
              <View key={p.age} style={{ ...row, flexWrap: 'nowrap' }}>
                <Text style={{ width: 60 }}>{p.age}</Text>
                <Text
                  style={{
                    width: 170,
                    textAlign: 'right',
                    color:
                      p.savings >= p.needed ? theme.noticeTextLight : undefined,
                  }}
                >
                  {money(p.savings)}
                </Text>
                <Text style={{ width: 170, textAlign: 'right' }}>
                  {money(p.needed)}
                </Text>
              </View>
            ))}
          </View>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
            {t(
              'Assumes {{ret}}% return, {{inf}}% inflation and a {{swr}}% withdrawal rate. Only savings marked "count toward FIRE" are included. These are estimates, not advice.',
              {
                ret:
                  saved.expectedReturn ?? Math.round(weightedReturn * 10) / 10,
                inf: saved.inflation ?? DEFAULTS.inflation,
                swr: saved.withdrawalRate ?? DEFAULTS.withdrawalRate,
              },
            )}
          </Text>
        </View>
      )}
    </View>
  );
}
