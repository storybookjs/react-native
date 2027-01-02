import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';
import { useStorage } from '../StorageProvider';

export const useStoreBooleanState = (
  key: string,
  defaultValue: boolean
): [boolean, Dispatch<SetStateAction<boolean>>] => {
  const storage = useStorage();

  const [val, setVal] = useState<boolean>(defaultValue);

  useEffect(() => {
    Promise.resolve(storage.getItem(key)).then((newVal) => {
      if (newVal === null || newVal === undefined) {
        setVal(defaultValue);
      } else {
        setVal(newVal === 'true');
      }
    });
  }, [key, storage, defaultValue]);

  const setAndStore = useCallback(
    (value: SetStateAction<boolean>) => {
      setVal((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        storage.setItem(key, next.toString());
        return next;
      });
    },
    [key, storage]
  );

  return [val, setAndStore];
};

export const useStoreNumberState = (
  key: string,
  defaultValue: number
): [number, (value: number | ((prev: number) => number)) => void] => {
  const storage = useStorage();

  const [val, setVal] = useState<number>(defaultValue);

  useEffect(() => {
    Promise.resolve(storage.getItem(key)).then((newVal) => {
      if (newVal === null || newVal === undefined) {
        setVal(defaultValue);
      } else {
        const parsed = parseFloat(newVal);
        setVal(isNaN(parsed) ? defaultValue : parsed);
      }
    });
  }, [key, storage, defaultValue]);

  const setAndStore = useCallback(
    (value: number | ((prev: number) => number)) => {
      setVal((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        storage.setItem(key, next.toString());
        return next;
      });
    },
    [key, storage]
  );

  return [val, setAndStore];
};
