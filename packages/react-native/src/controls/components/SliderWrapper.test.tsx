import { theme, ThemeProvider } from '@storybook/react-native-theming';
import { act } from 'react';
import { Platform } from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import SliderWrapper from './SliderWrapper';

// @react-native-community/slider isn't installed.
jest.mock('../optionalNativeModules', () => ({ getNativeSlider: () => null }));

const originalOS = Platform.OS;
const setOS = (os: typeof Platform.OS) =>
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

let roots: ReturnType<typeof createRoot>[] = [];

afterEach(() => {
  roots.forEach((root) => act(() => root.unmount()));
  roots = [];
  setOS(originalOS);
});

const setup = (props: Record<string, unknown>) => {
  const root = createRoot();
  roots.push(root);
  const onValueChange = jest.fn();
  const onSlidingComplete = jest.fn();
  const render = (value: number) =>
    act(() =>
      root.render(
        <ThemeProvider theme={theme}>
          <SliderWrapper
            minimumValue={1}
            maximumValue={42}
            step={3}
            value={value}
            onValueChange={onValueChange}
            onSlidingComplete={onSlidingComplete}
            {...props}
          />
        </ThemeProvider>
      )
    );
  return { root, render, onValueChange, onSlidingComplete };
};

const rangeInput = (root: ReturnType<typeof createRoot>) =>
  root.container.queryAll((node: TestInstance) => node.type === 'input')[0];

describe('SliderWrapper without @react-native-community/slider', () => {
  it("uses the browser's range input on web", () => {
    setOS('web');
    const { root, render, onValueChange, onSlidingComplete } = setup({});
    render(7);

    const input = rangeInput(root);
    expect(input.props).toMatchObject({ type: 'range', min: 1, max: 42, step: 3, value: 7 });

    act(() => input.props.onChange({ currentTarget: { value: '13' } }));
    expect(onValueChange).toHaveBeenLastCalledWith(13);
    expect(rangeInput(root).props.value).toBe(13);
    expect(onSlidingComplete).not.toHaveBeenCalled();

    // The slide ends when the pointer is released.
    act(() => rangeInput(root).props.onPointerUp());
    expect(onSlidingComplete).toHaveBeenCalledTimes(1);
    expect(onSlidingComplete).toHaveBeenLastCalledWith(13);
  });

  it('follows the value when it changes from outside', () => {
    setOS('web');
    const { root, render } = setup({});
    render(7);
    render(25);

    expect(rangeInput(root).props.value).toBe(25);
  });

  it('uses the JS slider on native', () => {
    setOS('ios');
    const { root, render } = setup({});
    render(7);

    expect(rangeInput(root)).toBeUndefined();
  });
});
