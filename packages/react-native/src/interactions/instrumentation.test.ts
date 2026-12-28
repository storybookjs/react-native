// Runs a play function through the installed Storybook's own instrumenter. This doesn't cover
// `loadOrder.ts`: Jest's transform of Storybook runs its imports in a different order than Metro.
import { start } from '../Start';
import { expect as storybookExpect } from 'storybook/test';
import { EVENTS, type Call } from 'storybook/internal/instrumenter';
import { setStoryRoot } from '../components/StoryView/storyRoot';

jest.mock('storybook/manager-api', () => ({
  addons: {
    add: jest.fn(),
    getChannel: jest.fn(),
    loadAddons: jest.fn(),
    register: jest.fn(),
    setChannel: jest.fn(),
  },
  types: { PANEL: 'panel' },
}));

// React Native defines it, but its Jest environment doesn't, and the instrumenter needs it.
(globalThis as { HTMLElement?: unknown }).HTMLElement ??= class {};

it('sends the calls of a play function to the channel', async () => {
  globalThis.FEATURES = { ...globalThis.FEATURES, ondeviceInteractions: true };
  const play = async () => {
    await storybookExpect(1).toBe(1);
  };
  const storyFile = {
    default: { title: 'Example/Form', component: () => null },
    Filled: { play },
  };
  const view = start({
    annotations: [{ default: { parameters: {} } }],
    storyEntries: [
      {
        titlePrefix: '',
        directory: './stories',
        files: '**/*.stories.tsx',
        importPathMatcher: /^\.\/.*\.stories\.tsx$/,
        req: Object.assign(() => storyFile, { keys: () => ['./Form.stories.tsx'] }),
      },
    ],
  });
  view._setStory = (context: { id: string }) => setStoryRoot(context.id, {});

  const calls: Call[] = [];
  view._channel.on(EVENTS.CALL, (call: Call) => calls.push(call));

  await view._preview.ready();
  await view._preview.onSetCurrentStory({ storyId: 'example-form--filled' });
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(calls.map(({ method, status }) => [method, status])).toEqual([
    ['expect', 'done'],
    ['toBe', 'done'],
  ]);
});
