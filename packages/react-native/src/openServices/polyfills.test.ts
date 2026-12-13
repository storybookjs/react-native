import {
  getRandomValuesFallback,
  installOpenServicesPolyfills,
  structuredCloneFallback,
} from './polyfills';

describe('open services polyfills', () => {
  const original = {
    crypto: (globalThis as any).crypto,
    structuredClone: (globalThis as any).structuredClone,
  };

  afterEach(() => {
    Object.defineProperty(globalThis, 'crypto', {
      value: original.crypto,
      configurable: true,
      writable: true,
    });
    (globalThis as any).structuredClone = original.structuredClone;
  });

  test('installs the fallbacks only when the engine has none', () => {
    const ownGetRandomValues = original.crypto?.getRandomValues;

    installOpenServicesPolyfills();
    expect((globalThis as any).crypto.getRandomValues).toBe(ownGetRandomValues);
    expect((globalThis as any).structuredClone).toBe(original.structuredClone);

    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    delete (globalThis as any).structuredClone;

    installOpenServicesPolyfills();
    expect((globalThis as any).crypto.getRandomValues).toBe(getRandomValuesFallback);
    expect((globalThis as any).structuredClone).toBe(structuredCloneFallback);
  });

  test('getRandomValues fills the array it is given', () => {
    const bytes = new Uint8Array(64);
    expect(getRandomValuesFallback(bytes)).toBe(bytes);
    expect(bytes.some((byte) => byte !== 0)).toBe(true);
    expect(() => getRandomValuesFallback(new Uint8Array(65537))).toThrow(RangeError);
  });

  test('structuredClone copies nested data and keeps cycles', () => {
    const value: any = {
      list: [1, { a: 'b' }],
      when: new Date(0),
      map: new Map([['k', { v: 1 }]]),
      set: new Set([1, 2]),
      bytes: new Uint8Array([1, 2]),
      missing: undefined,
    };
    value.self = value;

    const copy = structuredCloneFallback(value);

    expect(copy).not.toBe(value);
    expect(copy.list).toEqual([1, { a: 'b' }]);
    expect(copy.list[1]).not.toBe(value.list[1]);
    expect(copy.when.getTime()).toBe(0);
    expect(copy.map.get('k')).toEqual({ v: 1 });
    expect(copy.set.has(2)).toBe(true);
    expect(Array.from(copy.bytes)).toEqual([1, 2]);
    expect(copy.self).toBe(copy);
    expect(() => structuredCloneFallback({ fn: () => {} })).toThrow(TypeError);
  });
});
