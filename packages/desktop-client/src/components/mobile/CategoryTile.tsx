import { View } from '@actual-app/components/view';

import { categoryLook } from './categoryLook';
import { LineIcon } from './LineIcon';

type CategoryTileProps = {
  name: string | undefined;
  isIncome?: boolean;
};

/** A category's icon on its own pale color. */
export function CategoryTile({ name, isIncome }: CategoryTileProps) {
  const look = categoryLook(name, isIncome);
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: look.tile,
        color: look.color,
      }}
    >
      <LineIcon>{look.icon}</LineIcon>
    </View>
  );
}
