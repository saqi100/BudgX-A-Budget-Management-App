import { useSyncedPref } from '#hooks/useSyncedPref';

/**
 * The name and picture a person gave themselves. They are kept with the
 * budget, so they follow it to other devices.
 */
export function useProfile() {
  const [name = '', setName] = useSyncedPref('profile-name');
  const [savedPicture, setPicture] = useSyncedPref('profile-picture');
  // A budget file from someone else must not load a picture from the web.
  const picture = savedPicture?.startsWith('data:image/jpeg;base64,')
    ? savedPicture
    : '';
  return { name, picture, setName, setPicture };
}
