import type { API } from 'storybook/manager-api';
import { Channel } from 'storybook/internal/channels';
import type { Args, StoryContext } from 'storybook/internal/csf';
import type { Renderer } from 'storybook/internal/types';
import React, { ComponentType, ReactElement, useCallback, useState } from 'react';
import NoControlsWarning from './NoControlsWarning';
import PropForm from './PropForm';
import { getControlArgTypes, type ArgTypes } from './controlArgTypes';
import { useArgs } from './hooks';
import { getServiceArgTypes, useServiceDocgen } from './serviceDocgen';

export type { ArgType, ArgTypes } from './controlArgTypes';

export interface Selection {
  storyId: string;
  viewMode: 'story';
}

export declare type SortType = 'alpha' | 'requiredFirst' | 'none';
export declare type ColorValue = string;
export declare type PresetColor =
  | ColorValue
  | {
      color: ColorValue;
      title?: string;
    };
export interface ControlsParameters {
  sort?: SortType;
  expanded?: boolean;
  presetColors?: PresetColor[];
  hideNoControlsWarning?: boolean;
}
export interface ReactNativeFramework extends Renderer {
  component: ComponentType<any>;
  storyResult: ReactElement<unknown>;
}

type ApiStore = {
  fromId: (id: any) => Omit<StoryContext<ReactNativeFramework, Args>, 'viewMode'>;
  getSelection: () => Selection;
  _channel: Channel;
};

const ControlsPanel = ({ api }: { api: API }) => {
  const store: ApiStore = api.store();

  const storyId = store.getSelection()?.storyId;

  // Pristine is per story: an edit on one story shouldn't stop the next story's controls resyncing.
  const [pristine, setPristine] = useState({ storyId, value: true });
  const isPristine = pristine.storyId !== storyId || pristine.value;
  const setIsPristine = useCallback((value: boolean) => setPristine({ storyId, value }), [storyId]);

  const [argsFromHook, updateArgs, resetArgs] = useArgs(storyId, store);

  // With `features.docgenServer`, the component's props come from the channel server's docgen.
  const docgen = useServiceDocgen(storyId, store._channel);

  const { argsObject, parameters } = React.useMemo(() => {
    const { argTypes, parameters: storyParameters, initialArgs } = store.fromId(storyId);

    const rows: ArgTypes = docgen.enabled
      ? getServiceArgTypes({
          payload: docgen.payload,
          story: { id: storyId, argTypes, parameters: storyParameters, initialArgs },
        })
      : argTypes;

    return {
      parameters: storyParameters,
      argsObject: getControlArgTypes(rows, argsFromHook),
    };
  }, [store, storyId, argsFromHook, docgen.enabled, docgen.payload]);

  // Match the web Controls panel: an arg only counts once its control is enabled (not `control:
  // false`, `control.disable` or `table.disable`) and its `if` condition passes, so a story whose
  // controls are all hidden shows the warning instead of an empty table.
  const hasControls = Object.keys(argsObject).length > 0;

  const isArgsStory = parameters.__isArgsStory;

  const showWarning = !(hasControls && isArgsStory);

  const updateArgsOnFieldChange = useCallback(
    (args: Args) => {
      updateArgs(args);

      setIsPristine(false);
    },
    [updateArgs, setIsPristine]
  );

  const handleReset = useCallback(() => {
    resetArgs();

    setIsPristine(true);
  }, [resetArgs, setIsPristine]);

  if (showWarning) {
    // Don't flash the warning while the component's docgen may still bring controls.
    if (docgen.loading) {
      return null;
    }

    return <NoControlsWarning />;
  }

  return (
    <PropForm
      // A fresh form per story, so field state from the previous story isn't carried over.
      key={storyId}
      args={argsObject}
      isPristine={isPristine}
      onFieldChange={updateArgsOnFieldChange}
      onReset={handleReset}
    />
  );
};

export default ControlsPanel;
