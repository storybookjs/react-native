import { addons, types } from 'storybook/manager-api';
import ToolbarsPanel from './ToolbarsPanel';
import { ADDON_ID, PANEL_ID, PARAM_KEY } from './constants';

/** Registers the built-in Toolbars panel, which sets the globals of `globalTypes` with a `toolbar`. */
export function registerToolbarsAddon() {
  addons.register(ADDON_ID, (api) => {
    const channel = addons.getChannel();
    addons.add(PANEL_ID, {
      type: types.PANEL,
      title: 'Toolbars',
      render: ({ active }) => <ToolbarsPanel channel={channel} api={api} active={active} />,
      paramKey: PARAM_KEY,
    });
  });
}
