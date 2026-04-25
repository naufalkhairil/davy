import { create } from "zustand";
import type { Connection } from "../lib/types";
import * as api from "../lib/api";

interface ConnStore {
  connections: Connection[];
  loading: boolean;
  fetch: () => Promise<void>;
}

export const useConnStore = create<ConnStore>((set) => ({
  connections: [],
  loading: false,
  fetch: async () => {
    set({ loading: true });
    const connections = await api.listConnections();
    set({ connections, loading: false });
  },
}));
