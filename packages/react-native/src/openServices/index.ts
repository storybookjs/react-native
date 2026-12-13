import { Platform, TurboModuleRegistry } from 'react-native';
import { Channel, WebsocketTransport } from 'storybook/internal/channels';
import { registerService } from 'storybook/preview-api';
import { connectRuntime, type ConnectedRuntime } from 'storybook-addon-headless/client';
import { createPreviewHandlers } from 'storybook-addon-headless/preview-adapter';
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
  /** How long to wait between attempts while no `storybook dev` is running. */
  retryMs?: number;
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

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchInfo(metroUrl: string, retryMs: number): Promise<OpenServicesInfo> {
  let warned = false;

  for (;;) {
    try {
      const response = await fetch(`${metroUrl}${ENDPOINT}`);
      const body = await response.json();
      if (response.ok && typeof body?.token === 'string') return body;
      if (!warned) console.log(`${TAG} waiting: ${body?.error ?? response.status}`);
    } catch (error) {
      if (!warned) console.log(`${TAG} waiting for ${metroUrl}${ENDPOINT}: ${String(error)}`);
    }

    warned = true;
    await delay(retryMs);
  }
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
  /** Resolves once the dev server has accepted the runtime. */
  ready: Promise<ConnectedRuntime>;
}

export function connectOpenServices(
  view: View,
  options: OpenServicesRuntimeOptions = {}
): OpenServicesConnection {
  installOpenServicesPolyfills();

  const metroUrl = options.metroUrl ?? getMetroUrl();
  const retryMs = options.retryMs ?? 3000;

  const ready = (async () => {
    let url: string | undefined;
    let info: OpenServicesInfo;
    for (;;) {
      info = await fetchInfo(metroUrl, retryMs);
      const urls = getServerChannelUrls(info, { metroUrl, deviceHost: options.deviceHost });
      url = await pickReachableUrl(urls);
      if (url) break;
      console.log(`${TAG} could not reach ${urls.map((u) => u.split('?')[0]).join(' or ')}`);
      await delay(retryMs);
    }

    // Its own channel: only open-service traffic goes to the dev server, the preview's events
    // (renders, args, the on-device UI) stay on the app's channel.
    const serverChannel = new Channel({
      async: true,
      transport: new WebsocketTransport({
        url,
        page: 'preview',
        createSocket: createServerSocket,
        onError: (error: unknown) => console.log(`${TAG} channel error`, error),
      } as ConstructorParameters<typeof WebsocketTransport>[0]),
    });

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

    const stories = Object.values(view._storyIndex.entries)
      .filter((entry) => entry.type === 'story')
      .map((entry) => entry.id);

    const runtimeId = options.runtimeId ?? getDefaultRuntimeId();
    const runtime = connectRuntime({
      registerService: registerOn(serverChannel),
      runtimeId,
      platform: Platform.OS,
      name: `React Native ${Platform.OS} ${Platform.Version ?? ''}`.trim(),
      stories,
      handlers,
      observe,
      onError: (error) => console.log(TAG, error),
    });

    await runtime.ready;

    const currentStoryId = preview.currentSelection?.storyId;
    if (currentStoryId) runtime.report({ storyId: currentStoryId, phase: 'finished' });

    console.log(`${TAG} connected to ${info.storybookUrl} as runtime "${runtimeId}"`);
    return runtime;
  })();

  ready.catch((error) => console.log(`${TAG} could not connect`, error));

  return { ready };
}
