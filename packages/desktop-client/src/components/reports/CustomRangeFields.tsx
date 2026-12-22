import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css } from '@emotion/css';

import { changeRange } from './customRange';
import type { DateRange } from './customRange';

type CustomRangeFieldsProps = {
  range: DateRange;
  onChange: (range: DateRange) => void;
};

/** The first and last day of a custom period, at most one year apart. */
export function CustomRangeFields({ range, onChange }: CustomRangeFieldsProps) {
  const { t } = useTranslation();
  // What is being typed: a half typed year is not a date to show yet.
  const [draft, setDraft] = useState<Partial<DateRange>>({});

  const field = (edge: 'start' | 'end', label: string) => (
    <label
      style={{
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        fontSize: 13,
        fontWeight: 700,
      }}
    >
      {label}
      <input
        type="date"
        value={draft[edge] ?? range[edge]}
        onChange={event => {
          const day = event.target.value;
          setDraft({ [edge]: day });
          if (day >= '1970') onChange(changeRange(range, edge, day));
        }}
        onBlur={() => setDraft({})}
        className={css({
          position: 'relative',
          appearance: 'none',
          boxSizing: 'border-box',
          width: '100%',
          minWidth: 0,
          height: 48,
          padding: '0 12px',
          borderRadius: 14,
          border: `1px solid ${theme.formInputBorder}`,
          backgroundColor: theme.formInputBackground,
          color: theme.formInputText,
          fontFamily: 'inherit',
          // iPhones zoom in on fields with smaller text.
          fontSize: 16,
          // The whole field opens the date picker, not only its small icon.
          '&::-webkit-calendar-picker-indicator': {
            position: 'absolute',
            inset: 0,
            width: 'auto',
            height: 'auto',
            opacity: 0,
          },
          '&::-webkit-date-and-time-value': { textAlign: 'left' },
        })}
      />
    </label>
  );

  return (
    <View data-testid="custom-range" style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {field('start', t('From'))}
        {field('end', t('To'))}
      </View>
      <Text style={{ fontSize: 12.5, color: theme.pageTextLight }}>
        <Trans>Pick any dates, up to one year.</Trans>
      </Text>
    </View>
  );
}
