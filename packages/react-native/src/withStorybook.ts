import * as path from 'path';
import type { MetroConfig } from 'metro-config';
import { enhanceMetroConfig } from './enhanceMetroConfig';
import { enhanceRepackConfig } from './enhanceRepackConfig';
import { resolveEntryPoint, resolveStorybookEntry } from './metro/utils';
import type { WithStorybookOptions } from './metro/utils';
import { generate } from '../scripts/generate';
import { createChannelServer } from './metro/channelServer';
import { withOpenServicesMiddleware } from './metro/openServices';
import { envVariableToBoolean, loadWebsocketEnvOverrides } from './env-tools';
import { setTelemetryEnabled, telemetry } from 'storybook/internal/telemetry';

function isMetroConfig(config: unknown): config is MetroConfig {
  return config != null && typeof config === 'object' && 'transformer' in config;
}

export function withStorybook<T extends unknown>(config: T, options: WithStorybookOptions = {}): T {
  const enabled = envVariableToBoolean(process.env.STORYBOOK_ENABLED, options.enabled ?? false);
  const disableTelemetry = envVariableToBoolean(process.env.STORYBOOK_DISABLE_TELEMETRY, false);

  if (!enabled) {
    return config;
  }
  const server = envVariableToBoolean(process.env.STORYBOOK_SERVER, true);
  const disableUI = envVariableToBoolean(
    process.env.STORYBOOK_DISABLE_UI,
    options.disableUI ?? false
  );
  const settings = { ...options };

  const defaultConfigPath = path.resolve(process.cwd(), './.rnstorybook');
  const configPath = options.configPath || defaultConfigPath;

  if (!disableTelemetry && enabled) {
    setTelemetryEnabled(true);
    telemetry('dev', {}, { configDir: configPath }).catch((e) => {});
  }

  if (!server) {
    settings.experimental_mcp = false;
  }

  if (disableUI) {
    settings.docTools = false;
  }

  const websocketsOption = options.websockets;
  const resolvedWs = loadWebsocketEnvOverrides(websocketsOption);

  const appEntryPoint = resolveEntryPoint();
  const storybookEntryPoint = resolveStorybookEntry(configPath);
  const swap =
    appEntryPoint && storybookEntryPoint ? { appEntryPoint, storybookEntryPoint } : undefined;

  // Shared setup: generate + createChannelServer (used by both Metro and Repack)
  const { useJs = false, docTools = true, experimental_mcp = false, liteMode = false } = settings;

  const bindHost =
    websocketsOption === 'auto' && !process.env.STORYBOOK_WS_HOST ? undefined : resolvedWs.host;
  const generateHost =
    resolvedWs.host ??
    (websocketsOption === 'auto' && !process.env.STORYBOOK_WS_HOST ? 'auto' : undefined);
  const port = resolvedWs.port ?? 7007;
  const secured = resolvedWs.secured;
  const channelWebsocketsEnabled =
    Boolean(websocketsOption) || Boolean(process.env.STORYBOOK_WS_HOST) || Boolean(resolvedWs.host);

  if (server || experimental_mcp) {
    createChannelServer({
      port,
      host: bindHost,
      configPath,
      experimental_mcp,
      websockets: channelWebsocketsEnabled,
      secured,
      ssl:
        websocketsOption && websocketsOption !== 'auto' && secured
          ? {
              key: websocketsOption.key,
              cert: websocketsOption.cert,
              ca: websocketsOption.ca,
              passphrase: websocketsOption.passphrase,
            }
          : undefined,
    });
  }

  // Metro serves the dev server's token to the app, so open services need Metro for now.
  let openServices =
    settings.experimental_openServices === true
      ? {}
      : settings.experimental_openServices || undefined;

  if (openServices && !isMetroConfig(config)) {
    console.warn('Storybook: experimental_openServices is only supported with Metro; ignoring it.');
    openServices = undefined;
  }

  generate({
    configPath,
    useJs,
    docTools,
    disableUI,
    openServices,
    ...(websocketsOption != null || process.env.STORYBOOK_WS_HOST
      ? { host: generateHost, port, secured }
      : {}),
  });

  if (isMetroConfig(config)) {
    const enhanced = enhanceMetroConfig(config, { swap, liteMode, configPath });
    return (openServices
      ? withOpenServicesMiddleware(enhanced, openServices)
      : enhanced) as unknown as T;
  }

  return enhanceRepackConfig(config as Record<string, any>, { swap, liteMode, configPath }) as T;
}
