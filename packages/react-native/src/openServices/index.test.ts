jest.mock('storybook-addon-headless/client', () => ({ connectRuntime: jest.fn() }), {
  virtual: true,
});
jest.mock(
  'storybook-addon-headless/preview-adapter',
  () => ({ createPreviewHandlers: jest.fn() }),
  {
    virtual: true,
  }
);

const { getServerChannelUrl } = require('./index') as typeof import('./index');

const info = {
  storybookUrl: 'http://localhost:6006',
  port: 6006,
  token: 'a b',
  channelPath: '/storybook-server-channel',
};

describe('getServerChannelUrl', () => {
  test('uses the host the app loaded its bundle from when the dev server is local', () => {
    expect(getServerChannelUrl(info, { metroUrl: 'http://10.0.2.2:8081/' })).toBe(
      'ws://10.0.2.2:6006/storybook-server-channel?token=a%20b&page=preview'
    );
    expect(getServerChannelUrl(info, { metroUrl: 'http://localhost:8081/' })).toBe(
      'ws://localhost:6006/storybook-server-channel?token=a%20b&page=preview'
    );
  });

  test('keeps a remote dev server host, and prefers deviceHost over both', () => {
    const remote = { ...info, storybookUrl: 'https://sb.example.dev:6006' };
    expect(getServerChannelUrl(remote, { metroUrl: 'http://localhost:8081/' })).toBe(
      'wss://sb.example.dev:6006/storybook-server-channel?token=a%20b&page=preview'
    );
    expect(
      getServerChannelUrl(info, { metroUrl: 'http://10.0.2.2:8081/', deviceHost: 'localhost' })
    ).toBe('ws://localhost:6006/storybook-server-channel?token=a%20b&page=preview');
  });
});
