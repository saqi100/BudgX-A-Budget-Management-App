import { useState } from 'react';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { FinancialText } from '#components/FinancialText';
import { CategoryTile } from '#components/mobile/CategoryTile';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { rowEntryClass } from '#style/rowMotion';

type ActivityRowProps = {
  id: string;
  title: string;
  details: string;
  categoryName?: string;
  amount: number;
  /** Plays the folding away of a deleted row, then calls this. */
  onLeft?: () => void;
};

/** One transaction: icon, name, "category · day · account" and amount. */
export function ActivityRow({
  id,
  title,
  details,
  categoryName,
  amount,
  onLeft,
}: ActivityRowProps) {
  const format = useFormat();
  const navigate = useNavigate();
  const [entryClass] = useState(() => (onLeft ? '' : rowEntryClass(id)));
  const isIncome = amount > 0;
  return (
    <Button
      variant="bare"
      className={onLeft ? 'fx-fold' : entryClass}
      isDisabled={onLeft != null}
      onAnimationEnd={onLeft}
      aria-label={title}
      onPress={() => navigate(`/transactions/${id}`)}
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        minHeight: 60,
        padding: '10px 2px',
        justifyContent: 'flex-start',
        textAlign: 'left',
      }}
    >
      <CategoryTile name={categoryName} isIncome={isIncome} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontWeight: 700,
            fontSize: 15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontSize: 12.5,
            marginTop: 2,
            color: theme.pageTextLight,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {details}
        </Text>
      </View>
      <PrivacyFilter>
        <FinancialText
          style={{
            fontWeight: 800,
            fontSize: 15,
            color: isIncome ? theme.noticeTextLight : theme.pageText,
          }}
        >
          {(isIncome ? '+' : '−') +
            format(Math.abs(amount), 'financial-no-decimals')}
        </FinancialText>
      </PrivacyFilter>
    </Button>
  );
}
