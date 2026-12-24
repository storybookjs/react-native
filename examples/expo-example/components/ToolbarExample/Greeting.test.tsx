import { render, screen } from '@testing-library/react-native';
import { composeStories } from '@storybook/react';
import * as GreetingStories from './Greeting.stories';

const { Default, FrenchLocked } = composeStories(GreetingStories);

test('greets in English when no locale is selected', async () => {
  await render(<Default />);

  expect(screen.getByText('Hello, Storybook!')).toBeOnTheScreen();
});

test('greets in the locale the story sets with globals', async () => {
  await render(<FrenchLocked />);

  expect(screen.getByText('Bonjour, Storybook!')).toBeOnTheScreen();
});
