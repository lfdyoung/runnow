(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  const BROKERS = [
    { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt', prefix: '' },
    { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt', prefix: 'H' }
  ];

  const TOPIC_ROOT = 'runnow-vn-v4';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  function randomId(len = 8) {
    return Math.random().toString(36).slice(2, 2 + len);
  }

  function randomRoomDigits() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  function getConfiguredWsUrl() {
    try {
      if (global.location && global.location.search) {
        const qp = new URLSearchParams(global.location.search).get('ws');
        if (qp && /^wss?:\/\//i.test(qp)) return qp.replace(/\/+$/, '');
      }
    } catch (_) {}
    const cfg = global.RunNowConfig && global.RunNowConfig.wsUrl;
    return (cfg && /^wss?:\/\//i.test(cfg)) ? cfg.replace(/\/+$/, '') : '';
  }

  class HybridOnlineNet {
    constructor() {
      this.myId = 'u_' + randomId(8);
      this.role = null;       // 'host' | 'client'
      this.roomCode = '';
      this.brokerIdx = 0;
      this.maxClients = 4;    // Supports up to 5 players per room (1 Host + 4 Clients)!

      this.mode = 'none';     // 'ws' (dedicated Cloudflare/Node WS) | 'mqtt' (public WSS)
      this.ws = null;
      this.client = null;     // mqtt.js client
      this.peerId = null;     // First peer (for 2P compatibility) or Host ID (when client)
      this.peers = new Set(); // All connected client IDs (Host side)
      this.peerLastRx = new Map();

      this.connected = false; // Logical room connection (>=1 peer connected)
      this.p2pReady = false;  // Verified 1v1 P2P upgrade (auto-disabled when >1 client)
      this.pc = null;
      this.dc = null;
      this._pendingIce = [];
      this._remoteDescSet = false;

      this.pingMs = 0;
      this.lastRxTime = 0;
      this.lastP2pRxTime = 0;
      this._joinRetryTimer = null;
      this._pingTimer = null;
      this._watchdogTimer = null;

      this.onStatus = () => {};
      this.onMessage = () => {};
      this.onConnected = () => {};
      this.onDisconnected = () => {};
      this.onPeerJoined = () => {};
      this.onPeerLeft = () => {};

      global.addEventListener('beforeunload', () => {
        if (this.connected || this.roomCode) {
          this._sendSys({ _sys: 'leave', from: this.myId, role: this.role });
        }
      });
    }

    hasMqtt() {
      return !!getConfiguredWsUrl() || (typeof global.mqtt !== 'undefined' && typeof global.mqtt.connect === 'function');
    }

    get isFastServer() {
      return this.mode === 'ws';
    }

    get peerCount() {
      return this.role === 'host' ? this.peers.size : (this.connected ? 1 : 0);
    }

    getPeerList() {
      return Array.from(this.peers);
    }

    get transportLabel() {
      if (this.mode === 'ws') return '🚀 Server Riêng VN/SG';
      return (this.p2pReady && this.peers.size <= 1) ? '⚡ P2P Trực Tiếp' : '🌐 Relay Công Cộng';
    }

    getShareUrl(code) {
      if (global.location && /^https?:/.test(global.location.protocol)) {
        const u = new URL(global.location.href);
        u.searchParams.set('room', code);
        return u.toString();
      }
      return '';
    }

    emitStatus(state, text, extra = {}) {
      this.onStatus(Object.assign({
        state,
        text,
        code: this.roomCode,
        ping: this.pingMs,
        p2p: (this.p2pReady && this.peers.size <= 1) || this.mode === 'ws',
        peerCount: this.peerCount,
        shareUrl: this.roomCode ? this.getShareUrl(this.roomCode) : ''
      }, extra));
    }

    // ==================== DEDICATED FAST WEBSOCKET (CLOUDFLARE FREE VN/SG ~20ms!) ====================
    _connectDedicatedWs(code, role) {
      const base = getConfiguredWsUrl();
      const wsUrl = `${base}/room/${code}?role=${role}&id=${encodeURIComponent(this.myId)}`;

      return new Promise((resolve, reject) => {
        let opened = false;
        const ws = new global.WebSocket(wsUrl);
        this.ws = ws;
        this.mode = 'ws';

        const timeout = setTimeout(() => {
          if (!opened) {
            try { ws.close(); } catch (_) {}
            reject(new Error('Không kết nối được Server Riêng (timeout).'));
          }
        }, 6000);

        ws.onopen = () => {
          opened = true;
          clearTimeout(timeout);
          resolve(ws);
        };

        ws.onmessage = (ev) => {
          let msg;
          try { msg = JSON.parse(ev.data); } catch (_) { return; }
          if (!msg || typeof msg !== 'object') return;
          const now = performance.now();
          this.lastRxTime = now;
          if (msg._from) this.peerLastRx.set(msg._from, now);

          if (msg._sys) {
            if ((msg._sys === 'ws_paired' || msg._sys === 'ws_peer_join')) {
              const pid = msg.peerId || 'peer';
              if (this.role === 'host') {
                this._addHostPeer(pid);
              } else if (!this.connected) {
                this.peerId = pid;
                this._markConnected();
                if (this._onJoinResolved) { this._onJoinResolved(); this._onJoinResolved = null; }
              }
            } else if (msg._sys === 'leave') {
              this._handleRemoteLeave(msg.from, msg.role);
            }
            return;
          }
          if (msg._to && msg._to !== this.myId) return;
          this._handleAppMsg(msg, false);
        };

        ws.onerror = () => {
          if (!opened) {
            clearTimeout(timeout);
            reject(new Error('Không kết nối được Server Riêng WebSocket!'));
          }
        };

        ws.onclose = () => {
          if (!opened) {
            clearTimeout(timeout);
            reject(new Error('Phòng đã đầy (tối đa 5 người) hoặc không tồn tại!'));
          } else if (this.connected) {
            this._handlePeerLost('Mất kết nối tới phòng!');
          }
        };
      });
    }

    // ==================== PUBLIC MQTT WSS FALLBACK + VERIFIED P2P ====================
    _topicOut() {
      return `${TOPIC_ROOT}/${this.roomCode}/${this.role === 'host' ? 'h2c' : 'c2h'}`;
    }

    _topicIn() {
      return `${TOPIC_ROOT}/${this.roomCode}/${this.role === 'host' ? 'c2h' : 'h2c'}`;
    }

    _connectBroker(brokerIdx) {
      return new Promise((resolve, reject) => {
        const b = BROKERS[brokerIdx];
        let done = false;
        const client = global.mqtt.connect(b.url, {
          clientId: 'rn_' + this.myId + '_' + randomId(4),
          clean: true,
          keepalive: 25,
          connectTimeout: 5000,
          reconnectPeriod: 1800
        });

        const timer = setTimeout(() => {
          if (!done) {
            done = true;
            try { client.end(true); } catch (_) {}
            reject(new Error(`Timeout kết nối ${b.name}`));
          }
        }, 5500);

        client.on('connect', () => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(client);
          } else if (this.roomCode) {
            client.subscribe(this._topicIn(), { qos: 0 }, () => {});
          }
        });

        client.on('error', (err) => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            try { client.end(true); } catch (_) {}
            reject(err || new Error(`Lỗi kết nối ${b.name}`));
          }
        });
      });
    }

    async _connectWithFailover(forcedIdx = null) {
      if (typeof global.mqtt === 'undefined' || typeof global.mqtt.connect !== 'function') {
        throw new Error('Không tải được thư viện kết nối mạng (bạn đang offline?).');
      }
      if (forcedIdx !== null) {
        const c = await this._connectBroker(forcedIdx);
        this.brokerIdx = forcedIdx;
        return c;
      }
      for (let i = 0; i < BROKERS.length; i++) {
        try {
          const c = await this._connectBroker(i);
          this.brokerIdx = i;
          return c;
        } catch (_) {}
      }
      throw new Error('Không thể kết nối máy chủ trung gian miễn phí. Kiểm tra lại Internet nhé!');
    }

    // ==================== HOST ROOM ====================
    async hostRoom() {
      this.disconnect(true);
      this.role = 'host';
      this.emitStatus('connecting', 'Đang mở phòng online...');

      try {
        const wsBase = getConfiguredWsUrl();
        let usedWs = false;
        if (wsBase) {
          try {
            this.roomCode = randomRoomDigits();
            await this._connectDedicatedWs(this.roomCode, 'host');
            usedWs = true;
          } catch (_) {
            if (this.ws) { try { this.ws.close(); } catch (_) {} this.ws = null; }
            this.emitStatus('connecting', 'Server riêng đang kích hoạt SSL, chuyển tạm sang kênh dự phòng...');
          }
        }
        if (!usedWs) {
          this.mode = 'mqtt';
          const client = await this._connectWithFailover(null);
          this.client = client;
          const prefix = BROKERS[this.brokerIdx].prefix || (wsBase ? 'M' : '');
          this.roomCode = prefix + randomRoomDigits();
          await new Promise((resolve, reject) => {
            client.subscribe(this._topicIn(), { qos: 0 }, (err) => err ? reject(err) : resolve());
          });
          this._attachMqttHandlers(client);
        }

        const shareUrl = this.getShareUrl(this.roomCode);
        this.emitStatus('waiting', shareUrl
          ? `Phòng ${this.roomCode} đã mở (tối đa 5 người • ${this.mode === 'ws' ? '🚀 Server VN/SG' : '🌐 Miễn phí'})! Gửi Link Mời cho bạn!`
          : `Phòng ${this.roomCode} đã mở! Gửi mã ${this.roomCode} cho bạn bè (tối đa 5 người).`, { shareUrl });
        return { code: this.roomCode, shareUrl };
      } catch (err) {
        this.emitStatus('error', err.message || 'Không tạo được phòng online.');
        this.disconnect(true);
        throw err;
      }
    }

    // ==================== JOIN ROOM ====================
    async joinRoom(rawCode) {
      this.disconnect(true);
      const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code || code.length < 4) {
        this.emitStatus('error', 'Mã phòng gồm 4 ký tự (VD: 4829). Kiểm tra lại nhé!');
        return Promise.reject(new Error('Invalid room code'));
      }

      this.role = 'client';
      this.roomCode = code;
      this.emitStatus('connecting', `Đang vào phòng ${code}...`);

      try {
        const wsBase = getConfiguredWsUrl();
        if (wsBase && !code.startsWith('H') && !code.startsWith('M')) {
          try {
            await this._connectDedicatedWs(code, 'client');
            if (this.connected) return { code };
            return await new Promise((resolve, reject) => {
              const waitT = setTimeout(() => {
                if (!this.connected) {
                  this.emitStatus('error', `Không thấy Chủ phòng "${code}" đang mở! Bảo bạn bấm Tạo Phòng trước nhé.`);
                  this.disconnect(true);
                  reject(new Error('Room not found'));
                }
              }, 9000);
              this._onJoinResolved = () => { clearTimeout(waitT); resolve({ code }); };
            });
          } catch (wsErr) {
            if (wsErr && wsErr.message === 'Room not found') throw wsErr;
            if (this.ws) { try { this.ws.close(); } catch (_) {} this.ws = null; }
          }
        }

        this.mode = 'mqtt';
        const forcedBroker = code.startsWith('H') ? 1 : 0;
        const client = await this._connectWithFailover(forcedBroker);
        this.client = client;

        await new Promise((resolve, reject) => {
          client.subscribe(this._topicIn(), { qos: 0 }, (err) => err ? reject(err) : resolve());
        });

        this._attachMqttHandlers(client);

        return await new Promise((resolve, reject) => {
          let attempts = 0;
          const sendJoin = () => {
            if (this.connected) {
              clearInterval(this._joinRetryTimer);
              this._joinRetryTimer = null;
              return;
            }
            attempts++;
            if (attempts > 12) {
              clearInterval(this._joinRetryTimer);
              this._joinRetryTimer = null;
              this.emitStatus('error', `Không thấy Chủ phòng "${code}" đang mở! Hãy bảo bạn bấm "Tạo Phòng" trước nhé.`);
              this.disconnect(true);
              reject(new Error('Room not found'));
              return;
            }
            this._sendSys({ _sys: 'join', from: this.myId });
          };

          this._onJoinResolved = () => {
            clearInterval(this._joinRetryTimer);
            this._joinRetryTimer = null;
            resolve({ code });
          };
          this._onJoinRejected = (reason) => {
            clearInterval(this._joinRetryTimer);
            this._joinRetryTimer = null;
            this.emitStatus('error', reason);
            this.disconnect(true);
            reject(new Error(reason));
          };

          sendJoin();
          this._joinRetryTimer = setInterval(sendJoin, 750);
        });
      } catch (err) {
        if (!this.connected) {
          this.emitStatus('error', err.message || 'Không thể kết nối phòng.');
        }
        throw err;
      }
    }

    _attachMqttHandlers(client) {
      client.on('message', (_topic, payload) => {
        let msg;
        try { msg = JSON.parse(payload.toString()); } catch (_) { return; }
        if (!msg || typeof msg !== 'object') return;
        const now = performance.now();
        this.lastRxTime = now;
        if (msg._from) this.peerLastRx.set(msg._from, now);
        if (msg._sys) {
          this._handleSystemMsg(msg);
          return;
        }
        if (msg._to && msg._to !== this.myId) return;
        this._handleAppMsg(msg, false);
      });
    }

    _addHostPeer(pid) {
      const isNew = !this.peers.has(pid);
      this.peers.add(pid);
      this.peerLastRx.set(pid, performance.now());
      if (!this.peerId) this.peerId = pid;
      // Disable 1v1 WebRTC shortcut once >1 client joins so broadcasts reach everyone cleanly
      if (this.peers.size > 1 && this.p2pReady) {
        this._closeP2P();
      }
      if (!this.connected) {
        this._markConnected();
      } else {
        this.emitStatus('connected', `Phòng ${this.roomCode} (${this.peers.size + 1}/5 người • ${this.transportLabel})`);
      }
      if (isNew) this.onPeerJoined(pid);
    }

    _handleRemoteLeave(fromId, fromRole) {
      if (this.role === 'host') {
        if (!this.peers.has(fromId)) return;
        this.peers.delete(fromId);
        this.peerLastRx.delete(fromId);
        if (this.peerId === fromId) {
          this.peerId = this.peers.size ? this.peers.values().next().value : null;
        }
        this.onPeerLeft(fromId);
        if (this.peers.size === 0) {
          this._handlePeerLost('Bạn chơi đã rời phòng!');
        } else {
          this.emitStatus('connected', `Phòng ${this.roomCode} (${this.peers.size + 1}/5 người • ${this.transportLabel})`);
        }
      } else if (this.connected && (fromId === this.peerId || fromRole === 'host')) {
        this._handlePeerLost('Chủ phòng đã rời phòng!');
      }
    }

    _handleSystemMsg(msg) {
      switch (msg._sys) {
        case 'join':
          if (this.role !== 'host') return;
          if (!this.peers.has(msg.from) && this.peers.size >= this.maxClients) {
            this._sendSys({ _sys: 'full', to: msg.from });
            return;
          }
          this._sendSys({ _sys: 'welcome', to: msg.from, from: this.myId });
          this._addHostPeer(msg.from);
          break;

        case 'full':
          if (this.role === 'client' && msg.to === this.myId && this._onJoinRejected) {
            this._onJoinRejected('Phòng này đã đủ 5 người chơi!');
          }
          break;

        case 'welcome':
          if (this.role === 'client' && msg.to === this.myId && !this.connected) {
            this.peerId = msg.from;
            this._markConnected();
            this._sendSys({ _sys: 'rtc_ready', from: this.myId });
            if (this._onJoinResolved) { this._onJoinResolved(); this._onJoinResolved = null; }
          }
          break;

        case 'rtc_ready':
          if (this.role === 'host' && this.connected && this.peers.size === 1 && msg.from === this.peerId) {
            this._startP2PHost();
          }
          break;

        case 'leave':
          this._handleRemoteLeave(msg.from, msg.role);
          break;

        case 'rtc_offer':
          if (this.role === 'client' && this.connected && (!msg.to || msg.to === this.myId)) {
            this._handleP2POffer(msg.sdp);
          }
          break;
        case 'rtc_answer':
          if (this.role === 'host' && this.pc) this._handleP2PAnswer(msg.sdp);
          break;
        case 'rtc_ice':
          if (msg.cand && (!msg.to || msg.to === this.myId)) this._handleP2PIce(msg.cand);
          break;
      }
    }

    _markConnected() {
      this.connected = true;
      this.lastRxTime = performance.now();
      const countText = this.role === 'host' ? ` (${this.peers.size + 1}/5 người)` : '';
      this.emitStatus('connected', `Đã vào phòng ${this.roomCode}${countText}! (${this.transportLabel})`);
      this._startHeartbeats();
      this.onConnected(this.role);
    }

    _handlePeerLost(reason) {
      const was = this.connected;
      this.connected = false;
      this.p2pReady = false;
      this.peerId = null;
      this.peers.clear();
      this.peerLastRx.clear();
      this._stopHeartbeats();
      this._closeP2P();
      if (was) {
        this.emitStatus('error', reason);
        this.onDisconnected();
      }
    }

    // ==================== VERIFIED BACKGROUND WEBRTC P2P UPGRADE (1v1 FAST PATH) ====================
    async _startP2PHost() {
      if (typeof RTCPeerConnection === 'undefined') return;
      try {
        this._closeP2P();
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        this.pc = pc;
        this._remoteDescSet = false;
        this._pendingIce = [];

        this._watchPcState(pc);
        const dc = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 });
        this._bindFastChannel(dc);

        pc.onicecandidate = (ev) => {
          if (ev.candidate) this._sendSys({ _sys: 'rtc_ice', to: this.peerId, cand: ev.candidate });
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        this._sendSys({ _sys: 'rtc_offer', to: this.peerId, sdp: pc.localDescription });
      } catch (_) {}
    }

    async _handleP2POffer(sdp) {
      if (typeof RTCPeerConnection === 'undefined') return;
      try {
        this._closeP2P();
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        this.pc = pc;
        this._remoteDescSet = false;
        this._pendingIce = [];

        this._watchPcState(pc);
        pc.ondatachannel = (ev) => this._bindFastChannel(ev.channel);
        pc.onicecandidate = (ev) => {
          if (ev.candidate) this._sendSys({ _sys: 'rtc_ice', cand: ev.candidate });
        };

        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        this._remoteDescSet = true;
        this._flushPendingIce();

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this._sendSys({ _sys: 'rtc_answer', sdp: pc.localDescription });
      } catch (_) {}
    }

    async _handleP2PAnswer(sdp) {
      if (!this.pc) return;
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        this._remoteDescSet = true;
        this._flushPendingIce();
      } catch (_) {}
    }

    _handleP2PIce(cand) {
      if (!this.pc || !this._remoteDescSet) {
        this._pendingIce.push(cand);
        return;
      }
      this.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    }

    _flushPendingIce() {
      if (!this.pc || !this._pendingIce.length) return;
      const list = this._pendingIce;
      this._pendingIce = [];
      for (const cand of list) {
        this.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
    }

    _watchPcState(pc) {
      pc.oniceconnectionstatechange = () => {
        const st = pc.iceConnectionState;
        if (st === 'disconnected' || st === 'failed' || st === 'closed') {
          if (this.p2pReady) {
            this.p2pReady = false;
            this.emitStatus('connected', `Phòng ${this.roomCode} • ${this.transportLabel}`);
          }
        }
      };
    }

    _bindFastChannel(dc) {
      this.dc = dc;
      dc.onopen = () => {
        try { dc.send(JSON.stringify({ t: '__p2p_probe', ts: performance.now() })); } catch (_) {}
      };
      dc.onmessage = (ev) => {
        const now = performance.now();
        this.lastRxTime = now;
        this.lastP2pRxTime = now;
        try {
          const m = JSON.parse(ev.data);
          if (this.role === 'host' && this.peerId && !m._from) m._from = this.peerId;
          this._handleAppMsg(m, true);
        } catch (_) {}
      };
      dc.onclose = () => { this.p2pReady = false; };
      dc.onerror = () => { this.p2pReady = false; };
    }

    _closeP2P() {
      this.p2pReady = false;
      this._pendingIce = [];
      this._remoteDescSet = false;
      if (this.dc) { try { this.dc.close(); } catch (_) {} this.dc = null; }
      if (this.pc) { try { this.pc.close(); } catch (_) {} this.pc = null; }
    }

    // ==================== UNIFIED SEND, PING & WATCHDOG ====================
    _sendSys(obj) {
      const str = JSON.stringify(obj);
      if (this.mode === 'ws' && this.ws && this.ws.readyState === 1) {
        try { this.ws.send(str); return true; } catch (_) { return false; }
      }
      if (this.client && this.client.connected) {
        try { this.client.publish(this._topicOut(), str, { qos: 0 }); return true; } catch (_) { return false; }
      }
      return false;
    }

    _handleAppMsg(msg, viaP2P) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === '__p2p_probe' && viaP2P) {
        if (!this.p2pReady && this.peers.size <= 1) {
          this.p2pReady = true;
          this.emitStatus('connected', `Phòng ${this.roomCode} • ${this.transportLabel}`);
        }
        try { this.dc && this.dc.send(JSON.stringify({ t: '__p2p_ok', ts: msg.ts })); } catch (_) {}
        return;
      }
      if (msg.t === '__p2p_ok' && viaP2P) {
        if (this.peers.size <= 1) this.p2pReady = true;
        this.pingMs = Math.max(1, Math.round((performance.now() - msg.ts) / 2));
        this.emitStatus('connected', `Phòng ${this.roomCode} • ${this.transportLabel} (${this.pingMs}ms)`);
        return;
      }
      if (msg.t === '__ping') {
        if (this.role === 'host') {
          this.send({ t: '__pong', ts: msg.ts }, msg._from);
        } else {
          this.send({ t: '__pong', ts: msg.ts });
        }
        return;
      }
      if (msg.t === '__pong') {
        this.pingMs = Math.max(1, Math.round((performance.now() - msg.ts) / 2));
        const warn = (this.mode === 'mqtt' && !this.p2pReady && this.pingMs > 180)
          ? ' — Ping cao do Relay công cộng nước ngoài!' : '';
        const cnt = this.role === 'host' ? ` (${this.peers.size + 1}/5)` : '';
        this.emitStatus('connected', `Phòng ${this.roomCode}${cnt} • ${this.transportLabel} (${this.pingMs}ms)${warn}`);
        return;
      }
      this.onMessage(msg);
    }

    _startHeartbeats() {
      this._stopHeartbeats();
      this.send({ t: '__ping', ts: performance.now() });
      this._pingTimer = setInterval(() => {
        if (this.connected) this.send({ t: '__ping', ts: performance.now() });
      }, 2200);
      this._watchdogTimer = setInterval(() => {
        const now = performance.now();
        if (this.p2pReady && now - this.lastP2pRxTime > 3800) {
          this.p2pReady = false;
          this.emitStatus('connected', `Phòng ${this.roomCode} • ${this.transportLabel}`);
        }
        if (this.role === 'host') {
          for (const pid of Array.from(this.peers)) {
            const last = this.peerLastRx.get(pid) || now;
            if (now - last > 14000) {
              this._handleRemoteLeave(pid, 'client');
            }
          }
        } else if (this.connected && now - this.lastRxTime > 13000) {
          this._handlePeerLost('Mất kết nối tới Chủ phòng!');
        }
      }, 2500);
    }

    _stopHeartbeats() {
      if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
      if (this._watchdogTimer) { clearInterval(this._watchdogTimer); this._watchdogTimer = null; }
    }

    send(obj, targetPeerId) {
      if (!this.connected) return false;
      const payload = Object.assign({}, obj);
      if (this.role === 'client') payload._from = this.myId;
      if (targetPeerId) payload._to = targetPeerId;
      const str = JSON.stringify(payload);

      if (this.mode === 'ws') {
        if (this.ws && this.ws.readyState === 1) {
          try { this.ws.send(str); return true; } catch (_) {}
        }
        return false;
      }

      const canUseP2p = this.p2pReady && this.peers.size <= 1 && this.dc && this.dc.readyState === 1;
      const isFast = obj.t === 'snap' || obj.t === 'cpos' || obj.t === 'rsnap' || obj.t === 'rcpos' || obj.t === 'tagClaim' || obj.t === '__ping' || obj.t === '__pong';
      if (isFast && canUseP2p) {
        try { this.dc.send(str); return true; } catch (_) { this.p2pReady = false; }
      }

      if (this.client && this.client.connected) {
        try { this.client.publish(this._topicOut(), str, { qos: 0 }); return true; } catch (_) {}
      }
      return false;
    }

    disconnect(silent = false) {
      if (this._joinRetryTimer) { clearInterval(this._joinRetryTimer); this._joinRetryTimer = null; }
      this._onJoinResolved = null;
      this._onJoinRejected = null;
      this._stopHeartbeats();

      if (this.connected || this.roomCode) {
        this._sendSys({ _sys: 'leave', from: this.myId, role: this.role });
      }
      this._closeP2P();
      if (this.ws) { try { this.ws.close(); } catch (_) {} this.ws = null; }
      if (this.client) { try { this.client.end(true); } catch (_) {} this.client = null; }

      this.connected = false;
      this.role = null;
      this.mode = 'none';
      this.peerId = null;
      this.peers.clear();
      this.peerLastRx.clear();
      this.roomCode = '';
      this.pingMs = 0;
      if (!silent) this.emitStatus('idle', 'Bấm "Tạo Phòng & Lấy Link Mời" hoặc nhập mã 4 số của bạn bè!');
    }
  }

  RN.Net = new HybridOnlineNet();
})(window);
