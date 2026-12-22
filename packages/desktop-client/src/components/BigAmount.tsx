import type { CSSProperties } from 'react';

import { useFormat } from '#hooks/useFormat';

import { FinancialText } from './FinancialText';

type BigAmountProps = {
  /** Amount in cents. */
  value: number;
  size?: number;
  color?: string;
  style?: CSSProperties;
};

/**
 * A headline amount: bold digits with the currency symbol smaller and
 * lighter beside them, as in "₹42,350".
 */
export function BigAmount({ value, size = 40, color, style }: BigAmountProps) {
  const format = useFormat();
  const text = format(value, 'financial-no-decimals');
  const symbol = format.currency.symbol;
  const at = symbol ? text.indexOf(symbol) : -1;

  return (
    <FinancialText
      style={{
        fontSize: size,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: 1.1,
        color,
        ...style,
      }}
    >
      {at === -1 ? (
        text
      ) : (
        <>
          {text.slice(0, at)}
          <span
            style={{
              fontSize: '0.62em',
              fontWeight: 500,
              marginRight: '0.08em',
            }}
          >
            {symbol}
          </span>
          {text.slice(at + symbol.length)}
        </>
      )}
    </FinancialText>
  );
}
