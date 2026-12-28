import { Platform, TurboModuleRegistry } from 'react-native';
import { Channel } from 'storybook/internal/channels';
import { registerService } from 'storybook/preview-api';
import { connectRuntime, type ConnectedRuntime } from 'storybook-addon-headless/client';
import { createPreviewHandlers } from 'storybook-addon-headless/preview-adapter';
import { createReconnectingTransport } from 'storybook-addon-headless/transport';
import type { View } from '../View';
import { installOpenServicesPolyfills } from './polyfills';

/**
 * Plugs the app into a running `storybook dev` as a headless runtime: agents can then list it and
 * render its stories with `storybook tools runtime …`.
 *
 * The generated `storybook.requires` file imports this module only when `openServices` is set in
 * `withStorybook`, so `storybook-addon-headless` stays an optional dependency.
 */

export interface OpenServicesRuntimeOptions {
  /** URL of the `storybook dev` server. Defaults to `http://localhost:6006`. */
  storybookUrl?: string;
  /** Host the app uses to reach the dev server instead of the one it loaded its bundle from. */
  deviceHost?: string;
  runtimeId?: string;
  /** Where Metro serves the dev server's token. Defaults to the Metro server the bundle came from. */
  metroUrl?: string;
  /** Longest wait between connection attempts while no `storybook dev` is reachable. */
  maxRetryMs?: number;
}

interface OpenServicesInfo {
  storybookUrl: string;
  port: number;
  token: string;
  channelPath: string;
}

const ENDPOINT = 'storybook/open-services';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const TAG = '[storybook open-services]';

/** The Metro server the bundle was loaded from, with a trailing slash. */
export function getMetroUrl(): string {
  const location = (globalThis as { location?: { origin?: string } }).location;
  if (Platform.OS === 'web' && location?.origin) {
    return `${location.origin}/`;
  }

  try {
    const sourceCode = TurboModuleRegistry.get<any>('SourceCode');
    const scriptURL: string | undefined = sourceCode?.getConstants?.().scriptURL;
    const match = scriptURL?.match(/^https?:\/\/[^/]+\//);
    if (match) return match[0];
  } catch {
    // fall through to the default
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:8081/' : 'http://localhost:8081/';
}

/**
 * The server channel URLs to try, in order, as seen from the app. When the dev server runs on this
 * machine its record says `localhost`, which on a phone is the phone itself, so the host the app
 * loaded its bundle from comes first. `localhost` stays as a fallback: a simulator shares this
 * machine's network, and `storybook dev` only listens on loopback unless started with `--host`.
 */
export function getServerChannelUrls(
  info: OpenServicesInfo,
  { metroUrl, deviceHost }: { metroUrl: string; deviceHost?: string }
): string[] {
  const recorded = parseUrl(info.storybookUrl);
  const hosts: string[] = [];

  if (deviceHost) {
    hosts.push(deviceHost);
  } else if (LOOPBACK.has(recorded.hostname)) {
    hosts.push(parseUrl(metroUrl).hostname, recorded.hostname);
  } else {
    hosts.push(recorded.hostname);
  }

  const protocol = recorded.protocol === 'https:' ? 'wss:' : 'ws:';
  const query = `token=${encodeURIComponent(info.token)}&page=preview`;
  return [...new Set(hosts)].map(
    (host) => `${protocol}//${host}:${info.port}${info.channelPath}?${query}`
  );
}

/** Resolves with the first URL a WebSocket opens on, trying them one at a time. */
async function pickReachableUrl(urls: string[], timeoutMs = 3000): Promise<string | undefined> {
  for (const url of urls) {
    const opened = await new Promise<boolean>((resolve) => {
      const socket = createServerSocket(url);
      const finish = (ok: boolean) => {
        clearTimeout(timer);
        socket.onopen = socket.onerror = socket.onclose = null;
        try {
          socket.close();
        } catch {
          // already closed
        }
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      socket.onopen = () => finish(true);
      socket.onerror = () => finish(false);
      socket.onclose = () => finish(false);
    });

    if (opened) return url;
  }

  return undefined;
}

/**
 * The dev server rejects connections whose Origin is a host it doesn't know, to keep websites in a
 * browser out. React Native sends the URL's own host as the Origin, which for the Android emulator
 * (10.0.2.2) isn't one. The app is not a browser and authenticates with the token, so it presents
 * itself as a local client.
 */
function createServerSocket(url: string): WebSocket {
  const { hostname, port } = parseUrl(url);
  if (LOOPBACK.has(hostname)) return new WebSocket(url);

  const RNWebSocket = WebSocket as unknown as new (
    url: string,
    protocols?: string | string[] | null,
    options?: { headers: Record<string, string> }
  ) => WebSocket;
  return new RNWebSocket(url, null, { headers: { origin: `http://localhost:${port}` } });
}

/**
 * Splits a URL without the URL class: React Native's own URL doesn't implement `hostname` and
 * friends, and the app may not load a polyfill.
 */
export function parseUrl(url: string) {
  const match = /^([a-z][a-z0-9+.-]*:)\/\/(\[[^\]]+\]|[^:/?#]+)(?::(\d+))?/i.exec(url);
  if (!match) throw new Error(`Not a URL: ${url}`);
  return { protocol: match[1].toLowerCase(), hostname: match[2], port: match[3] ?? '' };
}

const sanitize = (value: string) => value.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80);

export function getDefaultRuntimeId(): string {
  const constants = (Platform as any).constants ?? {};
  const parts = [Platform.OS, constants.interfaceIdiom ?? constants.Model, Platform.Version];
  return sanitize(parts.filter((part) => part != null && part !== '').join('-'));
}

/** Asks Metro for the running dev server's URL and token. Throws while there is none. */
async function fetchInfo(metroUrl: string): Promise<OpenServicesInfo> {
  const response = await fetch(`${metroUrl}${ENDPOINT}`);
  const body = await response.json();
  if (!response.ok || typeof body?.token !== 'string') {
    throw new Error(body?.error ?? `HTTP ${response.status}`);
  }
  return body;
}

/** The ids of the stories in the view's index, sorted so lists compare by content. */
export function getStoryIds(view: Pick<View, '_storyIndex'>): string[] {
  return Object.values(view._storyIndex?.entries ?? {})
    .filter((entry) => entry.type === 'story')
    .map((entry) => entry.id)
    .sort();
}

/**
 * Registers services on `channel` instead of the app's own channel. Open services register on the
 * global channel slot, which the on-device UI uses, so it is swapped just for the registration.
 */
function registerOn(channel: Channel): typeof registerService {
  return ((definition: any, registration?: any) => {
    const scope = globalThis as typeof globalThis & { __STORYBOOK_ADDONS_CHANNEL__?: Channel };
    const previous = scope.__STORYBOOK_ADDONS_CHANNEL__;
    scope.__STORYBOOK_ADDONS_CHANNEL__ = channel;

    try {
      return registerService(definition, registration);
    } finally {
      scope.__STORYBOOK_ADDONS_CHANNEL__ = previous;
    }
  }) as typeof registerService;
}

export interface OpenServicesConnection {
  /** Resolves once the runtime is registered (it announces itself whenever the channel connects). */
  ready: Promise<ConnectedRuntime>;
  /** Tells the dev server about the current story list, after a hot reload changed it. */
  storiesChanged: () => void;
}

export function connectOpenServices(
  view: View,
  options: OpenServicesRuntimeOptions = {}
): OpenServicesConnection {
  installOpenServicesPolyfills();

  const metroUrl = options.metroUrl ?? getMetroUrl();
  let runtime: ConnectedRuntime | undefined;
  let lastProblem = '';
  let preferredUrl: string | undefined;

  const logOnce = (problem: string) => {
    if (problem !== lastProblem) console.log(`${TAG} ${problem}`);
    lastProblem = problem;
  };

  // One channel for the life of the app: the transport swaps the socket underneath and asks Metro
  // for the current token before every attempt, so a restarted `storybook dev` is picked up.
  // Only open-service traffic goes to the dev server; the preview's events (renders, args, the
  // on-device UI) stay on the app's own channel.
  const transport = createReconnectingTransport({
    resolve: async () => {
      let info: OpenServicesInfo;
      try {
        info = await fetchInfo(metroUrl);
      } catch (error) {
        logOnce(`waiting for storybook dev (${metroUrl}${ENDPOINT}): ${String(error)}`);
        throw error;
      }

      const urls = getServerChannelUrls(info, { metroUrl, deviceHost: options.deviceHost });
      // Try the URL that worked last time first, matched by host and port.
      const key = (url: string) => url.split('?')[0];
      urls.sort((a, b) => Number(key(b) === preferredUrl) - Number(key(a) === preferredUrl));

      const url = urls.length === 1 ? urls[0] : await pickReachableUrl(urls);
      if (!url) {
        const tried = urls.map(key).join(' or ');
        logOnce(`could not reach ${tried}`);
        throw new Error(`could not reach ${tried}`);
      }
      preferredUrl = key(url);
      return { url };
    },
    createSocket: ({ url }) => createServerSocket(url) as any,
    onConnect: ({ first, url }) => {
      lastProblem = '';
      console.log(`${TAG} ${first ? 'connected' : 'reconnected'} to ${url.split('?')[0]}`);
      // A restarted dev server has forgotten the runtime; tell it now instead of on the next
      // heartbeat. On the first connect connectRuntime is already announcing.
      if (!first) runtime?.announceNow().catch((error) => console.log(TAG, error));
    },
    maxDelayMs: options.maxRetryMs ?? 10_000,
  });

  // Synchronous channel: an async one would need setImmediate.
  const serverChannel = new Channel({ transports: [transport as any] });

  const ready = (async () => {
    await view._preview.ready();

    const preview = view._preview as any;
    const { handlers, observe } = createPreviewHandlers({
      // The preview reports renders on the app's channel; read it now, after getStorybookUI may
      // have replaced it with the websockets channel.
      channel: view._channel,
      initialStoryId: preview.currentSelection?.storyId ?? null,
      // Drive the preview directly. Rendering goes through renderToCanvas, which updates the
      // on-device UI the same way selecting a story in the sidebar does.
      actions: {
        selectStory: (storyId) => preview.onSetCurrentStory({ storyId, viewMode: 'story' }),
        updateArgs: (storyId, updatedArgs) => preview.onUpdateArgs({ storyId, updatedArgs }),
        updateGlobals: (globals) => preview.onUpdateGlobals({ globals }),
        remount: (storyId) => preview.onForceRemount({ storyId }),
      },
    });

    const runtimeId = options.runtimeId ?? getDefaultRuntimeId();
    runtime = connectRuntime({
      registerService: registerOn(serverChannel),
      runtimeId,
      platform: Platform.OS,
      name: `React Native ${Platform.OS} ${Platform.Version ?? ''}`.trim(),
      stories: getStoryIds(view),
      handlers,
      observe,
      // The channel reconnects on its own and announces on every reconnect, so keep trying.
      announceTimeoutMs: Number.MAX_SAFE_INTEGER,
      onError: (error) => console.log(TAG, error),
    });

    await runtime.ready;
    console.log(`${TAG} registered as runtime "${runtimeId}"`);

    const currentStoryId = preview.currentSelection?.storyId;
    if (currentStoryId) runtime.report({ storyId: currentStoryId, phase: 'finished' });

    return runtime;
  })();

  ready.catch((error) => console.log(`${TAG} could not connect`, error));

  return {
    ready,
    storiesChanged: () => {
      ready
        .then((connected) => connected.updateStories(getStoryIds(view)))
        .catch((error) => console.log(TAG, error));
    },
  };
}
