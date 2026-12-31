import { act, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { StorageProvider, type Storage } from '../../react-native-ui-common/src/StorageProvider';
import { useStoreBooleanState } from '../../react-native-ui-common/src/hooks/useStoreState';

describe('useStoreBooleanState', () => {
  it('does not overwrite persisted storage value with defaultValue on mount', async () => {
    const store = new Map<string, string>([['sidebarOpen', 'false']]);
    const storage: Storage = {
      getItem: jest.fn(async (key: string) => store.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
    };

    const Consumer = () => {
      const [val] = useStoreBooleanState('sidebarOpen', true);
      return <Text testID="val">{String(val)}</Text>;
    };

    const { getByTestId } = await render(
      <StorageProvider storage={storage}>
        <Consumer />
      </StorageProvider>
    );

    await waitFor(() => {
      expect(getByTestId('val').props.children).toBe('false');
    });

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(store.get('sidebarOpen')).toBe('false');
  });

  it('keeps defaultValue when storage returns null without writing on mount', async () => {
    const storage: Storage = {
      getItem: jest.fn(async () => null),
      setItem: jest.fn(async () => {}),
    };

    const Consumer = () => {
      const [val] = useStoreBooleanState('missingKey', true);
      return <Text testID="val">{String(val)}</Text>;
    };

    const { getByTestId } = await render(
      <StorageProvider storage={storage}>
        <Consumer />
      </StorageProvider>
    );

    await waitFor(() => {
      expect(storage.getItem).toHaveBeenCalledWith('missingKey');
    });

    expect(getByTestId('val').props.children).toBe('true');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('persists boolean updates via direct value and functional updater', async () => {
    const store = new Map<string, string>();
    const storage: Storage = {
      getItem: jest.fn((key: string) => store.get(key) ?? null),
      setItem: jest.fn((key: string, value: string) => {
        store.set(key, value);
      }),
    };

    let setter: React.Dispatch<React.SetStateAction<boolean>> | undefined;

    const Consumer = () => {
      const [val, setVal] = useStoreBooleanState('panelOpen', false);
      setter = setVal;
      return <Text testID="val">{String(val)}</Text>;
    };

    const { getByTestId } = await render(
      <StorageProvider storage={storage}>
        <Consumer />
      </StorageProvider>
    );

    await waitFor(() => {
      expect(storage.getItem).toHaveBeenCalledWith('panelOpen');
    });
    expect(storage.setItem).not.toHaveBeenCalled();

    await act(async () => {
      setter?.(true);
    });
    expect(getByTestId('val').props.children).toBe('true');
    expect(storage.setItem).toHaveBeenLastCalledWith('panelOpen', 'true');

    await act(async () => {
      setter?.((prev) => !prev);
    });
    expect(getByTestId('val').props.children).toBe('false');
    expect(storage.setItem).toHaveBeenLastCalledWith('panelOpen', 'false');
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });
});
