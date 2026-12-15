import {
  getRandomValuesFromMathRandom,
  installOpenServicePolyfills,
  structuredClonePlain,
} from './openServicePolyfills';

describe('structuredClonePlain', () => {
  it('deep copies plain data', () => {
    const value = {
      components: { a: { argTypes: { name: { type: { name: 'string' } } }, tags: ['x'] } },
      count: 1,
      missing: null,
    };

    const copy = structuredClonePlain(value);

    expect(copy).toEqual(value);
    expect(copy).not.toBe(value);
    expect(copy.components.a).not.toBe(value.components.a);
    expect(copy.components.a.tags).not.toBe(value.components.a.tags);
  });

  it('copies dates, maps and sets', () => {
    const date = new Date(0);
    const copy = structuredClonePlain({ date, map: new Map([['a', { b: 1 }]]), set: new Set([1]) });

    expect(copy.date).toEqual(date);
    expect(copy.date).not.toBe(date);
    expect(copy.map.get('a')).toEqual({ b: 1 });
    expect(copy.set.has(1)).toBe(true);
  });

  it('keeps shared and circular references', () => {
    const shared = { n: 1 };
    const value: Record<string, any> = { first: shared, second: shared };
    value.self = value;

    const copy = structuredClonePlain(value);

    expect(copy.first).toBe(copy.second);
    expect(copy.self).toBe(copy);
  });
});

describe('getRandomValuesFromMathRandom', () => {
  it('fills the array it is given and returns it', () => {
    const array = new Uint8Array(64);
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(getRandomValuesFromMathRandom(array)).toBe(array);
    expect(Array.from(array).every((byte) => byte === 128)).toBe(true);

    random.mockRestore();
  });

  it('fills wider typed arrays byte by byte', () => {
    const array = new Uint32Array(2);
    jest.spyOn(Math, 'random').mockReturnValue(0.999);

    getRandomValuesFromMathRandom(array);

    expect(Array.from(array)).toEqual([0xffffffff, 0xffffffff]);
    jest.restoreAllMocks();
  });
});

describe('installOpenServicePolyfills', () => {
  const original = { structuredClone: globalThis.structuredClone, crypto: globalThis.crypto };

  afterEach(() => {
    Object.defineProperty(globalThis, 'structuredClone', {
      value: original.structuredClone,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'crypto', {
      value: original.crypto,
      configurable: true,
      writable: true,
    });
  });

  const remove = (name: 'structuredClone' | 'crypto') =>
    Object.defineProperty(globalThis, name, {
      value: undefined,
      configurable: true,
      writable: true,
    });

  it('installs what is missing, as on Hermes', () => {
    remove('structuredClone');
    remove('crypto');

    installOpenServicePolyfills();

    expect(globalThis.structuredClone({ a: [1] })).toEqual({ a: [1] });
    expect(globalThis.crypto.getRandomValues(new Uint8Array(4))).toHaveLength(4);
  });

  it('adds getRandomValues to a crypto object without it', () => {
    const partialCrypto = { randomUUID: jest.fn() };
    Object.defineProperty(globalThis, 'crypto', {
      value: partialCrypto,
      configurable: true,
      writable: true,
    });

    installOpenServicePolyfills();

    expect(globalThis.crypto).toBe(partialCrypto);
    expect(typeof globalThis.crypto.getRandomValues).toBe('function');
  });

  it('keeps the globals the environment has', () => {
    const structuredClone = jest.fn();
    const crypto = { getRandomValues: jest.fn() };
    Object.defineProperty(globalThis, 'structuredClone', {
      value: structuredClone,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'crypto', {
      value: crypto,
      configurable: true,
      writable: true,
    });

    installOpenServicePolyfills();

    expect(globalThis.structuredClone).toBe(structuredClone);
    expect(globalThis.crypto).toBe(crypto);
    expect(globalThis.crypto.getRandomValues).toBe(crypto.getRandomValues);
  });
});
