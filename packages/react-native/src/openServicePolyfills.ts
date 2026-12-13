/**
 * Polyfills for what Storybook's open services need from the JavaScript environment and Hermes
 * doesn't provide. `start()` installs them only when `features.docgenServer` is on, and only where
 * the global is missing.
 */

/**
 * A `structuredClone` for the plain data Storybook's open services hold in their state: objects,
 * arrays, primitives, dates, maps and sets, with shared and circular references kept.
 *
 * The open-service runtime snapshots a service's state with `structuredClone` when it answers a sync
 * request from a peer (another device joining, say).
 */
export function structuredClonePlain<T>(value: T, seen = new Map<unknown, unknown>()): T {
  if (typeof value !== 'object' || value === null) {
    return value;
  }

  if (seen.has(value)) {
    return seen.get(value) as T;
  }

  if (value instanceof Date) {
    return new Date(value.getTime()) as T;
  }

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    value.forEach((item, key) =>
      copy.set(structuredClonePlain(key, seen), structuredClonePlain(item, seen))
    );
    return copy as T;
  }

  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    value.forEach((item) => copy.add(structuredClonePlain(item, seen)));
    return copy as T;
  }

  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(value, copy);
    value.forEach((item, index) => {
      copy[index] = structuredClonePlain(item, seen);
    });
    return copy as T;
  }

  const copy: Record<string, unknown> = {};
  seen.set(value, copy);
  for (const [key, item] of Object.entries(value)) {
    copy[key] = structuredClonePlain(item, seen);
  }
  return copy as T;
}

/**
 * A `crypto.getRandomValues` from `Math.random`, for the random ids the open-service runtime gives
 * each registration and command call (with `nanoid`). Those ids only need to be unique, so this is
 * not a cryptographically secure source, and it is only installed where there is none.
 */
export function getRandomValuesFromMathRandom<T extends ArrayBufferView | null>(array: T): T {
  if (array) {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return array;
}

export function installOpenServicePolyfills() {
  if (typeof globalThis.structuredClone !== 'function') {
    (globalThis as any).structuredClone = (value: unknown) => structuredClonePlain(value);
  }

  const globalCrypto = (globalThis as any).crypto;

  if (typeof globalCrypto?.getRandomValues !== 'function') {
    if (globalCrypto && typeof globalCrypto === 'object') {
      globalCrypto.getRandomValues = getRandomValuesFromMathRandom;
    } else {
      (globalThis as any).crypto = { getRandomValues: getRandomValuesFromMathRandom };
    }
  }
}
