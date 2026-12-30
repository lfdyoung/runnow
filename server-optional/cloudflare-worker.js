// ============================================================================
// Run Now — Optional Ultra-Low-Latency WebSocket Relay (Cloudflare Workers Free)
// Supports 2 to 5 players per room (1 Host + up to 4 Clients)
// Hibernation WebSockets API: 0 VND, NO credit card required (100k req/day free)
// Xem hướng dẫn chi tiết trong file HUONG-DAN-DEPLOY.md
// ============================================================================

const MAX_CLIENTS_PER_ROOM = 4; // 1 Host + 4 Clients = 5 players max!

export class GameRoom {
  constructor(state) {
    this.ctx = state;
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Run Now WebSocket Room Ready (up to 5 players)', {
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*' }
      });
    }

    const url = new URL(request.url);
    const role = url.searchParams.get('role') === 'host' ? 'host' : 'client';
    const id = (url.searchParams.get('id') || crypto.randomUUID()).slice(0, 32);

    const existing = this.ctx.getWebSockets();
    let clientCount = 0;
    for (const sock of existing) {
      const att = sock.deserializeAttachment() || {};
      if (att.id === id) {
        try { sock.close(1000, 'reconnected'); } catch (_) {}
        continue;
      }
      if (role === 'host' && att.role === 'host') {
        return new Response(JSON.stringify({ error: 'room_full' }), { status: 409 });
      }
      if (att.role === 'client') clientCount++;
    }

    if (role === 'client' && clientCount >= MAX_CLIENTS_PER_ROOM) {
      return new Response(JSON.stringify({ error: 'room_full' }), { status: 409 });
    }

    const pair = new WebSocketPair();
    const [clientSock, serverSock] = Object.values(pair);

    this.ctx.acceptWebSocket(serverSock, [role, id]);
    serverSock.serializeAttachment({ role, id });

    this._notifyJoin(serverSock, role, id);

    return new Response(null, { status: 101, webSocket: clientSock });
  }

  _notifyJoin(newSock, role, id) {
    const sockets = this.ctx.getWebSockets();
    let hostSock = null, hostAtt = null;
    const clients = [];

    for (const sock of sockets) {
      const att = sock.deserializeAttachment() || {};
      if (att.role === 'host') { hostSock = sock; hostAtt = att; }
      else if (att.role === 'client') clients.push({ sock, att });
    }

    if (!hostSock) return;

    if (role === 'client') {
      // Pair newly joined client with Host, and inform Host of this client
      try { newSock.send(JSON.stringify({ _sys: 'ws_paired', peerId: hostAtt.id })); } catch (_) {}
      try { hostSock.send(JSON.stringify({ _sys: 'ws_peer_join', peerId: id })); } catch (_) {}
    } else if (role === 'host') {
      // Host connected while clients were already waiting
      for (const c of clients) {
        try { c.sock.send(JSON.stringify({ _sys: 'ws_paired', peerId: id })); } catch (_) {}
        try { hostSock.send(JSON.stringify({ _sys: 'ws_peer_join', peerId: c.att.id })); } catch (_) {}
      }
    }
  }

  webSocketMessage(ws, message) {
    if (typeof message !== 'string' || !message) return;
    const senderAtt = ws.deserializeAttachment() || {};
    const sockets = this.ctx.getWebSockets();

    // Fast path: targeted unicast when payload contains "_to"
    if (message.includes('"_to"')) {
      try {
        const parsed = JSON.parse(message);
        if (parsed && parsed._to) {
          for (const other of sockets) {
            if (other === ws) continue;
            const att = other.deserializeAttachment() || {};
            if (att.id === parsed._to) {
              try { other.send(message); } catch (_) {}
              return;
            }
          }
          return;
        }
      } catch (_) {}
    }

    // Clients only forward to Host (star topology saves bandwidth in 5-player rooms!)
    if (senderAtt.role === 'client') {
      for (const other of sockets) {
        if (other === ws) continue;
        const att = other.deserializeAttachment() || {};
        if (att.role === 'host') {
          try { other.send(message); } catch (_) {}
          return;
        }
      }
      return;
    }

    // Host broadcasts to all connected clients
    for (const other of sockets) {
      if (other !== ws) {
        try { other.send(message); } catch (_) {}
      }
    }
  }

  webSocketClose(ws) {
    this._notifyLeave(ws);
  }

  webSocketError(ws) {
    this._notifyLeave(ws);
  }

  _notifyLeave(ws) {
    const att = ws.deserializeAttachment() || {};
    const leaveMsg = JSON.stringify({ _sys: 'leave', from: att.id || 'peer', role: att.role || 'client' });
    const sockets = this.ctx.getWebSockets();
    for (const other of sockets) {
      if (other !== ws) {
        try { other.send(leaveMsg); } catch (_) {}
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response('Run Now Relay OK', {
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*' }
      });
    }
    const match = url.pathname.match(/^\/room\/([A-Z0-9]{4,10})$/i);
    if (!match) {
      return new Response('Not Found', { status: 404 });
    }
    const roomCode = match[1].toUpperCase();
    const id = env.GAME_ROOM.idFromName(roomCode);
    const stub = env.GAME_ROOM.get(id);
    return stub.fetch(request);
  }
};
