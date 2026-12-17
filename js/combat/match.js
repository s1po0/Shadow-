/* Match orchestration: rounds (best of 3), 60s timer, hit resolution with
   hit-stop / shake / combo / parry, projectiles, KO slow-mo, camera, rendering. */

import { Camera } from '../engine/camera.js';
import { sfx, vibrate } from '../engine/audio.js';
import { t } from '../engine/i18n.js';

/** Announce a translated string through the match hooks. */
const roundN = (n) => t('fight.roundN').replace('{n}', String(n));
import { ParticlePool } from '../world/particles.js';
import { Background } from '../world/backgrounds.js';
import { getArena, drawGround, drawTorches, drawFighterShadow } from '../world/arenas.js';
import { ProjectilePool, castSpell, SPELLS } from '../combat/magic.js';
import { makeSweep, firstHit, capsuleHitsBox, ringHitsBox } from '../combat/hitboxes.js';
import { drawFighter } from '../animation/renderer.js';
import { Brain } from '../ai/brain.js';
import { makeBossBrain } from '../ai/bosses.js';
import { ENEMIES } from '../data/enemies.js';

export class Match {
  constructor({ canvas, hooks = {}, mode = 'campaign', difficulty = 'normal',
    tutorial = false, endless = false }) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.mode = mode;
    this.difficulty = difficulty;
    this.tutorial = tutorial;
    this.endless = endless;
    this.camera = new Camera();
    this.particles = new ParticlePool(420);
    this.projectiles = new ProjectilePool(48);
    this.fighters = [];
    this.brains = [];
    this.state = 'intro';   // intro | fight | roundEnd | matchEnd | paused
    this.stateT = 0;
    this.round = 1;
    this.wins = [0, 0];
    this.timer = 60;
    this.dummyMode = 'ai';
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowT = 0;
    this.arena = getArena('prologue');
    this.bg = new Background('prologue');
    this.time = 0;
    this.paused = false;
    this.stats = { damage: [0, 0], maxCombo: [0, 0], parries: 0, blocks: 0, hits: [0, 0], magicKill: false };
    this.winner = -1;
    this.roundHistory = [];
    this._tutorialStep = 0;
    this._tutorialT = 0;
    this._quality = 'high';
    this._projectileSeq = 0;
  }

  setup({ fighters, arenaId, aiProfiles }) {
    this.fighters = fighters;
    this.arena = getArena(arenaId || 'prologue');
    this.bg = new Background(this.arena.id);
    this.camera.setBounds({
      minX: -this.arena.width / 2 + 420, maxX: this.arena.width / 2 - 420,
      minY: -120, maxY: 60,
    });
    this.camera.baseZoom = 1;
    this.camera.x = 0;
    this.camera.y = -60;
    this.brains = [];
    fighters.forEach((f, i) => {
      if (f.isPlayer) return;
      const def = aiProfiles[i];
      if (!def) return;
      const brain = def.boss
        ? makeBossBrain(def, f, fighters[0], this.difficulty)
        : new Brain({ profile: def.profile || 'rusher', difficulty: this.difficulty, fighter: f, target: fighters[0] });
      this.brains.push(brain);
    });
    // face each other
    if (fighters.length >= 2) {
      fighters[0].facing = 1;
      fighters[1].facing = -1;
      fighters[0].reset(-260);
      fighters[1].reset(260);
    }
    this.state = 'intro';
    this.stateT = 0;
    this.timer = 60;
    this.round = 1;
    this.wins = [0, 0];
    this.hooks.announce?.(roundN(1), 1.1);
    sfx('roundWin');
  }

  setQuality(q) {
    this._quality = q;
    this.bg.setQuality(q);
    this.particles.clear();
  }

  /* ---------- update ---------- */
  update(dt, intents) {
    if (this.paused) return;
    this.time += dt;
    // hitstop freeze
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.camera.update(dt);
      return;
    }
    // slow motion (KO finisher)
    if (this.slowT > 0) {
      this.slowT -= dt;
      this.timeScale = 0.28;
    } else this.timeScale = 1;
    const sdt = dt * this.timeScale;
    this.stateT += sdt;

    this.camera.update(sdt);
    this.particles.update(sdt);
    this.projectiles.update(sdt);
    this._updateProjectiles(sdt);

    // brains (skipped while the training dummy is overridden)
    if (!(this.mode === 'training' && this.dummyMode !== 'ai')) {
      for (const b of this.brains) b.update(sdt);
    }

    // fighters
    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      f.rememberBlade();
      let intent = intents && intents[i] ? intents[i] : undefined;
      if (this.mode === 'training' && i === 1 && this.dummyMode !== 'ai') {
        intent = this._dummyIntent();
      }
      f.update(sdt, this, intent);
      if (f._playedSound) { sfx(f._playedSound); f._playedSound = null; }
      if (f._pendingSwing) {
        this._resolveSwing(f, f._pendingSwing);
        f._pendingSwing = null;
      }
      if (f._pendingThrow) {
        f._pendingThrow = false;
        this._spawnKnife(f);
      }
      // clamp inside arena + wall splat when knocked into the boundary
      const half = this.arena.width / 2 - 40;
      const rawX = f.x;
      f.x = Math.max(-half, Math.min(half, f.x));
      if (rawX !== f.x && f.state === 'hitstun' && Math.abs(f.vx) > 130 &&
          Math.sign(f.vx) === Math.sign(rawX) && f._wallCd <= 0) {
        f._wallCd = 0.9;
        f.hitstunT = Math.max(f.hitstunT, 0.16);
        f.vx = -Math.sign(rawX) * 90; // bounce off the wall
        this.hitstop = Math.max(this.hitstop, 0.07);
        this.camera.shake(9, Math.atan2(0, -Math.sign(rawX)));
        this.particles.dust(f.x, f.y - 50, 8, -Math.sign(rawX));
        this.particles.sparks(f.x, f.y - 50, 7, '255,200,140');
        sfx('clang');
        vibrate(24);
      }
      this._autoFace(f);
      // footstep particles
      if (f.state === 'walk' && f.grounded && Math.random() < 0.12) {
        this.particles.dust(f.x, f.y, 1, -Math.sign(f.vx || f.facing) * 0.4);
      }
    }
    this._separate();

    // training dojo: regenerating HP (open-source dojo convention)
    if (this.mode === 'training') {
      for (const f of this.fighters) {
        if (!f.dead && f.hp < f.maxHp && f.state !== 'hitstun' && f.state !== 'down') {
          f.hp = Math.min(f.maxHp, f.hp + 30 * sdt);
        }
      }
    }

    this._stateMachine(sdt);
    this._tutorial(sdt);
  }

  /* always face the opponent when grounded & actionable (no walking past) */
  _autoFace(f) {
    if (!f.grounded || f.dead) return;
    const foe = this.fighters[1 - f.team];
    if (!foe || foe.dead) return;
    const st = f.state;
    if (st !== 'idle' && st !== 'walk' && st !== 'crouch' && st !== 'block') return;
    const want = foe.x >= f.x ? 1 : -1;
    if (want === f.facing) return;
    if (st === 'walk') {
      f.facing = want; // smooth flip while stepping
      f._plantL = null; f._plantR = null;
    } else {
      f.faceTowards(foe.x);
    }
  }

  /* keep fighters from overlapping: simple body separation */
  _separate() {
    const [a, b] = this.fighters;
    if (!a || !b || a.dead || b.dead) return;
    const minD = 52 * ((a.scale + b.scale) / 2);
    const dx = b.x - a.x;
    const d = Math.abs(dx);
    if (d < minD && d > 0.001) {
      const push = (minD - d) / 2;
      const s = Math.sign(dx);
      const aHalf = this.arena.width / 2 - 40;
      a.x = Math.max(-aHalf, Math.min(aHalf, a.x - s * push));
      b.x = Math.max(-aHalf, Math.min(aHalf, b.x + s * push));
    }
  }

  _stateMachine(dt) {
    if (this.state === 'intro') {
      if (this.stateT > 1.15) {
        this.state = 'fight';
        this.stateT = 0;
        this.hooks.announce?.(t('fight.fight'), 0.9);
        sfx('select');
      }
      return;
    }
    if (this.state === 'fight') {
      if (!this.endless && this.mode !== 'training') {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.timer = 0;
          this._timeUp();
          return;
        }
      }
      const [a, b] = this.fighters;
      if (a.dead || b.dead) {
        const winner = a.dead ? 1 : 0;
        this._roundKO(winner);
      }
      return;
    }
    if (this.state === 'roundEnd') {
      if (this.stateT > 2.1) {
        if (this.wins[0] >= 2 || this.wins[1] >= 2 || this.endless || this.mode === 'training') {
          if (this.mode === 'training') { this._trainingReset(); return; }
          this._endMatch(this.wins[0] >= 2 ? 0 : 1);
        } else {
          this.round++;
          this._startRound();
        }
      }
      return;
    }
    if (this.state === 'matchEnd') {
      // wait for hooks to pull us out
    }
  }

  _startRound() {
    const [a, b] = this.fighters;
    a.reset(-260);
    b.reset(260);
    a.facing = 1; b.facing = -1;
    this.projectiles.clear();
    this.state = 'intro';
    this.stateT = 0;
    this.timer = 60;
    this.hooks.announce?.(roundN(this.round), 1.1);
    sfx('roundWin');
  }

  /* training dummy: ai | stand | block | crouch | attack */
  _dummyIntent() {
    const i = { moveX: 0, jump: false, crouch: false, block: false,
      attack: null, magic: null, ranged: false, dash: 0 };
    const m = this.dummyMode;
    if (m === 'block') i.block = true;
    else if (m === 'crouch') i.crouch = true;
    else if (m === 'attack' && (this.time % 1.4) < 1 / 60) i.attack = 'punch';
    return i;
  }

  _trainingReset() {
    const [a, b] = this.fighters;
    a.hp = a.maxHp; b.hp = b.maxHp;
    a.reset(-260); b.reset(260);
    a.facing = 1; b.facing = -1;
    this.projectiles.clear();
    this.state = 'intro';
    this.stateT = 0;
    this.hooks.announce?.(t('fight.training'), 1);
  }

  _timeUp() {
    const [a, b] = this.fighters;
    const fa = a.hp / a.maxHp;
    const fb = b.hp / b.maxHp;
    const winner = fa >= fb ? 0 : 1;
    this.hooks.announce?.(t('hud.timeup'), 1.3);
    sfx(fa >= fb ? 'roundWin' : 'roundLose');
    this._awardRound(winner);
  }

  _roundKO(winner) {
    const loser = this.fighters[1 - winner];
    if (loser.dead && this.slowT <= 0 && this.state === 'fight') {
      this.slowT = 0.9;
      {
        const w = this.fighters[winner], l = this.fighters[1 - winner];
        this.camera.shake(18, Math.atan2(l.y - w.y, l.x - w.x));
      }
      this.hitstop = 0.12;
      this.hooks.announce?.(t('hud.ko'), 1.4);
      sfx('ko');
      vibrate([40, 60, 80]);
      this.particles.shadowBurst(loser.x, loser.y - 70, 20, '60,40,120');
      // slow only on match point
      if (this.wins[winner] >= 1) this.slowT = 1.4;
      this._awardRound(winner);
      this.state = 'roundEnd';
      this.stateT = 0;
    } else if (this.state === 'fight' && !loser.dead) {
      // shouldn't happen
    } else if (this.state === 'fight') {
      this.state = 'roundEnd';
      this.stateT = 0;
    }
  }

  _awardRound(winner) {
    if (this.state !== 'fight') return;
    this.wins[winner]++;
    this.roundHistory.push({ round: this.round, winner, elapsed: +(60 - this.timer).toFixed(1) });
    if (!this.endless && this.mode !== 'training') {
      this.hooks.announce?.(winner === 0 ? t('hud.win') : t('hud.lose'), 1.6);
      if (winner === 0) sfx('roundWin'); else sfx('roundLose');
    }
  }

  _endMatch(winner) {
    this.state = 'matchEnd';
    this.winner = winner;
    if (this.hooks.onMatchEnd) {
      this.hooks.onMatchEnd({
        winner,
        wins: this.wins.slice(),
        stats: this.stats,
        rounds: this.roundHistory.slice(),
      });
    }
  }

  /* ---------- combat resolution ---------- */
  _resolveSwing(f, def) {
    const target = this.fighters[1 - f.team];
    if (!target || target.dead) return;
    const sweep = makeSweep(f.bladePrev, f.bladeSeg());
    const box = firstHit(sweep, target.hurtboxes);
    if (!box) return;
    f.attackHit = true;
    this._applyHit(f, target, def, box);
  }

  _applyHit(attacker, target, def, box) {
    const headHit = box.part === 'head';
    const dmg = def.damage * (attacker.weaponStats ? attacker.weaponStats.dmg / 10 : 1);
    // damage scaling on long combos
    const scale = Math.max(0.5, 1 - attacker.comboCount * 0.07);
    const result = target.takeHit({
      dmg: dmg * scale,
      fromX: attacker.x,
      kind: def.kind || 'strike',
      knockdown: !!def.knockdown,
      launch: def.kind === 'launch',
      headHit,
      attacker,
    });
    const hx = (attacker.x + target.x) / 2;
    const hy = target.y - 70;

    if (result.whiffed) return; // dodged / invulnerable: attack passes through
    if (result.parried) {
      this.stats.parries++;
      if (attacker.team === 0) this.hooks.onParry?.();
      // stun attacker briefly
      attacker.anim.play('hit_light', { blend: 3 });
      attacker.setState('hitstun');
      attacker.hitstunT = 0.45;
      attacker.vx = (attacker.x < target.x ? -1 : 1) * 200;
      this.hooks.announce?.(t('hud.perfect'), 0.9);
      sfx('parry');
      this.camera.shake(8, Math.atan2(attacker.y - target.y, attacker.x - target.x));
      this.hitstop = 0.09;
      this.particles.sparks(hx, hy, 14, '160,240,255');
      vibrate(30);
      return;
    }
    if (result.blocked) {
      this.stats.blocks++;
      sfx(Math.random() < 0.4 ? 'clang' : 'block');
      this.camera.shake(4, Math.atan2(target.y - attacker.y, target.x - attacker.x));
      this.hitstop = 0.05;
      this.particles.sparks(hx, hy, 6, '200,210,255');
      if (result.guardBreak) {
        this.hooks.announce?.(t('hud.guardBreak'), 1);
        sfx('hitHeavy');
        this.camera.shake(12, Math.atan2(target.y - attacker.y, target.x - attacker.x));
      }
      vibrate(20);
      // combo reset on block
      attacker.comboCount = 0;
      return;
    }
    // clean hit
    const isHead = result.headHit;
    const heavy = def.damage >= 12;
    sfx(heavy ? 'hitHeavy' : 'hit');
    vibrate(heavy ? [0, 30, 40, 30] : 25);
    this.camera.shake(Math.min(16, 4 + def.damage * 0.6),
      Math.atan2(target.y - attacker.y, target.x - attacker.x));
    this.hitstop = Math.min(0.14, 0.05 + def.damage * 0.004);
    this.particles.hitFlash(hx, hy, heavy ? 12 : 8);
    this.particles.sparks(hx, hy, heavy ? 14 : 8, isHead ? '255,240,180' : '255,160,90');
    this.particles.slash(hx, hy - 4,
      Math.atan2(target.y - attacker.y, target.x - attacker.x),
      heavy ? '255,170,100' : '255,230,190');
    attacker.comboCount++;
    attacker.comboTimer = 1.3;
    target.comboCount = 0;
    const ci = attacker.team;
    this.stats.hits[ci]++;
    this.stats.damage[ci] += result.dealt;
    this.stats.maxCombo[ci] = Math.max(this.stats.maxCombo[ci], attacker.comboCount);
    if (attacker.comboCount >= 3) this.hooks.onCombo?.(attacker.comboCount);
    // energy & rage gain handled in takeHit
    if (target.dead) {
      this.stats.koBy = attacker.team;
      if (attacker.team === 0) this.hooks.onKO?.();
    }
  }

  _spawnKnife(f) {
    const dir = f.facing;
    const blade = f.bladeSeg();
    this.projectiles.spawn({
      kind: 'knife', x: blade.tip.x, y: blade.tip.y,
      vx: dir * 780, vy: -60, r: 8, dmg: 8 + (f.weaponStats ? f.weaponStats.item.damage * 0.3 : 0),
      owner: f, team: f.team, color: '#dfe6ff', life: 1.6, hitSet: new Set(),
      angle: 0, spin: dir * 18,
    });
    sfx('throwKnife');
  }

  castSpellNow(caster, spellId) {
    const target = this.fighters[1 - caster.team];
    if (!target) return;
    const sp = SPELLS[spellId];
    castSpell(spellId, caster, target, this.projectiles, { sound: (n) => sfx(n) });
    if (spellId === 'sp_rage') {
      sfx('rage');
      this.camera.shake(14);
      this.particles.shadowBurst(caster.x, caster.y - 70, 18, '255,60,60');
      caster.rage = 0;
      if (caster.team === 0) this.hooks.onRage?.();
    } else if (sp.kind === 'strike') {
      this.particles.lightningFx(target.x, 0, 560);
    }
    if (caster.team === 0) this.hooks.onSpell?.(spellId);
  }

  _updateProjectiles(dt) {
    for (const p of this.projectiles.items) {
      if (!p.active) continue;
      const target = this.fighters[1 - p.team];
      const owner = p.owner;
      if (p.kind === 'ring') {
        p.r += (p.grow || 400) * dt;
        if (target && !p.hitSet.has(target) && !target.dead) {
          if (ringHitsBox(p.x, p.y, p.r, 40, target.torsoBox())) {
            p.hitSet.add(target);
            this._projHit(p, target);
          }
        }
        continue;
      }
      if (p.kind === 'strike') {
        p.warn = (p.warn || 0) - dt;
        if (p.warn <= 0 && !p.hitSet.has('go')) {
          p.hitSet.add('go');
          this.particles.lightningFx(p.x, 0, 560);
          sfx('lightning');
          this.camera.shake(10, Math.PI / 2);
        }
        if (p.warn <= 0 && target && !p.hitSet.has(target) && !target.dead) {
          if (Math.abs(target.x - p.x) < p.r && Math.abs((target.y - 70) - (p.y0 + 280)) < 320) {
            p.hitSet.add(target);
            this._projHit(p, target);
          }
        }
        continue;
      }
      if (p.kind === 'clone') {
        p.spawnT -= dt;
        if (p.spawnT <= 0 && target) {
          // glide toward target
          const dx = target.x - p.x;
          p.vx = Math.sign(dx) * Math.abs(p.vx || 380);
          if (Math.abs(dx) < 40 && !p.hitSet.has(target) && !target.dead) {
            p.hitSet.add(target);
            this._projHit(p, target);
            p.active = false;
          }
        }
        continue;
      }
      // knife / wave: moving capsule
      if (target && !p.hitSet.has(target) && !target.dead) {
        const a = { x: p.x - p.vx * 0.02, y: p.y - p.vy * 0.02 };
        const b = { x: p.x, y: p.y };
        const rr = p.kind === 'wave' ? p.r * 0.6 : p.r;
        for (const box of target.hurtboxes) {
          if (capsuleHitsBox(a, b, rr, box)) {
            p.hitSet.add(target);
            this._projHit(p, target, box);
            if (p.kind === 'knife') p.active = false;
            break;
          }
        }
      }
      if (p.kind === 'wave' && Math.random() < 0.5) {
        this.particles.flameFx(p.x, p.y, Math.sign(p.vx) || 1);
      }
      if (p.kind === 'knife') p.angle += (p.spin || 0) * dt;
    }
  }

  _projHit(p, target, box) {
    const result = target.takeHit({
      dmg: p.dmg, fromX: p.x, kind: 'strike', attacker: p.owner || null,
      canBlock: true, headHit: box ? box.part === 'head' : false,
    });
    if (result.whiffed) return;
    if (result.parried) {
      sfx('parry');
      this.hooks.announce?.(t('hud.perfect'), 0.8);
      return;
    }
    if (result.blocked) { sfx('block'); return; }
    sfx(p.kind === 'knife' ? 'knifeHit' : 'hit');
    this.camera.shake(6, Math.atan2(target.y - p.y, target.x - p.x));
    this.particles.hitFlash(target.x, target.y - 70, 7);
    if (p.owner) {
      p.owner.comboCount++;
      p.owner.comboTimer = 1.3;
      this.stats.hits[p.owner.team]++;
      this.stats.damage[p.owner.team] += result.dealt;
    }
    if (target.dead && p.owner && p.owner.team === 0) {
      if (p.kind !== 'knife') this.stats.magicKill = true; // spell KO (ach: magicKill)
      this.hooks.onKO?.();
    }
  }

  /* ---------- tutorial ---------- */
  _tutorial(dt) {
    if (!this.tutorial || this.state !== 'fight') return;
    this._tutorialT += dt;
    const steps = [
      [0.5, 'tutorial.move', 6],
      [8, 'tutorial.block', 7],
      [18, 'tutorial.magic', 7],
      [28, 'tutorial.win', 6],
    ];
    if (this._tutorialStep < steps.length) {
      const [at, key, dur] = steps[this._tutorialStep];
      if (this._tutorialT >= at) {
        this.hooks.tip?.(key, dur);
        this._tutorialStep++;
      }
    }
  }

  /* ---------- render ---------- */
  render(ctx, viewW, viewH, dt, alpha) {
    // background in screen space
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.bg.draw(ctx, this.camera.x, this.camera.y, viewW, viewH, dt);

    // world space
    const scale = this.camera.apply(ctx, viewW, viewH);
    const halfW = viewW / 2 / scale;
    drawGround(ctx, this.arena, this.camera.x, halfW);
    drawTorches(ctx, this.arena, this.time);

    // ground shadows
    for (const f of this.fighters) {
      drawFighterShadow(ctx, f.x, f.y, 46 * (f.scale || 1), f.dead ? 0.3 : 0.5);
    }

    // fighters: draw the one further back first
    const order = [...this.fighters];
    if (order.length === 2 && order[0].y === order[1].y && order[0].x > order[1].x) {
      // keep deterministic: attacker-facing order
    }
    for (const f of order) drawFighter(ctx, f, { quality: this._quality });

    this._drawProjectiles(ctx);
    this.particles.draw(ctx, this._quality);

    // reset + vignette + cinematic grade
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.bg.drawVignette(ctx, viewW, viewH);
    if (this._quality !== 'low') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#aebfe8';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // hitstop flash
    if (this.hitstop > 0.06) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
    }
  }

  _drawProjectiles(ctx) {
    for (const p of this.projectiles.items) {
      if (!p.active) continue;
      ctx.save();
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 8;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 20;
        ctx.stroke();
      } else if (p.kind === 'strike') {
        if (p.warn > 0) {
          ctx.strokeStyle = 'rgba(200,230,255,0.8)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.ellipse(p.x, 0, p.r, 18, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = '#eaffff';
          ctx.lineWidth = 10;
          ctx.shadowColor = '#cfe9ff';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.moveTo(p.x, -560);
          ctx.lineTo(p.x, 0);
          ctx.stroke();
        }
      } else if (p.kind === 'clone') {
        ctx.globalAlpha = p.spawnT > 0 ? 0.4 : 0.85;
        ctx.fillStyle = '#0a0a10';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 70, 22, 56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y - 132, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'wave') {
        const grd = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
        grd.addColorStop(0, '#fff2d0');
        grd.addColorStop(0.4, p.color);
        grd.addColorStop(1, 'transparent');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'knife') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = '#dfe6ff';
        ctx.strokeStyle = '#8aa0ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, 4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  dispose() {
    this.particles.clear();
    this.projectiles.clear();
    this.fighters = [];
    this.brains = [];
  }
}
