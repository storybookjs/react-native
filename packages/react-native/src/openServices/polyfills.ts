/**
 * What Storybook's open services need from the JavaScript environment that React Native may not
 * provide. They are only installed when open services are turned on, so apps that don't use them
 * never get the JavaScript fallbacks below.
 *
 * - `crypto.getRandomValues`: open services create ids with nanoid. Bare React Native has no
 *   `crypto` at all. The fallback uses `Math.random`, which is not cryptographically secure. That
 *   is fine for the ids of a development connection, but the fallback is also visible to the rest
 *   of the app, so don't turn open services on in builds that rely on secure random numbers.
 * - `structuredClone`: open services clone their state for snapshots. Hermes doesn't have it, and
 *   Expo only adds it in its own runtime. The fallback clones the plain JSON-like data that service
 *   state is made of (plus Dates, Maps, Sets and typed arrays) and keeps cycles.
 */

type TypedArray =
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array;

/** Fills an integer typed array with `Math.random` bytes, like `crypto.getRandomValues`. */
export function getRandomValuesFallback<T extends ArrayBufferView | null>(array: T): T {
  if (!array || !ArrayBuffer.isView(array) || array instanceof DataView) {
    throw new TypeError('getRandomValues expects an integer typed array');
  }

  if (array.byteLength > 65536) {
    throw new RangeError('getRandomValues can fill at most 65536 bytes');
  }

  const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }

  return array;
}

/** Deep clone for the data open services keep in their state. */
export function structuredCloneFallback<T>(value: T): T {
  const seen = new Map<unknown, unknown>();

  const clone = (input: unknown): unknown => {
    if (input === null || typeof input !== 'object') {
      if (typeof input === 'function' || typeof input === 'symbol') {
        throw new TypeError(`${String(input)} could not be cloned.`);
      }

      return input;
    }

    if (seen.has(input)) {
      return seen.get(input);
    }

    if (input instanceof Date) {
      return new Date(input.getTime());
    }

    if (input instanceof RegExp) {
      return new RegExp(input.source, input.flags);
    }

    if (ArrayBuffer.isView(input) && !(input instanceof DataView)) {
      const typed = input as unknown as TypedArray;
      const copy = typed.slice();
      seen.set(input, copy);
      return copy;
    }

    if (input instanceof Map) {
      const copy = new Map();
      seen.set(input, copy);
      input.forEach((entry, key) => copy.set(clone(key), clone(entry)));
      return copy;
    }

    if (input instanceof Set) {
      const copy = new Set();
      seen.set(input, copy);
      input.forEach((entry) => copy.add(clone(entry)));
      return copy;
    }

    if (Array.isArray(input)) {
      const copy: unknown[] = [];
      seen.set(input, copy);
      input.forEach((entry, index) => {
        copy[index] = clone(entry);
      });
      return copy;
    }

    const copy: Record<string, unknown> = {};
    seen.set(input, copy);
    for (const key of Object.keys(input)) {
      copy[key] = clone((input as Record<string, unknown>)[key]);
    }
    return copy;
  };

  return clone(value) as T;
}

/** Installs the fallbacks the environment is missing. Safe to call more than once. */
export function installOpenServicesPolyfills() {
  const scope = globalThis as any;

  if (typeof scope.crypto?.getRandomValues !== 'function') {
    if (scope.crypto && typeof scope.crypto === 'object') {
      scope.crypto.getRandomValues = getRandomValuesFallback;
    } else {
      scope.crypto = { getRandomValues: getRandomValuesFallback };
    }
  }

  if (typeof scope.structuredClone !== 'function') {
    scope.structuredClone = structuredCloneFallback;
  }
}
