import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { prewarmMonth } from '#components/budget/util';
import { MobilePageHeader, Page } from '#components/Page';
import { useLocale } from '#hooks/useLocale';
import { SheetNameProvider } from '#hooks/useSheetName';
import { useSpreadsheet } from '#hooks/useSpreadsheet';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { daysLeftInMonth } from '#util/daysLeft';

import { HomeHero } from './HomeHero';
import { OverspendCard } from './OverspendCard';
import { RecentActivity } from './RecentActivity';
import { TopCategories } from './TopCategories';

/** Home: how much is left to spend this month and what needs attention. */
export function HomePage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const month = monthUtils.currentMonth();
  const spreadsheet = useSpreadsheet();
  const [budgetTypePref] = useSyncedPref('budgetType');
  const budgetType = budgetTypePref === 'tracking' ? 'tracking' : 'envelope';

  useEffect(() => {
    void prewarmMonth(budgetType, spreadsheet, month);
  }, [budgetType, spreadsheet, month]);

  return (
    <Page
      header={
        <MobilePageHeader
          title={monthUtils.format(month, 'MMMM', locale)}
          subtitle={t('{{count}} days left', { count: daysLeftInMonth() })}
        />
      }
      padding={20}
    >
      <SheetNameProvider name={monthUtils.sheetForMonth(month)}>
        <View
          data-testid="home-page"
          className="fx-stagger"
          style={{ paddingBottom: 160, flexShrink: 0 }}
        >
          <HomeHero month={month} budgetType={budgetType} />
          <OverspendCard month={month} />
          <TopCategories month={month} isTracking={budgetType === 'tracking'} />
          <RecentActivity />
        </View>
      </SheetNameProvider>
    </Page>
  );
}
