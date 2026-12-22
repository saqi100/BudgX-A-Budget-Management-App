import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useCardBalanceFormatter } from '#components/creditcards/shared';
import { FinancialText } from '#components/FinancialText';
import { LineIcon } from '#components/mobile/LineIcon';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import * as bindings from '#spreadsheet/bindings';
import { rowEntryClass } from '#style/rowMotion';

import { MoreLabel } from './MoreLabel';
import { moreRowStyle } from './moreRowStyle';

type AccountRowProps = { account: AccountEntity; onUpload: () => void };

/** An account with its balance and a button to add a statement to it. */
export function AccountRow({ account, onUpload }: AccountRowProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const cardFormatter = useCardBalanceFormatter(account.id);
  const [entryClass] = useState(() => rowEntryClass(account.id));
  const balance =
    useSheetValue<'account', 'balance'>(bindings.accountBalance(account.id)) ??
    0;
  return (
    <View
      className={entryClass}
      style={{ ...moreRowStyle, gap: 4, padding: '6px 0' }}
    >
      <Button
        variant="bare"
        aria-label={account.name}
        onPress={() => navigate(`/accounts/${account.id}`)}
        style={{
          ...moreRowStyle,
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          padding: 0,
          borderBottom: 0,
        }}
      >
        <MoreLabel
          label={account.name}
          hint={
            account.offbudget
              ? t('Kept separate from budget')
              : t('Counts toward budget')
          }
        />
        <PrivacyFilter>
          <FinancialText
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: balance < 0 ? theme.errorText : theme.pageText,
            }}
          >
            {cardFormatter
              ? cardFormatter(balance)
              : format(balance, 'financial-no-decimals')}
          </FinancialText>
        </PrivacyFilter>
      </Button>
      <Button
        variant="bare"
        aria-label={t('Upload statement to {{name}}', { name: account.name })}
        onPress={onUpload}
        style={{
          width: 44,
          height: 44,
          padding: 0,
          marginRight: -10,
          color: theme.pageTextLink,
        }}
      >
        <LineIcon size={20} strokeWidth={2.2}>
          <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />
        </LineIcon>
      </Button>
    </View>
  );
}
