import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { LineIcon } from '#components/mobile/LineIcon';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useOverspentCategories } from '#hooks/useOverspentCategories';

import { FixOverspendSheet } from './FixOverspendSheet';

/** Names the category that is over its limit the most, with a way to fix it. */
export function OverspendCard({ month }: { month: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const [isFixing, setIsFixing] = useState(false);
  const { categories, amountsByCategory } = useOverspentCategories({ month });
  const worst = [...categories].sort(
    (a, b) =>
      (amountsByCategory.get(a.id) ?? 0) - (amountsByCategory.get(b.id) ?? 0),
  )[0];
  if (!worst) return null;
  const over = Math.abs(amountsByCategory.get(worst.id) ?? 0);
  const nextMonth = monthUtils.format(
    monthUtils.nextMonth(month),
    'MMMM',
    locale,
  );

  return (
    <View
      data-testid="home-overspend"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 14,
        padding: '15px 16px',
        borderRadius: 18,
        backgroundColor: theme.errorBackground,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          flexShrink: 0,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.inverseText,
          backgroundColor: theme.errorBorder,
        }}
      >
        <LineIcon size={20} strokeWidth={2.4}>
          <path d="M12 7v6M12 16.8v.2" />
          <path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        </LineIcon>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <PrivacyFilter>
          <Text style={{ fontSize: 14.5, fontWeight: 700 }}>
            <Trans>
              {{ name: worst.name }} is{' '}
              {{ amount: format(over, 'financial-no-decimals') }} over
            </Trans>
          </Text>
        </PrivacyFilter>
        <Text style={{ fontSize: 14, lineHeight: 1.4 }}>
          {t('Move money from another category, or carry it to {{month}}.', {
            month: nextMonth,
          })}
        </Text>
      </View>
      <Button
        variant="bare"
        className="fx-press"
        onPress={() => setIsFixing(true)}
        style={{
          minHeight: 44,
          padding: '10px 14px',
          borderRadius: 12,
          flexShrink: 0,
          fontSize: 13.5,
          fontWeight: 700,
          color: theme.inverseText,
          backgroundColor: theme.inverseBackground,
        }}
      >
        <Trans>Fix it</Trans>
      </Button>
      <FixOverspendSheet
        isOpen={isFixing}
        onClose={() => setIsFixing(false)}
        category={worst}
        over={over}
        month={month}
        nextMonthName={nextMonth}
      />
    </View>
  );
}
