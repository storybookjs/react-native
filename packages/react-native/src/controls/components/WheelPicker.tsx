import { useTheme } from '@storybook/react-native-theming';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { PickerMode } from './DateTimePickerModal';

export const ITEM_HEIGHT = 36;
const VISIBLE_ITEMS = 5;
const PADDING_ITEMS = (VISIBLE_ITEMS - 1) / 2;

export type WheelColumnProps = {
  testID?: string;
  accessibilityLabel: string;
  items: string[];
  selectedIndex: number;
  onChange: (index: number) => void;
  width?: number;
};

const clampIndex = (index: number, length: number) => Math.max(0, Math.min(length - 1, index));

const Rows = memo(function Rows({ items, color }: { items: string[]; color: string }) {
  // One style for every row, rather than a themed component per row.
  const textStyle = useMemo(() => [styles.itemText, { color }], [color]);
  return (
    <>
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.item}>
          <Text style={textStyle}>{item}</Text>
        </View>
      ))}
    </>
  );
});

/**
 * One column of a wheel picker: a list that snaps to rows, with the row in the middle selected.
 * It does no work while scrolling; the fade and the selection band are drawn by the picker.
 */
export const WheelColumn = memo(function WheelColumn({
  testID,
  accessibilityLabel,
  items,
  selectedIndex,
  onChange,
  width,
}: WheelColumnProps) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // The index the user last scrolled to. A new `selectedIndex` that differs from it (a reset, or a
  // day clamped after a month change) scrolls the column; the user's own scrolling doesn't.
  const scrolledIndex = useRef(selectedIndex);

  useEffect(() => {
    if (selectedIndex === scrolledIndex.current) return;
    scrolledIndex.current = selectedIndex;
    scrollRef.current?.scrollTo({ y: selectedIndex * ITEM_HEIGHT, animated: true });
  }, [selectedIndex]);

  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = clampIndex(
      Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT),
      items.length
    );
    if (index === scrolledIndex.current) return;
    scrolledIndex.current = index;
    onChange(index);
  };

  const select = (index: number) => {
    const next = clampIndex(index, items.length);
    if (next === selectedIndex) return;
    scrolledIndex.current = next;
    scrollRef.current?.scrollTo({ y: next * ITEM_HEIGHT, animated: true });
    onChange(next);
  };

  return (
    <View
      testID={testID}
      style={[styles.column, width != null && { width }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: items[selectedIndex] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') select(selectedIndex + 1);
        if (nativeEvent.actionName === 'decrement') select(selectedIndex - 1);
      }}
    >
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="normal"
        nestedScrollEnabled
        contentOffset={{ x: 0, y: selectedIndex * ITEM_HEIGHT }}
        // Android ignores `contentOffset`, so scroll to the selected row once it's laid out.
        onLayout={() =>
          scrollRef.current?.scrollTo({ y: scrolledIndex.current * ITEM_HEIGHT, animated: false })
        }
        contentContainerStyle={styles.content}
        // A slow drag ends without momentum, so settle on both.
        onScrollEndDrag={settle}
        onMomentumScrollEnd={settle}
      >
        <Rows items={items} color={theme.color.defaultText} />
      </ScrollView>
    </View>
  );
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR_SPAN = 100;
const pad = (value: number) => `${value}`.padStart(2, '0');
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

const HOURS = range(0, 23).map(pad);
const MINUTES = range(0, 59).map(pad);
const DAYS = range(1, 31).map(String);

/**
 * Rows fade out away from the middle, like the iOS spinner: each row slot above and below the
 * selection is covered by the sheet's background at a different opacity. Drawn once, over all the
 * columns, so scrolling costs nothing.
 */
const Fade = ({ color }: { color: string }) => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {[0.75, 0.45, 0, 0.45, 0.75].map((opacity, slot) => (
      <View
        key={slot}
        style={[styles.fadeSlot, { top: slot * ITEM_HEIGHT, opacity, backgroundColor: color }]}
      />
    ))}
  </View>
);

/**
 * A JavaScript date or time picker made of wheel columns: month, day and year, or hours and
 * minutes (24 hour). Used when `@react-native-community/datetimepicker` isn't installed or linked.
 * Changing the month or year keeps the day when it exists, and otherwise uses the month's last day.
 */
export const WheelDateTimePicker = ({
  value,
  mode,
  onChange,
}: {
  value: Date;
  mode: PickerMode;
  onChange: (date: Date) => void;
}) => {
  const theme = useTheme();
  // The year list is centred on the value the picker opened with, so it doesn't shift while scrolling.
  const [firstYear] = useState(() => value.getFullYear() - YEAR_SPAN);
  const years = useMemo(() => range(firstYear, firstYear + YEAR_SPAN * 2).map(String), [firstYear]);

  // The column callbacks read the latest value from refs, so they stay the same between renders
  // and settling one column doesn't re-render the others.
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  });

  const update = useCallback((change: (next: Date) => void) => {
    const next = new Date(valueRef.current.valueOf());
    change(next);
    valueRef.current = next;
    onChangeRef.current(next);
  }, []);

  const setYearMonth = useCallback(
    (year: number, month: number) =>
      update((next) => {
        next.setFullYear(year, month, Math.min(next.getDate(), daysInMonth(year, month)));
      }),
    [update]
  );

  const onHours = useCallback((hours: number) => update((next) => next.setHours(hours)), [update]);
  const onMinutes = useCallback(
    (minutes: number) => update((next) => next.setMinutes(minutes)),
    [update]
  );
  const onMonth = useCallback(
    (month: number) => setYearMonth(valueRef.current.getFullYear(), month),
    [setYearMonth]
  );
  const onDay = useCallback(
    (dayIndex: number) => update((next) => next.setDate(dayIndex + 1)),
    [update]
  );
  const onYear = useCallback(
    (yearIndex: number) => setYearMonth(firstYear + yearIndex, valueRef.current.getMonth()),
    [setYearMonth, firstYear]
  );

  const year = value.getFullYear();
  const month = value.getMonth();
  const dayCount = daysInMonth(year, month);
  const days = useMemo(() => DAYS.slice(0, dayCount), [dayCount]);

  const band = (
    <View
      pointerEvents="none"
      style={[
        styles.band,
        { backgroundColor: theme.background.hoverable, borderRadius: theme.input.borderRadius },
      ]}
    />
  );
  const fade = <Fade color={theme.background.content} />;

  if (mode === 'time') {
    return (
      <View testID="storybook-wheel-time-picker" style={styles.picker}>
        {band}
        <WheelColumn
          testID="storybook-wheel-hours"
          accessibilityLabel="Hours"
          items={HOURS}
          selectedIndex={value.getHours()}
          onChange={onHours}
          width={72}
        />
        <WheelColumn
          testID="storybook-wheel-minutes"
          accessibilityLabel="Minutes"
          items={MINUTES}
          selectedIndex={value.getMinutes()}
          onChange={onMinutes}
          width={72}
        />
        {fade}
      </View>
    );
  }

  return (
    <View testID="storybook-wheel-date-picker" style={styles.picker}>
      {band}
      <WheelColumn
        testID="storybook-wheel-month"
        accessibilityLabel="Month"
        items={MONTHS}
        selectedIndex={month}
        onChange={onMonth}
        width={80}
      />
      <WheelColumn
        testID="storybook-wheel-day"
        accessibilityLabel="Day"
        items={days}
        selectedIndex={value.getDate() - 1}
        onChange={onDay}
        width={64}
      />
      <WheelColumn
        testID="storybook-wheel-year"
        accessibilityLabel="Year"
        items={years}
        selectedIndex={clampIndex(year - firstYear, years.length)}
        onChange={onYear}
        width={88}
      />
      {fade}
    </View>
  );
};

const styles = StyleSheet.create({
  picker: {
    flexDirection: 'row',
    justifyContent: 'center',
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM_HEIGHT * PADDING_ITEMS,
    height: ITEM_HEIGHT,
  },
  fadeSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
  },
  column: {
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
  },
  content: {
    paddingVertical: ITEM_HEIGHT * PADDING_ITEMS,
  },
  itemText: {
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  item: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
