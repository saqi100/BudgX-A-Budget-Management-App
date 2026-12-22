import { theme } from '@actual-app/components/theme';
import { describe, expect, it } from 'vitest';

import { categoryLook } from './categoryLook';

describe('categoryLook', () => {
  it('matches the design colors for the usual categories', () => {
    expect(categoryLook('Groceries').color).toBe(theme.categoryGreen);
    expect(categoryLook('Dining out').color).toBe(theme.categoryOrange);
    expect(categoryLook('Home & bills').color).toBe(theme.categoryBlue);
    expect(categoryLook('Transport').color).toBe(theme.categoryPurple);
    expect(categoryLook('Shopping').color).toBe(theme.categoryPink);
    expect(categoryLook('Fun').color).toBe(theme.categoryAmber);
    expect(categoryLook('Healthcare').color).toBe(theme.categoryTeal);
  });

  it('gives an unknown name the same color every time', () => {
    expect(categoryLook('Zebra').color).toBe(categoryLook('Zebra').color);
    expect(categoryLook(undefined).color).toBeTruthy();
  });
});
