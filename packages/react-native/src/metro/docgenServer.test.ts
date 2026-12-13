/** @jest-environment node */

import { EventEmitter } from 'node:events';
import type { FSWatcher } from 'node:fs';
import { createServer, get } from 'node:http';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket, type WebSocketServer } from 'ws';
import type { Channel } from 'storybook/internal/channels';

const mockLoadMainConfig = jest.fn();
const mockLoadStorybook = jest.fn();
const mockGetService = jest.fn();
const mockRegisterIndexJsonRoute = jest.fn();
const mockBuildIndex = jest.fn();
const mockFork = jest.fn();

jest.mock('node:child_process', () => ({
  ...jest.requireActual('node:child_process'),
  fork: (...args: unknown[]) => mockFork(...args),
}));

jest.mock('storybook/internal/common', () => ({
  loadMainConfig: (...args: unknown[]) => mockLoadMainConfig(...args),
  normalizeStories: (stories: string[]) => stories.map((directory) => ({ directory })),
}));

jest.mock('storybook/internal/core-server', () => ({
  experimental_loadStorybook: (...args: unknown[]) => mockLoadStorybook(...args),
  getService: (...args: unknown[]) => mockGetService(...args),
  registerIndexJsonRoute: (...args: unknown[]) => mockRegisterIndexJsonRoute(...args),
}));

jest.mock('./buildIndex', () => ({
  buildIndex: (...args: unknown[]) => mockBuildIndex(...args),
}));

const hubIndex = {
  v: 5,
  entries: {
    'button--basic': {
      type: 'story',
      id: 'button--basic',
      importPath: './Button.stories.tsx',
      componentPath: './Button.tsx',
    },
  },
};

/** The presets `experimental_loadStorybook` returns, for the presets the hub applies. */
const fakePresets = (index: unknown = hubIndex) => {
  const apply = jest.fn(async (name: string, value?: unknown) => {
    switch (name) {
      case 'storyIndexGenerator':
        return { getIndex: async () => index };
      case 'stories':
        return ['../components'];
      default:
        return value;
    }
  });
  return { apply };
};

const {
  forkDocgenHub,
  getDocgenSourceFiles,
  isDocgenServerEnabled,
  isServiceEvent,
  reviveUndefined,
  sendToDevices,
  serveDocgenHub,
  ServicesTransport,
  startDocgenHub,
  startDocgenServer,
  watchDocgenSources,
} = require('./docgenServer') as typeof import('./docgenServer');
type HubProcess = import('./docgenServer').HubProcess;
const { createChannelServer } = require('./channelServer') as typeof import('./channelServer');

const HUB_STARTED = Symbol.for('storybook.react-native.docgenServer.started');

const createClient = (readyState: number = WebSocket.OPEN) => ({ readyState, send: jest.fn() });

const fakeWss = (clients: Array<ReturnType<typeof createClient>>) =>
  ({ clients: new Set(clients) }) as unknown as WebSocketServer;

// IPC carries JSON.
const overIpc = <T>(message: T): T => JSON.parse(JSON.stringify(message));

/**
 * The hub's process as `fork` returns it, with the hub running in this process (on the mocked
 * Storybook) behind an IPC-like channel.
 */
function inProcessHub(configPath: string) {
  const child = Object.assign(new EventEmitter(), {
    send: jest.fn(),
    kill: jest.fn(),
    unref: jest.fn(),
    channel: { unref: jest.fn() },
  });
  const toHub = new EventEmitter();
  let exited = false;
  const exit = (code: number | null, signal: string | null) => {
    if (!exited) {
      exited = true;
      setImmediate(() => child.emit('exit', code, signal));
    }
  };

  child.send.mockImplementation((message: unknown) => {
    if (exited) throw new Error('Channel closed');
    setImmediate(() => toHub.emit('message', overIpc(message)));
    return true;
  });
  child.kill.mockImplementation(() => {
    exit(null, 'SIGTERM');
    return true;
  });

  serveDocgenHub({
    configPath,
    port: {
      send: (message) => {
        if (!exited) setImmediate(() => child.emit('message', overIpc(message)));
      },
      onMessage: (listener) => toHub.on('message', listener),
      exit: (code) => exit(code, null),
    },
  });

  return child;
}

const spawnInProcessHub = (configPath: string) =>
  inProcessHub(configPath) as unknown as HubProcess & { send: jest.Mock; kill: jest.Mock };

/** A Storybook whose hub loads, with `core/docgen` registered. */
const storybookLoads = (index: unknown = hubIndex) => {
  let hubChannel!: Channel;
  mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
    hubChannel = channel;
    return { presets: fakePresets(index) };
  });
  mockGetService.mockReturnValue({
    queries: { docgenForAllComponents: { get: () => ({}) } },
    commands: { extractDocgen: jest.fn() },
  });
  return { channel: () => hubChannel };
};

beforeEach(() => {
  mockLoadMainConfig.mockReset();
  mockLoadStorybook.mockReset();
  mockGetService.mockReset();
  mockRegisterIndexJsonRoute.mockReset();
  mockBuildIndex.mockReset().mockResolvedValue({ v: 5, entries: {} });
  mockFork
    .mockReset()
    .mockImplementation((_entry: string, [configPath]: string[]) => inProcessHub(configPath));
  delete (globalThis as any)[HUB_STARTED];
});

describe('isServiceEvent', () => {
  it('matches the open-service events only', () => {
    expect(isServiceEvent({ type: 'services:entry', args: [] })).toBe(true);
    expect(isServiceEvent({ type: 'storyRendered', args: [] })).toBe(false);
    expect(isServiceEvent('services:entry')).toBe(false);
    expect(isServiceEvent(null)).toBe(false);
  });
});

describe('reviveUndefined', () => {
  it("turns telejson's undefined marker back into undefined", () => {
    expect(
      reviveUndefined({ args: [{ id: 'a', detail: '_undefined_', list: ['_undefined_', 1] }] })
    ).toEqual({ args: [{ id: 'a', detail: undefined, list: [undefined, 1] }] });
  });
});

describe('sendToDevices', () => {
  it('sends an event to every open client', () => {
    const open = createClient();
    const closed = createClient(WebSocket.CLOSED);
    const event = { type: 'services:entry', args: [{ serviceId: 'core/docgen' }], from: 'hub' };

    sendToDevices(fakeWss([open, closed]), event);

    expect(open.send).toHaveBeenCalledWith(JSON.stringify(event));
    expect(closed.send).not.toHaveBeenCalled();
  });
});

describe('ServicesTransport', () => {
  it('delivers service events', () => {
    const deliver = jest.fn();
    const event = { type: 'services:entry', args: [{ serviceId: 'core/docgen' }], from: 'hub' };

    new ServicesTransport(deliver).send(event);

    expect(deliver).toHaveBeenCalledWith(event);
  });

  it('delivers STORY_INDEX_INVALIDATED, so the devices load the index again', () => {
    const deliver = jest.fn();

    new ServicesTransport(deliver).send({ type: 'storyIndexInvalidated', args: [], from: 'hub' });

    expect(deliver).toHaveBeenCalledWith({ type: 'storyIndexInvalidated', args: [], from: 'hub' });
  });

  it('leaves other events to the relay', () => {
    const deliver = jest.fn();
    const transport = new ServicesTransport(deliver);
    const handler = jest.fn();
    transport.setHandler(handler);

    transport.send({ type: 'storyRendered', args: [] });
    transport.receive({ type: 'storyRendered', args: [] });

    expect(deliver).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it('hands received service events to the channel', () => {
    const transport = new ServicesTransport(jest.fn());
    const handler = jest.fn();
    transport.setHandler(handler);

    transport.receive({ type: 'services:command-invoke', args: [{ input: '_undefined_' }] });

    expect(handler).toHaveBeenCalledWith({
      type: 'services:command-invoke',
      args: [{ input: undefined }],
    });
  });
});

describe('isDocgenServerEnabled', () => {
  it('is on only with features.docgenServer: true', async () => {
    mockLoadMainConfig.mockResolvedValueOnce({ features: { docgenServer: true } });
    await expect(isDocgenServerEnabled('/config')).resolves.toBe(true);

    mockLoadMainConfig.mockResolvedValueOnce({ features: { ondeviceControls: true } });
    await expect(isDocgenServerEnabled('/config')).resolves.toBe(false);

    mockLoadMainConfig.mockResolvedValueOnce({});
    await expect(isDocgenServerEnabled('/config')).resolves.toBe(false);

    expect(mockLoadMainConfig).toHaveBeenCalledWith({ configDir: '/config' });
  });

  it('is off when the main config cannot be read', async () => {
    mockLoadMainConfig.mockRejectedValueOnce(new Error('broken main'));

    await expect(isDocgenServerEnabled('/config')).resolves.toBe(false);
  });
});

describe('getDocgenSourceFiles', () => {
  it('lists the files the docgen was read from, outside node_modules', () => {
    const payload = {
      id: 'button',
      name: 'Button',
      path: './components/Button.stories.tsx',
      jsDocTags: {},
      reactComponentMeta: {
        filePath: 'components/Button.tsx',
        props: {
          label: {
            parent: { fileName: 'components/Button.tsx' },
            declarations: [{ fileName: 'components/types.ts' }],
          },
          style: {
            declarations: [{ fileName: 'node_modules/react-native/types/index.d.ts' }],
          },
        },
      },
    };

    expect(getDocgenSourceFiles(payload as any, '/project')).toEqual([
      path.resolve('/project/components/Button.stories.tsx'),
      path.resolve('/project/components/Button.tsx'),
      path.resolve('/project/components/types.ts'),
    ]);
  });
});

describe('watchDocgenSources', () => {
  const setup = () => {
    const channel = new EventEmitter();
    const stored: Record<string, any> = {};
    const extractDocgen = jest.fn(async () => undefined);
    const docgen = {
      queries: { docgenForAllComponents: { get: jest.fn(() => stored) } },
      commands: { extractDocgen },
    };
    const listeners = new Map<string, (filename: string | null) => void>();
    const watchDirectory = jest.fn((dir: string, listener: (filename: string | null) => void) => {
      listeners.set(dir, listener);
      const watcher = new EventEmitter() as EventEmitter & { close: jest.Mock };
      watcher.close = jest.fn();
      return watcher as unknown as FSWatcher;
    });

    const watching = watchDocgenSources({
      channel: channel as unknown as Pick<Channel, 'on'>,
      docgen,
      workingDir: '/project',
      debounceMs: 5,
      watchDirectory,
    });

    const writeDocgen = (id: string, payload: Record<string, unknown>) => {
      stored[id] = payload;
      channel.emit('services:entry', { serviceId: 'core/docgen' });
    };

    return { channel, extractDocgen, listeners, watchDirectory, watching, writeDocgen };
  };

  it('extracts a component again when one of its files changes', async () => {
    const { extractDocgen, listeners, writeDocgen, watching } = setup();
    writeDocgen('button', {
      path: './components/Button.stories.tsx',
      reactComponentMeta: { filePath: 'components/button/Button.tsx' },
    });
    writeDocgen('card', { path: './components/Card.stories.tsx', detail: 'basic' });

    listeners.get(path.resolve('/project/components/button'))?.('Button.tsx');
    listeners.get(path.resolve('/project/components/button'))?.('Button.tsx');
    listeners.get(path.resolve('/project/components'))?.('Card.stories.tsx');
    listeners.get(path.resolve('/project/components'))?.('Unrelated.tsx');
    await delay(20);

    expect(extractDocgen).toHaveBeenCalledTimes(2);
    expect(extractDocgen).toHaveBeenCalledWith({ id: 'button' });
    // A component stored at basic detail is extracted at basic detail again.
    expect(extractDocgen).toHaveBeenCalledWith({ id: 'card', detail: 'basic' });

    watching.close();
  });

  it('ignores entries of other services', () => {
    const { channel, watchDirectory, watching } = setup();

    channel.emit('services:entry', { serviceId: 'core/story-docs' });

    expect(watchDirectory).not.toHaveBeenCalled();
    watching.close();
  });
});

describe('startDocgenHub', () => {
  it("keeps the story index current as Storybook's dev server does", async () => {
    const presets = fakePresets();
    let hubChannel: Channel | undefined;
    mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
      hubChannel = channel;
      return { presets };
    });
    mockGetService.mockReturnValue({
      queries: { docgenForAllComponents: { get: () => ({}) } },
      commands: { extractDocgen: jest.fn() },
    });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});

    const hub = startDocgenHub({
      transport: new ServicesTransport(jest.fn()),
      configPath: '/config',
    });

    await expect(hub.ready).resolves.toBe(true);
    // The story files are watched, invalidating the index and emitting `STORY_INDEX_INVALIDATED`.
    expect(mockRegisterIndexJsonRoute).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: hubChannel,
        configDir: '/config',
        workingDir: process.cwd(),
        normalizedStories: [{ directory: '../components' }],
      })
    );
    const [{ storyIndexGeneratorPromise }] = mockRegisterIndexJsonRoute.mock.calls[0];
    await expect((await storyIndexGeneratorPromise).getIndex()).resolves.toBe(hubIndex);
    // `experimental_devServer` subscribes `core/docgen` to that event.
    expect(presets.apply).toHaveBeenCalledWith('experimental_devServer', expect.anything());
    await expect(hub.getIndex()).resolves.toBe(hubIndex);

    log.mockRestore();
  });

  it('loads Storybook on a channel over the transport', async () => {
    let hubChannel: Channel | undefined;
    const requests: unknown[] = [];
    mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
      hubChannel = channel;
      channel.on('services:sync-request', (request: unknown) => requests.push(request));
      return { presets: fakePresets() };
    });
    mockGetService.mockImplementation(() => {
      throw new Error('core/docgen is not registered');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const deliver = jest.fn();

    const hub = startDocgenHub({
      transport: new ServicesTransport(deliver),
      configPath: '/config',
    });
    // Sent before the hub has loaded: handed over once it has.
    hub.receive({ type: 'services:sync-request', args: [{ serviceId: 'core/docgen' }] });

    await expect(hub.ready).resolves.toBe(true);
    expect(mockLoadStorybook).toHaveBeenCalledWith(
      expect.objectContaining({ configDir: '/config', channel: hubChannel })
    );
    expect(requests).toEqual([{ serviceId: 'core/docgen' }]);

    hubChannel?.emit('services:sync-reply', { serviceId: 'core/docgen' });
    await delay(10);
    expect(deliver).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'services:sync-reply', args: [{ serviceId: 'core/docgen' }] })
    );

    warn.mockRestore();
  });

  it('says when React docgen cannot read types, rather than that it is running', async () => {
    const presets = fakePresets();
    const apply = presets.apply.getMockImplementation()!;
    presets.apply.mockImplementation(async (name: string, value?: unknown) =>
      // No TypeScript that docgen can use (none installed, or TypeScript 7.0).
      name === 'experimental_reactNativeDocgenReady' ? false : apply(name, value)
    );
    mockLoadStorybook.mockResolvedValue({ presets });
    mockGetService.mockReturnValue({
      queries: { docgenForAllComponents: { get: () => ({}) } },
      commands: { extractDocgen: jest.fn() },
    });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const hub = startDocgenHub({
      transport: new ServicesTransport(jest.fn()),
      configPath: '/config',
    });

    // The hub still runs: it keeps the story index current.
    await expect(hub.ready).resolves.toBe(true);
    expect(log).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] The docgen server is running, but React docgen is unavailable (see the warning above), so Controls use the story argTypes only.'
    );

    log.mockRestore();
    warn.mockRestore();
  });

  it('reports a failed load and stays off', async () => {
    mockLoadStorybook.mockRejectedValue(new Error('no presets'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const hub = startDocgenHub({
      transport: new ServicesTransport(jest.fn()),
      configPath: '/config',
    });

    await expect(hub.ready).resolves.toBe(false);
    await expect(hub.getIndex()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] Could not start the docgen server:',
      expect.any(Error)
    );
    warn.mockRestore();
  });
});

describe('serveDocgenHub', () => {
  const setup = () => {
    const sent: any[] = [];
    const port = {
      send: jest.fn((message: unknown) => sent.push(message)),
      listener: undefined as undefined | ((message: any) => void),
      onMessage(listener: (message: any) => void) {
        port.listener = listener;
      },
      exit: jest.fn(),
    };
    return { port, sent };
  };

  it('reports that the hub started and answers for its index', async () => {
    storybookLoads();
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const { port, sent } = setup();

    const hub = serveDocgenHub({ configPath: '/config', port });
    await hub.ready;
    port.listener?.({ type: 'getIndex', id: 7 });
    await delay(10);

    expect(sent).toEqual([
      { type: 'ready', started: true },
      { type: 'index', id: 7, index: hubIndex },
    ]);
    expect(port.exit).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('sends the error when the stories cannot be indexed', async () => {
    mockLoadStorybook.mockResolvedValue({
      presets: {
        apply: jest.fn(async (name: string, value?: unknown) => {
          if (name === 'storyIndexGenerator') {
            return { getIndex: async () => Promise.reject(new Error('bad CSF')) };
          }
          return name === 'stories' ? [] : value;
        }),
      },
    });
    mockGetService.mockReturnValue({
      queries: { docgenForAllComponents: { get: () => ({}) } },
      commands: { extractDocgen: jest.fn() },
    });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const { port, sent } = setup();

    await serveDocgenHub({ configPath: '/config', port }).ready;
    port.listener?.({ type: 'getIndex', id: 1 });
    await delay(10);

    expect(sent.at(-1)).toEqual({ type: 'index', id: 1, error: 'bad CSF' });
    log.mockRestore();
  });

  it('ends the process when the hub cannot start', async () => {
    mockLoadStorybook.mockRejectedValue(new Error('no presets'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { port, sent } = setup();

    await serveDocgenHub({ configPath: '/config', port }).ready;
    await delay(0);

    expect(sent).toEqual([{ type: 'ready', started: false }]);
    expect(port.exit).toHaveBeenCalledWith(0);
    warn.mockRestore();
  });
});

describe('startDocgenServer', () => {
  it('does not start the hub when the project did not opt in', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: {} });
    const spawnHub = jest.fn(spawnInProcessHub);
    const server = startDocgenServer({ wss: fakeWss([]), configPath: '/config', spawnHub });

    server.receive({ type: 'services:sync-request', args: [] });

    await expect(server.ready).resolves.toBe(false);
    await expect(server.getIndex()).resolves.toBeUndefined();
    expect(spawnHub).not.toHaveBeenCalled();
    expect(mockLoadStorybook).not.toHaveBeenCalled();
  });

  it("relays between the devices and the hub's process", async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    const storybook = storybookLoads();
    const requests: unknown[] = [];
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const client = createClient();
    const spawnHub = jest.fn(spawnInProcessHub);

    const server = startDocgenServer({ wss: fakeWss([client]), configPath: '/config', spawnHub });
    // Sent before the hub's process has started: handed over once it has.
    server.receive({ type: 'services:sync-request', args: [{ serviceId: 'core/docgen' }] });
    server.receive({ type: 'storyRendered', args: [] });

    await expect(server.ready).resolves.toBe(true);
    expect(spawnHub).toHaveBeenCalledWith('/config');

    storybook.channel().on('services:sync-request', (request: unknown) => requests.push(request));
    server.receive({ type: 'services:sync-request', args: [{ serviceId: 'core/story-docs' }] });
    await delay(20);
    expect(requests).toEqual([{ serviceId: 'core/story-docs' }]);

    storybook.channel().emit('storyIndexInvalidated');
    await delay(20);
    expect(JSON.parse(client.send.mock.calls.at(-1)[0])).toMatchObject({
      type: 'storyIndexInvalidated',
    });

    await expect(server.getIndex()).resolves.toEqual(hubIndex);

    // One hub per process.
    const second = startDocgenServer({ wss: fakeWss([]), configPath: '/config', spawnHub });
    await expect(second.ready).resolves.toBe(false);
    expect(spawnHub).toHaveBeenCalledTimes(1);

    log.mockRestore();
  });

  it("falls back once the hub's process stops", async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    storybookLoads();
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    let child!: ReturnType<typeof spawnInProcessHub>;

    const server = startDocgenServer({
      wss: fakeWss([]),
      configPath: '/config',
      spawnHub: (configPath) => (child = spawnInProcessHub(configPath)),
    });
    await expect(server.ready).resolves.toBe(true);

    // The process stops after it was asked for the index, before it answers.
    const send = child.send.getMockImplementation()!;
    child.send.mockImplementation((message: { type: string }) => {
      if (message.type !== 'getIndex') return send(message);
      child.kill();
      return true;
    });

    await expect(server.getIndex()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] The docgen server stopped (SIGTERM), so Controls use the story argTypes only.'
    );

    // From then on the channel server serves its own index and drops service events.
    await expect(server.getIndex()).resolves.toBeUndefined();
    expect(() => server.receive({ type: 'services:sync-request', args: [] })).not.toThrow();

    log.mockRestore();
    warn.mockRestore();
  });

  it('stays off when the hub cannot start, without reporting it twice', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    mockLoadStorybook.mockRejectedValue(new Error('no presets'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const server = startDocgenServer({
      wss: fakeWss([]),
      configPath: '/config',
      spawnHub: spawnInProcessHub,
    });

    await expect(server.ready).resolves.toBe(false);
    await expect(server.getIndex()).resolves.toBeUndefined();
    await delay(10);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] Could not start the docgen server:',
      expect.any(Error)
    );
    warn.mockRestore();
  });

  it("reports a process that can't be started", async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const server = startDocgenServer({
      wss: fakeWss([]),
      configPath: '/config',
      spawnHub: () => {
        throw new Error('spawn ENOMEM');
      },
    });

    await expect(server.ready).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] Could not start the docgen server:',
      expect.any(Error)
    );
    warn.mockRestore();
  });
});

describe('forkDocgenHub', () => {
  it("forks the hub's script, which neither keeps the process running nor outlives it", () => {
    const child = Object.assign(new EventEmitter(), {
      unref: jest.fn(),
      channel: { unref: jest.fn() },
      kill: jest.fn(),
    });
    mockFork.mockReturnValue(child);
    const execArgv = process.execArgv;
    Object.defineProperty(process, 'execArgv', {
      value: ['--inspect=9229', '--max-old-space-size=4096'],
      configurable: true,
    });

    const once = jest.spyOn(process, 'once');
    const off = jest.spyOn(process, 'off');

    try {
      forkDocgenHub('./.rnstorybook');
    } finally {
      Object.defineProperty(process, 'execArgv', { value: execArgv, configurable: true });
    }

    expect(mockFork).toHaveBeenCalledWith(
      expect.stringMatching(/dist[\\/]metro[\\/]docgenHub\.js$/),
      ['./.rnstorybook'],
      { cwd: process.cwd(), execArgv: ['--max-old-space-size=4096'] }
    );
    expect(child.unref).toHaveBeenCalled();
    expect(child.channel.unref).toHaveBeenCalled();

    const [, stop] = once.mock.calls.find(([event]) => event === 'exit')!;
    (stop as () => void)();
    expect(child.kill).toHaveBeenCalled();

    // Once it has exited, the parent's exit leaves it alone.
    child.emit('exit', 0, null);
    expect(off).toHaveBeenCalledWith('exit', stop);

    once.mockRestore();
    off.mockRestore();
  });
});

describe('createChannelServer with the docgen server', () => {
  async function getFreePort(): Promise<number> {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    await new Promise((resolve) => server.close(resolve));
    if (!address || typeof address === 'string') throw new Error('no port');
    return address.port;
  }

  // Not `fetch`: its keep-alive sockets outlive the test.
  const getJson = (url: string) =>
    new Promise<unknown>((resolve, reject) => {
      get(url, { agent: false }, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve(JSON.parse(body)));
      }).on('error', reject);
    });

  const connect = async (port: number) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const messages: any[] = [];
    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      if (message.type !== 'ping') messages.push(message);
    });
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    return { ws, messages };
  };

  it('answers a device and keeps relaying its events to the other devices', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    let loaded!: () => void;
    let hubChannel!: Channel;
    const hubLoaded = new Promise<void>((resolve) => (loaded = resolve));
    mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
      // A stand-in for the `core/docgen` hub: it answers each sync request.
      channel.on('services:sync-request', (request: { serviceId: string }) => {
        channel.emit('services:sync-reply', { serviceId: request.serviceId, state: {} });
      });
      hubChannel = channel;
      loaded();
      return { presets: fakePresets() };
    });
    mockGetService.mockReturnValue({
      queries: { docgenForAllComponents: { get: () => ({}) } },
      commands: { extractDocgen: jest.fn() },
    });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});

    const port = await getFreePort();
    const wss = createChannelServer({ port, host: '127.0.0.1', configPath: '/config' });
    await hubLoaded;
    const device = await connect(port);
    const otherDevice = await connect(port);

    device.ws.send(
      JSON.stringify({
        type: 'services:sync-request',
        args: [{ serviceId: 'core/docgen', frontier: { vector: {}, clock: 0 } }],
        from: 'device',
      })
    );
    await delay(50);

    const reply = { type: 'services:sync-reply', args: [{ serviceId: 'core/docgen', state: {} }] };
    expect(device.messages).toEqual([expect.objectContaining(reply)]);
    expect(otherDevice.messages).toEqual([
      expect.objectContaining({ type: 'services:sync-request' }),
      expect.objectContaining(reply),
    ]);

    // `/index.json` serves the hub's index, which `core/docgen` reads too.
    await expect(getJson(`http://127.0.0.1:${port}/index.json`)).resolves.toEqual(hubIndex);
    expect(mockBuildIndex).not.toHaveBeenCalled();

    // A story file changed: every device is told to load the index again.
    hubChannel.emit('storyIndexInvalidated');
    await delay(50);
    expect(device.messages.at(-1)).toMatchObject({ type: 'storyIndexInvalidated' });
    expect(otherDevice.messages.at(-1)).toMatchObject({ type: 'storyIndexInvalidated' });

    device.ws.close();
    otherDevice.ws.close();
    await new Promise((resolve) => wss?.close(resolve));
    log.mockRestore();
  });

  it('serves the index built from the story files when the project did not opt in', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: {} });
    const builtIndex = { v: 5, entries: { 'local--story': { id: 'local--story' } } };
    mockBuildIndex.mockResolvedValue(builtIndex);

    const port = await getFreePort();
    const wss = createChannelServer({ port, host: '127.0.0.1', configPath: '/config' });
    await delay(50);

    await expect(getJson(`http://127.0.0.1:${port}/index.json`)).resolves.toEqual(builtIndex);
    expect(mockBuildIndex).toHaveBeenCalledWith({ configPath: '/config' });
    expect(mockLoadStorybook).not.toHaveBeenCalled();

    await new Promise((resolve) => wss?.close(resolve));
  });
});
