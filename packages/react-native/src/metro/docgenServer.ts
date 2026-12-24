import { watch, type FSWatcher } from 'node:fs';
import * as path from 'node:path';
import type { WebSocketServer } from 'ws';
import { WebSocket } from 'ws';
import { Channel, type ChannelHandler, type ChannelTransport } from 'storybook/internal/channels';
import type { DocgenPayload, StoryIndex } from 'storybook/internal/types';

/**
 * Storybook's open services talk over these channel events (`services:sync-request`,
 * `services:entry`, `services:command-invoke`, ...). The hub only takes and sends these, so the rest
 * of the channel traffic between devices keeps going through the channel server's relay alone.
 */
const SERVICE_EVENT_PREFIX = 'services:';

const DOCGEN_SERVICE_ID = 'core/docgen';

/**
 * `STORY_INDEX_INVALIDATED` from `storybook/internal/core-events`, written out so this module doesn't
 * load Storybook's server code for projects that didn't opt in.
 */
export const STORY_INDEX_INVALIDATED = 'storyIndexInvalidated';

type ChannelEventLike = { type: string; args?: unknown[]; from?: string };

export function isServiceEvent(event: unknown): event is ChannelEventLike {
  return (
    typeof event === 'object' &&
    event !== null &&
    typeof (event as ChannelEventLike).type === 'string' &&
    (event as ChannelEventLike).type.startsWith(SERVICE_EVENT_PREFIX)
  );
}

/**
 * The device's `WebsocketTransport` serializes with telejson, which writes `undefined` as the string
 * `'_undefined_'`. Service payloads are plain data, so that is the only marker that needs undoing
 * before the service runtime validates them.
 */
export function reviveUndefined<T>(value: T, seen = new Set<unknown>()): T {
  if (value === '_undefined_') {
    return undefined as T;
  }

  if (typeof value !== 'object' || value === null || seen.has(value)) {
    return value;
  }

  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = reviveUndefined(item, seen);
    });
  } else {
    for (const [key, item] of Object.entries(value)) {
      (value as Record<string, unknown>)[key] = reviveUndefined(item, seen);
    }
  }

  return value;
}

/** Sends an event to every device connected to the channel server. */
export function sendToDevices(wss: WebSocketServer, event: unknown) {
  const data = JSON.stringify(event);

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

/**
 * The hub's channel transport, like the one Storybook's dev server uses: what the hub emits is
 * handed to `deliver`, which gets it to every connected device, and what a device sends reaches the
 * hub's listeners through {@link ServicesTransport.receive}.
 *
 * The hub sends its service events and `STORY_INDEX_INVALIDATED`, which tells the devices to load
 * the story index again, as Storybook's dev server tells its preview.
 */
export class ServicesTransport implements ChannelTransport {
  private handler?: ChannelHandler;

  constructor(private readonly deliver: (event: unknown) => void) {}

  setHandler(handler: ChannelHandler) {
    this.handler = handler;
  }

  receive(event: unknown) {
    if (!isServiceEvent(event)) {
      return;
    }

    this.handler?.(reviveUndefined(event) as Parameters<ChannelHandler>[0]);
  }

  send(event: unknown) {
    if (!isServiceEvent(event) && (event as ChannelEventLike)?.type !== STORY_INDEX_INVALIDATED) {
      return;
    }

    this.deliver(event);
  }
}

/**
 * Whether the project opted in, with `features.docgenServer: true` in its main config. A main config
 * that can't be read counts as not opted in; the requires generator reports that error already.
 */
export async function isDocgenServerEnabled(configPath: string): Promise<boolean> {
  try {
    const { loadMainConfig } =
      require('storybook/internal/common') as typeof import('storybook/internal/common');
    const main = await loadMainConfig({ configDir: configPath });

    // Like the requires generator, which copies the flags onto the device, only a plain object counts.
    const { features } = main;
    return typeof features === 'object' && features !== null && features.docgenServer === true;
  } catch {
    return false;
  }
}

type DocgenServiceLike = {
  queries: {
    docgenForAllComponents: {
      get(input: { detail: 'basic' }): Record<string, DocgenPayload & { detail?: string }>;
    };
  };
  commands: {
    extractDocgen(input: { id: string; detail?: 'basic' }): Promise<unknown>;
  };
};

type ComponentMetaLike = {
  filePath?: string;
  props?: Record<
    string,
    { declarations?: Array<{ fileName?: string }>; parent?: { fileName?: string } }
  >;
};

/**
 * The files a component's docgen was read from: the component file and every file that declares one
 * of its props (an imported props type, say). Files in `node_modules` are left out.
 */
export function getDocgenSourceFiles(payload: DocgenPayload, workingDir: string): string[] {
  const files = new Set<string>();
  const add = (file: unknown) => {
    if (typeof file === 'string' && file.length > 0) {
      files.add(path.resolve(workingDir, file));
    }
  };

  add(payload.path);

  const meta = (payload as { reactComponentMeta?: ComponentMetaLike }).reactComponentMeta;
  add(meta?.filePath);

  for (const prop of Object.values(meta?.props ?? {})) {
    add(prop.parent?.fileName);
    prop.declarations?.forEach((declaration) => add(declaration.fileName));
  }

  return [...files].filter((file) => !file.split(path.sep).includes('node_modules'));
}

/**
 * Keeps docgen current while the hub runs.
 *
 * Storybook's dev server refreshes docgen from its builder's module graph, which React Native
 * doesn't have. Instead this watches the files each extracted component was read from and extracts
 * the component again when one of them changes. The new payload reaches the devices as a service
 * update, so the Controls panel follows prop changes without a reload.
 *
 * Directories are watched rather than files, so editors that save by replacing the file are seen too.
 */
export function watchDocgenSources({
  channel,
  docgen,
  workingDir = process.cwd(),
  debounceMs = 100,
  watchDirectory = (dir: string, listener: (filename: string | null) => void): FSWatcher =>
    watch(dir, { persistent: false }, (_event, filename) => listener(filename)),
}: {
  channel: Pick<Channel, 'on'>;
  docgen: DocgenServiceLike;
  workingDir?: string;
  debounceMs?: number;
  watchDirectory?: (dir: string, listener: (filename: string | null) => void) => FSWatcher;
}) {
  const componentsByFile = new Map<string, Set<string>>();
  const watchers = new Map<string, FSWatcher>();
  const changedFiles = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const extractChanged = () => {
    timer = undefined;
    const stored = docgen.queries.docgenForAllComponents.get({ detail: 'basic' });
    const ids = new Set<string>();

    for (const file of changedFiles) {
      componentsByFile.get(file)?.forEach((id) => ids.add(id));
    }
    changedFiles.clear();

    for (const id of ids) {
      // Extract again at the detail that is stored, so a basic listing doesn't turn into a full one.
      const input = stored[id]?.detail === 'basic' ? { id, detail: 'basic' as const } : { id };
      docgen.commands.extractDocgen(input).catch(() => {
        // The component may have been removed or renamed; the next query reports that.
      });
    }
  };

  const onDirectoryChange = (dir: string, filename: string | null) => {
    if (!filename) {
      return;
    }

    const file = path.join(dir, filename);

    if (!componentsByFile.has(file)) {
      return;
    }

    changedFiles.add(file);

    if (timer === undefined) {
      timer = setTimeout(extractChanged, debounceMs);
      (timer as { unref?: () => void }).unref?.();
    }
  };

  const syncWatchedFiles = () => {
    const stored = docgen.queries.docgenForAllComponents.get({ detail: 'basic' });
    componentsByFile.clear();

    for (const [id, payload] of Object.entries(stored)) {
      for (const file of getDocgenSourceFiles(payload, workingDir)) {
        const ids = componentsByFile.get(file) ?? new Set<string>();
        ids.add(id);
        componentsByFile.set(file, ids);
      }
    }

    const dirs = new Set([...componentsByFile.keys()].map((file) => path.dirname(file)));

    for (const [dir, watcher] of watchers) {
      if (!dirs.has(dir)) {
        watcher.close();
        watchers.delete(dir);
      }
    }

    for (const dir of dirs) {
      if (watchers.has(dir)) {
        continue;
      }

      try {
        const watcher = watchDirectory(dir, (filename) => onDirectoryChange(dir, filename));
        watcher.on?.('error', () => {
          watcher.close();
          watchers.delete(dir);
        });
        watchers.set(dir, watcher);
      } catch {
        // The directory is gone; the next extraction that reads from it reports that.
      }
    }
  };

  // Every docgen write is a `services:entry` the hub emits, and its own channel hears it too.
  channel.on(`${SERVICE_EVENT_PREFIX}entry`, (entry: { serviceId?: string } | undefined) => {
    if (entry?.serviceId === DOCGEN_SERVICE_ID) {
      syncWatchedFiles();
    }
  });

  return {
    close() {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      watchers.forEach((watcher) => watcher.close());
      watchers.clear();
    },
  };
}

export interface DocgenHub {
  /** Hands the hub an event a device sent. Events that aren't service events are ignored. */
  receive(event: unknown): void;
  /** Settles with whether the hub started. */
  ready: Promise<boolean>;
  /**
   * The hub's story index, the one `core/docgen` reads, once the hub has started. Undefined when it
   * didn't start. Rejects when the stories can't be indexed.
   */
  getIndex(): Promise<StoryIndex | undefined>;
}

type StoryIndexGeneratorLike = { getIndex(): Promise<StoryIndex> };

/**
 * `registerIndexJsonRoute` and `experimental_devServer` take the dev server's Polka app to add
 * routes to. The channel server serves `/index.json` itself, so the hub hands them one that keeps
 * nothing.
 */
const noRoutesApp = {
  use() {
    return noRoutesApp;
  },
};

/**
 * Whether React's docgen can read component types: it needs TypeScript 6 or older, or 7.1 or newer,
 * resolved as `typescript` or named by `typescript.docgenSpecifier`. Storybook prints why not when
 * it can't. The docgen worker only loads TypeScript once a component is asked for, so this checks
 * when the hub starts, to report it there. A check that fails to run doesn't hold the hub back.
 */
async function isTypeScriptReadyForDocgen(presets: {
  apply<T>(name: string, value: T): Promise<T>;
}) {
  try {
    return (await presets.apply('experimental_reactNativeDocgenReady', true)) !== false;
  } catch {
    return true;
  }
}

// A device sends a handful of service events when it connects; this only bounds a hub that never loads.
const MAX_PENDING_EVENTS = 500;

/**
 * Runs the open-service hub in this process: the server side of Storybook's open services, such as
 * `core/docgen`, which extracts a component's props in a worker. It runs in a process of its own
 * (see {@link startDocgenServer}), as it holds the TypeScript program docgen reads.
 *
 * Storybook's own dev server is the hub for its open services. React Native has no Storybook dev
 * server, so this loads the project's presets with `experimental_loadStorybook` (as the `storybook
 * tools` CLI does) and applies the `services` preset on a channel over `transport`. The `beforeAll`
 * of the device's preview registers `core/docgen` as a leaf when `FEATURES.docgenServer` is set, so
 * its queries are answered from here.
 *
 * Like Storybook's dev server, the hub also keeps the story index current: it watches the story
 * files with `registerIndexJsonRoute`, which invalidates the index and emits
 * `STORY_INDEX_INVALIDATED` when one is added, changed or removed, and it applies the
 * `experimental_devServer` preset, which subscribes `core/docgen` to that event so components whose
 * stories changed are extracted again. The devices load the hub's index from `/index.json`.
 *
 * Events a device sends before the hub has loaded are kept and handed over once it has. Storybook
 * allows one `services` per process, so this runs once per process.
 */
export function startDocgenHub({
  transport,
  configPath,
}: {
  transport: ServicesTransport;
  configPath: string;
}): DocgenHub {
  let pending: unknown[] | undefined = [];
  let generator: Promise<StoryIndexGeneratorLike> | undefined;

  const ready = (async () => {
    try {
      // Required only in the hub's process: it is the whole of Storybook's server.
      const { experimental_loadStorybook, getService, registerIndexJsonRoute } =
        require('storybook/internal/core-server') as typeof import('storybook/internal/core-server');
      const { normalizeStories } =
        require('storybook/internal/common') as typeof import('storybook/internal/common');

      const channel = new Channel({ transport, async: true });

      const { presets } = await experimental_loadStorybook({ configDir: configPath, channel });

      const workingDir = process.cwd();
      const storyIndexGeneratorPromise = presets.apply('storyIndexGenerator');
      // A generator that fails to start is reported by `getIndex`, so `/index.json` answers 500.
      storyIndexGeneratorPromise.catch(() => undefined);
      generator = storyIndexGeneratorPromise;
      const normalizedStories = normalizeStories(await presets.apply('stories'), {
        configDir: configPath,
        workingDir,
      });

      type IndexJsonRouteOptions = Parameters<typeof registerIndexJsonRoute>[0];
      registerIndexJsonRoute({
        app: noRoutesApp as unknown as IndexJsonRouteOptions['app'],
        storyIndexGeneratorPromise,
        normalizedStories,
        channel,
        workingDir,
        configDir: configPath,
      });

      await presets.apply('experimental_devServer', noRoutesApp as never);

      try {
        const docgen = getService('core/docgen', {
          internal: true,
        }) as unknown as DocgenServiceLike;
        watchDocgenSources({ channel, docgen, workingDir });

        if (await isTypeScriptReadyForDocgen(presets)) {
          console.log(
            '[Storybook] Docgen server running: Controls read props from server-side docgen.'
          );
        } else {
          console.warn(
            '[Storybook] The docgen server is running, but React docgen is unavailable (see the warning above), so Controls use the story argTypes only.'
          );
        }
      } catch {
        // `core/docgen` didn't register: Storybook couldn't start its docgen worker.
        console.warn(
          '[Storybook] The docgen server started without `core/docgen`, so Controls use the story argTypes only.'
        );
      }

      return true;
    } catch (error) {
      console.warn('[Storybook] Could not start the docgen server:', error);
      return false;
    }
  })();

  ready.then((started) => {
    const events = pending ?? [];
    pending = undefined;

    if (started) {
      events.forEach((event) => transport.receive(event));
    }
  });

  return {
    receive(event) {
      if (!isServiceEvent(event)) {
        return;
      }

      if (pending) {
        if (pending.length < MAX_PENDING_EVENTS) {
          pending.push(event);
        }
        return;
      }

      transport.receive(event);
    },
    ready,
    async getIndex() {
      if (!(await ready) || !generator) {
        return undefined;
      }

      return (await generator).getIndex();
    },
  };
}

/** What the channel server sends the hub's process. */
export type ToHubMessage = { type: 'event'; event: unknown } | { type: 'getIndex'; id: number };

/** What the hub's process sends the channel server. */
export type FromHubMessage =
  | { type: 'ready'; started: boolean }
  | { type: 'event'; event: unknown }
  | { type: 'index'; id: number; index?: StoryIndex; error?: string };

/** The hub's end of the IPC channel to the channel server. */
export interface HubPort {
  send(message: FromHubMessage): void;
  onMessage(listener: (message: ToHubMessage) => void): void;
  /** Ends the hub's process. */
  exit(code: number): void;
}

/**
 * The hub's process: runs {@link startDocgenHub} and answers the channel server over `port`. The
 * process ends when the hub can't start, as there is nothing for it to do.
 */
export function serveDocgenHub({ configPath, port }: { configPath: string; port: HubPort }) {
  const transport = new ServicesTransport((event) => port.send({ type: 'event', event }));
  const hub = startDocgenHub({ transport, configPath });

  port.onMessage((message) => {
    if (message.type === 'event') {
      hub.receive(message.event);
      return;
    }

    if (message.type === 'getIndex') {
      hub.getIndex().then(
        (index) => port.send({ type: 'index', id: message.id, index }),
        (error) =>
          port.send({
            type: 'index',
            id: message.id,
            error: error instanceof Error ? error.message : String(error),
          })
      );
    }
  });

  hub.ready.then((started) => {
    port.send({ type: 'ready', started });

    if (!started) {
      port.exit(0);
    }
  });

  return hub;
}

/** The channel server's view of the hub's process: a `ChildProcess` from `fork`. */
export interface HubProcess {
  send(message: ToHubMessage): boolean;
  on(event: 'message', listener: (message: FromHubMessage) => void): this;
  on(event: 'exit', listener: (code: number | null, signal: NodeJS.Signals | null) => void): this;
  on(event: 'error', listener: (error: Error) => void): this;
  kill(): boolean;
}

/**
 * Forks the hub's process (`dist/metro/docgenHub.js`) in the channel server's working directory.
 * It neither keeps the channel server's process running nor outlives it.
 */
export function forkDocgenHub(configPath: string): HubProcess {
  const { fork } = require('node:child_process') as typeof import('node:child_process');
  const entry = require.resolve('@storybook/react-native/internal/docgen-hub');

  const child = fork(entry, [configPath], {
    cwd: process.cwd(),
    // An inspector flag would make the child try to take the port the parent's inspector has.
    execArgv: process.execArgv.filter((arg) => !arg.startsWith('--inspect')),
  });

  child.unref();
  child.channel?.unref();
  const stop = () => child.kill();
  process.once('exit', stop);
  child.once('exit', () => process.off('exit', stop));

  return child as unknown as HubProcess;
}

export interface DocgenServer {
  /** Hands the hub an event a device sent. Events that aren't service events are ignored. */
  receive(event: unknown): void;
  /** Settles with whether the hub started: false when the project didn't opt in. */
  ready: Promise<boolean>;
  /**
   * The hub's story index, the one `core/docgen` reads, while the hub runs. Undefined when it
   * isn't running. Rejects when the stories can't be indexed.
   */
  getIndex(): Promise<StoryIndex | undefined>;
}

interface DocgenServerOptions {
  /** The channel server's websocket server. */
  wss: WebSocketServer;
  /** The path to the Storybook config folder. */
  configPath: string;
  /** Starts the hub's process. */
  spawnHub?: (configPath: string) => HubProcess;
}

const HUB_STARTED = Symbol.for('storybook.react-native.docgenServer.started');

/**
 * Starts the open-service hub for the devices connected to the channel server, when the project
 * sets `features.docgenServer: true` in its main config (see {@link startDocgenHub}).
 *
 * The hub runs in a child process, so the bundler's process (Metro or Re.Pack, which runs the
 * channel server) doesn't load Storybook's server or hold the TypeScript program `core/docgen`
 * builds, which takes hundreds of megabytes. The service events and `STORY_INDEX_INVALIDATED` it
 * emits are sent to every device, the service events devices send are handed to it, and its story
 * index is read over IPC. When the hub's process stops, the devices fall back to the story argTypes
 * and the channel server to the index it builds itself.
 *
 * One hub runs per process: a second channel server (another Metro config load) doesn't start one.
 */
export function startDocgenServer({
  wss,
  configPath,
  spawnHub = forkDocgenHub,
}: DocgenServerOptions): DocgenServer {
  let hub: HubProcess | undefined;
  let pending: unknown[] | undefined = [];
  const indexRequests = new Map<
    number,
    { resolve(index: StoryIndex | undefined): void; reject(error: Error): void }
  >();
  let nextRequestId = 0;

  const settleIndexRequests = () => {
    indexRequests.forEach(({ resolve }) => resolve(undefined));
    indexRequests.clear();
  };

  // Whether the message was handed to the hub's process: `send` queues it while the IPC channel is
  // busy, and throws once the process has gone.
  const send = (message: ToHubMessage) => {
    if (!hub) {
      return false;
    }

    try {
      hub.send(message);
      return true;
    } catch {
      // Its exit settles what is waiting on it.
      return false;
    }
  };

  const ready = (async () => {
    if (!(await isDocgenServerEnabled(configPath))) {
      return false;
    }

    const state = globalThis as typeof globalThis & { [HUB_STARTED]?: boolean };
    if (state[HUB_STARTED]) {
      return false;
    }
    state[HUB_STARTED] = true;

    let child: HubProcess;
    try {
      child = spawnHub(configPath);
    } catch (error) {
      console.warn('[Storybook] Could not start the docgen server:', error);
      return false;
    }

    hub = child;

    return new Promise<boolean>((resolve) => {
      let reported: boolean | undefined;

      child.on('message', (message) => {
        switch (message?.type) {
          case 'ready':
            reported = message.started;
            resolve(message.started);
            return;
          case 'event':
            sendToDevices(wss, message.event);
            return;
          case 'index': {
            const request = indexRequests.get(message.id);
            indexRequests.delete(message.id);
            if (message.error === undefined) {
              request?.resolve(message.index);
            } else {
              request?.reject(new Error(message.error));
            }
            return;
          }
        }
      });

      const stopped = (reason: string) => {
        if (hub !== child) {
          return;
        }

        hub = undefined;
        settleIndexRequests();
        resolve(false);

        // A hub that couldn't start has said why already.
        if (reported !== false) {
          console.warn(
            `[Storybook] The docgen server stopped (${reason}), so Controls use the story argTypes only.`
          );
        }
      };

      child.on('exit', (code, signal) => stopped(signal ?? `exit code ${code}`));
      child.on('error', (error) => stopped(error.message));

      (pending ?? []).forEach((event) => send({ type: 'event', event }));
      pending = undefined;
    });
  })();

  ready.then(() => {
    pending = undefined;
  });

  return {
    receive(event) {
      if (!isServiceEvent(event)) {
        return;
      }

      if (pending) {
        if (pending.length < MAX_PENDING_EVENTS) {
          pending.push(event);
        }
        return;
      }

      send({ type: 'event', event });
    },
    ready,
    async getIndex() {
      if (!(await ready) || !hub) {
        return undefined;
      }

      const id = nextRequestId++;
      const index = new Promise<StoryIndex | undefined>((resolve, reject) => {
        indexRequests.set(id, { resolve, reject });
      });

      if (!send({ type: 'getIndex', id })) {
        indexRequests.delete(id);
        return undefined;
      }

      return index;
    },
  };
}
