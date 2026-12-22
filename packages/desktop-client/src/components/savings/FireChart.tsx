import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useFormat } from '#hooks/useFormat';
import { useSyncedPref } from '#hooks/useSyncedPref';

type Point = { age: number; savings: number; needed: number };

/** Savings growth against the (inflating) FIRE number, year by year. */
export function FireChart({
  data,
  targetAge,
}: {
  data: Point[];
  targetAge: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [numberFormat] = useSyncedPref('numberFormat');
  const compactFormatter = new Intl.NumberFormat(
    compactLocale(numberFormat, format.currency.code),
    { notation: 'compact', maximumFractionDigits: 1 },
  );
  const compact = (value: number) => compactFormatter.format(value / 100);

  return (
    <div
      style={{ width: '100%', height: 260 }}
      role="img"
      aria-label={t('Chart of your savings growing toward your FIRE number')}
    >
      <ResponsiveContainer>
        <ComposedChart
          data={data}
          margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="fireSavingsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.accent} stopOpacity={0.35} />
              <stop offset="100%" stopColor={theme.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke={theme.tableBorder}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="age"
            tick={{ fill: theme.pageTextSubdued, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: theme.tableBorder }}
            minTickGap={16}
          />
          <YAxis
            tickFormatter={compact}
            tick={{ fill: theme.pageTextSubdued, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ stroke: theme.tableBorder }}
            contentStyle={{
              backgroundColor: theme.menuBackground,
              border: `1px solid ${theme.menuBorder}`,
              borderRadius: 12,
              color: theme.menuItemText,
              fontSize: 12,
            }}
            labelFormatter={age => t('Age {{age}}', { age })}
            formatter={(value, name) => [
              format(Number(value), 'financial-no-decimals'),
              name === 'savings' ? t('Your savings') : t('FIRE number'),
            ]}
          />
          <Area
            type="monotone"
            dataKey="savings"
            stroke={theme.accent}
            strokeWidth={2.5}
            fill="url(#fireSavingsFill)"
            isAnimationActive
          />
          <Line
            type="monotone"
            dataKey="needed"
            stroke={theme.reportsRed}
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={false}
          />
          {data.some(p => p.age === targetAge) && (
            <ReferenceLine
              x={targetAge}
              stroke={theme.pageTextSubdued}
              strokeDasharray="2 4"
              label={{
                value: t('Target'),
                position: 'insideTopRight',
                fill: theme.pageTextSubdued,
                fontSize: 11,
              }}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Short axis labels such as 1.2K, 3.4M or 5B. Lakh/crore number formats and
 * the rupee keep the Indian short forms (1.2L, 3.4Cr).
 */
export function compactLocale(
  numberFormat: string | undefined,
  currencyCode: string | undefined,
) {
  return numberFormat === 'comma-dot-in' || currencyCode === 'INR'
    ? 'en-IN'
    : undefined;
}
