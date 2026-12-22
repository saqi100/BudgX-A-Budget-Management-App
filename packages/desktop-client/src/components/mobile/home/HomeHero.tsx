import { Trans } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { FinancialText } from '#components/FinancialText';
import { ProgressBar } from '#components/mobile/ProgressBar';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCountUp } from '#hooks/useCountUp';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';
import { daysLeftInMonth } from '#util/daysLeft';

export function HomeHero({
  month,
  budgetType,
}: {
  month: string;
  budgetType: 'envelope' | 'tracking';
}) {
  const format = useFormat();
  const locale = useLocale();
  const isTracking = budgetType === 'tracking';
  const envPlanned = useSheetValue<'envelope-budget', 'total-budgeted'>(
    envelopeBudget.totalBudgeted,
  );
  const envSpent = useSheetValue<'envelope-budget', 'total-spent'>(
    envelopeBudget.totalSpent,
  );
  const trkPlanned = useSheetValue<'tracking-budget', 'total-budgeted'>(
    trackingBudget.totalBudgetedExpense,
  );
  const trkSpent = useSheetValue<'tracking-budget', 'total-spent'>(
    trackingBudget.totalSpent,
  );
  const planned = Math.abs(Number((isTracking ? trkPlanned : envPlanned) ?? 0));
  const spent = Math.abs(Number((isTracking ? trkSpent : envSpent) ?? 0));
  const left = planned - spent;
  const shownLeft = useCountUp(left, 'home-left');
  const perDay = Math.floor(shownLeft / daysLeftInMonth());
  const progress = planned > 0 ? Math.min(1, spent / planned) : 0;
  const endLabel = monthUtils.format(
    monthUtils.lastDayOfMonth(month),
    'd MMM',
    locale,
  );

  const isLoading = (isTracking ? trkPlanned : envPlanned) == null;

  return (
    <View
      data-testid="home-hero"
      style={{
        position: 'relative',
        overflow: 'hidden',
        marginTop: 4,
        borderRadius: 26,
        padding: '22px 22px 20px',
        color: theme.heroText,
        background: `linear-gradient(150deg, ${theme.heroBackgroundEnd}, ${theme.heroBackground} 65%)`,
      }}
    >
      <View
        aria-hidden
        className="fx-hero-glow"
        style={{
          position: 'absolute',
          top: -110,
          right: -80,
          width: 210,
          height: 210,
          borderRadius: 105,
          backgroundColor: theme.heroHighlight,
          opacity: 0.14,
        }}
      />
      <Text
        style={{
          fontSize: 13.5,
          fontWeight: 600,
          color: theme.heroTextSubdued,
        }}
      >
        {left >= 0 ? <Trans>Left to spend</Trans> : <Trans>Over plan by</Trans>}
      </Text>
      <PrivacyFilter>
        <FinancialText
          style={{
            fontSize: 44,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginTop: 4,
          }}
        >
          {isLoading ? (
            <span
              className="fx-shimmer"
              style={{
                display: 'block',
                width: 180,
                height: 44,
                margin: '6px 0',
                borderRadius: 12,
                opacity: 0.3,
              }}
            />
          ) : (
            format(Math.abs(shownLeft), 'financial-no-decimals')
          )}
        </FinancialText>
      </PrivacyFilter>
      <Text
        style={{ fontSize: 14.5, marginTop: 2, color: theme.heroTextLight }}
      >
        {left >= 0 ? (
          <Trans
            values={{
              perDay: format(perDay, 'financial-no-decimals'),
              endLabel,
            }}
            components={{
              hl: (
                <Text style={{ color: theme.heroHighlight, fontWeight: 700 }} />
              ),
            }}
          >
            {"That's <hl>{{perDay}}</hl> a day until {{endLabel}}"}
          </Trans>
        ) : (
          <Trans>Move money from another category to get back on plan.</Trans>
        )}
      </Text>
      <View style={{ marginTop: 18 }}>
        <ProgressBar
          value={progress}
          color={theme.heroHighlight}
          trackColor={theme.heroTrack}
          height={8}
        />
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginTop: 9,
          fontSize: 12.5,
          color: theme.heroTextSubdued,
        }}
      >
        <Text>
          <Trans>
            {{ spent: format(spent, 'financial-no-decimals') }} spent
          </Trans>
        </Text>
        <Text>
          <Trans>
            of {{ planned: format(planned, 'financial-no-decimals') }} planned
          </Trans>
        </Text>
      </View>
    </View>
  );
}
