// Mehrspieler über WebRTC (PeerJS). Die Spieler-ID wird geteilt, der Freund verbindet sich direkt.
import * as THREE from 'three';

const PREFIX = 'blockmaster-v1-';

function nameSprite(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 8, 256, 48);
  ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 16), 128, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(2, 0.5, 1); s.position.y = 2.35;
  return s;
}

function avatar(name, color) {
  const g = new THREE.Group();
  const M = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); g.add(m); return m; };
  box(0.25, 0.75, 0.25, 0x2c3e6a, -0.13, 0.375, 0); box(0.25, 0.75, 0.25, 0x2c3e6a, 0.13, 0.375, 0);
  box(0.55, 0.7, 0.3, color, 0, 1.1, 0);
  box(0.2, 0.7, 0.2, color, -0.38, 1.1, 0); box(0.2, 0.7, 0.2, color, 0.38, 1.1, 0);
  box(0.48, 0.48, 0.48, 0xd8a77c, 0, 1.7, 0);
  box(0.5, 0.14, 0.5, 0x4a3020, 0, 1.92, 0);
  box(0.08, 0.08, 0.02, 0x222222, -0.1, 1.72, -0.245); box(0.08, 0.08, 0.02, 0x222222, 0.1, 1.72, -0.245);
  g.add(nameSprite(name));
  return g;
}

export class Net {
  constructor(game) {
    this.game = game; this.peer = null; this.conns = []; this.remote = new Map();
    this.status = 'offline'; this.sendT = 0; this.hostConn = null; this.onStatus = null;
  }
  get available() { return typeof window.Peer === 'function'; }
  get connected() { return this.conns.length > 0; }
  setStatus(s) { this.status = s; if (this.onStatus) this.onStatus(s); }

  start() {
    if (this.peer || !this.available) { if (!this.available) this.setStatus('Mehrspieler nicht verfügbar (keine Verbindung)'); return; }
    const id = PREFIX + this.game.profile.id.replace(/\D/g, '');
    this.setStatus('verbinde…');
    this.peer = new window.Peer(id, { debug: 0 });
    this.peer.on('open', () => this.setStatus('online'));
    this.peer.on('connection', (conn) => this.setup(conn, true));
    this.peer.on('disconnected', () => { this.setStatus('getrennt – verbinde neu…'); try { this.peer.reconnect(); } catch (e) {} });
    this.peer.on('error', (e) => {
      const msg = e.type === 'peer-unavailable' ? 'Diese Spieler-ID ist gerade nicht online.' :
        e.type === 'unavailable-id' ? 'Deine ID ist schon in einem anderen Fenster online.' :
        e.type === 'network' || e.type === 'server-error' ? 'Keine Verbindung zum Mehrspieler-Server.' : 'Fehler: ' + e.type;
      this.game.ui.toast('🌐 ' + msg);
      if (e.type !== 'peer-unavailable') this.setStatus('Fehler');
    });
  }

  join(friendId) {
    const clean = String(friendId).replace(/\D/g, '');
    if (clean.length !== 8) { this.game.ui.toast('Bitte eine 8-stellige Spieler-ID eingeben.'); return; }
    if (clean === this.game.profile.id.replace(/\D/g, '')) { this.game.ui.toast('Das ist deine eigene ID 🙂'); return; }
    this.start();
    const go = () => {
      const conn = this.peer.connect(PREFIX + clean, { reliable: true });
      this.setup(conn, false);
      this.game.ui.toast('🌐 Verbinde mit ' + clean.slice(0, 4) + '-' + clean.slice(4) + ' …');
    };
    if (this.peer.open) go(); else this.peer.once('open', go);
  }

  setup(conn, incoming) {
    conn.on('open', () => {
      this.conns.push(conn);
      conn.peerName = 'Spieler';
      if (incoming) {
        if (this.game.state === 'menu' || !this.game.world || this.game.world.remote) { conn.send({ t: 'busy' }); setTimeout(() => conn.close(), 500); return; }
        conn.send({ t: 'welcome', world: this.game.worldType, seed: this.game.world.seed, mode: this.game.mode, edits: this.game.world.exportEdits(), time: this.game.time, name: this.game.profile.name, id: this.game.profile.id });
      } else {
        this.hostConn = conn;
        conn.send({ t: 'hello', name: this.game.profile.name, id: this.game.profile.id });
      }
      this.game.achieve('freunde');
    });
    conn.on('data', (d) => this.handle(conn, d));
    conn.on('close', () => this.drop(conn));
    conn.on('error', () => this.drop(conn));
  }

  drop(conn) {
    const i = this.conns.indexOf(conn);
    if (i < 0) return;
    this.conns.splice(i, 1);
    const r = this.remote.get(conn.peer);
    if (r) { this.game.scene.remove(r.mesh); this.remote.delete(conn.peer); }
    this.game.ui.toast('🌐 ' + (conn.peerName || 'Ein Spieler') + ' hat das Spiel verlassen.');
    if (conn === this.hostConn) { this.hostConn = null; }
  }

  handle(conn, d) {
    if (!d || typeof d !== 'object') return;
    const game = this.game;
    switch (d.t) {
      case 'busy': game.ui.toast('🌐 Dein Freund ist gerade nicht in einer Welt. Er muss zuerst eine Welt starten.'); conn.close(); break;
      case 'welcome':
        conn.peerName = String(d.name || 'Freund').slice(0, 16);
        game.joinRemoteWorld(d);
        game.ui.toast('🌐 Du spielst jetzt in der Welt von ' + conn.peerName + '!');
        this.addFriend(d.id, conn.peerName);
        break;
      case 'hello':
        conn.peerName = String(d.name || 'Freund').slice(0, 16);
        game.ui.toast('🌐 ' + conn.peerName + ' ist deiner Welt beigetreten!');
        this.addFriend(d.id, conn.peerName);
        break;
      case 'pos': {
        let r = this.remote.get(conn.peer);
        if (!r) {
          const mesh = avatar(conn.peerName || 'Freund', [0x2e9bd6, 0xd6522e, 0x8a4ad6, 0x3ab05a][this.remote.size % 4]);
          game.scene.add(mesh);
          r = { mesh, target: new THREE.Vector3(), yaw: 0 };
          this.remote.set(conn.peer, r);
          mesh.position.set(d.x, d.y, d.z);
        }
        r.target.set(d.x, d.y, d.z); r.yaw = d.yaw;
        if (this.isHost) this.relay(conn, d);
        break;
      }
      case 'block':
        if (game.world) game.world.setBlock(d.x | 0, d.y | 0, d.z | 0, d.id | 0, true);
        if (this.isHost) this.relay(conn, d);
        break;
      case 'gift': {
        const n = Math.max(0, Math.min(1000, d.amount | 0));
        if (n > 0) { game.addCoins(n, false); game.ui.toast('🎁 ' + (conn.peerName || 'Ein Freund') + ' hat dir ' + n + ' Münzen geschenkt!'); game.sfx.coin(); }
        break;
      }
      case 'chat':
        game.ui.chat((conn.peerName || 'Freund') + ': ' + String(d.text || '').slice(0, 120));
        if (this.isHost) this.relay(conn, d);
        break;
    }
  }
  get isHost() { return !this.hostConn; }
  relay(from, d) { for (const c of this.conns) if (c !== from) c.send(d); }
  broadcast(d) { for (const c of this.conns) { try { c.send(d); } catch (e) {} } }
  sendBlock(x, y, z, id) { this.broadcast({ t: 'block', x, y, z, id }); }
  sendChat(text) { this.broadcast({ t: 'chat', text }); }
  gift(amount) {
    if (!this.connected) { this.game.ui.toast('Du bist mit keinem Freund verbunden.'); return false; }
    if (this.game.profile.coins < amount) { this.game.ui.toast('Nicht genug Münzen.'); return false; }
    this.game.addCoins(-amount, false);
    this.broadcast({ t: 'gift', amount });
    this.game.ui.toast('🎁 Du hast ' + amount + ' Münzen verschenkt.');
    return true;
  }
  addFriend(id, name) {
    if (!id) return;
    const p = this.game.profile;
    p.friends = p.friends || [];
    const ex = p.friends.find((f) => f.id === id);
    if (ex) ex.name = name; else p.friends.push({ id, name });
    this.game.saveProfile();
  }
  leaveAll() { for (const c of [...this.conns]) c.close(); this.conns = []; for (const r of this.remote.values()) this.game.scene.remove(r.mesh); this.remote.clear(); this.hostConn = null; }

  update(dt) {
    for (const r of this.remote.values()) {
      r.mesh.position.lerp(r.target, Math.min(1, dt * 10));
      r.mesh.rotation.y = r.yaw;
    }
    if (!this.connected || !this.game.player) return;
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = 0.1;
      const p = this.game.player;
      this.broadcast({ t: 'pos', x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(2) });
    }
  }
}
