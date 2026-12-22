import { useEffect, useState } from 'react';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { lastAccountInitial, readAccountInitial } from '#cloud';
import { LineIcon } from '#components/mobile/LineIcon';

import { useProfile } from './useProfile';

/** The person's picture, else their first letter, else a plain figure. */
export function ProfileAvatar({ size }: { size: number }) {
  const { name, picture } = useProfile();
  const [accountInitial, setAccountInitial] = useState(lastAccountInitial);

  useEffect(() => {
    void readAccountInitial().then(setAccountInitial);
  }, []);

  const initial = [...name.trim()][0]?.toUpperCase() || accountInitial;

  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        overflow: 'hidden',
        borderRadius: size / 2,
        fontSize: size * 0.36,
        fontWeight: 800,
        backgroundColor: theme.heroBackground,
        color: theme.heroHighlight,
      }}
    >
      {picture ? (
        <img
          src={picture}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        initial || (
          <LineIcon size={size * 0.46}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
          </LineIcon>
        )
      )}
    </View>
  );
}
