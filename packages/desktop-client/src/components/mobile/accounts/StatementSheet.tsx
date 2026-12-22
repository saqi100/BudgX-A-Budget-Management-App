import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { AccountEntity } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import {
  STATEMENT_TYPES,
  StatementError,
  useStatementImport,
} from '#hooks/useStatementImport';
import type { ReadStatement } from '#hooks/useStatementImport';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useUndo } from '#hooks/useUndo';
import { LockedFileError } from '#util/statementFiles';
import {
  countBalanceGaps,
  matchStatement,
  readEntries,
} from '#util/statementImport';
import type { StatementColumns } from '#util/statementImport';

import { StatementColumnsForm } from './StatementColumnsForm';

const PREVIEW_ROWS = 5;

type StatementSheetProps = { account: AccountEntity; onClose: () => void };

/** Adds a bank statement to an account, leaving out what is already there. */
export function StatementSheet({ account, onClose }: StatementSheetProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const format = useFormat();
  const dateFormat = useDateFormat();
  const { showUndoNotification } = useUndo();
  const { readStatement, saveStatement } = useStatementImport(account.id);
  // Remembered, so that the next statement of this account reads the same way.
  const [flipPref, setFlipPref] = useSyncedPref(
    `flip-amount-${account.id}-csv`,
  );
  const isFlipped = String(flipPref) === 'true';
  const inputRef = useRef<HTMLInputElement>(null);
  const isSavingRef = useRef(false);
  const [isOpen, setIsOpen] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [lockedFile, setLockedFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [statement, setStatement] = useState<ReadStatement | null>(null);
  const [columns, setColumns] = useState<StatementColumns | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const close = () => {
    setIsOpen(false);
    onClose();
  };

  const messages = {
    type: t(
      'BudgX cannot read this type of file. Use a PDF, Excel, CSV, OFX, QFX or QIF statement.',
    ),
    table: t(
      'Could not find a table of entries in this file. A scan or photo cannot be read; use the statement downloaded from your bank.',
    ),
    empty: t('There are no entries in this file.'),
    password: t('This statement has a password. Enter it to open the file.'),
    wrongPassword: t('That password did not open the file. Try again.'),
    lockedExcel: t(
      'This Excel file has a password. Save a copy without one, or use the PDF statement.',
    ),
  };

  // Settles dates that read both ways, such as 05/11. Without a choice in
  // Settings, only US dollars mean the month comes first.
  const isDayFirst = dateFormat
    ? dateFormat.startsWith('dd')
    : format.currency.code !== 'USD';
  const entriesOf = (body: string[][], chosen: StatementColumns) =>
    readEntries(body, chosen, { isDayFirst, today: monthUtils.currentDay() });

  const onFile = async (file: File, filePassword?: string) => {
    setIsBusy(true);
    setProblem('');
    setIsRestoring(false);
    setLockedFile(null);
    // Only used to open the file, never kept.
    setPassword('');
    try {
      const read = await readStatement(file, isDayFirst, filePassword);
      const table = 'body' in read.source ? read.source : null;
      setStatement(read);
      setColumns(table && table.columns);
      setIsChoosing(
        table != null &&
          (!table.isDetected ||
            entriesOf(table.body, table.columns).lines.length === 0),
      );
    } catch (error) {
      setStatement(null);
      if (error instanceof LockedFileError && error.reason !== 'lockedExcel') {
        setLockedFile(file);
      }
      setProblem(
        error instanceof StatementError || error instanceof LockedFileError
          ? messages[error.reason]
          : t('Could not read this file.'),
      );
    }
    setIsBusy(false);
  };

  const table =
    statement && 'body' in statement.source ? statement.source : null;
  const { lines: read, unread } =
    statement && 'lines' in statement.source
      ? statement.source
      : table && columns
        ? entriesOf(table.body, columns)
        : { lines: [], unread: 0 };
  const inFileOrder = read.map(line =>
    isFlipped ? { ...line, amount: -line.amount } : line,
  );
  const gaps = countBalanceGaps(inFileOrder);
  // Newest first, as the lists show them.
  const lines = [...inFileOrder].sort((a, b) => b.date.localeCompare(a.date));
  const result =
    statement &&
    !isChoosing &&
    matchStatement(
      lines,
      isRestoring
        ? statement.saved.filter(row => !row.tombstone)
        : statement.saved,
    );
  const dates = lines.map(line => line.date).sort();
  const day = (date: string) => monthUtils.format(date, 'd MMM yyyy', locale);

  const save = async () => {
    if (!result || isSavingRef.current) return;
    isSavingRef.current = true;
    setIsBusy(true);
    try {
      const count = result.fresh.length;
      if (count > 0 || result.updates.length > 0) {
        await saveStatement(result.fresh, result.updates);
      }
      if (count > 0) {
        showUndoNotification({
          message: t('Added {{count}} entries to {{name}}', {
            count,
            name: account.name,
          }),
        });
      }
      close();
    } catch {
      setProblem(t('Could not add the statement. Nothing was changed.'));
      setIsBusy(false);
    }
    isSavingRef.current = false;
  };

  const mainButton = {
    width: '100%',
    minHeight: 54,
    marginTop: 18,
    borderRadius: 18,
    fontSize: 16.5,
    fontWeight: 800,
  };
  const quietButton = {
    width: '100%',
    minHeight: 44,
    marginTop: 6,
    fontWeight: 700,
    color: theme.pageTextLight,
  };
  const small = {
    display: 'block',
    marginTop: 4,
    fontSize: 13,
    lineHeight: 1.45,
    color: theme.pageTextLight,
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={t('Upload statement')}
      subtitle={
        isChoosing
          ? account.name
          : statement && lines.length > 0
            ? `${account.name} · ${day(dates[0])} – ${day(dates[dates.length - 1])}`
            : t(
                'To {{name}}. Use a PDF, Excel, CSV, OFX, QFX or QIF file from your bank. It is read on this device, and entries you already have are skipped.',
                { name: account.name },
              )
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept={STATEMENT_TYPES.map(type => `.${type}`).join(',')}
        aria-label={t('Statement file')}
        style={{ display: 'none' }}
        onChange={e => {
          const file = e.target.files?.[0];
          // So that choosing the same file again counts as a change.
          e.target.value = '';
          if (file) void onFile(file);
        }}
      />
      {problem && (
        <Text
          role="alert"
          style={{ ...small, marginTop: 14, color: theme.errorText }}
        >
          {problem}
        </Text>
      )}
      {lockedFile && (
        <Input
          type="password"
          autoComplete="off"
          aria-label={t('Password of the file')}
          placeholder={t('Password of the file')}
          value={password}
          onChangeValue={setPassword}
          onEnter={() => password && void onFile(lockedFile, password)}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            height: 48,
            marginTop: 10,
            padding: '0 16px',
            borderRadius: 14,
            fontSize: 16,
          }}
        />
      )}
      {table && columns && isChoosing && (
        <StatementColumnsForm
          table={table}
          columns={columns}
          onChange={setColumns}
          found={lines.length}
          onDone={() => setIsChoosing(false)}
          onReject={() => {
            setStatement(null);
            setIsChoosing(false);
          }}
        />
      )}
      {result && (
        <View data-testid="statement-result" style={{ marginTop: 16 }}>
          <Text style={{ fontSize: 17, fontWeight: 800 }}>
            {t('{{count}} new entries', { count: result.fresh.length })}
          </Text>
          {result.known > 0 && (
            <Text style={small}>
              {t('{{count}} already in BudgX, skipped', {
                count: result.known,
              })}
            </Text>
          )}
          {result.deleted > 0 && (
            <Text style={small}>
              {t('{{count}} deleted by you or with Undo, skipped', {
                count: result.deleted,
              })}
            </Text>
          )}
          {unread > 0 && (
            <Text style={{ ...small, color: theme.errorText }}>
              {t('{{count}} lines could not be read and are left out', {
                count: unread,
              })}
            </Text>
          )}
          {gaps > 0 && (
            <Text role="alert" style={{ ...small, color: theme.errorText }}>
              {t(
                '{{count}} amounts do not match the balance in the file. Check the columns before adding.',
                { count: gaps },
              )}
            </Text>
          )}
          {result.fresh.slice(0, PREVIEW_ROWS).map(line => (
            <View
              key={line.imported_id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: '10px 0',
                borderBottom: `1px solid ${theme.tableBorder}`,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {line.payee || t('No description')}
                </Text>
                <Text style={{ fontSize: 12.5, color: theme.pageTextLight }}>
                  {day(line.date)}
                </Text>
              </View>
              <FinancialText style={{ fontSize: 14, fontWeight: 800 }}>
                {line.amount > 0 && '+'}
                {format(line.amount, 'financial')}
              </FinancialText>
            </View>
          ))}
          {result.fresh.length > PREVIEW_ROWS && (
            <Text style={small}>
              {t('and {{count}} more', {
                count: result.fresh.length - PREVIEW_ROWS,
              })}
            </Text>
          )}
        </View>
      )}
      {!isChoosing && (
        <Button
          variant="primary"
          className="fx-save"
          isDisabled={isBusy || (lockedFile != null && !password)}
          onPress={() => {
            if (lockedFile) {
              void onFile(lockedFile, password);
            } else if (result) {
              void save();
            } else {
              inputRef.current?.click();
            }
          }}
          style={mainButton}
        >
          {isBusy
            ? t('Working…')
            : lockedFile
              ? t('Open file')
              : !result
                ? t('Choose file')
                : result.fresh.length > 0
                  ? t('Add {{count}} entries', { count: result.fresh.length })
                  : t('Done')}
        </Button>
      )}
      {result && table && (
        <Button
          variant="bare"
          onPress={() => setIsChoosing(true)}
          style={quietButton}
        >
          <Trans>Change columns</Trans>
        </Button>
      )}
      {result && result.deleted > 0 && (
        <Button
          variant="bare"
          onPress={() => setIsRestoring(true)}
          style={quietButton}
        >
          <Trans>Add the deleted ones back</Trans>
        </Button>
      )}
      {result && result.fresh.length > 0 && (
        <Button
          variant="bare"
          onPress={() => setFlipPref(String(!isFlipped))}
          style={quietButton}
        >
          <Trans>Money in and out the wrong way round? Swap</Trans>
        </Button>
      )}
      {(result || lockedFile) && (
        <Button
          variant="bare"
          onPress={() => inputRef.current?.click()}
          style={{ ...quietButton, marginTop: 0 }}
        >
          <Trans>Choose another file</Trans>
        </Button>
      )}
    </BottomSheet>
  );
}
