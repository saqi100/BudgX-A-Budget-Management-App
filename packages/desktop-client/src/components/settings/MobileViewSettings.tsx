import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  SvgCheckmark,
  SvgCheveronDown,
  SvgCheveronUp,
  SvgDashboard,
  SvgTuning,
  SvgViewTile,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { Toggle } from '@actual-app/components/toggle';
import { radius } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import {
  layoutMobileNav,
  MOBILE_VIEW_MODES,
} from '#components/mobile/viewMode';
import type { MobileViewMode } from '#components/mobile/viewMode';
import { useMobileViewMode } from '#hooks/useMobileViewMode';

/** Lets the user choose which tabs the phone layout shows. */
export function MobileViewSettings() {
  const { t } = useTranslation();
  const {
    mode,
    setMode,
    availableModules,
    enabledModules,
    setModuleEnabled,
    details,
  } = useMobileViewMode();

  const presets: Record<
    MobileViewMode,
    { title: string; description: string; Icon: typeof SvgDashboard }
  > = {
    basic: {
      title: t('Basic'),
      description: t('Budget, bank & cards, savings and reports.'),
      Icon: SvgDashboard,
    },
    advanced: {
      title: t('Advanced'),
      description: t(
        'Every tab: savings & FIRE, loans, schedules, payees and more.',
      ),
      Icon: SvgViewTile,
    },
    custom: {
      title: t('Custom'),
      description: t('Pick exactly which tabs you want.'),
      Icon: SvgTuning,
    },
  };

  return (
    <View
      data-testid="mobile-view-settings"
      className="fx-card"
      style={{ padding: 16, gap: 14 }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: 650 }}>
          <Trans>Tabs</Trans>
        </Text>
        <Text style={{ fontSize: 13, color: theme.pageTextSubdued }}>
          <Trans>
            Choose which tabs appear in the bottom bar. Budget and Accounts are
            always there; Settings is the gear at the top right.
          </Trans>
        </Text>
      </View>

      <View role="radiogroup" aria-label={t('View mode')} style={{ gap: 8 }}>
        {MOBILE_VIEW_MODES.map(preset => {
          const { title, description, Icon } = presets[preset];
          const isSelected = mode === preset;
          return (
            <button
              key={preset}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setMode(preset)}
              className="fx-press"
              style={{
                ...styles.noTapHighlight,
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 14,
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
                color: theme.pageText,
                border: `1.5px solid ${isSelected ? theme.accentBorder : theme.tableBorder}`,
                backgroundColor: isSelected
                  ? theme.accentSubtle
                  : theme.tableBackground,
              }}
            >
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 36,
                  height: 36,
                  flexShrink: 0,
                  borderRadius: 11,
                  color: isSelected
                    ? theme.accentContrast
                    : theme.pageTextSubdued,
                  backgroundColor: isSelected
                    ? theme.accent
                    : theme.pillBackgroundLight,
                }}
              >
                <Icon width={16} height={16} />
              </span>
              <span
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 15 }}>{title}</span>
                <span style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                  {description}
                </span>
              </span>
              <span
                aria-hidden
                style={{
                  width: 20,
                  height: 20,
                  flexShrink: 0,
                  borderRadius: radius.pill,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: `1.5px solid ${isSelected ? theme.accent : theme.tableBorder}`,
                  backgroundColor: isSelected ? theme.accent : 'transparent',
                  color: theme.accentContrast,
                }}
              >
                {isSelected && <SvgCheckmark width={10} height={10} />}
              </span>
            </button>
          );
        })}
      </View>

      {mode === 'custom' ? (
        <View
          style={{
            borderRadius: 14,
            border: `1px solid ${theme.tableBorder}`,
            overflow: 'hidden',
          }}
        >
          {availableModules.map((id, index) => {
            const item = details[id];
            const isOn = enabledModules.includes(id);
            return (
              <View
                key={id}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  backgroundColor: theme.tableBackground,
                  borderTop:
                    index === 0 ? undefined : `1px solid ${theme.tableBorder}`,
                }}
              >
                <label
                  htmlFor={`mobile-tab-${id}`}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer',
                  }}
                >
                  <item.Icon
                    width={18}
                    height={18}
                    style={{
                      flexShrink: 0,
                      color: isOn ? theme.accentText : theme.pageTextSubdued,
                    }}
                  />
                  <span
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{item.title}</span>
                    <span
                      style={{ fontSize: 12, color: theme.pageTextSubdued }}
                    >
                      {item.description}
                    </span>
                  </span>
                </label>
                <Toggle
                  id={`mobile-tab-${id}`}
                  aria-label={item.title}
                  isOn={isOn}
                  onToggle={value => setModuleEnabled(id, value)}
                />
              </View>
            );
          })}
        </View>
      ) : null}
      <TabOrder />
    </View>
  );
}

/** Move tabs up and down to change their place in the bottom bar. */
function TabOrder() {
  const { t } = useTranslation();
  const { orderedTabs, moveTab, resetOrder, hasCustomOrder, details } =
    useMobileViewMode();
  const { overflow } = layoutMobileNav(orderedTabs);

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: 2 }}>
          <Text style={{ fontWeight: 600 }}>
            <Trans>Tab order</Trans>
          </Text>
          <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
            <Trans>
              Put the tabs you use most at the top. Tabs marked Bar are in the
              bottom bar; the rest are under More.
            </Trans>
          </Text>
        </View>
        {hasCustomOrder && (
          <Button variant="bare" onPress={resetOrder}>
            <Trans>Reset</Trans>
          </Button>
        )}
      </View>
      <View
        role="list"
        aria-label={t('Tab order')}
        style={{
          borderRadius: 14,
          border: `1px solid ${theme.tableBorder}`,
          overflow: 'hidden',
        }}
      >
        {orderedTabs.map((id, index) => {
          const item = details[id];
          const isInMore = overflow.includes(id);
          return (
            <View
              key={id}
              role="listitem"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: '8px 8px 8px 14px',
                backgroundColor: theme.tableBackground,
                borderTop:
                  index === 0 ? undefined : `1px solid ${theme.tableBorder}`,
              }}
            >
              <Text
                style={{
                  width: 18,
                  fontSize: 12,
                  color: theme.pageTextSubdued,
                  textAlign: 'center',
                }}
              >
                {index + 1}
              </Text>
              <item.Icon
                width={18}
                height={18}
                style={{ flexShrink: 0, color: theme.pageTextSubdued }}
              />
              <Text style={{ flex: 1, fontWeight: 500 }}>{item.title}</Text>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: radius.pill,
                  backgroundColor: isInMore
                    ? theme.pillBackgroundLight
                    : theme.accentSubtle,
                  color: isInMore ? theme.pillText : theme.accentSubtleText,
                }}
              >
                {isInMore ? t('More') : t('Bar')}
              </Text>
              <Button
                variant="bare"
                aria-label={t('Move {{tab}} up', { tab: item.title })}
                isDisabled={index === 0}
                onPress={() => moveTab(id, -1)}
                style={{ width: 40, height: 40 }}
              >
                <SvgCheveronUp width={14} height={14} />
              </Button>
              <Button
                variant="bare"
                aria-label={t('Move {{tab}} down', { tab: item.title })}
                isDisabled={index === orderedTabs.length - 1}
                onPress={() => moveTab(id, 1)}
                style={{ width: 40, height: 40 }}
              >
                <SvgCheveronDown width={14} height={14} />
              </Button>
            </View>
          );
        })}
      </View>
    </View>
  );
}
