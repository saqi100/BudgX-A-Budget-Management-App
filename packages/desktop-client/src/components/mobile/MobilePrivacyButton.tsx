import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgViewHide, SvgViewShow } from '@actual-app/components/icons/v2';
import { theme } from '@actual-app/components/theme';

import { usePrivacyMode } from '#hooks/usePrivacyMode';
import { useSyncedPref } from '#hooks/useSyncedPref';

/** The eye in each tab's header: hides or shows every amount in the app. */
export function MobilePrivacyButton() {
  const { t } = useTranslation();
  const isHidden = usePrivacyMode();
  const [, setPrivacy] = useSyncedPref('isPrivacyEnabled');
  const Icon = isHidden ? SvgViewHide : SvgViewShow;

  return (
    <Button
      variant="bare"
      aria-label={isHidden ? t('Show amounts') : t('Hide amounts')}
      aria-pressed={isHidden}
      className="fx-press"
      style={{
        width: 44,
        height: 44,
        padding: 0,
        borderRadius: 22,
        color: theme.pageText,
      }}
      onPress={() => setPrivacy(String(!isHidden))}
    >
      <Icon width={19} height={19} />
    </Button>
  );
}
