import type { Channel } from 'storybook/internal/channels';
import {
  CURRENT_STORY_WAS_SET,
  SET_CURRENT_STORY,
  STORY_RENDER_PHASE_CHANGED,
} from 'storybook/internal/core-events';
import { type Call, EVENTS, type LogItem, type SyncPayload } from 'storybook/internal/instrumenter';

export type InteractionsState = {
  storyId?: string;
  renderPhase?: string;
  calls: Record<string, Call>;
  logItems: LogItem[];
};

const initialState: InteractionsState = { calls: {}, logItems: [] };

// Collects the instrumenter's events from the moment the addon registers, so
// the panel has the full log even if it's first opened after the play function
// ran.
export function createInteractionsStore(channel: Channel) {
  let state = initialState;
  const listeners = new Set<() => void>();

  const update = (patch: Partial<InteractionsState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  // Selecting the story that's already shown doesn't run it again, so keep its log.
  const onStorySelected = ({ storyId }: { storyId: string }) => {
    if (storyId !== state.storyId) update({ ...initialState, storyId, renderPhase: undefined });
  };
  channel.on(SET_CURRENT_STORY, onStorySelected);
  channel.on(CURRENT_STORY_WAS_SET, onStorySelected);

  // A play function can't be stopped, so one that was running when another story was selected keeps
  // sending events. Ignore them.
  const isOtherStory = (storyId?: string) =>
    storyId !== undefined && state.storyId !== undefined && storyId !== state.storyId;

  channel.on(
    STORY_RENDER_PHASE_CHANGED,
    ({ storyId, newPhase }: { storyId: string; newPhase: string }) => {
      // Storybook drops a render after "preparing" when the story is already rendered, so only
      // later phases say a run is happening.
      if (newPhase === 'preparing' || isOtherStory(storyId)) return;
      // A new run starts with "loading": clear the previous run's log.
      update({
        ...(newPhase === 'loading' && initialState),
        storyId,
        renderPhase: newPhase,
      });
    }
  );
  channel.on(EVENTS.CALL, (call: Call) => {
    // The instrumenter records a deselected story's calls as the selected story's, so once a run has
    // finished only take updates to its own calls.
    const isLate = state.renderPhase === 'finished' && !(call.id in state.calls);
    if (isLate || isOtherStory(call.storyId)) return;
    update({ calls: { ...state.calls, [call.id]: call } });
  });
  channel.on(EVENTS.SYNC, ({ storyId, logItems }: SyncPayload) => {
    // The instrumenter resets its log when a story is selected, even if it's the one already shown.
    if (logItems.length === 0 || isOtherStory(storyId)) return;
    update({ logItems: logItems.filter(({ callId }) => callId in state.calls) });
  });

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type InteractionsStore = ReturnType<typeof createInteractionsStore>;
