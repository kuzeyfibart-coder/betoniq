'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * The sidebar is part of the static shell; the member's permissions arrive
 * with the (streamed) top bar, which publishes them here.
 */
let current: string[] | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNavPermissions(): string[] | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

export function PublishPermissions({ permissions }: { permissions: string[] }) {
  const key = permissions.join(',');
  useEffect(() => {
    current = key ? key.split(',') : [];
    listeners.forEach((l) => l());
  }, [key]);
  return null;
}
