import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { addons } from 'storybook/manager-api';
import { styled, useTheme } from '@storybook/react-native-theming';
import type { Parameters } from 'storybook/internal/csf';
import {
  Addon_TypesEnum,
  type Addon_BaseType,
  type Addon_Collection,
} from 'storybook/internal/types';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Platform, StyleProp, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, useStyle } from '@storybook/react-native-ui-common';
import { CloseIcon } from './icon/CloseIcon';

export interface MobileAddonsPanelRef {
  setAddonsPanelOpen: (isOpen: boolean) => void;
}

const bottomSheetStyle = {
  paddingTop: 8,
} satisfies StyleProp<ViewStyle>;

const contentStyle = {
  flex: 1,
} satisfies StyleProp<ViewStyle>;

// Read outside the worklet below: a worklet captures what it references and copies it to the UI
// runtime, and `Platform` (the whole `react-native` module in the CommonJS build) can't be copied.
// @see https://github.com/storybookjs/react-native/issues/935
const isAndroid = Platform.OS === 'android';

type MobileAddonsPanelProps = { storyId?: string; parameters?: Parameters };

export const MobileAddonsPanel = forwardRef<MobileAddonsPanelRef, MobileAddonsPanelProps>(
  ({ storyId, parameters }, ref) => {
    const theme = useTheme();
    const reducedMotion = useReducedMotion();

    const addonsPanelBottomSheetRef = useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();

    const animatedPosition = useSharedValue(0);

    // bringing in animated keyboard disables android resizing
    // TODO replicate functionality without this
    useAnimatedKeyboard();

    useImperativeHandle(ref, () => ({
      setAddonsPanelOpen: (open: boolean) => {
        if (open) {
          addonsPanelBottomSheetRef.current?.present();
        } else {
          addonsPanelBottomSheetRef.current?.dismiss();
        }
      },
    }));

    const { height } = useWindowDimensions();

    const adjustedBottomSheetSize = useAnimatedStyle(
      () => {
        const extraPadding = isAndroid ? 32 : 16 + insets.bottom;
        return {
          maxHeight: height - animatedPosition.value - extraPadding,
        };
      },
      // ignored (and warned about) on native; web without the babel plugin needs them
      Platform.OS === 'web' ? [animatedPosition, height, insets.bottom] : undefined
    );

    const backgroundStyle = useStyle(() => {
      return {
        borderRadius: 0,
        borderTopColor: theme.appBorderColor,
        borderTopWidth: 1,
        backgroundColor: theme.background.content,
      };
    });

    const handleIndicatorStyle = useStyle(() => {
      return {
        backgroundColor: theme.textMutedColor,
      };
    });

    return (
      <BottomSheetModal
        ref={addonsPanelBottomSheetRef}
        index={1}
        animateOnMount={!reducedMotion}
        snapPoints={['25%', '50%', '75%']}
        style={bottomSheetStyle}
        animatedPosition={animatedPosition}
        backgroundStyle={backgroundStyle}
        handleIndicatorStyle={handleIndicatorStyle}
        keyboardBehavior="extend"
        // keyboardBlurBehavior="restore"
        enableDismissOnClose
        enableHandlePanningGesture={true}
        // Only vertical drags move the sheet, so horizontal controls inside it (such as sliders)
        // keep the gesture instead of having it taken over after a few points.
        activeOffsetY={[-10, 10]}
        failOffsetX={[-10, 10]}
        stackBehavior="replace"
        enableDynamicSizing={false}
        accessible={false}
        accessibilityLabel={null}
        accessibilityRole={null}
      >
        <Animated.View style={[contentStyle, adjustedBottomSheetSize]}>
          <AddonsTabs
            onClose={() => {
              addonsPanelBottomSheetRef.current?.dismiss();
            }}
            storyId={storyId}
            parameters={parameters}
          />
        </Animated.View>
      </BottomSheetModal>
    );
  }
);

MobileAddonsPanel.displayName = 'MobileAddonsPanel';

const addonsTabsContainerStyle = {
  flex: 1,
} satisfies StyleProp<ViewStyle>;

const addonsTabsStyle = {
  flexDirection: 'row',
  borderBottomWidth: 1,
  borderBottomColor: 'lightgrey',
} satisfies StyleProp<ViewStyle>;

const addonsTabsContentContainerStyle = {
  justifyContent: 'center',
} satisfies StyleProp<ViewStyle>;

const closeIconStyle = {
  marginRight: 4,
  marginBottom: 4,
  alignItems: 'center',
  justifyContent: 'center',
} satisfies StyleProp<ViewStyle>;

const addonsScrollStyle = {
  flex: 1,
} satisfies StyleProp<ViewStyle>;

const centeredStyle = {
  alignItems: 'center',
  justifyContent: 'center',
} satisfies StyleProp<ViewStyle>;

const hiddenStyle = {
  display: 'none',
} satisfies StyleProp<ViewStyle>;

const hitSlop = { top: 10, right: 10, bottom: 10, left: 10 };

export const AddonsTabs = ({
  onClose,
  storyId,
  parameters,
}: {
  onClose?: () => void;
  storyId?: string;
  parameters?: Parameters;
}) => {
  const panels = useMemo<Addon_Collection<Addon_BaseType>>(() => {
    const allPanels: Addon_Collection<Addon_BaseType> = addons.getElements(Addon_TypesEnum.PANEL);

    return Object.fromEntries(
      Object.entries(allPanels).filter(([, p]) => !p.paramKey || !parameters?.[p.paramKey]?.disable)
    );
  }, [parameters]);

  const [addonSelected, setAddonSelected] = useState(Object.keys(panels)[0]);

  const insets = useSafeAreaInsets();

  const scrollContentContainerStyle = useStyle(() => {
    return {
      paddingBottom: insets.bottom + 16,
    };
  });

  const panelEntries = useMemo(() => Object.entries(panels), [panels]);
  const activeAddonId = panels[addonSelected] ? addonSelected : panelEntries[0]?.[0];

  return (
    <View style={addonsTabsContainerStyle}>
      <View style={addonsTabsStyle}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={addonsTabsContentContainerStyle}
        >
          {Object.values(panels).map(({ id, title }) => {
            const resolvedTitle = typeof title === 'function' ? title({}) : title;

            return (
              <Tab
                key={id}
                active={id === activeAddonId}
                onPress={() => setAddonSelected(id)}
                text={String(resolvedTitle)}
              />
            );
          })}
        </ScrollView>

        <IconButton
          style={closeIconStyle}
          hitSlop={hitSlop}
          Icon={CloseIcon}
          onPress={() => onClose?.()}
          accessibilityLabel="Close addons panel"
        />
      </View>
      <ScrollView
        style={addonsScrollStyle}
        // keyboardShouldPersistTaps="handled"
        contentContainerStyle={scrollContentContainerStyle}
      >
        {!storyId ? (
          <View style={centeredStyle}>
            <Text>No Story Selected</Text>
          </View>
        ) : panelEntries.length === 0 ? (
          <View style={centeredStyle}>
            <Text>No addons loaded.</Text>
          </View>
        ) : (
          panelEntries.map(([id, p]) => (
            <View key={id} style={id === activeAddonId ? undefined : hiddenStyle}>
              <PanelRenderer panel={p} />
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const PanelRenderer = ({ panel }: { panel: Addon_BaseType }) => {
  return panel.render({ active: true });
};

const Tab = ({ active, onPress, text }: { active: boolean; onPress: () => void; text: string }) => {
  const testID = `addon-tab-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <TabButton
      active={active}
      onPress={onPress}
      testID={testID}
      accessible
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={text}
    >
      <TabText active={active}>{text}</TabText>
    </TabButton>
  );
};

const TabButton = styled.TouchableOpacity<{ active: boolean }>(({ theme, active }) => ({
  borderBottomWidth: active ? 2 : 0,
  borderBottomColor: active ? theme.barSelectedColor : undefined,
  overflow: 'hidden',
  paddingHorizontal: 15,
  justifyContent: 'center',
  alignItems: 'center',
}));

const TabText = styled.Text<{ active: boolean }>(({ theme, active }) => ({
  color: active ? theme.barSelectedColor : theme.color.mediumdark,
  textAlign: 'center',
  fontWeight: 'bold',
  fontSize: 12,
  lineHeight: 12,
}));
