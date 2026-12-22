import { Trans, useTranslation } from 'react-i18next';

import type { CategoryEntity } from '@actual-app/core/types/models';

import { BudgetCategoryRow } from '#components/mobile/budget/simple/BudgetCategoryRow';
import { useCategoriesById } from '#hooks/useCategories';
import { useNavigate } from '#hooks/useNavigate';
import { useSpendingByCategory } from '#hooks/useSpendingByCategory';

import { HomeSection } from './HomeSection';

type TopCategoriesProps = { month: string; isTracking: boolean };

/** The four categories with the most spending this month. */
export function TopCategories({ month, isTracking }: TopCategoriesProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: { list: categoriesById } = { list: {} } } = useCategoriesById();
  const top = useSpendingByCategory(month)
    .slice(0, 4)
    .map(row => (categoriesById as Record<string, CategoryEntity>)[row.id])
    .filter(Boolean);
  if (top.length === 0) return null;

  return (
    <HomeSection
      title={<Trans>Where it&apos;s going</Trans>}
      link={{ label: t('See budget'), to: '/budget' }}
    >
      {top.map(category => (
        <BudgetCategoryRow
          key={category.id}
          category={category}
          isTracking={isTracking}
          onPress={() => navigate('/budget')}
        />
      ))}
    </HomeSection>
  );
}
