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

const { getServerChannelUrls } = require('./index') as typeof import('./index');

const info = {
  storybookUrl: 'http://localhost:6006',
  port: 6006,
  token: 'a b',
  channelPath: '/storybook-server-channel',
};

describe('getServerChannelUrls', () => {
  const path = '/storybook-server-channel?token=a%20b&page=preview';

  test('tries the host the app loaded its bundle from, then the recorded loopback host', () => {
    expect(getServerChannelUrls(info, { metroUrl: 'http://192.168.1.2:8081/' })).toEqual([
      `ws://192.168.1.2:6006${path}`,
      `ws://localhost:6006${path}`,
    ]);
    expect(getServerChannelUrls(info, { metroUrl: 'http://localhost:8081/' })).toEqual([
      `ws://localhost:6006${path}`,
    ]);
  });

  test('keeps a remote dev server host, and uses only deviceHost when it is set', () => {
    const remote = { ...info, storybookUrl: 'https://sb.example.dev:6006' };
    expect(getServerChannelUrls(remote, { metroUrl: 'http://localhost:8081/' })).toEqual([
      `wss://sb.example.dev:6006${path}`,
    ]);
    expect(
      getServerChannelUrls(info, { metroUrl: 'http://10.0.2.2:8081/', deviceHost: 'localhost' })
    ).toEqual([`ws://localhost:6006${path}`]);
  });
});

describe('parseUrl', () => {
  const { parseUrl } = require('./index') as typeof import('./index');

  test('splits protocol, host and port', () => {
    expect(parseUrl('http://10.0.2.2:8081/')).toEqual({
      protocol: 'http:',
      hostname: '10.0.2.2',
      port: '8081',
    });
    expect(parseUrl('WS://[::1]/x')).toEqual({ protocol: 'ws:', hostname: '[::1]', port: '' });
    expect(() => parseUrl('nope')).toThrow();
  });
});

describe('getStoryIds', () => {
  const { getStoryIds } = require('./index') as typeof import('./index');

  test('lists the stories of the index, sorted, without docs entries', () => {
    const view = {
      _storyIndex: {
        v: 5,
        entries: {
          'b--two': { type: 'story', id: 'b--two' },
          'a--docs': { type: 'docs', id: 'a--docs' },
          'a--one': { type: 'story', id: 'a--one' },
        },
      },
    } as any;
    expect(getStoryIds(view)).toEqual(['a--one', 'b--two']);
  });
});
