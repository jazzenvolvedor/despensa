import { del, get, set } from 'idb-keyval'
import type { StateStorage } from 'zustand/middleware'

/** Adapter de storage para o middleware `persist` do Zustand, apoiado em IndexedDB via idb-keyval. */
export const idbStorage: StateStorage = {
  getItem: async (name) => (await get(name)) ?? null,
  setItem: async (name, value) => {
    await set(name, value)
  },
  removeItem: async (name) => {
    await del(name)
  },
}
