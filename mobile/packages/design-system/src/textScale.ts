import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';

import { textScale as TEXT_SCALE_MAP, type TextSizeId } from './tokens';

/**
 * Settings → Text size / Reduce motion, as a tiny external store instead of a
 * React Context. Web scales everything by setting the `<html>` root
 * font-size (every measurement is in rem) — RN has no equivalent cascading
 * unit, and `StyleSheet.create` objects at module scope are frozen at import
 * time, so a Context Provider wrapping the tree wouldn't reach them either.
 * `useSyncExternalStore` lets any component (including ones deep inside
 * `@clive/design-system` itself) read the current scale reactively without
 * prop-drilling through every screen that was written before this existed.
 */

const SECURE_STORE_KEY_SIZE = 'clive_text_size';
const SECURE_STORE_KEY_MOTION = 'clive_reduce_motion';

let currentTextSizeId: TextSizeId = 'normal';
let currentReduceMotion = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getTextSizeId(): TextSizeId {
  return currentTextSizeId;
}
export function setTextSizeId(id: TextSizeId) {
  currentTextSizeId = id;
  notify();
  SecureStore.setItemAsync(SECURE_STORE_KEY_SIZE, id).catch(() => undefined);
}

export function getReduceMotion(): boolean {
  return currentReduceMotion;
}
export function setReduceMotionPref(value: boolean) {
  currentReduceMotion = value;
  notify();
  SecureStore.setItemAsync(SECURE_STORE_KEY_MOTION, value ? '1' : '0').catch(() => undefined);
}

/** Load persisted prefs once at app startup (call from the root layout). */
export async function hydrateAccessibilityPrefs() {
  const [size, motion] = await Promise.all([
    SecureStore.getItemAsync(SECURE_STORE_KEY_SIZE).catch(() => null),
    SecureStore.getItemAsync(SECURE_STORE_KEY_MOTION).catch(() => null),
  ]);
  if (size && size in TEXT_SCALE_MAP) currentTextSizeId = size as TextSizeId;
  if (motion != null) currentReduceMotion = motion === '1';
  notify();
}

/** Reactive text-size multiplier (1 / 1.11 / 1.28), usable from any screen or design-system component. */
/**
 * Server snapshot for static web rendering (`expo export -p web`, output "static").
 * React requires the third `useSyncExternalStore` argument on the server; without
 * it the prerender of every route that reads the text scale throws and React
 * reports minified error #419 in the browser. The store always starts at
 * 'normal'/'off' (persisted prefs are loaded later by hydrateAccessibilityPrefs),
 * so the server snapshot equals the first client snapshot → no mismatch.
 */
function getServerTextSizeId(): TextSizeId {
  return 'normal';
}
function getServerReduceMotion(): boolean {
  return false;
}

/** Reactive text-size multiplier (1 / 1.11 / 1.28), usable from any screen or design-system component. */

export function useTextScale(): number {
  const id = useSyncExternalStore(subscribe, getTextSizeId, getServerTextSizeId);
  return TEXT_SCALE_MAP[id];
}

export function useTextSizeId(): TextSizeId {
  return useSyncExternalStore(subscribe, getTextSizeId, getServerTextSizeId);
}

export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribe, getReduceMotion, getServerReduceMotion);
}
