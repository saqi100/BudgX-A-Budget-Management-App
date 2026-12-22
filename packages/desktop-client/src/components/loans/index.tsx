import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgMoneyBag } from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useCreateAccountMutation, useUpdateAccountMutation } from '#accounts';
import { ccApi, CcApiError } from '#components/creditcards/ccApi';
import type { CcEmiPlan, ParsedLoan } from '#components/creditcards/ccApi';
import { loanKey } from '#components/creditcards/keys';
import {
  card,
  Field,
  formatDate,
  moneyToText,
  nowMs,
  parseMoney,
  readJson,
  row,
  today,
  useImportCardTransactions,
} from '#components/creditcards/shared';
import {
  EmptyState,
  ItemGrid,
  StatGrid,
  StatTile,
  useBalances,
} from '#components/creditcards/ui';
import { CellValue } from '#components/spreadsheet/CellValue';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { openAccountCloseModal } from '#modals/modalsSlice';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import * as bindings from '#spreadsheet/bindings';

import { loanProgress } from './schedule';

// Stored in the budget file, so it syncs across devices.
export type LoanMeta = {
  lender: string;
  loanType?: string; // Home, Personal, Car, Student, Installment plan, ...
  accountLast4?: string;
  principal?: number | null; // cents
  ratePercent?: number | null; // yearly
  tenureMonths?: number | null;
  emi?: number | null; // monthly payment, in cents
  startDate?: string | null; // first payment date
};

const LOAN_TYPES = [
  'Home',
  'Personal',
  'Car',
  'Student',
  'Business',
  'Installment plan',
  'Other',
];

// Loan types saved by earlier versions, shown under their current name.
const RENAMED_LOAN_TYPES: Record<string, string> = {
  'Card EMI': 'Installment plan',
  Education: 'Student',
  'Two-wheeler': 'Car',
  'Consumer durable': 'Installment plan',
};

export function loanTypeLabel(loanType: string | undefined) {
  return loanType ? (RENAMED_LOAN_TYPES[loanType] ?? loanType) : undefined;
}

type Draft = Partial<LoanMeta> & { outstanding?: number | null };

function LoanForm({
  account,
  draft,
  showOutstanding,
  onSave,
  onDone,
}: {
  account?: AccountEntity;
  draft: Draft;
  showOutstanding: boolean;
  onSave: (meta: LoanMeta, name: string, outstanding: number | null) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { data: accounts = [] } = useAccounts();
  const [name, setName] = useState(
    account?.name ??
      (draft.lender
        ? `${draft.lender} ${draft.loanType ?? ''} loan`.replace(/\s+/g, ' ')
        : ''),
  );
  const [lender, setLender] = useState(draft.lender ?? '');
  const [loanType, setLoanType] = useState(loanTypeLabel(draft.loanType) ?? '');
  const [last4, setLast4] = useState(draft.accountLast4 ?? '');
  const [principal, setPrincipal] = useState(moneyToText(draft.principal));
  const [rate, setRate] = useState(draft.ratePercent?.toString() ?? '');
  const [tenure, setTenure] = useState(draft.tenureMonths?.toString() ?? '');
  const [emi, setEmi] = useState(moneyToText(draft.emi));
  const [startDate, setStartDate] = useState(draft.startDate ?? '');
  const [outstanding, setOutstanding] = useState(
    moneyToText(draft.outstanding),
  );
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const fill = (loan: ParsedLoan) => {
    if (loan.lender && !lender) setLender(loan.lender);
    if (loan.accountLast4) setLast4(loan.accountLast4);
    if (loan.principal != null) setPrincipal(moneyToText(loan.principal));
    if (loan.ratePercent != null) setRate(String(loan.ratePercent));
    if (loan.tenureMonths != null) setTenure(String(loan.tenureMonths));
    if (loan.emi != null) setEmi(moneyToText(loan.emi));
    if (loan.startDate) setStartDate(loan.startDate);
    if (loan.outstanding != null) setOutstanding(moneyToText(loan.outstanding));
  };

  const readStatement = async (
    file: File,
    password?: string,
  ): Promise<void> => {
    setReading(true);
    try {
      const { loan } = await ccApi.uploadLoanStatement(file, password);
      fill(loan);
      const foundCount = Object.values(loan).filter(v => v != null).length;
      dispatch(
        addNotification({
          notification: {
            type: 'message',
            message: foundCount
              ? t(
                  'Filled {{count}} details from the statement. Check them before saving.',
                  { count: foundCount },
                )
              : t('No loan details found in that PDF. Please fill them in.'),
          },
        }),
      );
    } catch (err) {
      if (err instanceof CcApiError && err.code === 'password') {
        const typed = window.prompt(
          t('This PDF is locked. Enter its password (not saved):'),
        );
        if (typed) return readStatement(file, typed);
        return;
      }
      setError(
        err instanceof CcApiError
          ? err.message
          : t('Could not read that statement.'),
      );
    } finally {
      setReading(false);
    }
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void readStatement(file);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const nameError = validateAccountName(name, account?.id ?? '', accounts);
    if (nameError) return setError(nameError);
    if (!lender.trim()) return setError(t('Enter the lender.'));
    const values = {
      principal: parseMoney(principal),
      emi: parseMoney(emi),
      outstanding: parseMoney(outstanding),
    };
    if (Object.values(values).some(v => v === undefined)) {
      return setError(t('Amounts must be numbers, like 500000 or 16,489.50.'));
    }
    const rateValue = rate.trim() ? Number(rate) : null;
    const tenureValue = tenure.trim() ? Number(tenure) : null;
    if (
      (rateValue != null && !(rateValue >= 0 && rateValue < 100)) ||
      (tenureValue != null &&
        !(Number.isInteger(tenureValue) && tenureValue > 0))
    ) {
      return setError(
        t(
          'Interest is a yearly % (like 10.5) and tenure is whole months (like 60).',
        ),
      );
    }
    if (last4 && !/^\d{4}$/.test(last4)) {
      return setError(t('Enter only the last 4 digits of the loan account.'));
    }
    onSave(
      {
        lender: lender.trim(),
        loanType: loanType.trim() || undefined,
        accountLast4: last4 || undefined,
        principal: values.principal,
        ratePercent: rateValue,
        tenureMonths: tenureValue,
        emi: values.emi,
        startDate: startDate || null,
      },
      name.trim(),
      values.outstanding ?? null,
    );
  };

  return (
    <form onSubmit={submit}>
      <View style={card}>
        <View style={row}>
          <Button
            onPress={() => fileInput.current?.click()}
            isDisabled={reading}
          >
            {reading ? t('Reading…') : t('Fill from statement PDF')}
          </Button>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept=".pdf"
            onChange={onFile}
          />
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Or type the details from your loan papers.</Trans>
          </Text>
        </View>
        <View style={row}>
          <Field label={t('Nickname')}>
            <Input value={name} onChangeValue={setName} />
          </Field>
          <Field label={t('Lender')}>
            <Input
              value={lender}
              onChangeValue={setLender}
              placeholder={t('Bank or lender name')}
            />
          </Field>
          <Field label={t('Loan type')}>
            <Input
              value={loanType}
              onChangeValue={setLoanType}
              list="loan-types"
            />
            <datalist id="loan-types">
              {LOAN_TYPES.map(x => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </Field>
          <Field label={t('Loan account last 4 digits')}>
            <Input value={last4} onChangeValue={setLast4} inputMode="numeric" />
          </Field>
        </View>
        <View style={row}>
          <Field label={t('Loan amount')}>
            <Input
              value={principal}
              onChangeValue={setPrincipal}
              inputMode="decimal"
            />
          </Field>
          <Field label={t('Interest rate (% per year)')}>
            <Input value={rate} onChangeValue={setRate} inputMode="decimal" />
          </Field>
          <Field label={t('Tenure (months)')}>
            <Input
              value={tenure}
              onChangeValue={setTenure}
              inputMode="numeric"
            />
          </Field>
          <Field label={t('Monthly payment')}>
            <Input value={emi} onChangeValue={setEmi} inputMode="decimal" />
          </Field>
          <Field label={t('First payment date')}>
            <Input type="date" value={startDate} onChangeValue={setStartDate} />
          </Field>
        </View>
        {showOutstanding && (
          <View style={row}>
            <Field
              label={
                account
                  ? t('Outstanding now (updates the balance)')
                  : t('Outstanding now')
              }
            >
              <Input
                value={outstanding}
                onChangeValue={setOutstanding}
                inputMode="decimal"
              />
            </Field>
          </View>
        )}
        {error && <Text style={{ color: theme.errorText }}>{error}</Text>}
        <View style={row}>
          <Button type="submit" variant="primary">
            <Trans>Save</Trans>
          </Button>
          <Button onPress={onDone}>
            <Trans>Cancel</Trans>
          </Button>
        </View>
      </View>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2, minWidth: 110 }}>
      <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
        {label}
      </Text>
      <Text style={{ fontWeight: 600 }}>{value}</Text>
    </View>
  );
}

function LoanItem({ account }: { account: AccountEntity }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const format = useFormat();
  const importTx = useImportCardTransactions();
  const updateAccount = useUpdateAccountMutation();
  const [metaPref, setMetaPref] = useSyncedPref(loanKey(account.id));
  const balance = useSheetValue<'account', 'balance'>(
    bindings.accountBalance(account.id),
  );
  const meta = readJson<LoanMeta>(metaPref);
  const [editing, setEditing] = useState(false);

  if (!meta) return null;
  const progress = loanProgress(meta, today());
  const money = (v: number | null | undefined) =>
    v == null ? '—' : format(v, 'financial');

  const saveEdit = async (
    next: LoanMeta,
    name: string,
    outstanding: number | null,
  ) => {
    setMetaPref(JSON.stringify(next));
    if (name !== account.name) {
      updateAccount.mutate({ account: { ...account, name } });
    }
    const current = Number(balance ?? 0);
    if (outstanding != null && -outstanding !== current) {
      await importTx(account.id, [
        {
          id: `loan-adjust-${account.id}-${nowMs()}`,
          date: today(),
          amount: -outstanding - current,
          payee: 'Balance update',
          notes: t('Outstanding updated from the Loans page'),
          source: 'statement',
        },
      ]);
    }
    setEditing(false);
  };

  return (
    <View style={card}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontWeight: 600, fontSize: 15 }}>{account.name}</Text>
          <Text style={{ color: theme.pageTextSubdued }}>
            {[
              meta.lender,
              loanTypeLabel(meta.loanType),
              meta.accountLast4 && `••${meta.accountLast4}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
            <Trans>Outstanding</Trans>
          </Text>
          <CellValue<'account', 'balance'>
            binding={bindings.accountBalance(account.id)}
            type="financial"
          />
        </View>
      </View>
      <View style={row}>
        <Stat label={t('Monthly payment')} value={money(meta.emi)} />
        <Stat
          label={t('Interest')}
          value={
            meta.ratePercent != null
              ? t('{{rate}}% a year', { rate: meta.ratePercent })
              : '—'
          }
        />
        <Stat label={t('Loan amount')} value={money(meta.principal)} />
        <Stat
          label={t('Payments made / left')}
          value={progress ? `${progress.paid} / ${progress.left}` : '—'}
        />
        <Stat
          label={t('Next payment')}
          value={progress?.nextDue ? formatDate(progress.nextDue) : '—'}
        />
        <Stat
          label={t('Ends')}
          value={progress?.endDate ? formatDate(progress.endDate) : '—'}
        />
      </View>
      {progress && (
        <View style={{ gap: 4 }}>
          <View
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: theme.tableBorder,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${Math.round(progress.fractionPaid * 100)}%`,
                backgroundColor: theme.buttonPrimaryBackground,
              }}
            />
          </View>
          {progress.expectedOutstanding != null && (
            <Text style={{ color: theme.pageTextSubdued }}>
              {t(
                'By the payment schedule, about {{amount}} should be left now.',
                {
                  amount: format(progress.expectedOutstanding, 'financial'),
                },
              )}
            </Text>
          )}
        </View>
      )}
      <View style={row}>
        <Button onPress={() => setEditing(!editing)}>
          <Trans>Upload statement / edit</Trans>
        </Button>
        <Button onPress={() => navigate(`/accounts/${account.id}`)}>
          <Trans>View transactions</Trans>
        </Button>
        <Button
          onPress={() =>
            dispatch(openAccountCloseModal({ accountId: account.id }))
          }
        >
          <Trans>Remove</Trans>
        </Button>
      </View>
      {editing && (
        <LoanForm
          account={account}
          draft={{
            ...meta,
            outstanding: balance != null ? -Number(balance) : null,
          }}
          showOutstanding
          onDone={() => setEditing(false)}
          onSave={(next, name, outstanding) =>
            void saveEdit(next, name, outstanding)
          }
        />
      )}
    </View>
  );
}

export function Loans() {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const [prefs, savePrefs] = useSyncedPrefs();
  const createAccount = useCreateAccountMutation();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cardEmis, setCardEmis] = useState<Array<CcEmiPlan & { card: string }>>(
    [],
  );
  const loans = accounts.filter(a => !a.closed && prefs[loanKey(a.id)]);
  const format = useFormat();
  const { balances, readers } = useBalances(loans.map(a => a.id));
  const totalOwed = loans.reduce(
    (sum, a) => sum + Math.max(0, -(balances[a.id] ?? 0)),
    0,
  );
  const totalEmi = loans.reduce(
    (sum, a) => sum + (readJson<LoanMeta>(prefs[loanKey(a.id)])?.emi ?? 0),
    0,
  );

  useEffect(() => {
    ccApi
      .cards()
      .then(({ cards }) =>
        setCardEmis(
          cards.flatMap(c =>
            c.emiPlans
              .filter(p => p.paidInstallments < p.tenureMonths)
              .map(p => ({ ...p, card: `${c.issuer} ••${c.last4}` })),
          ),
        ),
      )
      .catch(() => setCardEmis([]));
  }, []);

  return (
    <View style={{ flexShrink: 0, gap: spacing.lg, paddingBottom: spacing.xl }}>
      {loans.length > 0 && (
        <StatGrid>
          <StatTile
            accent
            label={t('Still owed')}
            value={format(totalOwed, 'financial-no-decimals')}
          />
          <StatTile
            label={t('Paid each month')}
            value={format(totalEmi, 'financial-no-decimals')}
          />
          <StatTile label={t('Active loans')} value={String(loans.length)} />
        </StatGrid>
      )}
      <View style={row}>
        <Button variant="primary" onPress={() => setDraft({})}>
          <Trans>+ Add loan</Trans>
        </Button>
      </View>
      {cardEmis.length > 0 && !draft && (
        <View style={{ ...card, gap: spacing.sm }}>
          <Text style={{ fontWeight: 600 }}>
            <Trans>Installment plans on your credit cards</Trans>
          </Text>
          {cardEmis.map(p => (
            <View
              key={`${p.card}-${p.lender}-${p.startDate}`}
              style={{ ...row, justifyContent: 'space-between' }}
            >
              <Text>
                {t(
                  '{{lender}} on {{card}}: {{paid}} of {{tenure}} payments made',
                  {
                    lender: p.lender,
                    card: p.card,
                    paid: p.paidInstallments,
                    tenure: p.tenureMonths,
                  },
                )}
              </Text>
              <Button
                onPress={() =>
                  setDraft({
                    lender: p.lender,
                    loanType: 'Installment plan',
                    principal: p.principal,
                    tenureMonths: p.tenureMonths,
                    emi: p.emi,
                    startDate: p.startDate,
                    outstanding: Math.max(
                      0,
                      p.principal + p.interest - p.emi * p.paidInstallments,
                    ),
                  })
                }
              >
                <Trans>Add as loan</Trans>
              </Button>
            </View>
          ))}
        </View>
      )}
      {draft && (
        <LoanForm
          draft={draft}
          showOutstanding
          onDone={() => setDraft(null)}
          onSave={(meta, name, outstanding) =>
            createAccount.mutate(
              { name, balance: -(outstanding ?? 0) / 100, offBudget: true },
              {
                onSuccess: id => {
                  savePrefs({ [loanKey(id)]: JSON.stringify(meta) });
                  setDraft(null);
                },
              },
            )
          }
        />
      )}
      {loans.length === 0 && !draft && (
        <EmptyState Icon={SvgMoneyBag} title={t('No loans yet')}>
          <Trans>
            Add one by typing its details or by uploading a loan statement.
          </Trans>
        </EmptyState>
      )}
      {readers}
      <ItemGrid>
        {loans.map(account => (
          <LoanItem key={account.id} account={account} />
        ))}
      </ItemGrid>
    </View>
  );
}
