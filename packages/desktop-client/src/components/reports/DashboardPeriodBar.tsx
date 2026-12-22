import { Dialog, DialogTrigger } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgQuestion } from '@actual-app/components/icons/v1';
import { Paragraph } from '@actual-app/components/paragraph';
import { Popover } from '@actual-app/components/popover';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { IntervalSelector } from './IntervalSelector';
import type { ReportInterval } from './reportInterval';

type DashboardPeriodBarProps = {
  interval: ReportInterval | null;
  onChange: (interval: ReportInterval | null) => void;
};

/**
 * The dashboard's interval switch. "As saved" shows every widget with its own
 * range; an interval shows totals for the current period and trends by that
 * interval, without changing what is saved.
 */
export function DashboardPeriodBar({
  interval,
  onChange,
}: DashboardPeriodBarProps) {
  const { t } = useTranslation();

  const hint: Record<ReportInterval, string> = {
    Daily: t('Totals for today, trends over the last 30 days.'),
    Weekly: t('Totals for this week, trends over the last 12 weeks.'),
    Monthly: t('Totals for this month, trends over the last 12 months.'),
    Quarterly: t('Totals for this quarter, trends over the last 8 quarters.'),
    Yearly: t('Totals for this year, trends over the last 5 years.'),
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
        padding: '4px 0 12px',
      }}
    >
      <IntervalSelector
        value={interval}
        onChange={onChange}
        noneLabel={t('As saved')}
      />
      <Text
        style={{
          color: theme.pageTextSubdued,
          fontSize: 13,
          flex: '1 1 200px',
        }}
      >
        {interval
          ? hint[interval]
          : t('Each widget shows the range it was saved with.')}
      </Text>
      <DialogTrigger>
        <Button variant="bare" aria-label={t('How the dashboard works')}>
          <SvgQuestion width={14} height={14} />
        </Button>
        <Popover placement="bottom end">
          <Dialog style={{ outline: 'none' }}>
            <View style={{ padding: 16, maxWidth: 340, gap: 8 }}>
              <Text style={{ fontWeight: 600 }}>
                <Trans>How the dashboard works</Trans>
              </Text>
              <Paragraph style={{ margin: 0 }}>
                <Trans>
                  Pick an interval to see every total for the current period and
                  every trend by that interval. Choose "As saved" to see each
                  widget with its own range.
                </Trans>
              </Paragraph>
              <Paragraph style={{ margin: 0 }}>
                <Trans>
                  Use "Add new widget" for more reports. In "Edit dashboard",
                  drag a card by its header to move it, or open its menu to
                  remove it.
                </Trans>
              </Paragraph>
            </View>
          </Dialog>
        </Popover>
      </DialogTrigger>
    </View>
  );
}
