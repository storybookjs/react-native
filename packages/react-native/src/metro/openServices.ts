import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { MetroConfig } from 'metro-config';

/**
 * Open services let the app plug into a running `storybook dev` as a runtime that agents can
 * drive. The app connects to that dev server's channel, which needs the token the dev server
 * creates when it starts. The token changes with every run, so it can't be written into the
 * bundle: Metro serves it instead, read from the dev server's instance record on each request.
 */
export interface OpenServicesOptions {
  /** URL of the `storybook dev` server to connect to. Defaults to `http://localhost:6006`. */
  storybookUrl?: string;
  /**
   * Host the app uses to reach the dev server, when it differs from the host the app loaded its
   * bundle from (that host is used by default when `storybookUrl` points at this machine).
   */
  deviceHost?: string;
  /** Id the runtime registers under. Defaults to one made from the platform and OS version. */
  runtimeId?: string;
}

export const OPEN_SERVICES_ENDPOINT = '/storybook/open-services';
export const DEFAULT_STORYBOOK_URL = 'http://localhost:6006';
export const SERVER_CHANNEL_PATH = '/storybook-server-channel';

/** The fields of a `storybook dev` instance record that open services use. */
export interface StorybookInstanceRecord {
  instanceId?: string;
  pid?: number;
  url: string;
  port?: number;
  token?: string;
  cwd?: string;
  configDir?: string;
  updatedAt?: string;
  startedAt?: string;
}

export interface OpenServicesInfo {
  /** URL of the dev server as recorded by the dev server itself. */
  storybookUrl: string;
  port: number;
  token: string;
  /** Path of the server channel; the app adds `?token=…&page=preview`. */
  channelPath: string;
  instanceId?: string;
}

/** Where `storybook dev` writes its instance records (same rules as Storybook's own lookup). */
export function getInstanceRegistryDir(env: NodeJS.ProcessEnv = process.env): string {
  const xdgStateHome = env.XDG_STATE_HOME?.trim();
  const stateDir =
    xdgStateHome && path.isAbsolute(xdgStateHome)
      ? path.join(xdgStateHome, 'storybook')
      : path.join(os.homedir(), '.storybook');

  return path.join(stateDir, 'instances');
}

const isProcessAlive = (pid: number | undefined) => {
  if (typeof pid !== 'number') return true;

  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists but belongs to someone else.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
};

const portOf = (url: URL) => Number(url.port || (url.protocol === 'https:' ? 443 : 80));

/** Reads the instance records and returns the newest live one serving `storybookUrl`. */
export function findStorybookInstance(
  storybookUrl: string = DEFAULT_STORYBOOK_URL,
  {
    registryDir = getInstanceRegistryDir(),
    isAlive = isProcessAlive,
  }: { registryDir?: string; isAlive?: (pid: number | undefined) => boolean } = {}
): StorybookInstanceRecord | undefined {
  const wanted = new URL(storybookUrl);
  const wantedPort = portOf(wanted);

  let files: string[];
  try {
    files = fs.readdirSync(registryDir).filter((file) => file.endsWith('.json'));
  } catch {
    return undefined;
  }

  const matches: StorybookInstanceRecord[] = [];
  for (const file of files) {
    let record: StorybookInstanceRecord;
    try {
      record = JSON.parse(fs.readFileSync(path.join(registryDir, file), 'utf8'));
    } catch {
      continue;
    }

    if (!record || typeof record.url !== 'string' || typeof record.token !== 'string') continue;

    let recordUrl: URL;
    try {
      recordUrl = new URL(record.url);
    } catch {
      continue;
    }

    const recordPort = typeof record.port === 'number' ? record.port : portOf(recordUrl);
    if (recordPort !== wantedPort) continue;
    if (!isAlive(record.pid)) continue;

    matches.push(record);
  }

  const time = (record: StorybookInstanceRecord) =>
    Date.parse(record.updatedAt ?? record.startedAt ?? '') || 0;

  return matches.sort((a, b) => time(b) - time(a))[0];
}

export function getOpenServicesInfo(
  options: OpenServicesOptions = {},
  lookup?: Parameters<typeof findStorybookInstance>[1]
): OpenServicesInfo | undefined {
  const record = findStorybookInstance(options.storybookUrl ?? DEFAULT_STORYBOOK_URL, lookup);
  if (!record?.token) return undefined;

  const url = new URL(record.url);
  return {
    storybookUrl: record.url,
    port: typeof record.port === 'number' ? record.port : portOf(url),
    token: record.token,
    channelPath: SERVER_CHANNEL_PATH,
    instanceId: record.instanceId,
  };
}

type Next = (error?: unknown) => void;

/** Connect-style middleware that answers `GET /storybook/open-services`. */
export function createOpenServicesMiddleware(
  options: OpenServicesOptions = {},
  lookup?: Parameters<typeof findStorybookInstance>[1]
) {
  return (req: IncomingMessage, res: ServerResponse, next: Next) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname !== OPEN_SERVICES_ENDPOINT) {
      next();
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Use GET.' }));
      return;
    }

    const storybookUrl = options.storybookUrl ?? DEFAULT_STORYBOOK_URL;
    const info = getOpenServicesInfo(options, lookup);
    if (!info) {
      res.statusCode = 404;
      res.end(
        JSON.stringify({
          error: `No running \`storybook dev\` found for ${storybookUrl}. Start it, and the app will connect.`,
        })
      );
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify(info));
  };
}

/** Adds the open services endpoint to Metro's server. */
export function withOpenServicesMiddleware(
  config: MetroConfig,
  options: OpenServicesOptions = {}
): MetroConfig {
  const middleware = createOpenServicesMiddleware(options);
  const previous = config.server?.enhanceMiddleware;

  return {
    ...config,
    server: {
      ...config.server,
      enhanceMiddleware: (metroMiddleware: any, server: any) => {
        const inner = previous ? previous(metroMiddleware, server) : metroMiddleware;

        return ((req: IncomingMessage, res: ServerResponse, next: Next) =>
          middleware(req, res, () => inner(req, res, next))) as any;
      },
    },
  };
}
