import { useTranslation } from 'react-i18next';

import { View } from '@actual-app/components/view';

/** Shimmering stand-ins for list rows while they load. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  const { t } = useTranslation();
  return (
    <View role="status" aria-label={t('Loading')}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 13,
            minHeight: 64,
          }}
        >
          <View
            className="fx-shimmer"
            style={{ width: 44, height: 44, borderRadius: 14 }}
          />
          <View style={{ flex: 1, gap: 8 }}>
            <View
              className="fx-shimmer"
              style={{ width: '55%', height: 12, borderRadius: 6 }}
            />
            <View
              className="fx-shimmer"
              style={{ width: '35%', height: 10, borderRadius: 5 }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
