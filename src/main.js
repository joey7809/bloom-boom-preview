// Bloom Boom! v10 — UI Controller, Responsive Pointer/Keyboard Controls & Boot Entry

import { ALLIES, FUSION_IDS, findFusionRecipe } from './data.js';
import { DioramaRenderer } from './renderer.js';
import { BloomGame } from './game.js';
import { platform } from './platform.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const renderer = new DioramaRenderer(canvas);

const dom = {
  titleOverlay: document.getElementById('title-overlay'),
  titleTagline: document.getElementById('title-tagline'),
  titleGuide: document.getElementById('title-guide'),
  btnPlay: document.getElementById('btn-play'),
  btnLangTitle: document.getElementById('btn-lang-title'),

  hudTop: document.getElementById('hud-top'),
  hudWave: document.getElementById('hud-wave'),
  hudHpBar: document.getElementById('hud-hp-fill'),
  hudHpText: document.getElementById('hud-hp-text'),
  hudGold: document.getElementById('hud-gold'),
  btnSpeed: document.getElementById('btn-speed'),
  btnMute: document.getElementById('btn-mute'),
  btnAlmanac: document.getElementById('btn-almanac'),
  btnPause: document.getElementById('btn-pause'),
  btnLangHud: document.getElementById('btn-lang-hud'),

  bossBar: document.getElementById('boss-bar'),
  bossName: document.getElementById('boss-name'),
  bossPhase: document.getElementById('boss-phase'),
  bossFill: document.getElementById('boss-hp-fill'),

  tipPill: document.getElementById('tip-pill'),
  toastEl: document.getElementById('toast-msg'),

  parryWrap: document.getElementById('parry-wrap'),
  btnParry: document.getElementById('btn-parry'),
  parryLabel: document.getElementById('parry-label'),
  parrySub: document.getElementById('parry-sub'),
  parryRing: document.getElementById('parry-cd-fill'),

  shopPanel: document.getElementById('shop-panel'),
  shopTitle: document.getElementById('shop-title'),
  shopSub: document.getElementById('shop-sub'),
  shopFuseBanner: document.getElementById('shop-fuse-banner'),
  shopCardsWrap: document.getElementById('shop-cards'),
  btnReroll: document.getElementById('btn-reroll'),
  btnHeal: document.getElementById('btn-heal'),
  btnUnlockSlot: document.getElementById('btn-unlock-slot'),
  btnNextWave: document.getElementById('btn-next-wave'),
  recycleZone: document.getElementById('recycle-zone'),

  almanacModal: document.getElementById('almanac-modal'),
  almanacTitle: document.getElementById('almanac-title'),
  almanacSub: document.getElementById('almanac-sub'),
  almanacList: document.getElementById('almanac-list'),
  btnCloseAlmanac: document.getElementById('btn-close-almanac'),

  pauseModal: document.getElementById('pause-modal'),
  pauseTitle: document.getElementById('pause-title'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  pauseMetrics: document.getElementById('pause-metrics'),

  endModal: document.getElementById('end-modal'),
  endTitle: document.getElementById('end-title'),
  endSub: document.getElementById('end-sub'),
  endStats: document.getElementById('end-stats'),
  btnEndPrimary: document.getElementById('btn-end-primary'),
  btnEndSecondary: document.getElementById('btn-end-secondary')
};

let toastTimer = null;
function showToast(msg) {
  dom.toastEl.textContent = msg;
  dom.toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toastEl.classList.remove('show'), 2100);
}

const game = new BloomGame(renderer, {
  syncAll: () => syncAllUI(),
  syncHud: () => syncHudOnly(),
  toast: (msg) => showToast(msg)
});

// Expose clean debug/test hook for QA automation
window.__BLOOM_GAME__ = game;

function isTouchDevice() {
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
}

// --- RESPONSIVE RESIZE OBSERVER (FULL-BLEED DESKTOP 16:9 + MOBILE PORTRAIT) ---
function handleResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
  dom.titleGuide.textContent = isTouchDevice() ? game.t('howToPlayMobile') : game.t('howToPlayDesktop');
}
window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(handleResize).observe(document.body);
}

// --- HUD & OVERLAY SYNC ---
function syncHudOnly() {
  const wavePrefix = game.endless
    ? game.t('endlessWave')
    : (game.waveDef?.isBoss ? game.t('bossWave') : game.t('wave'));
  dom.hudWave.textContent = `${wavePrefix} ${game.wave}${game.endless ? '' : '/8'}`;
  dom.hudGold.textContent = `${game.gold}`;

  const hpPct = Math.max(0, Math.min(100, (game.hp / game.maxHp) * 100));
  dom.hudHpBar.style.width = `${hpPct}%`;
  dom.hudHpBar.style.background = hpPct > 50 ? '#5CE349' : (hpPct > 25 ? '#FFC83D' : '#FF4747');
  dom.hudHpText.textContent = `${Math.ceil(game.hp)}/${game.maxHp}`;

  // Boss Bar
  if (game.bossRef && game.mode === 'PLAYING') {
    dom.bossBar.classList.remove('hidden');
    dom.bossName.textContent = game.t('bossNames.orugon');
    dom.bossPhase.textContent = game.t(`bossNames.phase${game.bossRef.phase}`);
    dom.bossFill.style.width = `${Math.max(0, (game.bossRef.hp / game.bossRef.maxHp) * 100)}%`;
  } else {
    dom.bossBar.classList.add('hidden');
  }

  // Parry button cooldown ring
  const ready = game.parryCd <= 0;
  dom.btnParry.classList.toggle('ready', ready);
  dom.btnParry.disabled = !ready;
  dom.parryLabel.textContent = ready ? game.t('parryReady') : `${game.parryCd.toFixed(1)}s`;
  dom.parrySub.textContent = isTouchDevice() ? game.t('parryTap') : game.t('parryKey');
  const cdPct = ready ? 100 : Math.max(0, 100 - (game.parryCd / game.parryMaxCd) * 100);
  dom.parryRing.style.width = `${cdPct}%`;

  // Early spin prompt (disappears as soon as player rotates!)
  if (game.mode === 'PLAYING' && game.wave === 1 && !game.hasSpunOnce) {
    dom.tipPill.textContent = isTouchDevice() ? game.t('firstSpinTipTouch') : game.t('firstSpinTip');
    dom.tipPill.classList.remove('hidden');
  } else {
    dom.tipPill.classList.add('hidden');
  }
}

function renderShopCards() {
  dom.shopCardsWrap.innerHTML = '';
  const ownedIds = game.slots.filter(Boolean).map((s) => s.id);

  game.shopCards.forEach((card, idx) => {
    const def = ALLIES[card.allyId];
    const canAfford = game.gold >= def.cost;
    const canFuse = ownedIds.some((oid) => findFusionRecipe(oid, card.allyId));
    const canUpgrade = game.slots.some((s) => s && s.id === card.allyId && s.level < 3);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'shop-card' +
      (card.bought ? ' bought' : '') +
      (!canAfford && !card.bought ? ' cant-afford' : '') +
      (canFuse && !card.bought ? ' can-fuse' : '') +
      (game.selectedShopIndex === idx ? ' selected' : '');
    el.dataset.shopIndex = String(idx);

    const badgeHtml = canFuse && !card.bought
      ? `<span class="card-badge fuse">${game.t('fuseBadge')}</span>`
      : (canUpgrade && !card.bought ? `<span class="card-badge upg">${game.t('upgradeBadge')}</span>` : '');

    el.innerHTML = `
      ${badgeHtml}
      <div class="card-top">
        <span class="card-emoji" style="border-color:${def.color}">${def.emoji}</span>
        <span class="card-cost">${def.cost}G</span>
      </div>
      <div class="card-name">${def.name[game.locale]}</div>
      <div class="card-role">${def.role[game.locale]}</div>
    `;

    // Start Drag-and-Drop directly from shop card!
    el.addEventListener('pointerdown', (ev) => {
      if (card.bought || game.mode !== 'SHOP') return;
      if (game.gold < def.cost) {
        showToast(game.t('notEnoughGold'));
        return;
      }
      ev.preventDefault();
      sound.unlock();
      game.selectedShopIndex = idx;
      const liftY = ev.pointerType === 'touch' ? -56 : 0;
      game.dragItem = { source: 'shop', shopIndex: idx, allyId: card.allyId, level: 1, cost: def.cost, startX: ev.clientX, startY: ev.clientY, moved: false };
      game.dragWorldPos = renderer.screenToWorld(ev.clientX, ev.clientY + liftY, game.camOffsetY);
      renderShopCards();
    });

    dom.shopCardsWrap.appendChild(el);
  });

  // Update action buttons
  dom.btnReroll.textContent = `${game.t('reroll')} (${game.rerollCost}G)`;
  dom.btnReroll.disabled = game.gold < game.rerollCost;

  dom.btnHeal.textContent = `${game.t('healBulbo')} (14G)`;
  dom.btnHeal.disabled = game.gold < 14 || game.hp >= game.maxHp;

  if (game.slotCount >= 8) {
    dom.btnUnlockSlot.textContent = `${game.t('unlockSlot')} (${game.t('maxLevel')})`;
    dom.btnUnlockSlot.disabled = true;
  } else {
    const uCost = game.getUnlockSocketCost();
    dom.btnUnlockSlot.textContent = `${game.t('unlockSlot')} ${game.slotCount}/8 (${uCost}G)`;
    dom.btnUnlockSlot.disabled = game.gold < uCost;
  }

  dom.btnNextWave.textContent = `${game.t('nextWave')} ${game.wave + 1} ▶`;

  // Show first-fusion hint banner after Wave 1 until the player discovers a fusion!
  const showHint = game.wave === 1 && game.discoveredFusions.size === 0;
  dom.shopFuseBanner.textContent = game.t('fuseHintBanner');
  dom.shopFuseBanner.classList.toggle('hidden', !showHint);
}

function renderAlmanac() {
  dom.almanacTitle.textContent = game.t('almanacTitle');
  dom.almanacSub.textContent = game.t('almanacSub');
  dom.almanacList.innerHTML = '';

  for (const fid of FUSION_IDS) {
    const f = ALLIES[fid];
    const a = ALLIES[f.recipe[0]];
    const b = ALLIES[f.recipe[1]];
    const unlocked = game.discoveredFusions.has(fid);
    const row = document.createElement('div');
    row.className = 'almanac-row' + (unlocked ? ' unlocked' : '');
    row.innerHTML = `
      <div class="almanac-recipe">
        <span class="pill">${a.emoji} ${a.name[game.locale]}</span>
        <span class="plus">+</span>
        <span class="pill">${b.emoji} ${b.name[game.locale]}</span>
        <span class="arrow">→</span>
        <span class="pill result" style="background:${f.color}">${f.emoji} ${f.name[game.locale]}</span>
      </div>
      <div class="almanac-desc">${f.role[game.locale]} ${unlocked ? `<em>— "${f.lore[game.locale]}"</em>` : ''}</div>
    `;
    dom.almanacList.appendChild(row);
  }
}

function renderMetricsHtml() {
  const s = platform.getSummary();
  const mins = Math.floor(s.durationSec / 60);
  const secs = String(s.durationSec % 60).padStart(2, '0');
  const ff = s.firstFusionSec === null ? '—' : `${s.firstFusionSec}s`;
  return `
    <div class="metric-grid">
      <div><span>${game.t('statsLabels.duration')}</span><strong>${mins}:${secs}</strong></div>
      <div><span>${game.t('statsLabels.waves')}</span><strong>${s.bestWave}</strong></div>
      <div><span>${game.t('statsLabels.fusions')}</span><strong>${s.fusionsCount}</strong></div>
      <div><span>${game.t('statsLabels.firstFusion')}</span><strong>${ff}</strong></div>
      <div><span>${game.t('statsLabels.parries')}</span><strong>${s.parriesCount}</strong></div>
      <div><span>${game.t('statsLabels.kills')}</span><strong>${s.killsCount}</strong></div>
    </div>
  `;
}

function syncAllUI() {
  // Language labels
  dom.titleTagline.textContent = game.t('titleTagline');
  dom.btnPlay.textContent = game.t('playNow');
  dom.btnLangTitle.textContent = game.locale.toUpperCase();
  dom.btnLangHud.textContent = game.locale.toUpperCase();
  dom.btnAlmanac.textContent = `📖 ${game.t('almanac')} (${game.discoveredFusions.size}/${FUSION_IDS.length})`;
  dom.btnSpeed.textContent = `${game.speedMult}x`;
  dom.btnMute.textContent = sound.isMuted ? '🔇' : '🔊';
  dom.shopTitle.textContent = game.t('shopTitle');
  dom.shopSub.textContent = game.t('shopSub');
  dom.recycleZone.textContent = `♻️ ${game.t('sellHint')}`;
  dom.pauseTitle.textContent = game.t('pauseTitle');
  dom.btnResume.textContent = game.t('resume');
  dom.btnRestartPause.textContent = game.t('restart');

  handleResize();

  // Overlays visibility
  dom.titleOverlay.classList.toggle('hidden', game.mode !== 'TITLE');
  dom.hudTop.classList.toggle('hidden', game.mode === 'TITLE');
  dom.parryWrap.classList.toggle('hidden', game.mode !== 'PLAYING');
  dom.shopPanel.classList.toggle('hidden', game.mode !== 'SHOP');
  dom.pauseModal.classList.toggle('hidden', game.mode !== 'PAUSED');
  dom.endModal.classList.toggle('hidden', game.mode !== 'VICTORY' && game.mode !== 'GAMEOVER');

  if (game.mode === 'SHOP') {
    renderShopCards();
  }
  if (game.mode === 'PAUSED') {
    dom.pauseMetrics.innerHTML = renderMetricsHtml();
  }
  if (game.mode === 'VICTORY') {
    dom.endTitle.textContent = `🏆 ${game.t('victoryTitle')}`;
    dom.endSub.textContent = game.t('victorySub');
    dom.endStats.innerHTML = renderMetricsHtml();
    dom.btnEndPrimary.textContent = game.t('enterEndless');
    dom.btnEndSecondary.textContent = game.t('playAgain');
    dom.btnEndSecondary.classList.remove('hidden');
  } else if (game.mode === 'GAMEOVER') {
    dom.endTitle.textContent = `🥀 ${game.t('gameoverTitle')}`;
    dom.endSub.textContent = game.t('gameoverSub');
    dom.endStats.innerHTML = renderMetricsHtml();
    dom.btnEndPrimary.textContent = game.t('retryWave');
    dom.btnEndSecondary.textContent = game.t('rewardedRevive');
    dom.btnEndSecondary.classList.toggle('hidden', game.reviveUsed);
  }

  syncHudOnly();
}

// --- UNIFIED POINTER / TOUCH / MOUSE / KEYBOARD CONTROLS ---
let rotatingPointerId = null;
let lastSpinAngle = 0;

canvas.addEventListener('pointerdown', (ev) => {
  sound.unlock();
  const rect = canvas.getBoundingClientRect();
  const sx = ev.clientX - rect.left;
  const sy = ev.clientY - rect.top;
  const world = renderer.screenToWorld(sx, sy, game.camOffsetY);

  // Right-click triggers Bark-Parry on Desktop!
  if (ev.button === 2 && game.mode === 'PLAYING') {
    game.triggerParry();
    return;
  }

  // Clickable patio ambient gags work anytime in Playing or Shop!
  if ((game.mode === 'PLAYING' || game.mode === 'SHOP') && game.tryClickGag(world.x, world.y)) {
    return;
  }

  if (game.mode === 'SHOP') {
    const slotIdx = game.findNearestSlotIndex(world.x, world.y, 44);
    // Click-to-place/fuse fallback if a shop card is currently selected!
    if (game.selectedShopIndex >= 0 && slotIdx >= 0) {
      const card = game.shopCards[game.selectedShopIndex];
      if (card && !card.bought) {
        const ok = game.tryDropOnSocket(slotIdx, {
          source: 'shop',
          shopIndex: game.selectedShopIndex,
          allyId: card.allyId,
          level: 1
        });
        if (ok) {
          game.selectedShopIndex = -1;
          return;
        }
      }
    }
    // Drag existing ring ally to swap, merge, fuse, or recycle!
    if (slotIdx >= 0 && game.slots[slotIdx]) {
      const liftY = ev.pointerType === 'touch' ? -56 : 0;
      game.dragItem = {
        source: 'slot',
        fromSlotIndex: slotIdx,
        allyId: game.slots[slotIdx].id,
        level: game.slots[slotIdx].level,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false
      };
      game.dragWorldPos = renderer.screenToWorld(sx, sy + liftY, game.camOffsetY);
      dom.recycleZone.classList.add('active');
      return;
    }
  }

  if (game.mode === 'PLAYING') {
    rotatingPointerId = ev.pointerId;
    canvas.setPointerCapture?.(ev.pointerId);
    lastSpinAngle = Math.atan2(world.y, world.x);
    game.hasSpunOnce = true;
  }
});

window.addEventListener('pointermove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const sx = ev.clientX - rect.left;
  const sy = ev.clientY - rect.top;

  if (game.dragItem) {
    const liftY = ev.pointerType === 'touch' ? -56 : 0;
    const w = renderer.screenToWorld(sx, sy + liftY, game.camOffsetY);
    game.dragWorldPos = w;
    if (Math.hypot(ev.clientX - game.dragItem.startX, ev.clientY - game.dragItem.startY) > 10) {
      game.dragItem.moved = true;
    }
    game.hoverSlotIndex = game.findNearestSlotIndex(w.x, w.y, 48);
    return;
  }

  if (rotatingPointerId === ev.pointerId && game.mode === 'PLAYING') {
    const w = renderer.screenToWorld(sx, sy, game.camOffsetY);
    const curAngle = Math.atan2(w.y, w.x);
    let delta = curAngle - lastSpinAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    game.ringAngle += delta;
    game.ringVel = delta * 35;
    lastSpinAngle = curAngle;
  }
});

window.addEventListener('pointerup', (ev) => {
  if (rotatingPointerId === ev.pointerId) {
    rotatingPointerId = null;
  }

  if (game.dragItem) {
    const item = game.dragItem;
    const rect = canvas.getBoundingClientRect();
    const liftY = ev.pointerType === 'touch' ? -56 : 0;
    const w = renderer.screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top + liftY, game.camOffsetY);

    // Check recycle zone drop for existing ring allies
    const recRect = dom.recycleZone.getBoundingClientRect();
    const overRecycle = item.source === 'slot' &&
      ev.clientX >= recRect.left && ev.clientX <= recRect.right &&
      ev.clientY >= recRect.top && ev.clientY <= recRect.bottom;

    if (overRecycle) {
      game.recycleSlot(item.fromSlotIndex);
    } else if (item.moved) {
      const targetSlot = game.findNearestSlotIndex(w.x, w.y, 54);
      if (targetSlot >= 0) {
        const ok = game.tryDropOnSocket(targetSlot, item);
        if (ok) game.selectedShopIndex = -1;
      }
    }

    game.dragItem = null;
    game.dragWorldPos = null;
    game.hoverSlotIndex = -1;
    dom.recycleZone.classList.remove('active');
  }
});

canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') game.keys.left = true;
  if (ev.code === 'ArrowRight' || ev.code === 'KeyD') game.keys.right = true;
  if (ev.code === 'Space') {
    if (game.mode === 'PLAYING') {
      ev.preventDefault();
      game.triggerParry();
    }
  }
  if (ev.code === 'Escape' || ev.code === 'KeyP') {
    if (game.mode === 'PLAYING') {
      game.mode = 'PAUSED';
      platform.gameplayStop();
      syncAllUI();
    } else if (game.mode === 'PAUSED') {
      game.mode = 'PLAYING';
      platform.gameplayStart();
      syncAllUI();
    }
  }
});

window.addEventListener('keyup', (ev) => {
  if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') game.keys.left = false;
  if (ev.code === 'ArrowRight' || ev.code === 'KeyD') game.keys.right = false;
});

// --- BUTTON HANDLERS ---
dom.btnPlay.addEventListener('click', () => {
  game.startNewRun();
});

const toggleLang = () => game.setLocale(game.locale === 'en' ? 'es' : 'en');
dom.btnLangTitle.addEventListener('click', toggleLang);
dom.btnLangHud.addEventListener('click', toggleLang);

dom.btnSpeed.addEventListener('click', () => {
  const speeds = [1, 1.5, 2];
  const next = speeds[(speeds.indexOf(game.speedMult) + 1) % speeds.length];
  game.speedMult = next;
  dom.btnSpeed.textContent = `${next}x`;
  sound.play('pop');
});

dom.btnMute.addEventListener('click', () => {
  sound.toggleMute();
  dom.btnMute.textContent = sound.isMuted ? '🔇' : '🔊';
});

dom.btnParry.addEventListener('click', () => game.triggerParry());

dom.btnAlmanac.addEventListener('click', () => {
  renderAlmanac();
  dom.almanacModal.classList.remove('hidden');
});
dom.btnCloseAlmanac.addEventListener('click', () => {
  dom.almanacModal.classList.add('hidden');
});

dom.btnPause.addEventListener('click', () => {
  if (game.mode === 'PLAYING' || game.mode === 'SHOP') {
    game._prevMode = game.mode;
    game.mode = 'PAUSED';
    platform.gameplayStop();
    syncAllUI();
  }
});

dom.btnResume.addEventListener('click', async () => {
  const targetMode = game._prevMode || 'PLAYING';
  // Poki commercialBreak rule: only when exiting pause back to gameplay
  if (targetMode === 'PLAYING') {
    await platform.commercialBreak(() => sound.suspendForAd(), () => sound.resumeAfterAd());
    platform.gameplayStart();
  }
  game.mode = targetMode;
  syncAllUI();
});

dom.btnRestartPause.addEventListener('click', () => {
  game.startNewRun();
});

dom.btnReroll.addEventListener('click', () => game.rerollShop());
dom.btnHeal.addEventListener('click', () => game.healBulbo());
dom.btnUnlockSlot.addEventListener('click', () => game.unlockExtraSocket());
dom.btnNextWave.addEventListener('click', () => {
  game.startWave(game.wave + 1);
});

dom.btnEndPrimary.addEventListener('click', () => {
  if (game.mode === 'VICTORY') {
    game.endless = true;
    game.hp = game.maxHp;
    game.enterShop();
  } else {
    game.startNewRun();
  }
});

dom.btnEndSecondary.addEventListener('click', async () => {
  if (game.mode === 'VICTORY') {
    game.startNewRun();
  } else if (game.mode === 'GAMEOVER' && !game.reviveUsed) {
    const ok = await platform.rewardedBreak(() => sound.suspendForAd(), () => sound.resumeAfterAd());
    if (ok) {
      game.reviveUsed = true;
      game.hp = Math.round(game.maxHp * 0.65);
      game.startWave(game.wave);
    }
  }
});

// --- BOOT ---
let lastFrame = performance.now();
function loop(now) {
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;
  game.update(dt);
  renderer.render(game);
  requestAnimationFrame(loop);
}

platform.init().then(() => {
  handleResize();
  syncAllUI();
  platform.loadingFinished();
  requestAnimationFrame(loop);
});
