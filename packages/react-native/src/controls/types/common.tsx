import { styled, Theme } from '@storybook/react-native-theming';
import { useLayout } from '@storybook/react-native-ui-common';
import {
  type ComponentRef,
  type FC,
  type ForwardRefExoticComponent,
  type RefAttributes,
  forwardRef,
} from 'react';
import { Platform, TextInput, TextInputProps, TextStyle } from 'react-native';
import type { LoadResult } from '../optionalNativeModules';

export function inputStyle({
  theme,
  focused = false,
  hasError = false,
}: {
  theme: Theme;
  focused?: boolean;
  hasError?: boolean;
}): TextStyle {
  return {
    backgroundColor: theme.input.background,
    // TODO: border?
    borderWidth: 1,
    borderRadius: theme.input.borderRadius,
    borderColor: hasError
      ? theme.color.negative
      : focused
        ? theme.color.secondary
        : theme.input.border,
    fontSize: theme.typography.size.s2 - 1,
    color: theme.input.color,
    paddingHorizontal: theme.input.paddingHorizontal,

    ...Platform.select({
      android: {
        paddingVertical: theme.input.paddingVertical,
      },
      web: {
        // The web (that isn't RNW) doesn't understand `paddingHorizontal` etc.
        paddingLeft: theme.input.paddingHorizontal,
        paddingRight: theme.input.paddingHorizontal,
        paddingTop: theme.input.paddingVertical,
        paddingBottom: theme.input.paddingVertical,
        borderStyle: 'solid',
      },
      default: {
        paddingVertical: theme.input.paddingVertical,
      },
    }),
    margin: 0,
  };
}

let BottomSheetTextInput = TextInput;
let useBottomSheetInternal = (b: boolean) => null;

// In its own module so a missing package can't break other requires (see `../optional-peers`).
const bottomSheet: LoadResult<{
  BottomSheetTextInput: typeof TextInput;
  useBottomSheetInternal: typeof useBottomSheetInternal;
}> = require('../optional-peers/bottom-sheet');
if ('module' in bottomSheet && bottomSheet.module) {
  BottomSheetTextInput = bottomSheet.module.BottomSheetTextInput;
  useBottomSheetInternal = bottomSheet.module.useBottomSheetInternal;
}

const IsNative = Platform.OS === 'ios' || Platform.OS === 'android';

export type TextInputRef = ComponentRef<typeof TextInput>;

const TextInputWithSwitcher: ForwardRefExoticComponent<
  TextInputProps & RefAttributes<TextInputRef>
> = forwardRef<TextInputRef, TextInputProps>((props, ref) => {
  const { isMobile } = useLayout();
  const context = useBottomSheetInternal(true);
  const isBottomSheet = context !== null;

  return isMobile && IsNative && isBottomSheet ? (
    // @ts-ignore
    <BottomSheetTextInput ref={ref} {...props} />
  ) : (
    <TextInput ref={ref} {...props} />
  );
});

TextInputWithSwitcher.displayName = 'TextInputWithSwitcher';

type InputProps = TextInputProps &
  RefAttributes<TextInputRef> & {
    focused?: boolean;
    hasError?: boolean;
  };

export const Input: FC<InputProps> = styled(TextInputWithSwitcher)<{
  focused?: boolean;
  hasError?: boolean;
}>(({ theme, focused, hasError }) => ({
  ...inputStyle({ theme, focused, hasError }),
}));
