import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCheveronRight } from '@actual-app/components/icons/v1';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { Toggle } from '@actual-app/components/toggle';
import { View } from '@actual-app/components/view';
import { getCurrency } from '@actual-app/core/shared/currencies';
import { numberFormats } from '@actual-app/core/shared/util';

import { SECTION_LABEL_STYLE } from '#components/mobile/budget/ExpenseGroupListItem';
import { useTour } from '#components/tour/TourProvider';
import { useNavigate } from '#hooks/useNavigate';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { themeOptions, useTheme } from '#style';
import { isMotionEnabled, setMotionEnabled } from '#style/motion';

/**
 * The first Settings page: the settings people change most,
 * grouped as Personalise, Money and Data. Each row opens the full
 * setting; everything else stays in the sections below.
 */
export function MobileSettingsOverview() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { startTour } = useTour();
  const [themeName] = useTheme();
  const [currencyCode] = useSyncedPref('defaultCurrencyCode');
  const [numberFormat] = useSyncedPref('numberFormat');
  const [hideFraction, setHideFraction] = useSyncedPref('hideFraction');
  const [isMotionOn, setMotionOn] = useState(isMotionEnabled);

  const themeLabel =
    themeName === 'auto'
      ? t('Follow device')
      : (themeOptions.find(([id]) => id === themeName)?.[1] ?? themeName);
  const currency = currencyCode ? getCurrency(currencyCode) : null;
  const formatLabel =
    numberFormats.find(option => option.value === (numberFormat || 'comma-dot'))
      ?.label ?? '';
  const openGeneral = () => navigate('/settings/general');

  return (
    <View className="fx-stagger" style={{ gap: 18 }}>
      <Group title={t('Preferences')}>
        <Row
          label={t('Appearance')}
          value={themeLabel}
          onPress={() => navigate('/settings/display')}
        />
        <Row
          label={t('Currency')}
          value={currency ? `${currency.symbol} ${currency.code}` : t('None')}
          onPress={openGeneral}
        />
        <Row
          label={t('Number format')}
          value={formatLabel}
          onPress={openGeneral}
        />
        <Row label={t('Language')} onPress={openGeneral} />
        <Row label={t('Show paise and cents')}>
          <Toggle
            id="settings-show-cents"
            aria-label={t('Show paise and cents')}
            isOn={String(hideFraction) !== 'true'}
            onToggle={on => setHideFraction(String(!on))}
          />
        </Row>
        <Row label={t('Animations')}>
          <Toggle
            id="settings-animations"
            aria-label={t('Animations')}
            isOn={isMotionOn}
            onToggle={on => {
              setMotionEnabled(on);
              setMotionOn(on);
            }}
          />
        </Row>
      </Group>
      <Group title={t('Data')}>
        <Row
          label={t('Export budget')}
          hint={t('A backup file you can open in BudgX on a computer')}
          onPress={() => navigate('/settings/general#export')}
        />
        <Row
          label={t('Advanced settings')}
          hint={t('Repair and reset')}
          onPress={() => navigate('/settings/advanced')}
        />
      </Group>
      <Group title={t('Help')}>
        <Row
          label={t('Help guide')}
          onPress={() => window.Actual.openURLInBrowser('/help/')}
        />
        <Row label={t('Take the tour')} onPress={() => startTour()} />
      </Group>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <View style={SECTION_LABEL_STYLE}>
        <Text>{title}</Text>
      </View>
      <View className="fx-list">{children}</View>
    </View>
  );
}

type RowProps = {
  label: string;
  hint?: string;
  value?: string;
  action?: string;
  onPress?: () => void;
  children?: ReactNode;
};

function Row({ label, hint, value, action, onPress, children }: RowProps) {
  const content = (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: 500, textAlign: 'left' }}>
          {label}
        </Text>
        {hint && (
          <Text
            style={{
              fontSize: 12,
              color: theme.pageTextSubdued,
              textAlign: 'left',
            }}
          >
            {hint}
          </Text>
        )}
      </View>
      {children ?? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minWidth: 0,
          }}
        >
          {value && (
            <Text
              style={{
                fontSize: 13,
                color: theme.pageTextSubdued,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {value}
            </Text>
          )}
          {action && (
            <Text style={{ fontSize: 13, fontWeight: 600 }}>{action}</Text>
          )}
          <SvgCheveronRight
            width={12}
            height={12}
            style={{ color: theme.pageTextSubdued, flexShrink: 0 }}
          />
        </View>
      )}
    </>
  );
  const rowStyle = {
    display: 'flex',
    flexDirection: 'row' as const,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 50,
    padding: '10px 14px',
    width: '100%',
    borderRadius: 0,
  };
  return onPress ? (
    <Button
      variant="bare"
      className="fx-list-row"
      style={rowStyle}
      onPress={onPress}
    >
      {content}
    </Button>
  ) : (
    <View className="fx-list-row" style={rowStyle}>
      {content}
    </View>
  );
}
