import type { ReactRenderer } from '@storybook/react';
import { render, screen } from '@testing-library/react-native';
import { theme, ThemeProvider } from '@storybook/react-native-theming';
import { Channel } from 'storybook/internal/channels';
import { STORY_THREW_EXCEPTION } from 'storybook/internal/core-events';
import { useEffect } from 'react';
import type { StoryContext } from 'storybook/internal/csf';
import { addons } from 'storybook/internal/preview-api';
import { useSetStoryContext } from '../../hooks';
import StoryView from './StoryView';

const crashingStory = {
  id: 'button--crash',
  title: 'Button',
  name: 'Crash',
  parameters: {},
  unboundStoryFn: () => {
    throw new TypeError('boom');
  },
} as unknown as StoryContext<ReactRenderer>;

function SelectCrashingStory() {
  const setStoryContext = useSetStoryContext();

  useEffect(() => setStoryContext(crashingStory), [setStoryContext]);

  return null;
}

test('reports an error the story component throws on the channel', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
  const channel = new Channel({});
  const onThrew = jest.fn();
  channel.on(STORY_THREW_EXCEPTION, onThrew);
  addons.setChannel(channel);

  await render(
    <ThemeProvider theme={theme}>
      <SelectCrashingStory />
      <StoryView />
    </ThemeProvider>
  );

  expect(screen.getByText('Something went wrong rendering your story')).toBeTruthy();
  expect(onThrew).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'TypeError', message: 'boom' })
  );

  jest.restoreAllMocks();
});
