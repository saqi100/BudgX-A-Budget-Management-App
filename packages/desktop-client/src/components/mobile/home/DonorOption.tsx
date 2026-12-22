import { useTranslation } from 'react-i18next';

import type { CategoryEntity } from '@actual-app/core/types/models';

import { CategoryTile } from '#components/mobile/CategoryTile';
import { SheetOption } from '#components/mobile/SheetOption';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

type DonorOptionProps = {
  category: CategoryEntity;
  needed: number;
  isTracking: boolean;
  onPress: () => void;
};

/** A category that can give the needed amount; nothing when it cannot. */
export function DonorOption({
  category,
  needed,
  isTracking,
  onPress,
}: DonorOptionProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const left = Number(
    useSheetValue<'envelope-budget', 'leftover'>(
      (isTracking ? trackingBudget : envelopeBudget).catBalance(
        category.id,
      ) as ReturnType<typeof envelopeBudget.catBalance>,
    ) ?? 0,
  );
  if (left < needed) return null;

  return (
    <SheetOption
      icon={<CategoryTile name={category.name} />}
      label={t('Move from {{name}}', { name: category.name })}
      hint={t('{{left}} left now, {{after}} after', {
        left: format(left, 'financial-no-decimals'),
        after: format(left - needed, 'financial-no-decimals'),
      })}
      onPress={onPress}
    />
  );
}
