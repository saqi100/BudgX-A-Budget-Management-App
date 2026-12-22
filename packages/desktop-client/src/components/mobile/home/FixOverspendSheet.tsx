import { useTranslation } from 'react-i18next';

import type { CategoryEntity } from '@actual-app/core/types/models';

import { useBudgetActions } from '#budget';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { SheetOption } from '#components/mobile/SheetOption';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useUndo } from '#hooks/useUndo';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { afterExit } from '#style/motion';

import { DonorOption } from './DonorOption';

type FixOverspendSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  category: CategoryEntity;
  over: number;
  month: string;
  nextMonthName: string;
};

/** Two ways to fix a category that is over: move money in, or carry it on. */
export function FixOverspendSheet({
  isOpen,
  onClose,
  category,
  over,
  month,
  nextMonthName,
}: FixOverspendSheetProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const format = useFormat();
  const { showUndoNotification } = useUndo();
  const applyBudgetAction = useBudgetActions();
  const [budgetType] = useSyncedPref('budgetType');
  const { data: { grouped, list } = { grouped: [], list: [] } } =
    useCategories();
  const donors = grouped
    .filter(g => !g.is_income && !g.hidden)
    .flatMap(g => g.categories ?? [])
    .filter(c => !c.hidden && c.id !== category.id);

  const run = (type: string, args: unknown) =>
    applyBudgetAction.mutate({ month, type, args } as Parameters<
      typeof applyBudgetAction.mutate
    >[0]);

  const moveFrom = (from: string, amount: number) => {
    onClose();
    afterExit(() =>
      run('cover-overspending', {
        to: category.id,
        from,
        amount,
        currencyCode: format.currency.code,
      }),
    );
    showUndoNotification({
      message: t('Moved {{amount}} from {{from}} to {{to}}.', {
        amount: format(amount, 'financial-no-decimals'),
        from: list.find(c => c.id === from)?.name ?? t('Left to assign'),
        to: category.name,
      }),
    });
  };

  const carry = () => {
    onClose();
    afterExit(() => run('carryover', { category: category.id, flag: true }));
    showUndoNotification({
      message: t('{{name}} will carry {{amount}} into {{month}}.', {
        name: category.name,
        amount: format(over, 'financial-no-decimals'),
        month: nextMonthName,
      }),
    });
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t('{{name}} is {{amount}} over', {
        name: category.name,
        amount: format(over, 'financial-no-decimals'),
      })}
      subtitle={t(
        'Move money from a category with enough left. Your total plan stays the same.',
      )}
    >
      {donors.map(donor => (
        <DonorOption
          key={donor.id}
          category={donor}
          needed={over}
          isTracking={budgetType === 'tracking'}
          onPress={() => moveFrom(donor.id, over)}
        />
      ))}
      <SheetOption
        label={t('Move another amount')}
        hint={t('Choose how much, and where it comes from.')}
        onPress={() => {
          onClose();
          dispatch(
            pushModal({
              modal: {
                name: 'cover',
                options: {
                  title: category.name,
                  month,
                  amount: -over,
                  categoryId: category.id,
                  onSubmit: (amount, from) => moveFrom(from, amount),
                },
              },
            }),
          );
        }}
      />
      <SheetOption
        label={t('Carry to {{month}}', { month: nextMonthName })}
        hint={t('Start {{month}} with {{amount}} less in {{name}}.', {
          month: nextMonthName,
          amount: format(over, 'financial-no-decimals'),
          name: category.name,
        })}
        onPress={carry}
      />
    </BottomSheet>
  );
}
