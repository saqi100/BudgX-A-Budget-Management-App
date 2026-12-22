import { useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

type KeypadProps = {
  value: string;
  onChange: (value: string) => void;
};

/** Number pad that edits an amount string such as "1250.5". */
export function Keypad({ value, onChange }: KeypadProps) {
  const { t } = useTranslation();
  const press = (key: string) => {
    if (key === 'back') return onChange(value.slice(0, -1));
    if (key === '.' && value.includes('.')) return;
    const [, decimals = ''] = value.split('.');
    if (value.includes('.') && decimals.length >= 2) return;
    if (value.replace('.', '').length >= 10) return;
    onChange(value === '0' && key !== '.' ? key : value + key);
  };
  return (
    <View
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 2,
      }}
    >
      {KEYS.map(key => (
        <button
          key={key}
          type="button"
          className="fx-key"
          aria-label={key === 'back' ? t('Delete digit') : key}
          onClick={() => press(key)}
          style={{
            ...styles.noTapHighlight,
            height: 48,
            border: 0,
            borderRadius: 16,
            fontFamily: 'inherit',
            fontSize: 23,
            fontWeight: 700,
            backgroundColor: 'transparent',
            color: theme.pageText,
            cursor: 'pointer',
          }}
        >
          {key === 'back' ? '⌫' : key}
        </button>
      ))}
    </View>
  );
}
