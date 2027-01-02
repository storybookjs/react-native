import type { AddonStore, API } from 'storybook/manager-api';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { View } from 'react-native';
import { GLOBALS_UPDATED, UPDATE_GLOBALS } from 'storybook/internal/core-events';
import { styled } from '@storybook/react-native-theming';

import { getItemTitle, getToolbars, type Toolbar } from './utils';

const codeSample = `
// In your preview config (.rnstorybook/preview.tsx):
import type { Preview } from '@storybook/react-native';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Theme for the components',
      toolbar: {
        title: 'Theme',
        items: ['light', 'dark'],
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
};

export default preview;
`.trim();

const ThemedText = styled.Text(({ theme }) => ({
  color: theme.color.defaultText,
}));

const TitleText = styled.Text(({ theme }) => ({
  color: theme.color.defaultText,
  fontSize: 16,
  marginBottom: 8,
}));

const ParagraphText = styled.Text(({ theme }) => ({
  color: theme.color.defaultText,
  marginBottom: 8,
}));

const Instructions = () => (
  <View>
    <TitleText>Setup Instructions</TitleText>
    <ParagraphText>
      Add global types with a toolbar to your preview config. Each toolbar lists the values its
      global can take, and you pick one here.
    </ParagraphText>
    <ParagraphText>
      Below is an example of a theme toolbar. Read the selected value from the globals in a
      decorator. Long press the example to copy it.
    </ParagraphText>
    <ThemedText selectable>{codeSample}</ThemedText>
  </View>
);

const Section = styled.View(({ theme }) => ({
  paddingVertical: 10,
  borderBottomWidth: 1,
  borderBottomColor: theme.appBorderColor,
}));

const SectionHeader = styled.View(() => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  minHeight: 24,
}));

const SectionTitle = styled.Text(({ theme }) => ({
  flexShrink: 1,
  fontSize: theme.typography.size.s2,
  fontWeight: theme.typography.weight.bold,
  color: theme.color.defaultText,
}));

const ResetButton = styled.TouchableOpacity(() => ({
  justifyContent: 'center',
  minHeight: 24,
  paddingStart: 12,
}));

const ResetText = styled.Text(({ theme }) => ({
  fontSize: theme.typography.size.s1,
  fontWeight: theme.typography.weight.bold,
  color: theme.color.secondary,
}));

const DescriptionText = styled.Text(({ theme }) => ({
  fontSize: theme.typography.size.s1,
  color: theme.textMutedColor,
  marginTop: 2,
}));

const LockedText = styled.Text(({ theme }) => ({
  fontSize: theme.typography.size.s1,
  color: theme.color.defaultText,
  fontStyle: 'italic',
  opacity: 0.7,
  marginTop: 4,
}));

const ItemList = styled.View(() => ({
  marginTop: 6,
}));

const ItemTouchable = styled.TouchableOpacity(() => ({
  flexDirection: 'row',
  alignItems: 'center',
  minHeight: 36,
  paddingVertical: 4,
}));

const RadioCircle = styled.View(({ theme }) => ({
  width: 20,
  height: 20,
  borderWidth: 2,
  borderColor: theme.appBorderColor,
  borderRadius: 10,
  backgroundColor: theme.background.content,
  alignItems: 'center',
  justifyContent: 'center',
}));

const RadioInnerCircle = styled.View<{ selected: boolean }>(({ theme, selected }) => ({
  width: 10,
  height: 10,
  borderRadius: 5,
  backgroundColor: selected ? theme.color.positive : theme.background.content,
}));

const ItemTitle = styled.Text(({ theme }) => ({
  flex: 1,
  fontSize: theme.typography.size.s1 + 1,
  paddingStart: 12,
  color: theme.color.defaultText,
}));

const ItemRight = styled.Text(({ theme }) => ({
  fontSize: theme.typography.size.s1,
  paddingStart: 12,
  color: theme.textMutedColor,
}));

const hitSlop = { top: 10, right: 10, bottom: 10, left: 10 };

interface ToolbarSectionProps {
  toolbar: Toolbar;
  value: unknown;
  /** The story sets this global with `globals`, so it can't be changed from the panel. */
  locked: boolean;
  onChange: (value: string | undefined) => void;
}

const ToolbarSection = ({ toolbar, value, locked, onChange }: ToolbarSectionProps) => {
  const { title, description, items, resetItem } = toolbar;

  return (
    <Section>
      <SectionHeader>
        <SectionTitle>{title}</SectionTitle>
        {resetItem ? (
          <ResetButton
            disabled={locked}
            onPress={() => onChange(resetItem.value)}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={`${resetItem.title ?? 'Reset'} ${title}`}
            style={{ opacity: locked ? 0.5 : 1 }}
          >
            <ResetText>{resetItem.title ?? 'Reset'}</ResetText>
          </ResetButton>
        ) : null}
      </SectionHeader>

      {description && description !== title ? (
        <DescriptionText>{description}</DescriptionText>
      ) : null}

      {locked ? <LockedText>{title} is set at the story level</LockedText> : null}

      <ItemList>
        {items.map((item, index) => {
          const itemTitle = getItemTitle(item);
          const selected = item.value === value;

          return (
            <ItemTouchable
              key={`${index}-${item.value}`}
              activeOpacity={0.7}
              disabled={locked}
              onPress={() => onChange(item.value)}
              accessibilityRole="radio"
              accessibilityLabel={itemTitle}
              accessibilityState={{ checked: selected }}
              style={{ opacity: locked ? 0.5 : 1 }}
            >
              <RadioCircle>
                <RadioInnerCircle selected={selected} />
              </RadioCircle>
              <ItemTitle>{itemTitle}</ItemTitle>
              {item.right ? <ItemRight>{item.right}</ItemRight> : null}
            </ItemTouchable>
          );
        })}
      </ItemList>
    </Section>
  );
};

type Channel = ReturnType<AddonStore['getChannel']>;

interface ToolbarsPanelProps {
  channel: Channel;
  api: API;
  active?: boolean;
}

const ToolbarsPanel = ({ api, channel }: ToolbarsPanelProps) => {
  // The globals are read from the story store on every render, so render again when they change.
  const [, onGlobalsUpdated] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    channel.on(GLOBALS_UPDATED, onGlobalsUpdated);
    return () => {
      channel.off(GLOBALS_UPDATED, onGlobalsUpdated);
    };
  }, [channel]);

  const store = api.store();
  const storyId = store.getSelection()?.storyId;
  const story = storyId ? store.fromId(storyId) : null;

  const globalTypes = story?.globalTypes;
  const toolbars = useMemo(() => getToolbars(globalTypes), [globalTypes]);

  const updateGlobal = useCallback(
    (id: string, value: string | undefined) => {
      channel.emit(UPDATE_GLOBALS, { globals: { [id]: value } });
    },
    [channel]
  );

  if (toolbars.length === 0) {
    return (
      <View style={{ padding: 10 }}>
        <Instructions />
      </View>
    );
  }

  const globals = story?.globals ?? {};
  const storyGlobals = story?.storyGlobals ?? {};

  return (
    <View style={{ paddingHorizontal: 10 }}>
      {toolbars.map((toolbar) => (
        <ToolbarSection
          key={toolbar.id}
          toolbar={toolbar}
          value={globals[toolbar.id]}
          locked={toolbar.id in storyGlobals}
          onChange={(value) => updateGlobal(toolbar.id, value)}
        />
      ))}
    </View>
  );
};

export default ToolbarsPanel;
