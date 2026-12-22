import { useCallback, useEffect, useState } from 'react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { radius } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { useSheetValue } from '#hooks/useSheetValue';
import * as bindings from '#spreadsheet/bindings';

/** Summary tiles: a grid on desktop, a swipeable strip on phones. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="fx-stats">{children}</div>;
}

export function StatTile({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className={accent ? 'fx-stat fx-stat-accent' : 'fx-stat'}>
      <span className="fx-stat-label">{label}</span>
      <span className="fx-stat-value">{value}</span>
      {hint != null && (
        <span className="fx-stat-label" style={{ fontSize: 11 }}>
          {hint}
        </span>
      )}
    </div>
  );
}

/** One column on phones, as many as fit on wide screens. */
export function ItemGrid({ children }: { children: ReactNode }) {
  return <div className="fx-grid">{children}</div>;
}

export function ProgressTrack({
  percent,
  label,
}: {
  percent: number;
  label?: string;
}) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="fx-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div style={{ width: `${width}%` }} />
    </div>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 600,
        padding: '3px 9px',
        borderRadius: radius.pill,
        backgroundColor: theme.accentSubtle,
        color: theme.accentSubtleText,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

type IconType =
  | ComponentType<SVGProps<SVGElement>>
  | ComponentType<SVGProps<SVGSVGElement>>;

export function IconBadge({ Icon }: { Icon: IconType }) {
  return (
    <span
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 38,
        height: 38,
        flexShrink: 0,
        borderRadius: 12,
        backgroundColor: theme.accentSubtle,
        color: theme.accentSubtleText,
      }}
    >
      <Icon width={18} height={18} />
    </span>
  );
}

export function EmptyState({
  Icon,
  title,
  children,
}: {
  Icon: IconType;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View
      className="fx-card"
      style={{
        alignItems: 'center',
        textAlign: 'center',
        gap: 10,
        padding: '36px 24px',
        borderStyle: 'dashed',
      }}
    >
      <IconBadge Icon={Icon} />
      <Text style={{ fontSize: 16, fontWeight: 600 }}>{title}</Text>
      {children != null && (
        <Text style={{ color: theme.pageTextSubdued, maxWidth: 460 }}>
          {children}
        </Text>
      )}
    </View>
  );
}

/** Reports one account's balance to the parent (hooks can't run in a loop). */
function BalanceReader({
  id,
  onValue,
}: {
  id: string;
  onValue: (id: string, value: number) => void;
}) {
  const value = Number(
    useSheetValue<'account', 'balance'>(bindings.accountBalance(id)) ?? 0,
  );
  useEffect(() => {
    onValue(id, value);
  }, [id, value, onValue]);
  return null;
}

/**
 * Live balances for a list of accounts. Render `readers` somewhere in the
 * tree; `balances` maps account id to balance in cents.
 */
export function useBalances(ids: string[]) {
  const [balances, setBalances] = useState<Record<string, number>>({});
  const onValue = useCallback(
    (id: string, value: number) =>
      setBalances(b => (b[id] === value ? b : { ...b, [id]: value })),
    [],
  );
  const readers = ids.map(id => (
    <BalanceReader key={id} id={id} onValue={onValue} />
  ));
  return { balances, readers };
}
