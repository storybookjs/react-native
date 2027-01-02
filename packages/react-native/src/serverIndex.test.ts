import { STORY_INDEX_INVALIDATED } from 'storybook/internal/core-events';
import type { StoryIndex, StoryIndexEntry } from 'storybook/internal/types';
import {
  type BundledStories,
  fetchServerIndex,
  getServerIndexUrl,
  loadStoryIndex,
  mergeServerIndex,
} from './serverIndex';
import { start, updateView } from './Start';

// The built-in Controls addon registers from start() by default; these tests don't need its UI.
jest.mock('./controls/register', () => ({ registerControlsAddon: jest.fn() }));

jest.mock('storybook/manager-api', () => ({
  addons: {
    register: jest.fn(),
    loadAddons: jest.fn(),
    setChannel: jest.fn(),
  },
  types: { PANEL: 'panel' },
}));

const entry = (id: string, importPath: string, extra: Partial<StoryIndexEntry> = {}) =>
  ({
    type: 'story',
    subtype: 'story',
    id,
    name: id.split('--')[1],
    title: id.split('--')[0],
    importPath,
    tags: [],
    ...extra,
  }) as StoryIndexEntry;

const index = (...entries: StoryIndexEntry[]): StoryIndex => ({
  v: 5,
  entries: Object.fromEntries(entries.map((e) => [e.id, e])),
});

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status === 200, status, json: async () => body }) as Response;

describe('getServerIndexUrl', () => {
  it("is the channel server's /index.json", () => {
    expect(getServerIndexUrl({ host: '10.0.2.2', port: 7007, secured: false })).toBe(
      'http://10.0.2.2:7007/index.json'
    );
    expect(getServerIndexUrl({ host: 'example.dev', port: 443, secured: true })).toBe(
      'https://example.dev:443/index.json'
    );
  });
});

describe('fetchServerIndex', () => {
  it('returns the index', async () => {
    const serverIndex = index(entry('a--one', './a.stories.tsx'));
    const fetchImpl = jest.fn(async () => jsonResponse(serverIndex));

    await expect(fetchServerIndex('http://host/index.json', { fetchImpl })).resolves.toBe(
      serverIndex
    );
  });

  it('rejects an error status or a body that is not an index', async () => {
    await expect(
      fetchServerIndex('http://host/index.json', {
        fetchImpl: async () => jsonResponse({ error: 'Failed' }, 500),
      })
    ).rejects.toThrow('answered 500');
    await expect(
      fetchServerIndex('http://host/index.json', { fetchImpl: async () => jsonResponse({}) })
    ).rejects.toThrow("didn't return a story index");
  });

  it('gives up after the timeout', async () => {
    const fetchImpl = (_url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });

    await expect(
      fetchServerIndex('http://host/index.json', { fetchImpl, timeoutMs: 10 })
    ).rejects.toThrow('aborted');
  });
});

describe('mergeServerIndex', () => {
  const bundled = (localIndex: StoryIndex, importMap: BundledStories['importMap']) => ({
    index: localIndex,
    importMap,
  });

  it("takes the server's entries, with what only the server knows", () => {
    const local = entry('button--basic', './Button.stories.tsx');
    const server = entry('button--basic', './Button.stories.tsx', {
      exportName: 'Basic',
      componentPath: './Button.tsx',
    });

    const merged = mergeServerIndex(
      index(server),
      bundled(index(local), { './Button.stories.tsx': { Basic: {} } })
    );

    expect(merged.entries).toEqual({ 'button--basic': server });
  });

  it('follows a renamed title before the bundle has it', () => {
    const merged = mergeServerIndex(
      index(entry('renamed--basic', './Button.stories.tsx', { exportName: 'Basic' })),
      bundled(index(entry('button--basic', './Button.stories.tsx')), {
        './Button.stories.tsx': { Basic: {} },
      })
    );

    expect(Object.keys(merged.entries)).toEqual(['renamed--basic']);
  });

  it('leaves out stories the bundle does not have yet, and docs', () => {
    const merged = mergeServerIndex(
      {
        v: 5,
        entries: {
          'button--basic': entry('button--basic', './Button.stories.tsx', { exportName: 'Basic' }),
          'button--new': entry('button--new', './Button.stories.tsx', { exportName: 'New' }),
          'card--basic': entry('card--basic', './Card.stories.tsx', { exportName: 'Basic' }),
          'button--docs': {
            type: 'docs',
            id: 'button--docs',
            name: 'Docs',
            title: 'Button',
            importPath: './Button.stories.tsx',
            storiesImports: [],
            tags: [],
          },
        },
      },
      bundled(index(), { './Button.stories.tsx': { Basic: {} } })
    );

    expect(Object.keys(merged.entries)).toEqual(['button--basic']);
  });

  it("keeps the bundle's entries for files the server has not indexed", () => {
    const local = entry('fresh--basic', './Fresh.stories.tsx');

    const merged = mergeServerIndex(
      index(entry('button--basic', './Button.stories.tsx')),
      bundled(index(local), {
        './Button.stories.tsx': { Basic: {} },
        './Fresh.stories.tsx': { Basic: {} },
      })
    );

    expect(Object.keys(merged.entries).sort()).toEqual(['button--basic', 'fresh--basic']);
  });

  it('sorts the entries by the storySorts from main', () => {
    const merged = mergeServerIndex(
      index(entry('b--one', './b.stories.tsx'), entry('a--one', './a.stories.tsx')),
      {
        index: index(),
        importMap: { './a.stories.tsx': {}, './b.stories.tsx': {} },
        storySorts: [{ method: 'alphabetical' }],
      }
    );

    expect(Object.keys(merged.entries)).toEqual(['a--one', 'b--one']);
  });
});

describe('loadStoryIndex', () => {
  const bundled: BundledStories = {
    index: index(entry('button--basic', './Button.stories.tsx')),
    importMap: { './Button.stories.tsx': { Basic: {} } },
  };

  it("uses the bundle's index without a server", async () => {
    const fetchIndex = jest.fn();

    await expect(loadStoryIndex({ bundled, fetchIndex })).resolves.toBe(bundled.index);
    expect(fetchIndex).not.toHaveBeenCalled();
  });

  it("falls back to the bundle's index when the server can't be reached", async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(
      loadStoryIndex({
        serverIndexUrl: 'http://host/index.json',
        bundled,
        fetchIndex: async () => {
          throw new Error('offline');
        },
      })
    ).resolves.toBe(bundled.index);
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });
});

describe('start with features.docgenServer', () => {
  const storyFile = {
    default: { title: 'Example/Button', component: () => null },
    Basic: {},
  };
  const storyEntries = [
    {
      titlePrefix: '',
      directory: './stories',
      files: '**/*.stories.tsx',
      importPathMatcher: /^\.\/.*\.stories\.tsx$/,
      req: Object.assign(() => storyFile, { keys: () => ['./Button.stories.tsx'] }),
    },
  ];
  const annotations = [{ default: { parameters: {} } }];
  const serverEntry = (title: string) =>
    entry(`${title.toLowerCase()}--basic`, './stories/Button.stories.tsx', {
      title,
      name: 'Basic',
      exportName: 'Basic',
    });

  const originalFetch = globalThis.fetch;
  let features: Record<string, boolean> | undefined;

  beforeEach(() => {
    features = globalThis.FEATURES;
    delete (globalThis as { view?: unknown }).view;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.FEATURES = features;
  });

  it('takes the index from the server, and again on STORY_INDEX_INVALIDATED', async () => {
    globalThis.FEATURES = { ...features, docgenServer: true };
    let serverIndex = index(serverEntry('Server'));
    const fetchMock = jest.fn(async () => jsonResponse(serverIndex));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const view = start({ annotations, storyEntries });
    const forceRerender = jest.fn();
    view._forceRerender = forceRerender;
    await view._preview.ready();
    // Before the view connects to the channel server the bundle's index is used.
    expect(Object.keys(view._storyIndex.entries)).toEqual(['example-button--basic']);

    view._serverIndexUrl = 'http://localhost:7007/index.json';
    await view._preview.onStoryIndexChanged();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:7007/index.json',
      expect.objectContaining({ signal: expect.anything() })
    );
    expect(Object.keys(view._storyIndex.entries)).toEqual(['server--basic']);
    expect(Object.keys(view._idToPrepared)).toContain('server--basic');
    expect(forceRerender).toHaveBeenCalled();

    // The server watched a story file change: its title was renamed.
    serverIndex = index(serverEntry('Renamed'));
    view._channel.emit(STORY_INDEX_INVALIDATED);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(Object.keys(view._storyIndex.entries)).toEqual(['renamed--basic']);
    await expect(view._preview.loadStory({ storyId: 'renamed--basic' })).resolves.toMatchObject({
      title: 'Renamed',
    });

    // A Fast Refresh update reconciles the server's index with the new bundle.
    updateView(view, annotations, storyEntries);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(Object.keys(view._storyIndex.entries)).toEqual(['renamed--basic']);
  });

  it('keeps the bundle index without the feature', async () => {
    globalThis.FEATURES = { ...features, docgenServer: false };
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const view = start({ annotations, storyEntries });
    await view._preview.ready();
    view._serverIndexUrl = 'http://localhost:7007/index.json';
    await view._preview.onStoryIndexChanged();

    expect(view._bundledStories).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(Object.keys(view._storyIndex.entries)).toEqual(['example-button--basic']);
  });
});
