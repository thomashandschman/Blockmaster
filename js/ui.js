import { B, BLOCKS, ITEMS, itemIcon, itemName, maxStack, CREATIVE_LIST } from './blocks.js';
import { WORLD_TYPES } from './world.js';
import { MAX_HP, MAX_AIR } from './player.js';
import { sfx } from './audio.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// Pixel-Herzen
function heartURL(kind) {
  const rows = ['.##...##.', '#rr#.#rr#', '#rwrrrrr#', '#rrrrrrr#', '.#rrrrr#.', '..#rrr#..', '...#r#...', '....#....'];
  const c = document.createElement('canvas'); c.width = 9; c.height = 8;
  const ctx = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    let col = ch === '#' ? '#1a0a0a' : ch === 'w' ? '#ffd0d0' : '#e8242c';
    if (ch !== '#') {
      if (kind === 'empty' || (kind === 'half' && x > 4)) col = ch === 'w' ? '#5a4a4a' : '#3a2a2a';
    }
    ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
  }));
  return c.toDataURL();
}
const HEART = { full: heartURL('full'), half: heartURL('half'), empty: heartURL('empty') };

export const ACHIEVEMENTS = [
  { id: 'erste_muenze', ico: '🪙', name: 'Erste Münze', desc: 'Sammle deine erste Münze.' },
  { id: 'kristallmuenze', ico: '💎', name: 'Kristallglanz', desc: 'Finde eine Kristallmünze.' },
  { id: 'reich', ico: '💰', name: 'Reich!', desc: 'Sammle insgesamt 100 Münzen.' },
  { id: 'zombiejaeger', ico: '🧟', name: 'Zombiejäger', desc: 'Besiege 10 Zombies.' },
  { id: 'knochenbrecher', ico: '💀', name: 'Knochenbrecher', desc: 'Besiege 5 Skelette.' },
  { id: 'kristalljaeger', ico: '🕷', name: 'Kristalljäger', desc: 'Besiege einen Cryer.' },
  { id: 'feuerfalle', ico: '🔥', name: 'Feuerfalle', desc: 'Ein Skelett läuft in Metallschrott.' },
  { id: 'baumeister', ico: '🏠', name: 'Baumeister', desc: 'Setze 100 Blöcke.' },
  { id: 'bergmann', ico: '⛏', name: 'Bergmann', desc: 'Baue 100 Blöcke ab.' },
  { id: 'taucher', ico: '🤿', name: 'Taucher', desc: 'Bleib 20 Sekunden am Stück unter Wasser.' },
  { id: 'nachtwache', ico: '🌙', name: 'Nachtwache', desc: 'Überlebe eine ganze Nacht im Überlebensmodus.' },
  { id: 'schatz', ico: '🧰', name: 'Schatzsucher', desc: 'Öffne eine Schatztruhe.' },
  { id: 'weltenbummler', ico: '🌍', name: 'Weltenbummler', desc: 'Besuche alle vier Welten.' },
  { id: 'freunde', ico: '🤝', name: 'Zusammen stark', desc: 'Spiele mit einem Freund.' },
  { id: 'blockmaster', ico: '👑', name: 'BLOCKMASTER', desc: 'Schalte alle anderen Erfolge frei.' },
];

export const SHOP = [
  { id: 'potion', n: 1, cost: 5, desc: '+10 Leben (Rechtsklick)' },
  { id: 'ammo', n: 20, cost: 3, desc: '20 Schuss für die Pistole' },
  { id: 'crystal_sword', n: 1, cost: 40, desc: 'Schaden 11 statt 6' },
  { id: 'trident', n: 1, cost: 15, desc: 'Werfen & zurückholen' },
  { id: 'pistol', n: 1, cost: 20, desc: 'Fernkampf' },
  { id: 'pickaxe', n: 1, cost: 6, desc: 'Baut Stein schneller ab' },
  { id: B.METAL, n: 4, cost: 3, desc: 'Skelett-Falle: fängt Feuer!' },
  { id: B.TORCH, n: 8, cost: 2, desc: 'Licht für Höhlen' },
  { id: B.LAMP, n: 4, cost: 4, desc: 'Leuchtender Block' },
  { id: B.CRYSTAL, n: 4, cost: 10, desc: 'Leuchtender Kristall' },
  { id: B.GLASS, n: 16, cost: 2, desc: 'Für Fenster' },
  { id: B.STONE_BRICKS, n: 32, cost: 4, desc: 'Für Burgen' },
];

const WORLD_DESC = {
  ice: 'Eis, Schnee, gefrorene Seen und hohe Berge.',
  cave: 'Riesige Höhlen, Lava und leuchtende Kristalle.',
  forest: 'Dichte Wälder, Flüsse und Dörfer.',
  meadow: 'Weite Blumenwiesen und Seen zum Tauchen.',
};

export class UI {
  constructor(game) {
    this.game = game;
    this.back = 'menu';
    this.cursor = null;
    this.invTab = 'inv';
    this.lastHp = -1; this.lastAir = -1; this.lastCoins = -1;
    this.toastEls = [];
    this.nameT = 0;
    this.selectedMode = 'survival';
    this.bind();
  }

  bind() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      e.preventDefault();
      this.game.audioInit();
      if (el.tagName === 'BUTTON') sfx.click();
      this.act(el.dataset.act, el);
    });
    $$('.mode-toggle button').forEach((b) => b.addEventListener('click', () => {
      this.selectedMode = b.dataset.mode;
      $$('.mode-toggle button').forEach((x) => x.classList.toggle('active', x === b));
    }));
    $$('.tabs button').forEach((b) => b.addEventListener('click', () => { this.invTab = b.dataset.tab; this.renderInventory(); }));
    document.addEventListener('mousemove', (e) => {
      const cs = $('#cursorStack');
      cs.style.left = e.clientX + 'px'; cs.style.top = e.clientY + 'px';
    });
  }

  act(a, el) {
    const g = this.game;
    switch (a) {
      case 'play': g.continueGame(); break;
      case 'worlds': this.renderWorlds(); this.show('worlds', 'menu'); break;
      case 'multiplayer': this.renderMultiplayer(); this.show('multiplayer', g.state === 'menu' ? 'menu' : 'pause'); break;
      case 'settings': this.renderSettings(); this.show('settings', g.state === 'menu' ? 'menu' : 'pause'); break;
      case 'achievements': this.renderAchievements(); this.show('achievements', g.state === 'menu' ? 'menu' : 'pause'); break;
      case 'help': this.show('help', g.state === 'menu' ? 'menu' : g.state === 'playing' ? null : 'pause'); break;
      case 'back':
        if (this.back) this.show(this.back); else { this.hideScreens(); g.resume(); }
        if (this.back === 'menu') this.refreshMenu();
        break;
      case 'resume': g.resume(); break;
      case 'inventory': this.openInventory('inv'); break;
      case 'closeInv': g.resume(); break;
      case 'quit': g.quitToMenu(); break;
      case 'respawn': g.respawn(); break;
      case 'startWorld': g.startWorld(el.dataset.world, this.selectedMode, false); break;
      case 'resetWorld':
        if (confirm('Diese Welt wirklich neu erschaffen? Alle Bauwerke in dieser Welt gehen verloren.')) g.startWorld(el.dataset.world, this.selectedMode, true);
        break;
      case 'goOnline': g.net.start(); break;
      case 'joinFriend': g.net.join($('#friendId').value || el.dataset.id); break;
      case 'gift': { const n = parseInt($('#giftAmount').value, 10) || 0; if (n > 0 && g.net.gift(n)) this.renderMultiplayer(); break; }
      case 'copyId': navigator.clipboard && navigator.clipboard.writeText(g.profile.id).then(() => this.toast('ID kopiert!')).catch(() => {}); break;
      case 'removeFriend': g.profile.friends = (g.profile.friends || []).filter((f) => f.id !== el.dataset.id); g.saveProfile(); this.renderMultiplayer(); break;
      case 'buy': g.buy(SHOP[+el.dataset.i]); this.renderInventory(); break;
      case 'leaveMp': g.net.leaveAll(); this.renderMultiplayer(); break;
    }
  }

  show(name, back) {
    $$('#screens .screen').forEach((s) => s.classList.toggle('show', s.id === name));
    if (back !== undefined) this.back = back;
    if (name === 'menu') this.refreshMenu();
  }
  hideScreens() { $$('#screens .screen').forEach((s) => s.classList.remove('show')); }
  isScreenOpen() { return $$('#screens .screen.show').length > 0; }
  setHud(on) { $('#hud').classList.toggle('hidden', !on); }
  setHint(on) { $('#hint').classList.toggle('hidden', !on); }
  setLoading(text) { $('#loadingText').textContent = text; this.show('loading'); }

  refreshMenu() {
    $('#menuId').textContent = this.game.profile.id;
    $('#menuCoins').innerHTML = '🪙 ' + this.game.profile.coins + ' Münzen';
  }

  // ---------- HUD ----------
  updateHUD(dt) {
    const g = this.game, p = g.player;
    const hp = Math.max(0, Math.ceil(p.hp));
    if (hp !== this.lastHp) {
      const el = $('#hearts');
      if (hp < this.lastHp) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      this.lastHp = hp;
      let h = '';
      for (let i = 0; i < MAX_HP / 2; i++) {
        const v = hp - i * 2;
        h += `<div class="h" style="background-image:url(${v >= 2 ? HEART.full : v === 1 ? HEART.half : HEART.empty})"></div>`;
      }
      el.innerHTML = h;
      $('#hpNum').textContent = hp;
      $('#hearts').style.opacity = g.mode === 'creative' ? 0.45 : 1;
    }
    const air = p.headInWater || p.air < MAX_AIR ? p.air : -1;
    if (air !== this.lastAir) {
      this.lastAir = air;
      let s = '';
      if (air >= 0) for (let i = 0; i < MAX_AIR; i++) s += `<div class="b ${i < air ? '' : 'pop'}"></div>`;
      $('#bubbles').innerHTML = s;
    }
    if (g.profile.coins !== this.lastCoins) {
      const el = $('#coinBox');
      if (this.lastCoins >= 0) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      this.lastCoins = g.profile.coins;
      $('#coinNum').textContent = g.profile.coins;
    }
    $('#waterOverlay').style.opacity = p.headInWater ? 1 : 0;
    this.nameT -= dt;
    if (this.nameT <= 0) $('#itemName').classList.remove('show');
  }
  hurtFlash() {
    const o = $('#hurtOverlay');
    o.style.transition = 'none'; o.style.opacity = 0.8;
    requestAnimationFrame(() => { o.style.transition = 'opacity 0.5s'; o.style.opacity = 0; });
  }
  setClock(text) { $('#clock').textContent = text; }
  setWorldLabel(text) { $('#worldLabel').textContent = text; }
  setNetLabel(text) { const el = $('#netLabel'); el.classList.toggle('hidden', !text); el.textContent = text || ''; }
  setMineProgress(p) {
    const r = $('#mineRing');
    r.style.opacity = p > 0 ? 1 : 0;
    r.querySelector('circle').style.strokeDashoffset = 94.2 * (1 - p);
  }

  slotHTML(s, key) {
    if (!s) return `<div class="slot">${key ? `<span class="k">${key}</span>` : ''}</div>`;
    return `<div class="slot" title="${itemName(s.id)}">${key ? `<span class="k">${key}</span>` : ''}<img src="${itemIcon(s.id)}" alt="">${s.n > 1 ? `<span class="n">${s.n}</span>` : ''}</div>`;
  }
  renderHotbar() {
    const g = this.game;
    let h = '';
    for (let i = 0; i < 9; i++) h += this.slotHTML(g.inv[i], i + 1).replace('class="slot"', `class="slot ${i === g.sel ? 'sel' : ''}"`);
    $('#hotbar').innerHTML = h;
  }
  showItemName() {
    const s = this.game.inv[this.game.sel];
    const el = $('#itemName');
    let t = s ? itemName(s.id) : '';
    if (s && s.id === 'pistol') t += ' · ' + this.game.countItem('ammo') + ' Schuss';
    el.textContent = t;
    el.classList.toggle('show', !!t);
    this.nameT = 2;
  }

  toast(msg, cls = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + cls; el.textContent = msg;
    $('#toasts').appendChild(el);
    this.toastEls.push(el);
    while (this.toastEls.length > 4) this.toastEls.shift().remove();
    setTimeout(() => { el.remove(); this.toastEls = this.toastEls.filter((x) => x !== el); }, cls === 'ach' ? 4500 : 3200);
  }
  chat(msg) {
    const el = document.createElement('div'); el.textContent = msg;
    const log = $('#chatLog'); log.appendChild(el);
    while (log.children.length > 6) log.firstChild.remove();
    setTimeout(() => el.remove(), 15000);
  }

  // ---------- Inventar ----------
  openInventory(tab) {
    const g = this.game;
    this.invTab = tab || (g.mode === 'creative' ? 'creative' : 'inv');
    this.renderInventory();
    this.show('inventory', null);
    g.setState('inventory');
  }
  closeInventory() {
    if (this.cursor) { this.game.giveItem(this.cursor.id, this.cursor.n, false); this.cursor = null; }
    this.renderCursor();
  }
  renderCursor() {
    const cs = $('#cursorStack');
    cs.innerHTML = this.cursor ? `<img src="${itemIcon(this.cursor.id)}">${this.cursor.n > 1 ? `<span class="n">${this.cursor.n}</span>` : ''}` : '';
  }
  renderInventory() {
    const g = this.game;
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.invTab));
    $$('.tabs button')[1].classList.toggle('hidden', g.mode !== 'creative');
    if (this.invTab === 'creative' && g.mode !== 'creative') this.invTab = 'inv';
    const body = $('#invBody');
    const invGrid = (from, to, keys) => {
      let h = '';
      for (let i = from; i < to; i++) h += this.slotHTML(g.inv[i], keys ? i + 1 : null).replace('class="slot"', `class="slot" data-slot="${i}"`);
      return h;
    };
    let html = '';
    if (this.invTab === 'shop') {
      html += `<div class="inv-label">Du hast <b>🪙 ${g.profile.coins}</b> Münzen. Münzen findest du überall in den Welten und bei besiegten Gegnern.</div><div class="shop-grid">`;
      SHOP.forEach((it, i) => {
        html += `<div class="shop-item"><img src="${itemIcon(it.id)}"><div class="info"><b>${it.n > 1 ? it.n + '× ' : ''}${itemName(it.id)}</b><small>${it.desc}</small></div><button data-act="buy" data-i="${i}" ${g.profile.coins < it.cost ? 'disabled' : ''}>🪙 ${it.cost}</button></div>`;
      });
      html += '</div>';
    } else {
      if (this.invTab === 'creative') {
        html += '<div class="inv-label">Klicke auf einen Gegenstand, um ihn zu nehmen</div><div class="creative-grid">';
        CREATIVE_LIST.forEach((id) => { html += this.slotHTML({ id, n: 1 }).replace('class="slot"', `class="slot" data-cid="${typeof id === 'number' ? 'b' + id : id}"`); });
        html += '</div>';
      } else {
        html += '<div class="inv-label">Rucksack</div><div class="inv-grid">' + invGrid(9, 36) + '</div>';
      }
      html += '<div class="inv-label">Schnellleiste</div><div class="inv-grid">' + invGrid(0, 9, true) + '</div>';
    }
    body.innerHTML = html;
    body.querySelectorAll('[data-slot]').forEach((el) => {
      el.addEventListener('mousedown', (e) => { e.preventDefault(); this.clickSlot(+el.dataset.slot, e.button === 2); });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    body.querySelectorAll('[data-cid]').forEach((el) => {
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const c = el.dataset.cid; const id = c[0] === 'b' && !isNaN(+c.slice(1)) ? +c.slice(1) : c;
        if (this.cursor && this.cursor.id === id) this.cursor = null;
        else this.cursor = { id, n: e.button === 2 ? 1 : maxStack(id) };
        this.renderCursor();
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }
  clickSlot(i, right) {
    const g = this.game, inv = g.inv;
    const s = inv[i], c = this.cursor;
    if (!c) {
      if (!s) return;
      if (right && s.n > 1) { const h = Math.ceil(s.n / 2); this.cursor = { id: s.id, n: h }; s.n -= h; }
      else { this.cursor = s; inv[i] = null; }
    } else if (!s) {
      if (right) { inv[i] = { id: c.id, n: 1 }; c.n--; if (!c.n) this.cursor = null; }
      else { inv[i] = c; this.cursor = null; }
    } else if (s.id === c.id) {
      const room = maxStack(s.id) - s.n;
      const mv = right ? Math.min(1, room) : Math.min(room, c.n);
      s.n += mv; c.n -= mv; if (!c.n) this.cursor = null;
    } else { inv[i] = c; this.cursor = s; }
    this.renderCursor(); this.renderInventory(); this.renderHotbar();
  }

  // ---------- Welten ----------
  renderWorlds() {
    const g = this.game;
    let h = '';
    for (const [k, w] of Object.entries(WORLD_TYPES)) {
      const saved = g.hasSave(k);
      h += `<div class="world-card"><div class="pic ${k}">${w.icon}</div><h3>${w.name}</h3><p>${WORLD_DESC[k]}</p>
        <div class="acts"><button class="play" data-act="startWorld" data-world="${k}">${saved ? '▶ Weiter' : '✦ Neu'}</button>${saved ? `<button class="reset" data-act="resetWorld" data-world="${k}" title="Neue Welt erschaffen">↻</button>` : ''}</div></div>`;
    }
    $('#worldGrid').innerHTML = h;
    $$('.mode-toggle button').forEach((x) => x.classList.toggle('active', x.dataset.mode === this.selectedMode));
  }

  // ---------- Einstellungen ----------
  renderSettings() {
    const g = this.game, s = g.settings;
    const row = (label, inner, out = '') => `<div class="set-row"><label>${label}</label>${inner}<output>${out}</output></div>`;
    $('#settingsBody').innerHTML =
      row('Spielername', `<input type="text" id="setName" maxlength="16" value="${(g.profile.name || '').replace(/"/g, '')}">`) +
      row('Sichtweite', `<input type="range" id="setRd" min="3" max="10" value="${s.renderDist}">`, s.renderDist) +
      row('Mausempfindlichkeit', `<input type="range" id="setSens" min="1" max="20" value="${s.sens}">`, s.sens) +
      row('Sichtfeld (FOV)', `<input type="range" id="setFov" min="60" max="100" value="${s.fov}">`, s.fov) +
      row('Lautstärke', `<input type="range" id="setVol" min="0" max="100" value="${s.volume}">`, s.volume) +
      row('Musik', `<input type="range" id="setMusic" min="0" max="100" value="${s.music}">`, s.music) +
      row('Schwierigkeit', `<select id="setDiff">${['leicht', 'normal', 'schwer'].map((d) => `<option ${d === s.difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select>`) +
      row('Tageslänge', `<select id="setDay">${[[6, '6 Min.'], [10, '10 Min.'], [20, '20 Min.']].map(([v, t]) => `<option value="${v}" ${v === s.dayMinutes ? 'selected' : ''}>${t}</option>`).join('')}</select>`) +
      row('Einführung', `<button class="sbtn" id="setTut">↻ Einführung neu starten</button>`);
    const bindRange = (id, key, apply) => {
      const el = $(id);
      el.addEventListener('input', () => { s[key] = +el.value; el.parentElement.querySelector('output').textContent = el.value; apply && apply(); g.saveProfile(); });
    };
    bindRange('#setRd', 'renderDist', () => g.applySettings());
    bindRange('#setSens', 'sens');
    bindRange('#setFov', 'fov', () => g.applySettings());
    bindRange('#setVol', 'volume', () => g.applySettings());
    bindRange('#setMusic', 'music', () => g.applySettings());
    $('#setDiff').addEventListener('change', (e) => { s.difficulty = e.target.value; g.saveProfile(); });
    $('#setDay').addEventListener('change', (e) => { s.dayMinutes = +e.target.value; g.saveProfile(); });
    $('#setTut').addEventListener('click', () => { g.tutorial.reset(); this.toast('Die Einführung startet beim nächsten Spielen neu.'); });
    $('#setName').addEventListener('input', (e) => { g.profile.name = e.target.value.trim() || 'Spieler'; g.saveProfile(); });
  }

  renderAchievements() {
    const a = this.game.profile.ach;
    const n = ACHIEVEMENTS.filter((x) => a[x.id]).length;
    $('#achBody').innerHTML = `<div class="muted" style="grid-column:1/-1;text-align:center">${n} von ${ACHIEVEMENTS.length} freigeschaltet</div>` +
      ACHIEVEMENTS.map((x) => `<div class="ach ${a[x.id] ? 'done' : ''}"><span class="ico">${x.ico}</span><div><b>${x.name}</b><small>${x.desc}</small></div></div>`).join('');
  }

  renderMultiplayer() {
    const g = this.game, net = g.net;
    const online = net.status === 'online';
    const friends = (g.profile.friends || []).map((f) => `<div class="friend"><span>👤 ${f.name || 'Freund'} <span class="muted">${f.id}</span></span><span><button class="sbtn primary" data-act="joinFriend" data-id="${f.id}">Beitreten</button> <button class="sbtn danger" data-act="removeFriend" data-id="${f.id}">✕</button></span></div>`).join('') || '<div class="muted">Noch keine Freunde gespeichert. Wer einmal mit dir gespielt hat, erscheint hier.</div>';
    $('#mpBody').innerHTML = `
      <div class="mp-grid">
        <div class="mp-card">
          <h3>Deine Spieler-ID</h3>
          <div class="id-badge">${g.profile.id}</div>
          <button class="sbtn" data-act="copyId">📋 ID kopieren</button>
          <div><span class="status-dot ${online ? 'on' : ''}"></span>Status: <b>${net.available ? net.status : 'nicht verfügbar'}</b></div>
          ${online ? '' : '<button class="mbtn green" data-act="goOnline">🌐 Online gehen</button>'}
          <div class="muted">Teile deine ID mit einem Freund. Starte dann eine Welt – dein Freund kann mit deiner ID beitreten. Nur so könnt ihr gemeinsam spielen!</div>
          ${net.connected ? `<div><b>Verbunden mit ${net.conns.length} Spieler(n)</b></div>
          <div style="display:flex;gap:6px"><input class="mp-input" id="giftAmount" type="number" min="1" value="5" style="width:90px"><button class="sbtn primary" data-act="gift">🎁 Münzen schenken</button></div>
          <button class="sbtn danger" data-act="leaveMp">Verbindung trennen</button>` : ''}
        </div>
        <div class="mp-card">
          <h3>Freund beitreten</h3>
          <input class="mp-input" id="friendId" placeholder="z. B. 7346-9281" maxlength="9">
          <button class="mbtn blue" data-act="joinFriend">➜ Beitreten</button>
          <h3>Deine Freunde</h3>
          ${friends}
        </div>
      </div>
      <p class="muted">Die Verbindung läuft direkt zwischen euren Geräten (WebRTC). Für den Verbindungsaufbau wird der öffentliche PeerJS-Server genutzt; übertragen werden nur Spielername, Position und Bauänderungen.</p>`;
  }
}
