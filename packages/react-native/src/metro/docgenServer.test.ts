/** @jest-environment node */

import { EventEmitter } from 'node:events';
import type { FSWatcher } from 'node:fs';
import { createServer } from 'node:http';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket, type WebSocketServer } from 'ws';
import type { Channel } from 'storybook/internal/channels';

const mockLoadMainConfig = jest.fn();
const mockLoadStorybook = jest.fn();
const mockGetService = jest.fn();

jest.mock('storybook/internal/common', () => ({
  loadMainConfig: (...args: unknown[]) => mockLoadMainConfig(...args),
}));

jest.mock('storybook/internal/core-server', () => ({
  experimental_loadStorybook: (...args: unknown[]) => mockLoadStorybook(...args),
  getService: (...args: unknown[]) => mockGetService(...args),
}));

jest.mock('./buildIndex', () => ({
  buildIndex: jest.fn(async () => ({ entries: {} })),
}));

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
    expect(mockLoadStorybook).not.toHaveBeenCalled();
  });

  it('loads Storybook on a channel over the websocket server', async () => {
    mockLoadMainConfig.mockResolvedValue({ features: { docgenServer: true } });
    let hubChannel: Channel | undefined;
    const requests: unknown[] = [];
    mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
      hubChannel = channel;
      channel.on('services:sync-request', (request: unknown) => requests.push(request));
      return {};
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
    const hubLoaded = new Promise<void>((resolve) => (loaded = resolve));
    mockLoadStorybook.mockImplementation(async ({ channel }: { channel: Channel }) => {
      // A stand-in for the `core/docgen` hub: it answers each sync request.
      channel.on('services:sync-request', (request: { serviceId: string }) => {
        channel.emit('services:sync-reply', { serviceId: request.serviceId, state: {} });
      });
      loaded();
      return {};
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

    device.ws.close();
    otherDevice.ws.close();
    await new Promise((resolve) => wss?.close(resolve));
    log.mockRestore();
  });
});
