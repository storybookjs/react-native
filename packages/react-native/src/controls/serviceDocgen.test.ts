import { act, renderHook } from '@testing-library/react-native';
import { Channel } from 'storybook/internal/channels';
import { STORY_FINISHED } from 'storybook/internal/core-events';
import type { DocgenPayload } from 'storybook/internal/types';
import { getControlArgTypes } from './controlArgTypes';
import {
  getComponentId,
  getServiceArgTypes,
  useServiceDocgen,
  type DocgenServiceLike,
} from './serviceDocgen';

// The docgen `core/docgen` extracts for the ControlExample component in examples/expo-example,
// trimmed to three props.
const payload = {
  id: 'controlexamples-controlexample',
  name: 'ControlExample',
  path: './components/ControlExamples/ControlExample/ControlExample.stories.tsx',
  jsDocTags: {},
  argTypes: {
    name: {
      name: 'name',
      description: '',
      type: { required: true, name: 'string' },
      table: { type: { summary: 'string' } },
    },
    age: {
      name: 'age',
      description: '',
      type: { required: true, name: 'number' },
      table: { type: { summary: 'number' } },
    },
    nice: {
      name: 'nice',
      description: '',
      type: { required: true, name: 'boolean' },
      table: { type: { summary: 'boolean' } },
    },
  },
} as unknown as DocgenPayload;

const storyId = 'controlexamples-controlexample--example';

type QueryState = { data?: DocgenPayload; isInitialLoading: boolean };

const createService = () => {
  const listeners: Array<(state: QueryState) => void> = [];
  const unsubscribe = jest.fn();
  const subscribe = jest.fn((_input: { id: string }, callback: (state: QueryState) => void) => {
    listeners.push(callback);
    callback({ data: undefined, isInitialLoading: true });
    return unsubscribe;
  });
  const service: DocgenServiceLike = { queries: { docgen: { subscribe } } };
  const answer = (state: QueryState) => act(() => listeners.forEach((listener) => listener(state)));

  return { service, subscribe, unsubscribe, answer };
};

const setCurrentRender = (render: { id: string; phase: string } | undefined) => {
  globalThis.__STORYBOOK_PREVIEW__ = (render ? { currentRender: render } : undefined) as any;
};

afterEach(() => {
  globalThis.FEATURES = undefined;
  setCurrentRender(undefined);
});

describe('getComponentId', () => {
  it('takes the component part of a story id', () => {
    expect(getComponentId(storyId)).toBe('controlexamples-controlexample');
  });
});

describe('getServiceArgTypes', () => {
  const story = {
    id: storyId,
    argTypes: {},
    parameters: { __isArgsStory: true },
    initialArgs: { name: 'Bob' },
  };

  it('infers a control for every prop the service docgen knows', () => {
    const rows = getControlArgTypes(getServiceArgTypes({ payload, story }), story.initialArgs);

    expect(Object.keys(rows)).toEqual(['name', 'age', 'nice']);
    expect(rows.name).toMatchObject({ type: 'text', value: 'Bob' });
    expect(rows.age).toMatchObject({ type: 'number', value: undefined });
    expect(rows.nice).toMatchObject({ type: 'boolean', value: undefined });
  });

  it('lets the story argTypes override the service docgen', () => {
    const rows = getControlArgTypes(
      getServiceArgTypes({
        payload,
        story: { ...story, argTypes: { name: { control: { type: 'color' } } } },
      }),
      story.initialArgs
    );

    expect(rows.name).toMatchObject({ type: 'color', value: 'Bob' });
  });

  it('keeps hiding the controls the story disables', () => {
    const rows = getControlArgTypes(
      getServiceArgTypes({ payload, story: { ...story, argTypes: { age: { control: false } } } }),
      story.initialArgs
    );

    expect(Object.keys(rows)).toEqual(['name', 'nice']);
  });

  it('falls back to the args when there is no docgen', () => {
    const rows = getControlArgTypes(
      getServiceArgTypes({ payload: undefined, story }),
      story.initialArgs
    );

    expect(Object.keys(rows)).toEqual(['name']);
    expect(rows.name).toMatchObject({ type: 'text', value: 'Bob' });
  });
});

describe('useServiceDocgen', () => {
  it('does nothing when docgenServer is off', async () => {
    const channel = new Channel({});
    const on = jest.spyOn(channel, 'on');
    const { service, subscribe } = createService();
    setCurrentRender({ id: storyId, phase: 'finished' });

    const { result } = await renderHook(() => useServiceDocgen(storyId, channel, service));

    expect(result.current).toEqual({ enabled: false, payload: undefined, loading: false });
    expect(subscribe).not.toHaveBeenCalled();
    expect(on).not.toHaveBeenCalled();
  });

  it('queries the docgen of a story that already rendered', async () => {
    globalThis.FEATURES = { docgenServer: true };
    const { service, subscribe, answer } = createService();
    setCurrentRender({ id: storyId, phase: 'finished' });

    const { result } = await renderHook(() => useServiceDocgen(storyId, new Channel({}), service));

    expect(subscribe).toHaveBeenCalledWith(
      { id: 'controlexamples-controlexample' },
      expect.any(Function)
    );
    expect(result.current).toEqual({ enabled: true, payload: undefined, loading: true });

    await answer({ data: payload, isInitialLoading: false });

    expect(result.current).toEqual({ enabled: true, payload, loading: false });
  });

  it('waits for the story to finish rendering before querying', async () => {
    globalThis.FEATURES = { docgenServer: true };
    const channel = new Channel({});
    const { service, subscribe } = createService();
    setCurrentRender({ id: storyId, phase: 'rendering' });

    const { result } = await renderHook(() => useServiceDocgen(storyId, channel, service));

    expect(subscribe).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);

    await act(() => channel.emit(STORY_FINISHED, { storyId: 'other--story', status: 'success' }));
    expect(subscribe).not.toHaveBeenCalled();

    await act(() => channel.emit(STORY_FINISHED, { storyId, status: 'success' }));
    expect(subscribe).toHaveBeenCalledTimes(1);
  });

  it('stops loading when nothing answers', async () => {
    globalThis.FEATURES = { docgenServer: true };
    const { service, answer } = createService();
    setCurrentRender({ id: storyId, phase: 'finished' });

    const { result } = await renderHook(() => useServiceDocgen(storyId, new Channel({}), service));

    // A load that no channel server acknowledges fails, which ends the initial load.
    await answer({ data: undefined, isInitialLoading: false });

    expect(result.current).toEqual({ enabled: true, payload: undefined, loading: false });
  });

  it('resubscribes for the component of a newly selected story', async () => {
    globalThis.FEATURES = { docgenServer: true };
    const { service, subscribe, unsubscribe, answer } = createService();
    setCurrentRender({ id: storyId, phase: 'finished' });

    const { result, rerender } = await renderHook(
      ({ id }) => useServiceDocgen(id, new Channel({}), service),
      { initialProps: { id: storyId } }
    );
    await answer({ data: payload, isInitialLoading: false });

    setCurrentRender({ id: 'other--story', phase: 'finished' });
    await rerender({ id: 'other--story' });

    expect(unsubscribe).toHaveBeenCalled();
    expect(subscribe).toHaveBeenLastCalledWith({ id: 'other' }, expect.any(Function));
    // The previous component's docgen isn't shown for the new story.
    expect(result.current.payload).toBeUndefined();
  });

  it('does nothing when the service is not registered', async () => {
    globalThis.FEATURES = { docgenServer: true };
    setCurrentRender({ id: storyId, phase: 'finished' });

    const { result } = await renderHook(() =>
      useServiceDocgen(storyId, new Channel({}), undefined)
    );

    expect(result.current).toEqual({ enabled: true, payload: undefined, loading: false });
  });
});
