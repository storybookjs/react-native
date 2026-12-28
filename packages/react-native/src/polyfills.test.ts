describe('polyfills', () => {
  const original = {
    FinalizationRegistry: globalThis.FinalizationRegistry,
    Event: globalThis.Event,
    EventTarget: globalThis.EventTarget,
  };

  afterEach(() => {
    globalThis.FinalizationRegistry = original.FinalizationRegistry;
    globalThis.Event = original.Event;
    globalThis.EventTarget = original.EventTarget;
    jest.resetModules();
  });

  test('adds a FinalizationRegistry when the engine has none', () => {
    // @ts-expect-error simulating Hermes before React Native 0.88
    delete globalThis.FinalizationRegistry;

    require('./polyfills');

    const cleanup = jest.fn();
    const registry = new globalThis.FinalizationRegistry(cleanup);
    const target = {};
    const token = {};

    expect(registry.register(target, 'held', token)).toBeUndefined();
    expect(registry.unregister(token)).toBe(false);
    expect(cleanup).not.toHaveBeenCalled();
  });

  test('keeps the FinalizationRegistry of the engine', () => {
    require('./polyfills');

    expect(globalThis.FinalizationRegistry).toBe(original.FinalizationRegistry);
  });

  test('adds Event and EventTarget when React Native has none', () => {
    // @ts-expect-error simulating React Native before 0.86
    delete globalThis.Event;
    // @ts-expect-error simulating React Native before 0.86
    delete globalThis.EventTarget;

    require('./polyfills');

    const shim = require('event-target-shim');
    expect(globalThis.Event).toBe(shim.Event);
    expect(globalThis.EventTarget).toBe(shim.EventTarget);

    // What chai does when it's imported.
    class PluginEvent extends globalThis.Event {
      constructor(
        type: string,
        public name: string
      ) {
        super(type);
      }
    }
    const target = new globalThis.EventTarget();
    const listener = jest.fn();
    target.addEventListener('addProperty', listener);

    expect(target.dispatchEvent(new PluginEvent('addProperty', 'ok'))).toBe(true);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'addProperty', name: 'ok' })
    );
  });

  test('keeps the Event and EventTarget of React Native', () => {
    require('./polyfills');

    expect(globalThis.Event).toBe(original.Event);
    expect(globalThis.EventTarget).toBe(original.EventTarget);
  });
});
