import type {
  Addon_StorySortParameterV7,
  StoryIndex,
  StoryIndexEntry,
} from 'storybook/internal/types';
import { sortIndexEntries } from './sortStories';

/** The stories in the bundle: the index `prepareStories` built from them and their modules. */
export interface BundledStories {
  index: StoryIndex;
  importMap: Record<string, Record<string, unknown> | undefined>;
  storySorts?: Addon_StorySortParameterV7[];
}

/** The channel server's `/index.json`, on the host and port the device's websocket connects to. */
export function getServerIndexUrl({
  host,
  port,
  secured,
}: {
  host: string;
  port: number | string;
  secured: boolean;
}) {
  return `${secured ? 'https' : 'http'}://${host}:${port}/index.json`;
}

const FETCH_TIMEOUT_MS = 5000;

/** Loads the story index from the channel server. Rejects when it can't be loaded in time. */
export async function fetchServerIndex(
  url: string,
  {
    timeoutMs = FETCH_TIMEOUT_MS,
    fetchImpl = fetch,
  }: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}
): Promise<StoryIndex> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`${url} answered ${response.status}`);
    }

    const index = (await response.json()) as StoryIndex;

    if (typeof index?.entries !== 'object' || index.entries === null) {
      throw new Error(`${url} didn't return a story index`);
    }

    return index;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether the bundle has the story an index entry points at. The server sees a story file change
 * before Metro has sent the device the new module, so for a moment its index can list a file or an
 * export the bundle doesn't have yet.
 */
const isInBundle = (entry: StoryIndexEntry, importMap: BundledStories['importMap']) => {
  const moduleExports = importMap[entry.importPath];

  if (!moduleExports) {
    return false;
  }

  return !entry.exportName || entry.exportName in moduleExports;
};

/**
 * The server's story index, as the device can render it.
 *
 * Its entries are kept when the bundle has their story, and only stories are kept, as there are no
 * docs on the device. A file the server's index doesn't list keeps the entries the device read from
 * it: the server has yet to index a new file, or can't index it statically. The entries are sorted
 * by the `storySorts` from main, as the device's own index is.
 */
export function mergeServerIndex(serverIndex: StoryIndex, bundled: BundledStories): StoryIndex {
  const entries: StoryIndex['entries'] = {};
  const serverFiles = new Set<string>();

  for (const entry of Object.values(serverIndex.entries)) {
    if (entry.type !== 'story') {
      continue;
    }

    serverFiles.add(entry.importPath);

    if (isInBundle(entry, bundled.importMap)) {
      entries[entry.id] = entry;
    }
  }

  for (const entry of Object.values(bundled.index.entries)) {
    if (!serverFiles.has(entry.importPath) && !entries[entry.id]) {
      entries[entry.id] = entry;
    }
  }

  return { v: 5, entries: sortIndexEntries(entries, bundled.storySorts ?? []) };
}

let warnedUnavailable = false;

/**
 * The story index for the device's preview: the server's when `serverIndexUrl` is set (with
 * `features.docgenServer`, the server's index is the one its services read), else the bundle's.
 * When the server can't be reached the bundle's index is used, so the stories still load.
 */
export async function loadStoryIndex({
  serverIndexUrl,
  bundled,
  fetchIndex = fetchServerIndex,
}: {
  serverIndexUrl?: string;
  bundled: BundledStories;
  fetchIndex?: (url: string) => Promise<StoryIndex>;
}): Promise<StoryIndex> {
  if (!serverIndexUrl) {
    return bundled.index;
  }

  try {
    const index = mergeServerIndex(await fetchIndex(serverIndexUrl), bundled);
    warnedUnavailable = false;
    return index;
  } catch (error) {
    if (!warnedUnavailable) {
      warnedUnavailable = true;
      console.warn(
        `[Storybook] Couldn't load the story index from ${serverIndexUrl}, so the stories in the bundle are listed:`,
        error
      );
    }

    return bundled.index;
  }
}
