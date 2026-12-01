// Geführte Einführung beim ersten Spielen + sichtbare Ziele (offene Erfolge) im HUD.
import { ACHIEVEMENTS } from './ui.js';

const STEPS = {
  survival: [
    { id: 'move', text: 'Schau dich mit der <b>Maus</b> um und lauf mit <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>. Springen: <kbd>Leertaste</kbd>.' },
    { id: 'mined', text: 'Baue einen Block ab: Ziel anvisieren und die <b>linke Maustaste gedrückt halten</b>.' },
    { id: 'placed', text: 'Setze einen Block: wähle <b>Holzbretter</b> mit <kbd>5</kbd> und klicke mit der <b>rechten Maustaste</b>.' },
    { id: 'coin', text: 'Sammle eine <b>Münze</b>. Sie schweben und glitzern golden – lauf einfach hindurch.' },
    { id: 'inventory', text: 'Öffne mit <kbd>E</kbd> dein <b>Inventar</b>. Dort ist auch der <b>Shop</b> für deine Münzen.' },
    { id: 'shelter', text: 'Wenn es Nacht wird, kommen <b>Zombies, Skelette und Cryers</b>. Bau dir ein Haus aus Blöcken oder kämpfe mit Schwert (<kbd>1</kbd>), Dreizack (<kbd>2</kbd>) und Pistole (<kbd>3</kbd>).', auto: 14 },
    { id: 'done', text: '<b>Geschafft!</b> Ab jetzt gibt es kein festes Ziel – erkunde, baue, sammle. Ideen findest du rechts unter <b>Ziele</b>.', auto: 9 },
  ],
  creative: [
    { id: 'move', text: 'Schau dich mit der <b>Maus</b> um und lauf mit <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>.' },
    { id: 'fly', text: 'Im Kreativmodus kannst du <b>fliegen</b>: drück <kbd>F</kbd>. Hoch mit <kbd>Leertaste</kbd>, runter mit <kbd>Shift</kbd>.' },
    { id: 'placed', text: 'Setze Blöcke mit der <b>rechten Maustaste</b>. Abbauen geht mit <b>Linksklick</b> – sofort.' },
    { id: 'inventory', text: 'Mit <kbd>E</kbd> öffnest du <b>alle Blöcke</b>. Klick einen an und leg ihn in deine Schnellleiste.' },
    { id: 'done', text: '<b>Los geht\'s!</b> Bau, was du willst – eine Burg, ein Dorf, ein Kristallschloss. Gegner können dir hier nichts anhaben.', auto: 9 },
  ],
};

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('tutorial');
    this.goalsEl = document.getElementById('goals');
    this.moved = 0; this.t = 0; this.lastPos = null; this.goalsT = 0;
    this.done = new Set();
  }
  get prog() {
    const p = this.game.profile;
    p.tut = p.tut || { survival: 0, creative: 0 };
    return p.tut;
  }
  steps() { return STEPS[this.game.mode] || STEPS.survival; }
  current() { const s = this.steps(); const i = this.prog[this.game.mode] || 0; return i < s.length ? s[i] : null; }
  reset() { this.game.profile.tut = { survival: 0, creative: 0 }; this.game.saveProfile(); this.start(); }

  start() { this.moved = 0; this.t = 0; this.lastPos = null; this.render(); this.renderGoals(); }

  render() {
    const s = this.current();
    const show = s && this.game.state !== 'menu';
    this.el.classList.toggle('hidden', !show);
    if (!show) return;
    const all = this.steps();
    const i = all.indexOf(s);
    this.el.innerHTML = `<div class="tut-head">Einführung · ${Math.min(i + 1, all.length)}/${all.length}<button data-tut="skip" title="Einführung überspringen">Überspringen ✕</button></div><div class="tut-text">${s.text}</div>`;
    this.el.querySelector('[data-tut="skip"]').onclick = () => { this.prog[this.game.mode] = all.length; this.game.saveProfile(); this.render(); };
    this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash');
  }

  advance() {
    this.prog[this.game.mode] = (this.prog[this.game.mode] || 0) + 1;
    this.t = 0;
    this.game.sfx.coin();
    this.game.saveProfile();
    this.render();
  }

  event(id) {
    this.done.add(id);
    const s = this.current();
    if (s && s.id === id) this.advance();
    if (id === 'coin' || id === 'kill' || id === 'placed' || id === 'mined' || id === 'ach') this.goalsT = 0;
  }

  update(dt) {
    const s = this.current();
    if (s) {
      if (s.id === 'move') {
        const p = this.game.player.pos;
        if (this.lastPos) this.moved += Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z);
        this.lastPos = { x: p.x, z: p.z };
        if (this.moved > 6) this.advance();
      } else if (this.done.has(s.id)) {
        this.t += dt;
        if (this.t > 1.5) this.advance();
      } else if (s.auto) {
        this.t += dt;
        if (this.t > s.auto) this.advance();
      }
    }
    this.goalsT -= dt;
    if (this.goalsT <= 0) { this.goalsT = 1; this.renderGoals(); }
  }

  // Offene Erfolge mit Fortschritt als "Ziele" anzeigen
  renderGoals() {
    const g = this.game, p = g.profile, st = p.stats;
    if (g.state === 'menu') { this.goalsEl.classList.add('hidden'); return; }
    const visited = Object.keys(p.visited || {}).length;
    const progress = {
      reich: [p.totalCoins || 0, 100], zombiejaeger: [st.zombies, 10], knochenbrecher: [st.skeletons, 5],
      baumeister: [st.placed, 100], bergmann: [st.mined, 100], weltenbummler: [visited, 4], kristalljaeger: [st.cryers, 1],
    };
    let order = ACHIEVEMENTS.filter((a) => !p.ach[a.id] && a.id !== 'blockmaster');
    if (g.mode === 'creative') order = order.filter((a) => ['baumeister', 'weltenbummler', 'freunde', 'bergmann'].includes(a.id));
    order.sort((a, b) => {
      const pa = progress[a.id] ? progress[a.id][0] / progress[a.id][1] : 0, pb = progress[b.id] ? progress[b.id][0] / progress[b.id][1] : 0;
      return pb - pa;
    });
    const open = order.slice(0, 3);
    const done = ACHIEVEMENTS.filter((a) => p.ach[a.id]).length;
    if (!open.length) { this.goalsEl.classList.add('hidden'); return; }
    this.goalsEl.classList.remove('hidden');
    this.goalsEl.innerHTML = `<div class="goals-head">🎯 Ziele <span>${done}/${ACHIEVEMENTS.length} 🏆</span></div>` + open.map((a) => {
      const pr = progress[a.id];
      const bar = pr ? `<div class="gbar"><i style="width:${Math.min(100, (pr[0] / pr[1]) * 100)}%"></i></div><small>${Math.min(pr[0], pr[1])} / ${pr[1]}</small>` : '';
      return `<div class="goal"><span class="gi">${a.ico}</span><div><b>${a.name}</b><div class="gd">${a.desc}</div>${bar}</div></div>`;
    }).join('');
  }
}
