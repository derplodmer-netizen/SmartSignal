import { io, type Socket } from "socket.io-client";
import { env } from "@/lib/env";
import { getValidAccessToken } from "./tokens";

/**
 * Server-side Binodex WebSocket (Socket.IO) pool, used by the worker.
 * Event names come from the official reference terminal (github.com/binodex/broker-web,
 * src/hooks/use-broker-socket.ts):
 *   emit  "user.auth" { id, token }      → "user.auth.success" | "user.auth.error"
 *   on    "user.demo.close_trade.success" / "user.real.close_trade.success"  { trades: [...] }
 *   on    "user.demo.update_balance" / "user.real.update_balance"
 *   on    "user.disconnect_token_expired"
 * Tokens stay on the server: the browser never connects with a user token.
 */

export function decodeBrokerPayload(payload: unknown): unknown {
  if (payload == null) return null;
  if (typeof payload === "string") {
    try {
      return JSON.parse(payload);
    } catch {
      return payload;
    }
  }
  if (payload instanceof ArrayBuffer) return JSON.parse(new TextDecoder().decode(payload));
  if (ArrayBuffer.isView(payload)) {
    const v = payload as ArrayBufferView;
    return JSON.parse(new TextDecoder().decode(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)));
  }
  if (typeof payload === "object" && "data" in payload && Array.isArray((payload as { data: unknown }).data)) {
    return JSON.parse(new TextDecoder().decode(Uint8Array.from((payload as { data: number[] }).data)));
  }
  return payload;
}

interface Entry {
  socket: Socket;
  binodexUserId: string;
  lastUsed: number;
}

export class BrokerSocketPool {
  private sockets = new Map<string, Entry>();
  constructor(
    private handlers: {
      onTradeClosed: (userId: string) => void;
      onAuthError?: (userId: string, message: string) => void;
      log?: (...a: unknown[]) => void;
    },
    private maxConnections = 200,
  ) {}

  /** Ensure a live, authenticated socket for each listed user; close the rest. */
  async sync(users: Array<{ userId: string; binodexUserId: string }>) {
    const wanted = new Set(users.slice(0, this.maxConnections).map((u) => u.userId));
    for (const [userId, entry] of this.sockets) {
      if (!wanted.has(userId)) {
        entry.socket.removeAllListeners();
        entry.socket.disconnect();
        this.sockets.delete(userId);
      }
    }
    for (const u of users.slice(0, this.maxConnections)) {
      const existing = this.sockets.get(u.userId);
      if (existing) {
        existing.lastUsed = Date.now();
        continue;
      }
      await this.connect(u.userId, u.binodexUserId);
    }
  }

  private async connect(userId: string, binodexUserId: string) {
    const socket = io(env.broker.wsUrl, { transports: ["websocket"], reconnection: true, reconnectionDelay: 3000 });
    const entry: Entry = { socket, binodexUserId, lastUsed: Date.now() };
    this.sockets.set(userId, entry);

    const auth = async () => {
      try {
        const token = await getValidAccessToken(userId);
        socket.emit("user.auth", { id: Number(binodexUserId), token });
      } catch (e) {
        this.handlers.onAuthError?.(userId, e instanceof Error ? e.message : "auth failed");
        socket.disconnect();
        this.sockets.delete(userId);
      }
    };
    socket.on("connect", auth);
    socket.on("user.auth.error", (p: unknown) => {
      const d = decodeBrokerPayload(p) as { message?: string } | null;
      this.handlers.onAuthError?.(userId, d?.message ?? "socket auth error");
    });
    socket.on("user.disconnect_token_expired", () => {
      // Token refresh happens under a DB lock; then re-authenticate on the same socket.
      void auth();
    });
    const closed = () => this.handlers.onTradeClosed(userId);
    socket.on("user.demo.close_trade.success", closed);
    socket.on("user.real.close_trade.success", closed);
    socket.on("connect_error", (err: Error) => this.handlers.log?.(`ws ${userId} connect_error: ${err.message}`));
  }

  size() {
    return this.sockets.size;
  }

  closeAll() {
    for (const entry of this.sockets.values()) {
      entry.socket.removeAllListeners();
      entry.socket.disconnect();
    }
    this.sockets.clear();
  }
}
