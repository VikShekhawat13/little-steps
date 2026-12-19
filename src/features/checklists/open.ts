import { router } from 'expo-router';

import { findPackList } from './repo';

/** Opens a ready-made list: the family's own copy, or the one to look through when they haven't added it yet. */
export async function openPackList(kind: Parameters<typeof findPackList>[0]) {
  const id = await findPackList(kind);
  if (id) router.push({ pathname: '/care/list', params: { id } });
  else router.push({ pathname: '/care/list-ready', params: { kind } });
}
