import { useEffect, useState } from 'react';
import type { Channel } from 'storybook/internal/channels';
import { STORY_FINISHED } from 'storybook/internal/core-events';
import { mergeServiceArgTypes } from 'storybook/internal/docs-tools';
import type { ArgTypes, Args, DocgenPayload, Parameters } from 'storybook/internal/types';
import { getService } from 'storybook/preview-api';

/**
 * Whether the project opted in to server-side docgen with `features.docgenServer: true` in its main
 * config. The generated `storybook.requires` file copies the flag onto `globalThis.FEATURES`.
 */
export const isDocgenServerEnabled = (): boolean => globalThis.FEATURES?.docgenServer === true;

type DocgenQueryState = { data?: DocgenPayload; isInitialLoading: boolean };

export type DocgenServiceLike = {
  queries: {
    docgen: {
      subscribe(input: { id: string }, callback: (state: DocgenQueryState) => void): () => void;
    };
  };
};

/**
 * The device's `core/docgen` service. The `beforeAll` of Storybook's core preview annotations
 * registers it when `FEATURES.docgenServer` is set; its commands run on the channel server.
 */
export function getDocgenService(): DocgenServiceLike | undefined {
  try {
    return getService('core/docgen', { internal: true }) as unknown as DocgenServiceLike;
  } catch {
    return undefined;
  }
}

/** Docgen is stored per component, under the id that the component's story ids start with. */
export const getComponentId = (storyId: string): string => storyId.split('--')[0];

// The phases of a story render from the point it has been drawn.
const RENDERED_PHASES = ['completed', 'afterEach', 'finished', 'errored'];

function hasStoryRendered(storyId: string): boolean {
  const render = globalThis.__STORYBOOK_PREVIEW__?.currentRender as
    | { id?: string; phase?: string }
    | undefined;

  return render?.id === storyId && RENDERED_PHASES.includes(render.phase ?? '');
}

/**
 * Whether the selected story has rendered, so querying docgen doesn't compete with drawing it. Like
 * the web Controls panel, it opens on the story's `STORY_FINISHED`, and resets on every story change.
 * The panel can mount after that event, so a story that already rendered counts too.
 */
export function useStoryRenderGate(storyId: string, channel: Channel, active: boolean): boolean {
  const [readyStoryId, setReadyStoryId] = useState<string | null>(null);

  // Latched while rendering (like `useArgs` keys its state by story), so a later render of the same
  // story, after an args change say, doesn't close the gate again.
  if (active && readyStoryId !== storyId && hasStoryRendered(storyId)) {
    setReadyStoryId(storyId);
  }

  useEffect(() => {
    if (!active) {
      return;
    }

    const onFinished = (payload?: { storyId?: string }) => {
      if (payload?.storyId === storyId) {
        setReadyStoryId(storyId);
      }
    };

    channel.on(STORY_FINISHED, onFinished);
    return () => channel.off(STORY_FINISHED, onFinished);
  }, [storyId, channel, active]);

  return active && readyStoryId === storyId;
}

export interface ServiceDocgen {
  /** Whether the project opted in to server-side docgen. */
  enabled: boolean;
  /** The docgen of the story's component; undefined until it arrives, or when there is none. */
  payload?: DocgenPayload;
  /** Whether a query is waiting for its first answer. */
  loading: boolean;
}

/**
 * Subscribes to the docgen of the selected story's component once the story has rendered.
 *
 * Subscribing runs the query's load, which asks the channel server to extract the component's docgen.
 * Later extractions (the server extracts again when a source file changes) arrive through the same
 * subscription. When nothing answers (no channel server, or it doesn't run the docgen server) the load
 * fails after a short timeout and `payload` stays undefined, so the panel falls back to the story's
 * own argTypes.
 */
export function useServiceDocgen(
  storyId: string,
  channel: Channel,
  service: DocgenServiceLike | undefined = isDocgenServerEnabled() ? getDocgenService() : undefined
): ServiceDocgen {
  const enabled = isDocgenServerEnabled();
  const active = enabled && service !== undefined;
  const ready = useStoryRenderGate(storyId, channel, active);
  const id = getComponentId(storyId);

  const [state, setState] = useState<{
    id: string;
    payload?: DocgenPayload;
    isInitialLoading: boolean;
  }>();

  useEffect(() => {
    if (!active || !ready || !service) {
      return;
    }

    return service.queries.docgen.subscribe({ id }, ({ data, isInitialLoading }) => {
      setState({ id, payload: data, isInitialLoading });
    });
  }, [active, ready, service, id]);

  const current = state?.id === id ? state : undefined;

  return {
    enabled,
    payload: current?.payload,
    loading: ready && (current === undefined || current.isInitialLoading),
  };
}

/**
 * The argTypes the Controls panel builds its rows from under `docgenServer`.
 *
 * Storybook then skips the second-pass argTypes enhancers (`inferArgTypes`, `inferControls`) when it
 * prepares a story, so the story's argTypes only hold its annotations and the first-pass enhancers.
 * `mergeServiceArgTypes` layers them over the service docgen and runs those passes, as the web
 * Controls panel does. Without a payload (docgen hasn't arrived, nothing answered, or the story has
 * no component) it runs them over the story's argTypes alone.
 */
export function getServiceArgTypes({
  payload,
  story,
}: {
  payload: DocgenPayload | undefined;
  story: { id: string; argTypes: ArgTypes; parameters: Parameters; initialArgs: Args };
}): ArgTypes {
  return mergeServiceArgTypes({
    payload,
    storyId: story.id,
    parameters: story.parameters,
    initialArgs: story.initialArgs,
    customArgTypes: story.argTypes,
  });
}
