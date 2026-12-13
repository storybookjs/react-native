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
  DeviceServicesTransport,
  getDocgenSourceFiles,
  isDocgenServerEnabled,
  isServiceEvent,
  reviveUndefined,
  startDocgenServer,
  watchDocgenSources,
} = require('./docgenServer') as typeof import('./docgenServer');
const { createChannelServer } = require('./channelServer') as typeof import('./channelServer');

const HUB_STARTED = Symbol.for('storybook.react-native.docgenServer.started');

const createClient = (readyState: number = WebSocket.OPEN) => ({ readyState, send: jest.fn() });

const fakeWss = (clients: Array<ReturnType<typeof createClient>>) =>
  ({ clients: new Set(clients) }) as unknown as WebSocketServer;

beforeEach(() => {
  mockLoadMainConfig.mockReset();
  mockLoadStorybook.mockReset();
  mockGetService.mockReset();
  mockRegisterIndexJsonRoute.mockReset();
  mockBuildIndex.mockReset().mockResolvedValue({ v: 5, entries: {} });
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

describe('DeviceServicesTransport', () => {
  it('sends service events to every open client', () => {
    const open = createClient();
    const closed = createClient(WebSocket.CLOSED);
    const transport = new DeviceServicesTransport(fakeWss([open, closed]));
    const event = { type: 'services:entry', args: [{ serviceId: 'core/docgen' }], from: 'hub' };

    transport.send(event);

    expect(open.send).toHaveBeenCalledWith(JSON.stringify(event));
    expect(closed.send).not.toHaveBeenCalled();
  });

  it('sends STORY_INDEX_INVALIDATED, so the devices load the index again', () => {
    const client = createClient();
    const transport = new DeviceServicesTransport(fakeWss([client]));

    transport.send({ type: 'storyIndexInvalidated', args: [], from: 'hub' });

    expect(JSON.parse(client.send.mock.calls[0][0])).toEqual({
      type: 'storyIndexInvalidated',
      args: [],
      from: 'hub',
    });
  });

  it('leaves other events to the relay', () => {
    const client = createClient();
    const transport = new DeviceServicesTransport(fakeWss([client]));
    const handler = jest.fn();
    transport.setHandler(handler);

    transport.send({ type: 'storyRendered', args: [] });
    transport.receive({ type: 'storyRendered', args: [] });

    expect(client.send).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it('hands received service events to the channel', () => {
    const transport = new DeviceServicesTransport(fakeWss([]));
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

describe('startDocgenServer', () => {
  it('does not load Storybook when the project did not opt in', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: {} });
    const hub = startDocgenServer({ wss: fakeWss([]), configPath: '/config' });

    hub.receive({ type: 'services:sync-request', args: [] });

    await expect(hub.ready).resolves.toBe(false);
    await expect(hub.getIndex()).resolves.toBeUndefined();
    expect(mockLoadStorybook).not.toHaveBeenCalled();
    expect(mockRegisterIndexJsonRoute).not.toHaveBeenCalled();
  });

  it("keeps the story index current as Storybook's dev server does", async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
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

    const hub = startDocgenServer({ wss: fakeWss([]), configPath: '/config' });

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

  it('loads Storybook on a channel over the websocket server', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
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
    const client = createClient();

    const hub = startDocgenServer({ wss: fakeWss([client]), configPath: '/config' });
    // Sent before the hub has loaded: handed over once it has.
    hub.receive({ type: 'services:sync-request', args: [{ serviceId: 'core/docgen' }] });

    await expect(hub.ready).resolves.toBe(true);
    expect(mockLoadStorybook).toHaveBeenCalledWith(
      expect.objectContaining({ configDir: '/config', channel: hubChannel })
    );
    expect(requests).toEqual([{ serviceId: 'core/docgen' }]);

    hubChannel?.emit('services:sync-reply', { serviceId: 'core/docgen' });
    await delay(10);
    expect(JSON.parse(client.send.mock.calls[0][0])).toMatchObject({
      type: 'services:sync-reply',
      args: [{ serviceId: 'core/docgen' }],
    });

    // Storybook allows one `services` per process.
    const second = startDocgenServer({ wss: fakeWss([]), configPath: '/config' });
    await expect(second.ready).resolves.toBe(false);
    expect(mockLoadStorybook).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });

  it('reports a failed load and stays off', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    mockLoadStorybook.mockRejectedValue(new Error('no presets'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const hub = startDocgenServer({ wss: fakeWss([]), configPath: '/config' });

    await expect(hub.ready).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      '[Storybook] Could not start the docgen server:',
      expect.any(Error)
    );
    warn.mockRestore();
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
