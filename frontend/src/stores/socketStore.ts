import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import type {
  DMMessageView,
  DMRequestsList,
  DMRequestView,
  PlaygroundMessageView,
} from "@/types/api";

const WS_URL = (import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws").replace(/\/$/, "");

type SocketStatus = "disconnected" | "connecting" | "connected";

interface SocketState {
  socket: WebSocket | null;
  status: SocketStatus;
  lastError: string | null;
  playgroundMessages: PlaygroundMessageView[];
  dmRequests: DMRequestsList;
  dmMessagesByRequest: Record<string, DMMessageView[]>;
  unreadByRequest: Record<string, number>;
  activeDMRequestId: string | null;

  connect: (token: string) => void;
  disconnect: () => void;
  clearError: () => void;

  setPlaygroundMessages: (msgs: PlaygroundMessageView[]) => void;
  prependPlaygroundMessages: (msgs: PlaygroundMessageView[]) => void;
  markPlaygroundDeleted: (id: string) => void;
  sendPlaygroundMessage: (content: string, replyToId?: string | null) => boolean;

  loadDMRequests: () => Promise<void>;
  upsertDMRequest: (req: DMRequestView) => void;
  setDMMessages: (requestId: string, msgs: DMMessageView[]) => void;
  markDMDeleted: (requestId: string, id: string) => void;
  setActiveDMRequest: (requestId: string | null) => void;
  sendDMMessage: (requestId: string, content: string) => boolean;
}

let reconnectTimer: number | null = null;
let reconnectAttempt = 0;
let manualClose = false;

function mergeUniqueById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const seen = new Set(existing.map((m) => m.id));
  const additions = incoming.filter((m) => !seen.has(m.id));
  return [...existing, ...additions];
}

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  status: "disconnected",
  lastError: null,
  playgroundMessages: [],
  dmRequests: { incoming: [], outgoing: [] },
  dmMessagesByRequest: {},
  unreadByRequest: {},
  activeDMRequestId: null,

  connect: (token: string) => {
    if (!token) return;
    const current = get().socket;
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    manualClose = false;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    set({ status: "connecting" });
    const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

    ws.onopen = () => {
      reconnectAttempt = 0;
      set({ socket: ws, status: "connected", lastError: null });
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data as string) as { event: string; data: unknown };
        switch (parsed.event) {
          case "playground:message": {
            const msg = parsed.data as PlaygroundMessageView;
            set((state) => ({
              playgroundMessages: mergeUniqueById(state.playgroundMessages, [msg]),
            }));
            break;
          }
          case "playground:delete": {
            const payload = parsed.data as { id?: string };
            if (payload?.id) get().markPlaygroundDeleted(payload.id);
            break;
          }
          case "dm:message": {
            const msg = parsed.data as DMMessageView;
            const myId = useAuthStore.getState().user?.id;
            set((state) => {
              const existing = state.dmMessagesByRequest[msg.requestId] ?? [];
              const isUnread = state.activeDMRequestId !== msg.requestId && msg.sender.id !== myId;
              return {
                dmMessagesByRequest: {
                  ...state.dmMessagesByRequest,
                  [msg.requestId]: mergeUniqueById(existing, [msg]),
                },
                unreadByRequest: isUnread
                  ? {
                      ...state.unreadByRequest,
                      [msg.requestId]: (state.unreadByRequest[msg.requestId] ?? 0) + 1,
                    }
                  : state.unreadByRequest,
              };
            });
            break;
          }
          case "dm:delete": {
            const payload = parsed.data as { requestId?: string; id?: string };
            if (payload?.requestId && payload?.id) {
              get().markDMDeleted(payload.requestId, payload.id);
            }
            break;
          }
          case "dm:request":
          case "dm:request_updated": {
            get().upsertDMRequest(parsed.data as DMRequestView);
            break;
          }
          case "error": {
            const errData = parsed.data as { message?: string };
            set({ lastError: errData?.message || "WebSocket error" });
            break;
          }
        }
      } catch {
        // Ignore malformed frame.
      }
    };

    ws.onclose = () => {
      set({ socket: null, status: "disconnected" });
      if (!manualClose) {
        const delay = Math.min(1000 * 2 ** reconnectAttempt, 15000);
        reconnectAttempt += 1;
        reconnectTimer = window.setTimeout(() => {
          const latestToken = useAuthStore.getState().token;
          if (latestToken && !manualClose) {
            get().connect(latestToken);
          }
        }, delay);
      }
    };

    ws.onerror = () => {
      ws.close();
    };

    set({ socket: ws });
  },

  disconnect: () => {
    manualClose = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const ws = get().socket;
    if (ws) ws.close();
    set({
      socket: null,
      status: "disconnected",
      playgroundMessages: [],
      dmRequests: { incoming: [], outgoing: [] },
      dmMessagesByRequest: {},
      unreadByRequest: {},
      activeDMRequestId: null,
    });
  },

  clearError: () => set({ lastError: null }),

  setPlaygroundMessages: (msgs) => set({ playgroundMessages: msgs }),

  prependPlaygroundMessages: (older) =>
    set((state) => ({
      playgroundMessages: mergeUniqueById(older, state.playgroundMessages),
    })),

  markPlaygroundDeleted: (id) =>
    set((state) => ({
      playgroundMessages: state.playgroundMessages.map((msg) => {
        const nextReply =
          msg.replyTo && msg.replyTo.id === id
            ? { ...msg.replyTo, isDeleted: true, content: "" }
            : msg.replyTo;

        if (msg.id === id) {
          return { ...msg, isDeleted: true, content: "", replyTo: nextReply };
        }
        return nextReply !== msg.replyTo ? { ...msg, replyTo: nextReply } : msg;
      }),
    })),

  sendPlaygroundMessage: (content, replyToId = null) => {
    const ws = get().socket;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(
      JSON.stringify({
        event: "playground:send",
        data: { content, replyToId },
      })
    );
    return true;
  },

  loadDMRequests: async () => {
    const res = await apiFetch<DMRequestsList>("/dm/requests");
    set({ dmRequests: res });
  },

  upsertDMRequest: (req) => {
    const myId = useAuthStore.getState().user?.id;
    if (!myId) return;
    set((state) => {
      const replaceOrAdd = (list: DMRequestView[]) => {
        const idx = list.findIndex((item) => item.id === req.id);
        if (idx >= 0) {
          const copy = [...list];
          copy[idx] = req;
          return copy;
        }
        return [req, ...list];
      };

      if (req.receiverId === myId) {
        return {
          dmRequests: {
            ...state.dmRequests,
            incoming: replaceOrAdd(state.dmRequests.incoming),
          },
        };
      }
      if (req.senderId === myId) {
        return {
          dmRequests: {
            ...state.dmRequests,
            outgoing: replaceOrAdd(state.dmRequests.outgoing),
          },
        };
      }
      return state;
    });
  },

  setDMMessages: (requestId, msgs) =>
    set((state) => ({
      dmMessagesByRequest: {
        ...state.dmMessagesByRequest,
        [requestId]: msgs,
      },
    })),

  markDMDeleted: (requestId, id) =>
    set((state) => {
      const existing = state.dmMessagesByRequest[requestId];
      if (!existing) return state;
      return {
        dmMessagesByRequest: {
          ...state.dmMessagesByRequest,
          [requestId]: existing.map((msg) =>
            msg.id === id ? { ...msg, isDeleted: true, content: "" } : msg
          ),
        },
      };
    }),

  setActiveDMRequest: (requestId) =>
    set((state) => {
      if (!requestId) return { activeDMRequestId: null };
      const nextUnread = { ...state.unreadByRequest };
      delete nextUnread[requestId];
      return { activeDMRequestId: requestId, unreadByRequest: nextUnread };
    }),

  sendDMMessage: (requestId, content) => {
    const ws = get().socket;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(
      JSON.stringify({
        event: "dm:send",
        data: { requestId, content },
      })
    );
    return true;
  },
}));
