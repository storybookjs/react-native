import { useTheme } from '@storybook/react-native-theming';
import { createElement, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import CustomSlider from './Slider';
import { getNativeSlider } from '../optionalNativeModules';

interface SliderWrapperProps {
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  value?: number;
  onValueChange?: (value: number) => void;
  onSlidingComplete?: (value: number) => void;
  disabled?: boolean;
  style?: any;
  useBuiltInSlider?: boolean;
}

/**
 * The browser's `<input type="range">`, the web fallback (like the date control's
 * `datetime-local` input). It reports every move through `onValueChange`, and the value through
 * `onSlidingComplete` when the pointer is released or after a key press.
 */
const WebRangeInput = ({
  minimumValue = 0,
  maximumValue = 1,
  step,
  value = minimumValue,
  onValueChange,
  onSlidingComplete,
  disabled,
}: SliderWrapperProps) => {
  const theme = useTheme();
  const [current, setCurrent] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  // The value the input last moved to, applied when the slide ends.
  const latest = useRef(value);

  // Follow the arg when it changes from outside (a reset or a remote update), during render so the
  // input never shows the old value for a frame.
  if (value !== prevValue) {
    setPrevValue(value);
    setCurrent(value);
  }

  useEffect(() => {
    latest.current = value;
  }, [value]);

  const complete = () => onSlidingComplete?.(latest.current);

  return (
    <input
      type="range"
      min={minimumValue}
      max={maximumValue}
      step={step && step > 0 ? step : 'any'}
      value={current}
      disabled={disabled}
      onChange={(event) => {
        // No DOM types in this package; the target is an <input>.
        const target = event.currentTarget as EventTarget & { value: string };
        const next = Number(target.value);
        latest.current = next;
        setCurrent(next);
        onValueChange?.(next);
      }}
      onPointerUp={complete}
      onKeyUp={complete}
      style={{ width: '100%', margin: '8px 0', accentColor: theme.color.positive }}
    />
  );
};

/**
 * Uses @react-native-community/slider when it's installed (and linked on native). Otherwise the
 * browser's range input on web, and the JS slider on native.
 */
const SliderWrapper = ({ useBuiltInSlider = false, ...props }: SliderWrapperProps) => {
  const NativeSlider = useBuiltInSlider ? null : getNativeSlider();

  if (NativeSlider) {
    // The slider is resolved once and cached, so it's the same component on every render.
    return createElement(NativeSlider, props);
  }

  if (Platform.OS === 'web' && !useBuiltInSlider) {
    return <WebRangeInput {...props} />;
  }

  return <CustomSlider {...props} />;
};

export default SliderWrapper;
