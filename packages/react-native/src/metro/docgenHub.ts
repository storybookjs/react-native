/**
 * The open-service hub's process, forked by the channel server when the project sets
 * `features.docgenServer: true` (see `startDocgenServer`). Its one argument is the path to the
 * Storybook config folder. It ends when the channel server's process does.
 */
import { serveDocgenHub, type FromHubMessage, type ToHubMessage } from './docgenServer';

const [configPath] = process.argv.slice(2);

if (!process.send || !configPath) {
  throw new Error('[Storybook] The docgen hub runs only as a process the channel server forks.');
}

process.on('disconnect', () => process.exit(0));

serveDocgenHub({
  configPath,
  port: {
    send(message: FromHubMessage) {
      if (process.connected) {
        process.send?.(message);
      }
    },
    onMessage(listener: (message: ToHubMessage) => void) {
      process.on('message', listener as (message: unknown) => void);
    },
    exit(code: number) {
      process.exit(code);
    },
  },
});
