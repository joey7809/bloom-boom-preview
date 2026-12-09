// Bloom Boom! v10 — Core Game Simulation, Combat, Fusion & Boss Engine
// Fixed-timestep safe across 60Hz-165Hz displays, zero external dependencies.

import { ALLIES, BASE_ALLY_IDS, FUSION_IDS, ENEMIES, WAVES, buildEndlessWave, findFusionRecipe } from './data.js';
import { LOCALES, detectLocale } from './i18n.js';
import { platform, safeStorage } from './platform.js';
import { sound } from './audio.js';

export class BloomGame {
  constructor(renderer, uiCallbacks) {
    this.renderer = renderer;
    this.ui = uiCallbacks;

    this.locale = safeStorage.get('bb_lang', null) || detectLocale(platform.getSdkLocale());
    if (!LOCALES[this.locale]) this.locale = 'en';

    this.mode = 'TITLE'; // TITLE | PLAYING | SHOP | PAUSED | VICTORY | GAMEOVER
    this.speedMult = 1;
    this.time = 0;
    this.camOffsetY = 0;

    // Persistent unlocks / high scores (incognito-safe)
    this.bestWave = parseInt(safeStorage.get('bb_best_wave', '1'), 10) || 1;
    this.discoveredFusions = new Set(JSON.parse(safeStorage.get('bb_fusions', '[]')));

    // Input & Drag state
    this.keys = { left: false, right: false };
    this.dragItem = null; // { source: 'shop'|'slot', shopIndex?, fromSlotIndex?, allyId, level, cost }
    this.dragWorldPos = null;
    this.hoverSlotIndex = -1;
    this.selectedShopIndex = -1;

    this.resetRunState();
  }

  t(path) {
    const dict = LOCALES[this.locale] || LOCALES.en;
    const parts = path.split('.');
    let cur = dict;
    for (const p of parts) cur = cur?.[p];
    return cur ?? path;
  }

  setLocale(lang) {
    if (!LOCALES[lang]) return;
    this.locale = lang;
    safeStorage.set('bb_lang', lang);
    this.ui.syncAll?.();
  }

  resetRunState() {
    this.wave = 1;
    this.endless = false;
    this.mood = 'morning';
    this.hp = 100;
    this.maxHp = 100;
    this.gold = 16;
    this.kills = 0;
    this.reviveUsed = false;

    this.slotCount = 4; // Expands 4 -> 5 -> 6 -> 8
    this.slots = new Array(8).fill(null);
    // Starting duo: 1 Plant + 1 Critter (instant visual identity!)
    this.slots[0] = this.makeSlot('cactus', 1);
    this.slots[2] = this.makeSlot('squirrel', 1);

    this.ringRadius = 96;
    this.ringAngle = -Math.PI * 0.5;
    this.ringVel = 0;

    this.parryCd = 0;
    this.parryMaxCd = 3.5;
    this.parryAnim = 0;
    this.bulboHurt = 0;
    this.hitstop = 0;
    this.shake = 0;

    this.enemies = [];
    this.projectiles = [];
    this.chicks = [];
    this.particles = [];
    this.groundFx = [];
    this.floaters = [];
    this.spawnQueue = [];
    this.waveElapsed = 0;
    this.waveDef = WAVES[0];

    this.shopCards = [];
    this.rerollCost = 6;
    this.hasSpunOnce = false;
    this.shownParryTip = false;
    this.shownFusionHint = false;
    this.bossRef = null;

    // 3 Clickable backyard gags around the patio perimeter!
    this.gags = [
      { id: 'gnome', x: -248, y: -156, wobble: 0, cd: 0 },
      { id: 'sprinkler', x: 256, y: -142, wobble: 0, cd: 0 },
      { id: 'snail', x: -238, y: 175, wobble: 0, cd: 0 }
    ];
  }

  makeSlot(allyId, level = 1) {
    return {
      id: allyId,
      level,
      cd: Math.random() * 0.25,
      recoil: 0,
      aimAngle: 0,
      biteCount: 0,
      slotSeed: Math.random() * 10
    };
  }

  getSlotWorldPos(index) {
    const angle = this.ringAngle + (index / this.slotCount) * Math.PI * 2;
    return {
      x: Math.cos(angle) * this.ringRadius,
      y: Math.sin(angle) * this.ringRadius,
      angle
    };
  }

  findNearestSlotIndex(wx, wy, maxDist = 48) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.slotCount; i++) {
      const p = this.getSlotWorldPos(i);
      const d = Math.hypot(wx - p.x, wy - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  startNewRun() {
    sound.unlock();
    this.resetRunState();
    platform.track('restart');
    this.startWave(1);
  }

  startWave(waveNum) {
    this.wave = waveNum;
    this.mode = 'PLAYING';
    this.dragItem = null;
    this.selectedShopIndex = -1;
    this.enemies = [];
    this.projectiles = [];
    this.chicks = [];
    this.groundFx = [];
    this.bossRef = null;

    this.waveDef = waveNum <= WAVES.length ? WAVES[waveNum - 1] : buildEndlessWave(waveNum);
    this.mood = this.waveDef.mood || 'morning';
    this.waveElapsed = 0;
    this.spawnQueue = [];

    // Expand ring smoothly when slot count grows
    this.ringRadius = this.slotCount <= 4 ? 94 : (this.slotCount <= 6 ? 102 : 110);

    // Build deterministic spawn timeline
    for (const group of this.waveDef.spawns) {
      for (let i = 0; i < group.count; i++) {
        this.spawnQueue.push({
          time: (group.delay || 0) + i * group.interval,
          type: group.type
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);

    if (this.waveDef.isBoss) {
      sound.setBgmMode('boss');
      sound.play('bossAlarm');
      sound.haptic('boss');
    } else {
      sound.setBgmMode('patio');
    }

    platform.track('wave', { wave: waveNum });
    if (waveNum > this.bestWave) {
      this.bestWave = waveNum;
      safeStorage.set('bb_best_wave', this.bestWave);
    }

    platform.gameplayStart();
    this.ui.syncAll?.();
  }

  enterShop() {
    this.mode = 'SHOP';
    this.dragItem = null;
    this.selectedShopIndex = -1;
    this.projectiles = [];
    this.chicks = [];
    platform.gameplayStop();
    sound.setBgmMode('shop');
    sound.play('waveClear');

    // Reward wave clear gold
    const bonus = this.waveDef?.bonusGold || 24;
    this.gold += bonus;
    this.spawnFloater(0, -76, `+${bonus}G`, '#FFE047', 22, true);

    // Auto-unlock a 5th socket after Wave 2 and 6th after Wave 4 for gratifying ramp!
    if (this.wave === 2 && this.slotCount < 5) this.slotCount = 5;
    if (this.wave === 4 && this.slotCount < 6) this.slotCount = 6;
    this.ringRadius = this.slotCount <= 4 ? 94 : (this.slotCount <= 6 ? 102 : 110);

    this.rerollCost = 6;
    this.rollShopCards(true);
    this.ui.syncAll?.();
  }

  rollShopCards(isWaveOpen = false) {
    // Wave 1 -> Wave 2 guarantees Hen + Chili so players discover Inferno Phoenix-Hen in <90s!
    if (isWaveOpen && this.wave === 1 && !this.shownFusionHint) {
      this.shownFusionHint = true;
      this.shopCards = [
        { allyId: 'hen', bought: false },
        { allyId: 'chili', bought: false },
        { allyId: 'viper', bought: false },
        { allyId: 'tortoise', bought: false }
      ];
      return;
    }

    // Smart weighted draft: always include at least 1 ally that fuses with an existing ring ally!
    const ownedBase = this.slots
      .filter((s) => s && !ALLIES[s.id].isFusion)
      .map((s) => s.id);

    const fusionPartners = new Set();
    for (const id of ownedBase) {
      for (const fid of FUSION_IDS) {
        const [a, b] = ALLIES[fid].recipe;
        if (a === id) fusionPartners.add(b);
        if (b === id) fusionPartners.add(a);
      }
    }

    const picked = [];
    const partnerPool = [...fusionPartners];
    if (partnerPool.length > 0) {
      picked.push(partnerPool[Math.floor(Math.random() * partnerPool.length)]);
    }

    const pool = [...BASE_ALLY_IDS];
    while (picked.length < 4) {
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      if (!picked.includes(candidate) || picked.length >= pool.length) {
        picked.push(candidate);
      }
    }

    this.shopCards = picked.map((allyId) => ({ allyId, bought: false }));
  }

  rerollShop() {
    if (this.mode !== 'SHOP') return;
    if (this.gold < this.rerollCost) {
      this.ui.toast?.(this.t('notEnoughGold'));
      return;
    }
    this.gold -= this.rerollCost;
    this.rerollCost += 3;
    sound.play('pop');
    this.rollShopCards(false);
    this.ui.syncAll?.();
  }

  healBulbo() {
    if (this.mode !== 'SHOP') return;
    const cost = 14;
    if (this.hp >= this.maxHp) return;
    if (this.gold < cost) {
      this.ui.toast?.(this.t('notEnoughGold'));
      return;
    }
    this.gold -= cost;
    const gain = Math.min(this.maxHp - this.hp, 32);
    this.hp += gain;
    sound.play('upgrade');
    sound.haptic('place');
    this.burstParticles(0, -16, '#6BFF88', 18, 120);
    this.spawnFloater(0, -56, `+${gain} HP`, '#6BFF88', 20, true);
    this.ui.syncAll?.();
  }

  unlockExtraSocket() {
    if (this.mode !== 'SHOP' || this.slotCount >= 8) return;
    const cost = this.getUnlockSocketCost();
    if (this.gold < cost) {
      this.ui.toast?.(this.t('notEnoughGold'));
      return;
    }
    this.gold -= cost;
    this.slotCount += 1;
    this.ringRadius = this.slotCount <= 4 ? 94 : (this.slotCount <= 6 ? 102 : 110);
    sound.play('upgrade');
    sound.haptic('place');
    this.ui.syncAll?.();
  }

  getUnlockSocketCost() {
    return 24 + (this.slotCount - 4) * 14;
  }

  // Place / Upgrade / Superfuse onto ring socket!
  tryDropOnSocket(targetSlotIndex, item) {
    if (targetSlotIndex < 0 || targetSlotIndex >= this.slotCount) return false;
    const target = this.slots[targetSlotIndex];
    const dragDef = ALLIES[item.allyId];

    // Moving an existing ring ally onto another slot
    if (item.source === 'slot') {
      const fromIdx = item.fromSlotIndex;
      if (fromIdx === targetSlotIndex) return false;
      const fromSlot = this.slots[fromIdx];
      if (!fromSlot) return false;

      if (!target) {
        this.slots[targetSlotIndex] = fromSlot;
        this.slots[fromIdx] = null;
        sound.play('place');
        sound.haptic('place');
        this.ui.syncAll?.();
        return true;
      }

      // Check Cross-Species Superfusion!
      const fusionId = findFusionRecipe(fromSlot.id, target.id);
      if (fusionId) {
        const newLevel = Math.min(3, Math.max(fromSlot.level, target.level));
        this.slots[targetSlotIndex] = this.makeSlot(fusionId, newLevel);
        this.slots[fromIdx] = null;
        this.triggerFusionCelebration(targetSlotIndex, fusionId);
        return true;
      }

      // Check Same-Ally Merge Upgrade!
      if (fromSlot.id === target.id && target.level < 3) {
        target.level += 1;
        this.slots[fromIdx] = null;
        this.triggerUpgradeCelebration(targetSlotIndex, target.level);
        return true;
      }

      // Otherwise swap positions cleanly!
      this.slots[targetSlotIndex] = fromSlot;
      this.slots[fromIdx] = target;
      sound.play('place');
      this.ui.syncAll?.();
      return true;
    }

    // Buying from Shop card
    if (item.source === 'shop') {
      const card = this.shopCards[item.shopIndex];
      if (!card || card.bought) return false;
      if (this.gold < dragDef.cost) {
        this.ui.toast?.(this.t('notEnoughGold'));
        return false;
      }

      // 1. Empty socket -> Place
      if (!target) {
        this.gold -= dragDef.cost;
        card.bought = true;
        this.slots[targetSlotIndex] = this.makeSlot(item.allyId, 1);
        const pos = this.getSlotWorldPos(targetSlotIndex);
        this.burstParticles(pos.x, pos.y, dragDef.accent, 14, 110);
        sound.play('place');
        sound.haptic('place');
        this.ui.syncAll?.();
        return true;
      }

      // 2. Compatible partner -> INSTANT CROSS-SPECIES SUPERFUSION!
      const fusionId = findFusionRecipe(item.allyId, target.id);
      if (fusionId) {
        this.gold -= dragDef.cost;
        card.bought = true;
        this.slots[targetSlotIndex] = this.makeSlot(fusionId, target.level);
        this.triggerFusionCelebration(targetSlotIndex, fusionId);
        return true;
      }

      // 3. Same ally -> INSTANT UPGRADE!
      if (target.id === item.allyId && target.level < 3) {
        this.gold -= dragDef.cost;
        card.bought = true;
        target.level += 1;
        this.triggerUpgradeCelebration(targetSlotIndex, target.level);
        return true;
      }

      return false;
    }
    return false;
  }

  recycleSlot(slotIndex) {
    const slot = this.slots[slotIndex];
    if (!slot) return false;
    // Always keep at least 1 ally on the ring!
    const count = this.slots.filter(Boolean).length;
    if (count <= 1) return false;
    const refund = Math.round(ALLIES[slot.id].cost * 0.6 * slot.level);
    this.gold += refund;
    const pos = this.getSlotWorldPos(slotIndex);
    this.slots[slotIndex] = null;
    this.spawnFloater(pos.x, pos.y - 16, `+${refund}G`, '#FFE047', 18, true);
    sound.play('coin');
    this.ui.syncAll?.();
    return true;
  }

  triggerFusionCelebration(slotIndex, fusionId) {
    const pos = this.getSlotWorldPos(slotIndex);
    const fDef = ALLIES[fusionId];
    this.hitstop = 0.07;
    this.shake = 9;
    this.discoveredFusions.add(fusionId);
    safeStorage.set('bb_fusions', JSON.stringify([...this.discoveredFusions]));

    this.burstParticles(pos.x, pos.y, fDef.accent, 34, 210);
    this.burstParticles(pos.x, pos.y, fDef.color, 24, 150);
    this.groundFx.push({
      x: pos.x,
      y: pos.y,
      radius: 86,
      life: 0.55,
      maxLife: 0.55,
      color: 'rgba(255, 224, 72, ALPHA)',
      ringColor: 'rgba(255, 110, 30, ALPHA)'
    });
    this.spawnFloater(pos.x, pos.y - 36, this.t('fusionShout'), '#FFE44D', 20, true);
    this.spawnFloater(pos.x, pos.y - 14, fDef.name[this.locale], '#FFFFFF', 15, true);

    sound.play('fusion');
    sound.haptic('fusion');
    platform.happytime();
    platform.track('fusion', { fusionId });
    this.ui.syncAll?.();
  }

  triggerUpgradeCelebration(slotIndex, newLevel) {
    const pos = this.getSlotWorldPos(slotIndex);
    this.burstParticles(pos.x, pos.y, '#6BFF88', 22, 145);
    this.spawnFloater(pos.x, pos.y - 26, `${this.t('levelShort')}${newLevel}!`, '#7CFF8D', 19, true);
    sound.play('upgrade');
    sound.haptic('place');
    this.ui.syncAll?.();
  }

  // --- BARK-PARRY! ---
  triggerParry() {
    if (this.mode !== 'PLAYING' || this.parryCd > 0) return;
    sound.unlock();
    this.parryCd = this.parryMaxCd;
    this.parryAnim = 0.35;

    let reflectedCount = 0;
    const parryRange = 165;

    for (const p of this.projectiles) {
      if (!p.fromEnemy) continue;
      const dist = Math.hypot(p.x, p.y);
      if (dist <= parryRange) {
        reflectedCount++;
        p.fromEnemy = false;
        p.kind = 'reflected';
        p.pierce = 2;
        p.hitIds = new Set();

        // Aim reflected shot straight back at Boss or nearest enemy!
        const target = this.bossRef || this.findNearestEnemy(p.x, p.y, 600);
        const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : Math.atan2(p.y, p.x);
        const spd = 620;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.damage = p.goldenAcorn ? 155 : 46;
        p.stunsBoss = !!p.goldenAcorn;
        p.heavy = true;
        this.burstParticles(p.x, p.y, '#FFE44D', 14, 150);
      }
    }

    // Knock back nearby melee pests!
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x, e.y);
      if (dist < parryRange && !e.boss) {
        const ang = Math.atan2(e.y, e.x);
        e.x += Math.cos(ang) * 48;
        e.y += Math.sin(ang) * 48;
        e.hitFlash = 0.14;
      }
    }

    if (reflectedCount > 0) {
      this.hitstop = 0.07;
      this.shake = 10;
      this.parryCd = 1.8; // Skill refund!
      this.spawnFloater(0, -68, `${this.t('reflected')} x${reflectedCount}`, '#FFE44D', 21, true);
      sound.play('parry');
      sound.haptic('parry');
      platform.track('parry', { count: reflectedCount });
    } else {
      this.shake = 3.5;
      this.spawnFloater(0, -60, this.t('parryShout'), '#FFF5B8', 15, false);
      sound.play('parryEmpty');
      sound.haptic('tick');
    }
  }

  tryClickGag(wx, wy) {
    for (const g of this.gags) {
      if (Math.hypot(wx - g.x, wy - g.y) < 34) {
        g.wobble = 1.0;
        sound.play('gag');
        sound.haptic('tick');
        this.burstParticles(g.x, g.y - 6, '#FFE44D', 10, 90);
        if (g.cd <= 0) {
          g.cd = 12;
          this.gold += 3;
          this.spawnFloater(g.x, g.y - 24, this.t('gagBonus'), '#FFE047', 14, true);
          sound.play('coin');
          platform.track('gag', { id: g.id });
          this.ui.syncHud?.();
        }
        return true;
      }
    }
    return false;
  }

  // --- MAIN FIXED-SAFE TICK ---
  update(rawDt) {
    const dtBase = Math.min(rawDt, 0.05);
    this.time += dtBase;

    // Always animate clickable gags & particles lightly even in Shop
    for (const g of this.gags) {
      if (g.wobble > 0) g.wobble = Math.max(0, g.wobble - dtBase * 2.2);
      if (g.cd > 0) g.cd = Math.max(0, g.cd - dtBase);
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dtBase * 26);

    if (this.mode === 'SHOP' || this.mode === 'TITLE' || this.mode === 'VICTORY') {
      if (this.mode === 'TITLE') {
        this.ringAngle += dtBase * 0.45;
      }
      this.updateParticlesAndFloaters(dtBase);
      return;
    }

    if (this.mode !== 'PLAYING') return;

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dtBase);
      return;
    }

    const dt = dtBase * this.speedMult;

    // Keyboard smooth rotation
    const spinSpeed = 3.5;
    if (this.keys.left) {
      this.ringVel = -spinSpeed;
      this.hasSpunOnce = true;
    } else if (this.keys.right) {
      this.ringVel = spinSpeed;
      this.hasSpunOnce = true;
    } else {
      this.ringVel *= Math.pow(0.0012, dtBase);
    }
    this.ringAngle += this.ringVel * dtBase;

    if (this.parryCd > 0) this.parryCd = Math.max(0, this.parryCd - dt);
    if (this.parryAnim > 0) this.parryAnim = Math.max(0, this.parryAnim - dtBase);
    if (this.bulboHurt > 0) this.bulboHurt = Math.max(0, this.bulboHurt - dtBase);

    // 1. Wave Spawner
    this.waveElapsed += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveElapsed) {
      const next = this.spawnQueue.shift();
      this.spawnEnemy(next.type);
    }

    // 2. Allies Fire Logic
    this.updateAllies(dt);

    // 3. Enemies & Boss AI
    this.updateEnemies(dt);

    // 4. Homing Chicks
    this.updateChicks(dt);

    // 5. Projectiles & Shield Collisions
    this.updateProjectiles(dt);

    // 6. Particles, Decals & Floaters
    this.updateParticlesAndFloaters(dt);

    // 7. Check Wave Clear or Defeat
    if (this.hp <= 0) {
      this.hp = 0;
      this.mode = 'GAMEOVER';
      platform.gameplayStop();
      sound.play('hurt');
      this.ui.syncAll?.();
      return;
    }

    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      if (this.wave === 8 && !this.endless) {
        this.mode = 'VICTORY';
        platform.gameplayStop();
        platform.happytime();
        platform.track('boss_defeat');
        sound.play('bossEject');
        this.ui.syncAll?.();
      } else {
        this.enterShop();
      }
      return;
    }

    this.ui.syncHud?.();
  }

  spawnEnemy(typeId) {
    const def = ENEMIES[typeId];
    if (!def) return;
    const angle = Math.random() * Math.PI * 2;
    const dist = def.boss ? 345 : (355 + Math.random() * 45);
    const scale = this.waveDef?.hpScale || 1;
    const hp = Math.round(def.hp * scale);

    const enemy = {
      ...def,
      uid: Math.random().toString(36).slice(2),
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      hp,
      maxHp: hp,
      baseArmor: def.armor || 0,
      armor: def.armor || 0,
      seed: Math.random() * 20,
      fireCd: (def.fireRate || 2.4) * (0.5 + Math.random() * 0.6),
      healCd: 2.8,
      hopTimer: 0,
      hopZ: 0,
      hitFlash: 0,
      burn: 0,
      burnTick: 0,
      frost: 0,
      wet: 0,
      frozen: 0,
      stunned: 0,
      phase: 1,
      orbitAngle: angle,
      telegraph: 0,
      bossVolleyCd: 2.8
    };
    this.enemies.push(enemy);
    if (enemy.boss) this.bossRef = enemy;
  }

  findNearestEnemy(x, y, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  updateAllies(dt) {
    for (let i = 0; i < this.slotCount; i++) {
      const slot = this.slots[i];
      if (!slot) continue;
      if (slot.recoil > 0) slot.recoil = Math.max(0, slot.recoil - dt * 4.5);

      const def = ALLIES[slot.id];
      const pos = this.getSlotWorldPos(i);
      const lvlMult = 1 + (slot.level - 1) * 0.42;
      const cdMult = 1 - (slot.level - 1) * 0.1;

      slot.cd -= dt;
      if (slot.cd > 0) continue;

      const target = this.findNearestEnemy(pos.x, pos.y, def.range);
      if (!target) continue;

      slot.cd = Math.max(0.16, def.cooldown * cdMult);
      slot.recoil = 1.0;
      const aim = Math.atan2(target.y - pos.y, target.x - pos.x);
      slot.aimAngle = aim;
      const dmg = Math.round(def.damage * lvlMult);

      sound.play(def.sfx);

      // Melee / Whip allies (Sir Snap-Jaw, Swamp-Hose Leviathan, Bumper-Tortoise)
      if (slot.id === 'snapjaw' || slot.id === 'swamp_leviathan') {
        slot.biteCount += 1;
        this.damageEnemy(target, dmg, {
          heavy: true,
          armorBreak: true,
          status: def.status,
          color: '#7CFF88'
        });
        if (slot.id === 'swamp_leviathan' && !target.boss) {
          // Hydro-whip pull!
          const pullAng = Math.atan2(pos.y - target.y, pos.x - target.x);
          target.x += Math.cos(pullAng) * 26;
          target.y += Math.sin(pullAng) * 26;
          this.burstParticles(target.x, target.y, '#47D8FF', 10, 100);
        }
        this.burstParticles(target.x, target.y, '#FF4E6B', 9, 95);
        if (slot.biteCount % def.healEvery === 0 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + def.healAmount);
          this.spawnFloater(0, -48, `+${def.healAmount} HP`, '#6BFF88', 14, false);
        }
        continue;
      }

      if (slot.id === 'tortoise') {
        // Bouncy shield slam!
        for (const e of this.enemies) {
          if (Math.hypot(e.x - pos.x, e.y - pos.y) <= def.range) {
            this.damageEnemy(e, dmg, { heavy: true });
            if (!e.boss) {
              const push = Math.atan2(e.y - pos.y, e.x - pos.x);
              e.x += Math.cos(push) * 44;
              e.y += Math.sin(push) * 44;
            }
          }
        }
        this.burstParticles(pos.x, pos.y, '#73E4FF', 10, 110);
        continue;
      }

      // Projectile allies (spread shots, eggs, shurikens, water jets!)
      const shots = def.shots || 1;
      const spread = def.spread || 0;
      for (let s = 0; s < shots; s++) {
        const offset = shots === 1 ? 0 : (s - (shots - 1) / 2) * spread;
        const a = aim + offset;
        let kind = 'needle';
        if (slot.id === 'hen') kind = 'egg';
        else if (slot.id === 'phoenix_hen') kind = 'fire_egg';
        else if (slot.id === 'blizzard_penguin') kind = 'ice_egg';
        else if (slot.id === 'squirrel' || slot.id === 'pyro_ronin') kind = 'acorn';
        else if (slot.id === 'viper') kind = 'water';
        else if (slot.id === 'cryo_hydra') kind = 'cryo_water';
        else if (slot.id === 'chili') kind = 'chili';
        else if (slot.id === 'frostberry') kind = 'frost';

        this.projectiles.push({
          x: pos.x + Math.cos(a) * 14,
          y: pos.y + Math.sin(a) * 14,
          vx: Math.cos(a) * (def.projSpeed || 460),
          vy: Math.sin(a) * (def.projSpeed || 460),
          damage: dmg,
          kind,
          fromEnemy: false,
          pierce: def.pierce || 1,
          bounces: def.bounces || 0,
          splash: def.splash || 0,
          pushback: def.pushback || 0,
          status: def.status || null,
          heavy: kind.includes('egg') || !!def.shatterBonus,
          spawnsChick: !!def.spawnsChick,
          spawnsFireChick: !!def.spawnsFireChick,
          spawnsIceChick: !!def.spawnsIceChick,
          hitIds: new Set(),
          life: 2.2
        });
      }
    }
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.wet > 0) e.wet = Math.max(0, e.wet - dt);
      if (e.frost > 0) e.frost = Math.max(0, e.frost - dt);
      if (e.frozen > 0) e.frozen = Math.max(0, e.frozen - dt);
      if (e.stunned > 0) e.stunned = Math.max(0, e.stunned - dt);

      // Burn DoT
      if (e.burn > 0) {
        e.burn = Math.max(0, e.burn - dt);
        e.burnTick += dt;
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          this.damageEnemy(e, 5, { silent: true, color: '#FF7D24' });
          if (e.hp <= 0) continue;
        }
      }

      if (e.frozen > 0 || e.stunned > 0) continue;

      const slowFactor = e.frost > 0 ? 0.55 : 1;
      const dist = Math.hypot(e.x, e.y) || 1;
      const dirX = -e.x / dist;
      const dirY = -e.y / dist;

      // Special 3-Phase Boss AI: Don Orugón & Mega-Mower Mech!
      if (e.boss) {
        const hpRatio = e.hp / e.maxHp;
        const newPhase = hpRatio < 0.34 ? 3 : (hpRatio < 0.68 ? 2 : 1);
        if (newPhase !== e.phase) {
          e.phase = newPhase;
          this.shake = 10;
          sound.play('bossAlarm');
          this.spawnFloater(e.x, e.y - 68, this.t(`bossNames.phase${newPhase}`), '#FFE44D', 17, true);
          // Phase 3 spawns helper pests
          if (newPhase === 3) {
            this.spawnEnemy('mole_mower');
            this.spawnEnemy('wasp_bomber');
          }
        }

        // Orbit patrol smoothly around ring perimeter
        const targetDist = e.phase === 3 ? 210 : 238;
        e.orbitAngle += dt * (e.phase === 3 ? 0.58 : 0.36) * slowFactor;
        const nextDist = dist + (targetDist - dist) * Math.min(1, dt * 1.4);
        e.x = Math.cos(e.orbitAngle) * nextDist;
        e.y = Math.sin(e.orbitAngle) * nextDist;

        // Boss Attack Volleys
        e.bossVolleyCd -= dt * slowFactor;
        e.telegraph = e.bossVolleyCd < 0.75 ? e.bossVolleyCd : 0;
        if (e.bossVolleyCd <= 0) {
          e.bossVolleyCd = e.phase === 3 ? 1.85 : (e.phase === 2 ? 2.15 : 2.5);
          const aim = Math.atan2(-e.y, -e.x);
          if (e.phase >= 2) {
            // Fire giant PARRYABLE Golden Acorn!
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(aim) * 185,
              vy: Math.sin(aim) * 185,
              damage: 18,
              fromEnemy: true,
              goldenAcorn: true,
              life: 4.5
            });
            sound.play('acorn');
            if (!this.shownParryTip) {
              this.shownParryTip = true;
              this.spawnFloater(0, -82, this.t('parryTip'), '#FFE44D', 15, true);
            }
          }
          // Twin red stinger shots
          for (const off of [-0.26, 0.26]) {
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(aim + off) * 205,
              vy: Math.sin(aim + off) * 205,
              damage: 10,
              fromEnemy: true,
              life: 4.0
            });
          }
        }
        continue;
      }

      // Healer bug pulses heal to nearby allies
      if (e.healer) {
        e.healCd -= dt;
        if (e.healCd <= 0) {
          e.healCd = 2.8;
          for (const other of this.enemies) {
            if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 110) {
              other.hp = Math.min(other.maxHp, other.hp + 12);
            }
          }
          this.burstParticles(e.x, e.y, '#6BFF95', 8, 60);
        }
      }

      // Hopper bunny-hops!
      if (e.hopper) {
        e.hopTimer += dt * 4.5;
        e.hopZ = Math.max(0, Math.sin(e.hopTimer) * 26);
      }

      // Ranged enemies stop at orbit distance and spit parryable shots
      if (e.ranged && dist <= (e.stopRange || 205)) {
        e.fireCd -= dt * slowFactor;
        if (e.fireCd <= 0) {
          e.fireCd = e.fireRate || 2.35;
          const aim = Math.atan2(-e.y, -e.x);
          this.projectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(aim) * (e.projSpeed || 195),
            vy: Math.sin(aim) * (e.projSpeed || 195),
            damage: e.damage,
            fromEnemy: true,
            life: 4.0
          });
          if (!this.shownParryTip && this.wave >= 2) {
            this.shownParryTip = true;
            this.spawnFloater(0, -82, this.t('parryTip'), '#FFE44D', 14, true);
          }
        }
      } else {
        const moveSpd = e.speed * slowFactor * (e.hopper && e.hopZ > 4 ? 1.45 : 1);
        e.x += dirX * moveSpd * dt;
        e.y += dirY * moveSpd * dt;
      }

      // Check directional Shield Ally collision first (Tortoise / Porcupine-Tank!)
      const shieldSlot = this.checkShieldBlock(e.x, e.y, e.radius + 22);
      if (shieldSlot) {
        const sDef = ALLIES[shieldSlot.slot.id];
        const ang = Math.atan2(e.y, e.x);
        e.x += Math.cos(ang) * 46;
        e.y += Math.sin(ang) * 46;
        sound.play('boing');
        this.damageEnemy(e, 14, { color: '#73E4FF' });
        if (sDef.counterNova) this.firePorcupineNova(shieldSlot.pos.x, shieldSlot.pos.y, shieldSlot.slot.level);
        continue;
      }

      // Contact with Bulbo's pot!
      if (dist <= 44 + e.radius * 0.5) {
        this.hurtBulbo(e.damage);
        if (e.explodesOnHit) {
          this.burstParticles(e.x, e.y, '#FF6A1A', 22, 160);
          this.enemies.splice(i, 1);
        } else {
          // Bounce pest back so melee feels fair & readable
          e.x -= dirX * 56;
          e.y -= dirY * 56;
        }
      }
    }
  }

  checkShieldBlock(wx, wy, hitRadius) {
    for (let i = 0; i < this.slotCount; i++) {
      const slot = this.slots[i];
      if (!slot) continue;
      const def = ALLIES[slot.id];
      if (!def.blocksProjectiles) continue;
      const pos = this.getSlotWorldPos(i);
      const sx = pos.x + Math.cos(pos.angle) * 18;
      const sy = pos.y + Math.sin(pos.angle) * 18;
      if (Math.hypot(wx - sx, wy - sy) <= hitRadius) {
        return { slot, pos, index: i };
      }
    }
    return null;
  }

  firePorcupineNova(x, y, level) {
    const count = 10;
    const dmg = Math.round(18 * (1 + (level - 1) * 0.4));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      this.projectiles.push({
        x,
        y,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        damage: dmg,
        kind: 'needle',
        fromEnemy: false,
        pierce: 2,
        hitIds: new Set(),
        life: 0.9
      });
    }
    this.burstParticles(x, y, '#FFE44D', 14, 150);
  }

  updateChicks(dt) {
    for (let i = this.chicks.length - 1; i >= 0; i--) {
      const c = this.chicks[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.chicks.splice(i, 1);
        continue;
      }
      const target = this.findNearestEnemy(c.x, c.y, 460);
      if (target) {
        const a = Math.atan2(target.y - c.y, target.x - c.x);
        c.vx += Math.cos(a) * 680 * dt;
        c.vy += Math.sin(a) * 680 * dt;
        const spd = Math.hypot(c.vx, c.vy);
        if (spd > 260) {
          c.vx = (c.vx / spd) * 260;
          c.vy = (c.vy / spd) * 260;
        }
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      for (const e of this.enemies) {
        if (Math.hypot(e.x - c.x, e.y - c.y) <= e.radius + 12) {
          this.damageEnemy(e, c.damage, {
            heavy: c.kind === 'ice',
            status: c.kind === 'fire' ? 'burn' : (c.kind === 'ice' ? 'frost' : null)
          });
          this.burstParticles(c.x, c.y, c.kind === 'fire' ? '#FF6A1A' : '#FFE44D', 12, 110);
          sound.play('pop');
          this.chicks.splice(i, 1);
          break;
        }
      }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || Math.abs(p.x) > 680 || Math.abs(p.y) > 680) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy) {
        // Directional Shield Ally blocks & bounces shots!
        const shield = this.checkShieldBlock(p.x, p.y, p.goldenAcorn ? 34 : 28);
        if (shield) {
          const sDef = ALLIES[shield.slot.id];
          p.fromEnemy = false;
          p.kind = 'reflected';
          p.vx = -p.vx * 2.1;
          p.vy = -p.vy * 2.1;
          p.damage = p.goldenAcorn ? 95 : 28;
          p.hitIds = new Set();
          p.pierce = 1;
          sound.play('boing');
          this.burstParticles(p.x, p.y, '#73E4FF', 10, 120);
          if (sDef.counterNova) this.firePorcupineNova(shield.pos.x, shield.pos.y, shield.slot.level);
          continue;
        }

        // Hits Bulbo
        if (Math.hypot(p.x, p.y) <= 32) {
          this.hurtBulbo(p.damage);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Friendly projectile hitting enemies
      let consumed = false;
      for (const e of this.enemies) {
        if (p.hitIds && p.hitIds.has(e.uid)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 11) {
          p.hitIds?.add(e.uid);

          // Boss stun from parried Golden Acorn!
          if (p.stunsBoss && e.boss) {
            e.stunned = 3.5;
            this.hitstop = 0.07;
            this.shake = 12;
            this.spawnFloater(e.x, e.y - 68, 'STUNNED! 2x DMG!', '#FFE44D', 20, true);
            sound.play('parry');
          }

          // Splash vs single target
          if (p.splash > 0) {
            this.groundFx.push({
              x: p.x,
              y: p.y,
              radius: p.splash,
              life: 0.35,
              maxLife: 0.35,
              color: p.status === 'burn' ? 'rgba(255, 100, 26, ALPHA)' : (p.status === 'frost' ? 'rgba(105, 224, 255, ALPHA)' : 'rgba(255, 224, 92, ALPHA)'),
              ringColor: p.status === 'burn' ? 'rgba(255, 224, 72, ALPHA)' : 'rgba(255, 255, 255, ALPHA)'
            });
            for (const other of [...this.enemies]) {
              if (Math.hypot(other.x - p.x, other.y - p.y) <= p.splash + other.radius) {
                this.damageEnemy(other, p.damage, {
                  heavy: p.heavy,
                  status: p.status,
                  isRicochet: p.kind === 'acorn'
                });
              }
            }
            // Spawn Homing Mini-Chick on egg pop!
            if (p.spawnsChick || p.spawnsFireChick || p.spawnsIceChick) {
              const chickKind = p.spawnsFireChick ? 'fire' : (p.spawnsIceChick ? 'ice' : 'normal');
              const count = p.spawnsFireChick ? 2 : 1;
              for (let c = 0; c < count; c++) {
                this.chicks.push({
                  x: p.x + (Math.random() - 0.5) * 18,
                  y: p.y + (Math.random() - 0.5) * 18,
                  vx: (Math.random() - 0.5) * 140,
                  vy: (Math.random() - 0.5) * 140,
                  damage: Math.round(p.damage * 0.55),
                  kind: chickKind,
                  seed: Math.random() * 10,
                  life: 4.5
                });
              }
            }
            consumed = true;
            break;
          } else {
            this.damageEnemy(e, p.damage, {
              heavy: p.heavy,
              status: p.status,
              isRicochet: p.kind === 'acorn'
            });
            if (p.pushback && !e.boss) {
              const push = Math.atan2(e.y, e.x);
              e.x += Math.cos(push) * p.pushback;
              e.y += Math.sin(push) * p.pushback;
            }
          }

          // Ricochet bouncing acorns!
          if (p.bounces > 0) {
            p.bounces -= 1;
            const next = this.enemies.find((cand) => !p.hitIds.has(cand.uid) && Math.hypot(cand.x - p.x, cand.y - p.y) < 220);
            if (next) {
              const ang = Math.atan2(next.y - p.y, next.x - p.x);
              const spd = Math.hypot(p.vx, p.vy);
              p.vx = Math.cos(ang) * spd;
              p.vy = Math.sin(ang) * spd;
              sound.play('acorn');
              break;
            } else {
              consumed = true;
              break;
            }
          }

          p.pierce -= 1;
          if (p.pierce <= 0) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) this.projectiles.splice(i, 1);
    }
  }

  // --- DAMAGE + 4 LIVE ELEMENTAL CHAIN REACTIONS ---
  damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.hp <= 0) return;

    let dmg = rawDmg;
    if (e.boss && e.stunned > 0) dmg *= 2;
    if (opts.armorBreak) e.armor = 0;

    // Apply & check Elemental Chain Reactions!
    const st = opts.status;
    if (st === 'wet_frost') {
      e.wet = 4.0;
      e.frost = 3.2;
      if (e.frozen <= 0 && !e.boss) {
        e.frozen = 2.4;
        this.spawnFloater(e.x, e.y - 26, this.t('reactions.freeze'), '#8CEBFF', 14, true);
        this.burstParticles(e.x, e.y, '#9CF4FF', 14, 120);
        sound.play('frost');
      }
    } else if (st === 'wet') {
      e.wet = 4.2;
      if (e.frost > 0 && e.frozen <= 0 && !e.boss) {
        e.frozen = 2.4;
        this.spawnFloater(e.x, e.y - 26, this.t('reactions.freeze'), '#8CEBFF', 14, true);
        this.burstParticles(e.x, e.y, '#9CF4FF', 14, 120);
      }
      if (e.burn > 0) {
        // Reaction 3: BURN + WET = STEAM ARMOR-BREAK!
        e.burn = 0;
        e.armor = 0;
        dmg += 26;
        this.spawnFloater(e.x, e.y - 30, this.t('reactions.steam'), '#E8F7FF', 14, true);
        this.burstParticles(e.x, e.y, '#FFFFFF', 16, 130);
        sound.play('steam');
      }
    } else if (st === 'frost') {
      e.frost = 3.2;
      if (e.wet > 0 && e.frozen <= 0 && !e.boss) {
        // Reaction 1: WET + FROST = DEEP FREEZE!
        e.frozen = 2.4;
        this.spawnFloater(e.x, e.y - 26, this.t('reactions.freeze'), '#8CEBFF', 14, true);
        this.burstParticles(e.x, e.y, '#9CF4FF', 14, 120);
      }
    } else if (st === 'burn') {
      e.burn = 3.6;
      if (e.wet > 0) {
        e.wet = 0;
        e.armor = 0;
        dmg += 26;
        this.spawnFloater(e.x, e.y - 30, this.t('reactions.steam'), '#E8F7FF', 14, true);
        this.burstParticles(e.x, e.y, '#FFFFFF', 16, 130);
        sound.play('steam');
      }
    }

    // Reaction 2: FROZEN + HEAVY HIT = ICE SHATTER 2.5x!
    if (e.frozen > 0 && opts.heavy) {
      e.frozen = 0;
      dmg = Math.round(dmg * 2.5);
      this.hitstop = Math.max(this.hitstop, 0.035);
      this.shake = Math.max(this.shake, 6);
      this.spawnFloater(e.x, e.y - 34, this.t('reactions.shatter'), '#70ECFF', 16, true);
      this.burstParticles(e.x, e.y, '#B8F6FF', 22, 185);
      sound.play('shatter');
      sound.haptic('shatter');
      // Radial ice splinters damage nearby enemies
      for (const other of this.enemies) {
        if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 92) {
          other.hp -= Math.round(dmg * 0.45);
          other.frost = 2.5;
          other.hitFlash = 0.12;
        }
      }
    }

    // Reaction 4: BURN + RICOCHET = FIREWORK SPARK!
    if (e.burn > 0 && opts.isRicochet) {
      dmg += 14;
      this.spawnFloater(e.x, e.y - 28, this.t('reactions.spark'), '#FFD43B', 13, false);
      this.burstParticles(e.x, e.y, '#FF7D24', 12, 140);
      for (const other of this.enemies) {
        if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 88) {
          other.burn = 3.0;
          other.hp -= 10;
        }
      }
    }

    // Armor mitigation
    const finalDmg = Math.max(1, Math.round(dmg * (1 - (e.armor || 0))));
    e.hp -= finalDmg;
    e.hitFlash = 0.1;

    if (!opts.silent) {
      sound.play('hit');
      this.spawnFloater(e.x + (Math.random() - 0.5) * 14, e.y - e.radius, `${finalDmg}`, opts.color || '#FFFFFF', finalDmg >= 35 ? 16 : 13, finalDmg >= 45);
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);
      if (e.boss) this.bossRef = null;
      this.gold += e.gold;
      this.kills += 1;
      platform.track('kill');
      this.burstParticles(e.x, e.y, e.accent || '#FFE047', e.boss ? 55 : 14, e.boss ? 260 : 120);
      sound.play(e.boss ? 'bossEject' : 'pop');
    }
  }

  hurtBulbo(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.bulboHurt = 0.25;
    this.shake = Math.max(this.shake, 7);
    this.spawnFloater(0, -45, `-${amount}`, '#FF5252', 17, true);
    sound.play('hurt');
    sound.haptic('hurt');
  }

  burstParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      const life = 0.28 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 3 + Math.random() * 4.5,
        life,
        maxLife: life
      });
    }
  }

  spawnFloater(x, y, text, color = '#FFFFFF', size = 14, big = false) {
    this.floaters.push({
      x,
      y,
      text,
      color,
      size,
      big,
      life: big ? 1.15 : 0.72,
      maxLife: big ? 1.15 : 0.72
    });
  }

  updateParticlesAndFloaters(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.groundFx.length - 1; i >= 0; i--) {
      this.groundFx[i].life -= dt;
      if (this.groundFx[i].life <= 0) this.groundFx.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y -= (f.big ? 36 : 28) * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }
}
