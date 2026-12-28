import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  createOpenServicesMiddleware,
  findStorybookInstance,
  getInstanceRegistryDir,
  withOpenServicesMiddleware,
} from './openServices';

const alive = () => true;

describe('open services (Metro side)', () => {
  let registryDir: string;

  const writeRecord = (name: string, record: Record<string, unknown>) =>
    fs.writeFileSync(path.join(registryDir, `${name}.json`), JSON.stringify(record));

  beforeEach(() => {
    registryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-instances-'));
  });

  afterEach(() => {
    fs.rmSync(registryDir, { recursive: true, force: true });
  });

  test('uses XDG_STATE_HOME when it is an absolute path', () => {
    expect(getInstanceRegistryDir({ XDG_STATE_HOME: '/state' })).toBe(
      path.join('/state', 'storybook', 'instances')
    );
    expect(getInstanceRegistryDir({ XDG_STATE_HOME: 'relative' })).toBe(
      path.join(os.homedir(), '.storybook', 'instances')
    );
  });

  test('finds the newest live instance on the requested port', () => {
    writeRecord('old', {
      url: 'http://localhost:6006',
      port: 6006,
      token: 'old',
      pid: 1,
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    writeRecord('new', {
      url: 'http://localhost:6006',
      port: 6006,
      token: 'new',
      pid: 2,
      updatedAt: '2026-02-01T00:00:00.000Z',
    });
    writeRecord('other-port', {
      url: 'http://localhost:6007',
      port: 6007,
      token: 'other',
      pid: 3,
      updatedAt: '2026-03-01T00:00:00.000Z',
    });
    writeRecord('dead', {
      url: 'http://localhost:6006',
      port: 6006,
      token: 'dead',
      pid: 4,
      updatedAt: '2026-04-01T00:00:00.000Z',
    });
    fs.writeFileSync(path.join(registryDir, 'broken.json'), '{');

    const record = findStorybookInstance('http://localhost:6006', {
      registryDir,
      isAlive: (pid) => pid !== 4,
    });

    expect(record?.token).toBe('new');
  });

  test('returns nothing when the registry is missing', () => {
    expect(
      findStorybookInstance('http://localhost:6006', {
        registryDir: path.join(registryDir, 'missing'),
        isAlive: alive,
      })
    ).toBeUndefined();
  });

  const request = (url: string, method = 'GET') => {
    const res = {
      statusCode: 0,
      headers: {} as Record<string, string>,
      body: '',
      setHeader(name: string, value: string) {
        this.headers[name.toLowerCase()] = value;
      },
      end(body: string) {
        this.body = body;
      },
    };
    return { req: { url, method } as any, res };
  };

  test('serves the token of the running dev server', () => {
    writeRecord('a', {
      instanceId: 'a',
      url: 'http://localhost:6006',
      port: 6006,
      token: 'secret',
      pid: 1,
    });
    const middleware = createOpenServicesMiddleware({}, { registryDir, isAlive: alive });
    const { req, res } = request('/storybook/open-services?platform=ios');
    const next = jest.fn();

    middleware(req, res as any, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(res.body)).toEqual({
      storybookUrl: 'http://localhost:6006',
      port: 6006,
      token: 'secret',
      channelPath: '/storybook-server-channel',
      instanceId: 'a',
    });
  });

  test('answers 404 while no dev server runs, and passes other requests on', () => {
    const middleware = createOpenServicesMiddleware(
      { storybookUrl: 'http://localhost:7000' },
      { registryDir, isAlive: alive }
    );

    const missing = request('/storybook/open-services');
    middleware(missing.req, missing.res as any, jest.fn());
    expect(missing.res.statusCode).toBe(404);
    expect(JSON.parse(missing.res.body).error).toContain('http://localhost:7000');

    const other = request('/index.bundle');
    const next = jest.fn();
    middleware(other.req, other.res as any, next);
    expect(next).toHaveBeenCalled();
  });

  test('keeps the middleware Metro already had', () => {
    const calls: string[] = [];
    const config = withOpenServicesMiddleware(
      {
        server: {
          enhanceMiddleware: (middleware: any) => (req: any, res: any, next: any) => {
            calls.push('previous');
            middleware(req, res, next);
          },
        },
      } as any,
      {}
    );

    const metroMiddleware = jest.fn();
    const handler = config.server!.enhanceMiddleware!(metroMiddleware as any, {} as any) as any;
    const { req, res } = request('/index.bundle');
    handler(req, res, jest.fn());

    expect(calls).toEqual(['previous']);
    expect(metroMiddleware).toHaveBeenCalled();
  });
});
