import { theme, ThemeProvider } from '@storybook/react-native-theming';
import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import DateType from './Date';

// No native picker, so the buttons open the JavaScript wheel picker in the sheet.
jest.mock('../optionalNativeModules', () => ({ getDateTimePicker: () => null }));

const initial = new Date(2020, 0, 31, 9, 30);

let roots: ReturnType<typeof createRoot>[] = [];

beforeEach(() => {
  // The sheet animates in and out; keep those timers out of real time.
  jest.useFakeTimers();
});

afterEach(() => {
  roots.forEach((root) => act(() => root.unmount()));
  roots = [];
  jest.useRealTimers();
});

const byTestID = (root: ReturnType<typeof createRoot>, testID: string) =>
  root.container.queryAll((node: TestInstance) => node.props.testID === testID)[0];

const press = (root: ReturnType<typeof createRoot>, testID: string) => {
  // Pressability fires onPress from a click (what accessibility actions send).
  act(() => byTestID(root, testID).props.onClick({ nativeEvent: {}, persist: () => {} }));
  act(() => jest.runAllTimers());
};

/** Scrolls a wheel column so the row at `index` is in the middle, and lets it settle. */
const scrollTo = (root: ReturnType<typeof createRoot>, column: string, index: number) => {
  const [scrollView] = byTestID(root, column).queryAll(
    (node: TestInstance) => typeof node.props.onMomentumScrollEnd === 'function'
  );
  act(() =>
    scrollView.props.onMomentumScrollEnd({
      nativeEvent: { contentOffset: { x: 0, y: index * 36 } },
    })
  );
};

const setup = () => {
  const root = createRoot();
  roots.push(root);
  const onChange = jest.fn();
  act(() =>
    root.render(
      <ThemeProvider theme={theme}>
        <DateType arg={{ name: 'date', value: initial }} onChange={onChange} />
      </ThemeProvider>
    )
  );
  return { root, onChange };
};

describe('Date control without the native picker', () => {
  it('applies a date picked on the wheels on Confirm, keeping the time', () => {
    const { root, onChange } = setup();

    press(root, 'date-date');
    expect(byTestID(root, 'storybook-wheel-date-picker')).toBeDefined();

    scrollTo(root, 'storybook-wheel-month', 6); // Jul
    scrollTo(root, 'storybook-wheel-day', 14); // 15
    scrollTo(root, 'storybook-wheel-year', 104); // 2020 - 100 + 104 = 2024
    expect(onChange).not.toHaveBeenCalled();

    press(root, 'storybook-date-time-picker-confirm');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toEqual(new Date(2024, 6, 15, 9, 30));
  });

  it('uses the last day of the month when the day does not exist in the new month', () => {
    const { root, onChange } = setup();

    press(root, 'date-date');
    scrollTo(root, 'storybook-wheel-month', 1); // Feb 2020 has 29 days
    press(root, 'storybook-date-time-picker-confirm');

    expect(onChange.mock.calls[0][0]).toEqual(new Date(2020, 1, 29, 9, 30));
  });

  it('applies a time picked on the wheels and keeps the date', () => {
    const { root, onChange } = setup();

    press(root, 'date-time');
    scrollTo(root, 'storybook-wheel-hours', 14);
    scrollTo(root, 'storybook-wheel-minutes', 5);
    press(root, 'storybook-date-time-picker-confirm');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toEqual(new Date(2020, 0, 31, 14, 5));
  });

  it('discards the picked value on Cancel', () => {
    const { root, onChange } = setup();

    press(root, 'date-time');
    scrollTo(root, 'storybook-wheel-hours', 20);
    press(root, 'storybook-date-time-picker-cancel');

    expect(onChange).not.toHaveBeenCalled();
  });
});
