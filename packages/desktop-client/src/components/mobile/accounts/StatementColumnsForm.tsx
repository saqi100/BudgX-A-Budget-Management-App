import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { COLUMN_FIELDS } from '#util/statementImport';
import type {
  ColumnField,
  StatementColumns,
  StatementTable,
} from '#util/statementImport';

const SAMPLE_LENGTH = 24;

type StatementColumnsFormProps = {
  table: StatementTable;
  columns: StatementColumns;
  onChange: (columns: StatementColumns) => void;
  /** How many entries the chosen columns give. */
  found: number;
  onDone: () => void;
  onReject: () => void;
};

/** Says which column of a statement holds the date, the amounts and so on. */
export function StatementColumnsForm({
  table,
  columns,
  onChange,
  found,
  onDone,
  onReject,
}: StatementColumnsFormProps) {
  const { t } = useTranslation();

  const labels: Record<ColumnField, string> = {
    date: t('Date'),
    payee: t('Description'),
    debit: t('Debit (money out)'),
    credit: t('Credit (money in)'),
    amount: t('Amount, if in and out share a column'),
    type: t('Dr / Cr, if it has its own column'),
    reference: t('Transaction ID'),
    balance: t('Balance'),
  };

  const choose = (field: ColumnField, index: number | null) => {
    const next = { ...columns };
    // A column is one thing only.
    for (const other of COLUMN_FIELDS) {
      if (index != null && next[other] === index) next[other] = null;
    }
    next[field] = index;
    // Either debit and credit, or one amount.
    if (index != null && (field === 'debit' || field === 'credit')) {
      next.amount = null;
      next.type = null;
    }
    if (index != null && (field === 'amount' || field === 'type')) {
      next.debit = null;
      next.credit = null;
    }
    onChange(next);
  };

  const problem =
    columns.date == null
      ? t('Choose the date column')
      : columns.debit == null &&
          columns.credit == null &&
          columns.amount == null
        ? t('Choose debit and credit, or amount')
        : found === 0
          ? t('No entries found with these columns')
          : null;

  const options = table.names.map((name, index) => {
    const sample = table.samples[index].replace(/\s+/g, ' ');
    const short =
      sample.length > SAMPLE_LENGTH
        ? `${sample.slice(0, SAMPLE_LENGTH)}…`
        : sample;
    const label = name || t('Column {{number}}', { number: index + 1 });
    return short ? `${label} · ${short}` : label;
  });

  return (
    <View data-testid="statement-columns" style={{ marginTop: 14 }}>
      <Text
        style={{ fontSize: 14, lineHeight: 1.45, color: theme.pageTextLight }}
      >
        {table.isDetected ? (
          <Trans>Say what each column of the file is.</Trans>
        ) : (
          <Trans>
            BudgX could not tell which column is which. Choose them here, or
            reject the file.
          </Trans>
        )}
      </Text>
      {COLUMN_FIELDS.map(field => (
        <View key={field} style={{ marginTop: 12 }}>
          <Text
            style={{
              display: 'block',
              marginBottom: 5,
              fontSize: 13.5,
              fontWeight: 700,
            }}
          >
            {labels[field]}
          </Text>
          <select
            aria-label={labels[field]}
            value={columns[field] ?? ''}
            onChange={e =>
              choose(
                field,
                e.target.value === '' ? null : Number(e.target.value),
              )
            }
            style={{
              width: '100%',
              height: 46,
              padding: '0 12px',
              borderRadius: 14,
              border: `1px solid ${theme.formInputBorder}`,
              backgroundColor: theme.formInputBackground,
              color: theme.formInputText,
              font: 'inherit',
              fontSize: 16,
              textOverflow: 'ellipsis',
            }}
          >
            <option value="">
              <Trans>Not in this file</Trans>
            </option>
            {options.map((label, index) => (
              <option key={index} value={index}>
                {label}
              </option>
            ))}
          </select>
        </View>
      ))}
      <Button
        variant="primary"
        className="fx-save"
        isDisabled={problem != null}
        onPress={onDone}
        style={{
          width: '100%',
          minHeight: 54,
          marginTop: 20,
          borderRadius: 18,
          fontSize: 16.5,
          fontWeight: 800,
        }}
      >
        {problem ??
          t('Use these columns ({{count}} entries)', { count: found })}
      </Button>
      <Button
        variant="bare"
        onPress={onReject}
        style={{
          width: '100%',
          minHeight: 44,
          marginTop: 6,
          fontWeight: 700,
          color: theme.errorText,
        }}
      >
        <Trans>Reject this file</Trans>
      </Button>
    </View>
  );
}
