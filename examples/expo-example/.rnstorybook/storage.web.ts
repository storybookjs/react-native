// Separate file so Metro doesn't bundle expo-sqlite's WASM worker for web.
export const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};
