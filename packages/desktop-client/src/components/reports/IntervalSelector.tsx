import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { css } from '@emotion/css';

import { REPORT_INTERVALS } from './reportInterval';
import type { ReportInterval } from './reportInterval';

type IntervalSelectorProps<Option extends ReportInterval | null> = {
  value: Option;
  onChange: (value: Option) => void;
  /** Extra first choice that clears the interval, such as "As saved". */
  noneLabel?: string;
  /** Leave out intervals a report cannot show. */
  intervals?: readonly ReportInterval[];
};

const trackClass = css({
  display: 'inline-flex',
  flexWrap: 'wrap',
  gap: 2,
  padding: 2,
  borderRadius: 9,
  border: `1px solid ${theme.tableBorder}`,
  backgroundColor: theme.tableBackground,
});

const segmentClass = css({
  ...styles.noTapHighlight,
  border: 0,
  borderRadius: 7,
  padding: '4px 10px',
  fontFamily: 'inherit',
  fontSize: 13,
  lineHeight: '18px',
  cursor: 'pointer',
  color: theme.pageTextSubdued,
  backgroundColor: 'transparent',
  '&:hover': { color: theme.pageText },
  '&:focus-visible': {
    outline: `2px solid ${theme.accentBorder}`,
    outlineOffset: 1,
  },
  '&[aria-checked="true"]': {
    color: theme.pageText,
    fontWeight: 600,
    backgroundColor: theme.accentSubtle,
  },
});

/**
 * Day / Week / Month / Quarter / Year switch. A radio group: arrow keys move
 * between choices, and only the chosen one is in the tab order.
 */
export function IntervalSelector<Option extends ReportInterval | null>({
  value,
  onChange,
  noneLabel,
  intervals = REPORT_INTERVALS,
}: IntervalSelectorProps<Option>) {
  const { t } = useTranslation();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const labels: Record<ReportInterval, string> = {
    Daily: t('Daily'),
    Weekly: t('Weekly'),
    Monthly: t('Monthly'),
    Quarterly: t('Quarterly'),
    Yearly: t('Yearly'),
  };
  const options = [
    ...(noneLabel ? [{ key: null, label: noneLabel }] : []),
    ...intervals.map(key => ({ key, label: labels[key] })),
  ] as Array<{ key: Option; label: string }>;
  const selected = Math.max(
    0,
    options.findIndex(option => option.key === value),
  );

  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = (selected + step + options.length) % options.length;
    onChange(options[next].key);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={t('Interval')}
      className={trackClass}
      onKeyDown={onKeyDown}
    >
      {options.map((option, i) => (
        <button
          key={option.key ?? 'none'}
          ref={el => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === selected}
          tabIndex={i === selected ? 0 : -1}
          className={segmentClass}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
