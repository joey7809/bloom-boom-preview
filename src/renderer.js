// Sunlit Storybook Toy-Diorama 2.5D Canvas Renderer
// Cohesive warm comic-ink outlines (#2B1A12), soft specular highlights, articulated attacks,
// eye tracking, cobblestone patio diorama, sunlight mood transitions, and clickable ambient gags.

import { ALLIES, findFusionRecipe } from './data.js';

const INK = '#2B1A12';

function strokeFill(ctx, fill, lineW = 2.6, stroke = INK) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lineW > 0) {
    ctx.lineWidth = lineW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawEye(ctx, x, y, r, lookX = 0, lookY = 0, angry = false, happy = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  strokeFill(ctx, '#FFFFFF', 1.8);

  if (happy) {
    ctx.beginPath();
    ctx.arc(x, y + r * 0.15, r * 0.55, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const px = x + lookX * r * 0.34;
  const py = y + lookY * r * 0.34;
  ctx.beginPath();
  ctx.arc(px, py, r * 0.54, 0, Math.PI * 2);
  ctx.fillStyle = '#1E1410';
  ctx.fill();

  // Sparkling catchlight
  ctx.beginPath();
  ctx.arc(px - r * 0.2, py - r * 0.22, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (angry) {
    ctx.beginPath();
    ctx.moveTo(x - r * 1.05, y - r * 0.85);
    ctx.lineTo(x + r * 1.05, y - r * 0.35);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

export class DioramaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.cx = 640;
    this.cy = 360;
    this.scale = 1;
    this.cobbles = this.buildCobbles();
    this.decorFlowers = this.buildDecorFlowers();
    this.dandelions = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 173) % 1000,
      y: (i * 257) % 700,
      vx: 10 + (i % 4) * 5,
      vy: -5 - (i % 3) * 3,
      phase: i * 1.1,
      r: 3 + (i % 3)
    }));
  }

  buildCobbles() {
    const stones = [];
    const rings = [
      { r: 52, n: 8, w: 28, h: 18 },
      { r: 88, n: 14, w: 30, h: 20 },
      { r: 124, n: 20, w: 32, h: 20 },
      { r: 158, n: 24, w: 30, h: 18 }
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + (ring.r * 0.01);
        const shade = ((i * 37 + ring.r) % 3);
        const colors = ['#DCC099', '#CFAF85', '#C4A074'];
        stones.push({
          a,
          r: ring.r,
          w: ring.w,
          h: ring.h,
          color: colors[shade]
        });
      }
    }
    return stones;
  }

  buildDecorFlowers() {
    const list = [];
    const colors = ['#FFE156', '#FF7AA2', '#FFF8E7', '#78C8FF', '#FF9F45'];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 205 + ((i * 67) % 190);
      list.push({
        x: Math.cos(a) * dist * 1.25,
        y: Math.sin(a) * dist * 0.92,
        color: colors[i % colors.length],
        size: 5 + (i % 4) * 1.5,
        phase: i * 0.7
      });
    }
    return list;
  }

  resize(w, h) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, w);
    this.height = Math.max(300, h);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    // World coordinate space: centered at (0,0), playable arena radius ~360 units
    const isPortrait = this.height > this.width * 1.05;
    const minDim = Math.min(this.width, this.height);
    // Keep ring & outer threat margin comfortable in both 16:9 desktop and 9:19 portrait
    this.scale = isPortrait ? Math.max(0.56, minDim / 520) : Math.max(0.68, minDim / 690);
    this.cx = this.width * 0.5;
    // Slight upward offset in shop mode on mobile handled dynamically in render()
    this.cy = isPortrait ? this.height * 0.48 : this.height * 0.52;
  }

  screenToWorld(sx, sy, shopOffsetY = 0) {
    return {
      x: (sx - this.cx) / this.scale,
      y: (sy - (this.cy + shopOffsetY)) / this.scale
    };
  }

  worldToScreen(wx, wy, shopOffsetY = 0) {
    return {
      x: this.cx + wx * this.scale,
      y: this.cy + shopOffsetY + wy * this.scale
    };
  }

  render(state) {
    const ctx = this.ctx;
    const t = state.time;

    // Smooth camera nudge up when Shop drawer is open on portrait screens
    const isPortrait = this.height > this.width * 1.05;
    const targetShopOffset = state.mode === 'SHOP' ? (isPortrait ? -this.height * 0.14 : -this.height * 0.08) : 0;
    state.camOffsetY += (targetShopOffset - state.camOffsetY) * 0.16;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera micro-shake
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0.2) {
      shakeX = (Math.random() - 0.5) * state.shake * 2;
      shakeY = (Math.random() - 0.5) * state.shake * 2;
    }

    // 1. Sunlit Meadow Lawn Background (full bleed)
    this.drawMeadowBackdrop(ctx, state, t);

    // Enter World Space
    ctx.save();
    ctx.translate(this.cx + shakeX, this.cy + state.camOffsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // 2. Cobblestone Patio, Wooden Fence, Flowerbeds & Clickable Gags
    this.drawYardDiorama(ctx, state, t);
    this.drawClickableGags(ctx, state, t);

    // 3. Golden Orbital Ring + Sockets + Drag Fusion Guides
    this.drawOrbitalRing(ctx, state, t);

    // 4. Ground AoE / Water / Scorch Decals & Telegraph Shadows
    this.drawGroundEffects(ctx, state, t);

    // 5. Enemies (sorted slightly by Y for 2.5D depth)
    const sortedEnemies = [...state.enemies].sort((a, b) => a.y - b.y);
    for (const enemy of sortedEnemies) {
      this.drawEnemy(ctx, enemy, t);
    }

    // 6. Friendly Homing Chicks
    for (const chick of state.chicks) {
      this.drawChick(ctx, chick, t);
    }

    // 7. Bulbo Center Hero
    this.drawBulbo(ctx, state, t);

    // 8. Ring Allies & Superfusions
    for (let i = 0; i < state.slotCount; i++) {
      const slot = state.slots[i];
      if (!slot) continue;
      const pos = state.getSlotWorldPos(i);
      this.drawAlly(ctx, slot, pos.x, pos.y, pos.angle, state, t);
    }

    // 9. Projectiles & Beams
    this.drawProjectiles(ctx, state, t);

    // 10. Parry Shockwave & Particles
    this.drawParryWave(ctx, state);
    this.drawParticles(ctx, state);

    // 11. Floating Comic Damage & Elemental Callouts
    this.drawFloaters(ctx, state);

    // 12. Dragging Ghost Preview (when dragging card or swapping socket)
    if (state.dragItem) {
      this.drawDragGhost(ctx, state, t);
    }

    ctx.restore(); // exit world space

    // 13. Warm Sunlight God-Rays & Mood Tint Overlay (0 MB procedural shader vibe)
    this.drawMoodOverlay(ctx, state, t);

    ctx.restore();
  }

  drawMeadowBackdrop(ctx, state, t) {
    const grad = ctx.createRadialGradient(
      this.cx, this.cy, 40,
      this.cx, this.cy, Math.max(this.width, this.height) * 0.78
    );
    if (state.mood === 'sunset') {
      grad.addColorStop(0, '#78AD47');
      grad.addColorStop(0.55, '#548C37');
      grad.addColorStop(1, '#345D26');
    } else if (state.mood === 'afternoon') {
      grad.addColorStop(0, '#7AC24E');
      grad.addColorStop(0.55, '#579E3A');
      grad.addColorStop(1, '#387028');
    } else {
      grad.addColorStop(0, '#85CD55');
      grad.addColorStop(0.55, '#5DA93D');
      grad.addColorStop(1, '#3B782A');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Soft mowed lawn diagonal stripes for crisp PvZ/Storybook charm
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 220, 0.045)';
    const stripeW = 68;
    for (let x = -this.height; x < this.width + this.height; x += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + stripeW, 0);
      ctx.lineTo(x + stripeW - this.height * 0.45, this.height);
      ctx.lineTo(x - this.height * 0.45, this.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Floating dandelion seeds across viewport
    ctx.save();
    for (const d of this.dandelions) {
      const px = ((d.x + t * d.vx) % (this.width + 80)) - 40;
      const py = ((d.y + t * d.vy + Math.sin(t * 1.4 + d.phase) * 18 + this.height * 2) % (this.height + 60)) - 30;
      ctx.fillStyle = 'rgba(255, 252, 232, 0.55)';
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(px, py, d.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawYardDiorama(ctx, state, t) {
    // Cozy wooden picket fence along upper perimeter + lush corner garden bushes
    ctx.save();
    const fenceY = -282;
    ctx.fillStyle = '#B77B4B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (let fx = -660; fx <= 660; fx += 52) {
      ctx.beginPath();
      ctx.moveTo(fx - 21, fenceY + 32);
      ctx.lineTo(fx - 21, fenceY - 12);
      ctx.lineTo(fx, fenceY - 26);
      ctx.lineTo(fx + 21, fenceY - 12);
      ctx.lineTo(fx + 21, fenceY + 32);
      ctx.closePath();
      ctx.fillStyle = (Math.abs(fx) % 104 === 0) ? '#C98C59' : '#B57848';
      ctx.fill();
      ctx.stroke();
    }
    // Fence cross-rail
    ctx.fillStyle = '#9C6236';
    ctx.fillRect(-680, fenceY + 5, 1360, 13);
    ctx.strokeRect(-680, fenceY + 5, 1360, 13);

    // Lush storybook leafy flowerbed bushes in yard corners (matching cover_16x9 warmth!)
    const bushes = [
      { x: -420, y: -235, r: 44, fl: '#FF7AA2' },
      { x: -365, y: -250, r: 34, fl: '#FFE156' },
      { x: 420, y: -230, r: 46, fl: '#FFE156' },
      { x: 365, y: -248, r: 32, fl: '#FF9F45' },
      { x: -435, y: 215, r: 42, fl: '#78C8FF' },
      { x: 435, y: 210, r: 44, fl: '#FF7AA2' }
    ];
    for (const b of bushes) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      strokeFill(ctx, '#387D2B', 2.8);
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.28, b.y - b.r * 0.22, b.r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#4EA339';
      ctx.fill();
      // Little blooms on bush
      ctx.fillStyle = b.fl;
      ctx.beginPath();
      ctx.arc(b.x - 10, b.y - 6, 5.5, 0, Math.PI * 2);
      ctx.arc(b.x + 12, b.y + 4, 5, 0, Math.PI * 2);
      ctx.arc(b.x + 2, b.y - 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft grass tufts & wildflowers around outer meadow
    for (const fl of this.decorFlowers) {
      const sway = Math.sin(t * 2.2 + fl.phase) * 2.5;
      ctx.save();
      ctx.translate(fl.x + sway, fl.y);
      ctx.fillStyle = '#3A7426';
      ctx.beginPath();
      ctx.ellipse(0, 3, fl.size * 1.2, fl.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fl.color;
      ctx.beginPath();
      ctx.arc(0, 0, fl.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF7C2';
      ctx.beginPath();
      ctx.arc(0, 0, fl.size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Outer patio rim shadow & dirt trim
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 4, 180, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(35, 22, 10, 0.26)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 174, 0, Math.PI * 2);
    strokeFill(ctx, '#8A6748', 3.4);

    // Inner stone base
    ctx.beginPath();
    ctx.arc(0, 0, 168, 0, Math.PI * 2);
    ctx.fillStyle = '#B8946B';
    ctx.fill();

    // Individual cobblestones
    for (const s of this.cobbles) {
      ctx.save();
      ctx.rotate(s.a);
      ctx.translate(s.r, 0);
      ctx.beginPath();
      ctx.roundRect(-s.h * 0.5, -s.w * 0.5, s.h, s.w, 6);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#755338';
      ctx.stroke();
      ctx.restore();
    }

    // Subtle patio highlight
    const pGrad = ctx.createRadialGradient(-45, -55, 10, 0, 0, 170);
    pGrad.addColorStop(0, 'rgba(255, 248, 212, 0.24)');
    pGrad.addColorStop(1, 'rgba(92, 58, 28, 0.14)');
    ctx.beginPath();
    ctx.arc(0, 0, 168, 0, Math.PI * 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.restore();
  }

  drawClickableGags(ctx, state, t) {
    for (const gag of state.gags) {
      const bounce = gag.wobble > 0 ? Math.sin(gag.wobble * 28) * gag.wobble * 14 : 0;
      const scalePop = 1 + Math.max(0, gag.wobble) * 0.22;
      ctx.save();
      ctx.translate(gag.x, gag.y);
      ctx.scale(scalePop, 2 - scalePop);
      ctx.rotate(bounce * 0.04);

      // Ground shadow
      ctx.fillStyle = 'rgba(25,18,10,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      if (gag.id === 'gnome') {
        // Wobbly classic backyard garden gnome
        ctx.beginPath();
        ctx.roundRect(-11, -4, 22, 18, 7);
        strokeFill(ctx, '#3980C7', 2.4);
        // Fluffy white beard
        ctx.beginPath();
        ctx.arc(0, -4, 10, 0, Math.PI);
        strokeFill(ctx, '#FFFDF5', 2.2);
        // Nose
        ctx.beginPath();
        ctx.arc(0, -6, 3.6, 0, Math.PI * 2);
        strokeFill(ctx, '#F7B88F', 1.8);
        // Tall red pointy hat
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.lineTo(0, -30);
        ctx.lineTo(12, -8);
        ctx.closePath();
        strokeFill(ctx, '#E83F33', 2.4);
      } else if (gag.id === 'sprinkler') {
        // Brass spinning lawn sprinkler
        ctx.beginPath();
        ctx.ellipse(0, 8, 16, 7, 0, 0, Math.PI * 2);
        strokeFill(ctx, '#D9A736', 2.2);
        ctx.save();
        ctx.rotate(t * (gag.wobble > 0 ? 18 : 2.5));
        ctx.beginPath();
        ctx.roundRect(-18, -3, 36, 6, 3);
        strokeFill(ctx, '#F2C94C', 2.2);
        ctx.restore();
        if (gag.wobble > 0) {
          ctx.strokeStyle = '#6AE2FF';
          ctx.lineWidth = 2.4;
          for (let k = 0; k < 6; k++) {
            const a = t * 14 + k * (Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
            ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
            ctx.stroke();
          }
        }
      } else if (gag.id === 'snail') {
        // Sleepy friendly patio snail
        ctx.beginPath();
        ctx.ellipse(2, 6, 15, 7, 0, 0, Math.PI * 2);
        strokeFill(ctx, '#F2D388', 2.2);
        ctx.beginPath();
        ctx.arc(-3, -2, 11, 0, Math.PI * 2);
        strokeFill(ctx, '#D97B48', 2.4);
        ctx.beginPath();
        ctx.arc(-3, -2, 5.5, 0, Math.PI * 1.5);
        ctx.strokeStyle = '#6B3418';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Cute antennae
        ctx.beginPath();
        ctx.moveTo(13, 1);
        ctx.lineTo(18, -7);
        ctx.moveTo(10, 0);
        ctx.lineTo(12, -8);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawOrbitalRing(ctx, state, t) {
    const r = state.ringRadius;
    ctx.save();

    // Glowing magical patio track
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 224, 115, 0.28)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 3.2;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -state.ringAngle * r;
    ctx.strokeStyle = '#FFE88A';
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw each socket pad
    for (let i = 0; i < state.slotCount; i++) {
      const pos = state.getSlotWorldPos(i);
      const slot = state.slots[i];

      let highlight = null; // 'fuse' | 'upgrade' | 'place' | 'hover'
      const activeAllyId = state.dragItem
        ? state.dragItem.allyId
        : (state.mode === 'SHOP' && state.selectedShopIndex >= 0 && state.shopCards[state.selectedShopIndex] && !state.shopCards[state.selectedShopIndex].bought
            ? state.shopCards[state.selectedShopIndex].allyId
            : null);
      const fromSlotIdx = state.dragItem ? state.dragItem.fromSlotIndex : -1;

      if (activeAllyId) {
        if (!slot) {
          highlight = 'place';
        } else if (fromSlotIdx !== i) {
          if (findFusionRecipe(activeAllyId, slot.id)) {
            highlight = 'fuse';
          } else if (activeAllyId === slot.id && slot.level < 3) {
            highlight = 'upgrade';
          }
        }
      }

      const isHovered = state.hoverSlotIndex === i;

      ctx.save();
      ctx.translate(pos.x, pos.y);

      // Pulsing action aura when dragging / selecting card
      if (highlight === 'fuse') {
        const pulse = 31 + Math.sin(t * 10) * 5;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 110, 35, 0.34)';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#FFE44D';
        ctx.stroke();
      } else if (highlight === 'upgrade') {
        const pulse = 29 + Math.sin(t * 9) * 4;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(82, 232, 128, 0.28)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#6BFF95';
        ctx.stroke();
      } else if (highlight === 'place') {
        const pulse = 25 + Math.sin(t * 7) * 3;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 240, 160, 0.25)';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#FFF2A8';
        ctx.stroke();
      }

      // Base socket stone pad
      ctx.beginPath();
      ctx.arc(0, 0, isHovered ? 24 : 21, 0, Math.PI * 2);
      strokeFill(ctx, slot ? 'rgba(255, 242, 198, 0.5)' : 'rgba(255, 244, 212, 0.35)', 2.2, '#8F6A43');

      if (!slot) {
        ctx.fillStyle = 'rgba(105, 72, 40, 0.55)';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', 0, 1);
      }

      // Callout pill above socket during drag
      if (highlight === 'fuse' || highlight === 'upgrade') {
        const label = highlight === 'fuse' ? state.t('fuseBadge') : state.t('upgradeBadge');
        ctx.fillStyle = highlight === 'fuse' ? '#FF4D1A' : '#24B85B';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-30, -45, 60, 19, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, -35);
      }

      ctx.restore();
    }
    ctx.restore();
  }

  drawBulbo(ctx, state, t) {
    const breathe = Math.sin(t * 4.2) * 0.04;
    const hitScale = state.bulboHurt > 0 ? 0.12 : 0;
    const parryScale = state.parryAnim > 0 ? 0.18 * (state.parryAnim / 0.35) : 0;
    const sx = 1 + breathe - hitScale + parryScale;
    const sy = 1 - breathe + hitScale + parryScale;

    // Look toward nearest threat
    let lookX = 0;
    let lookY = 0;
    if (state.enemies.length > 0) {
      let best = state.enemies[0];
      let bestD = Infinity;
      for (const e of state.enemies) {
        const d = e.x * e.x + e.y * e.y;
        if (d < bestD) { bestD = d; best = e; }
      }
      const len = Math.hypot(best.x, best.y) || 1;
      lookX = best.x / len;
      lookY = best.y / len;
    }

    ctx.save();
    // Ground drop shadow
    ctx.fillStyle = 'rgba(32, 18, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 30, 36, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(sx, sy);

    // Glossy Terracotta Flower Pot
    ctx.beginPath();
    ctx.moveTo(-24, 4);
    ctx.lineTo(-18, 30);
    ctx.quadraticCurveTo(0, 36, 18, 30);
    ctx.lineTo(24, 4);
    ctx.closePath();
    const potGrad = ctx.createLinearGradient(-24, 0, 24, 0);
    potGrad.addColorStop(0, '#B5512B');
    potGrad.addColorStop(0.35, '#E27442');
    potGrad.addColorStop(0.75, '#C95E31');
    potGrad.addColorStop(1, '#943F1E');
    strokeFill(ctx, potGrad, 3);

    // Terracotta pot rim
    ctx.beginPath();
    ctx.roundRect(-29, -4, 58, 12, 5);
    strokeFill(ctx, '#EB7D48', 2.8);

    // Soil oval
    ctx.beginPath();
    ctx.ellipse(0, -3, 23, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#52341F';
    ctx.fill();

    // Cute chunky round Sprout Body (Bulbo!)
    ctx.beginPath();
    ctx.arc(0, -17, 25, 0, Math.PI * 2);
    const bodyGrad = ctx.createRadialGradient(-9, -27, 4, 0, -17, 27);
    bodyGrad.addColorStop(0, state.bulboHurt > 0 ? '#FFE3E3' : '#BEFF6E');
    bodyGrad.addColorStop(0.55, state.bulboHurt > 0 ? '#FF8787' : '#74D63B');
    bodyGrad.addColorStop(1, state.bulboHurt > 0 ? '#D93B3B' : '#439E24');
    strokeFill(ctx, bodyGrad, 3);

    // Twin leafy sprout ears swaying with ring velocity
    const leafSway = Math.sin(t * 5) * 0.14 + Math.max(-0.4, Math.min(0.4, state.ringVel * 0.08));
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(leafSway);
    // Left leaf
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-16, -18, -24, -5);
    ctx.quadraticCurveTo(-13, 6, 0, 2);
    strokeFill(ctx, '#6BD437', 2.6);
    // Right leaf
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(16, -18, 24, -5);
    ctx.quadraticCurveTo(13, 6, 0, 2);
    strokeFill(ctx, '#8AE64B', 2.6);
    ctx.restore();

    // Cute little paws resting on pot rim
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 15, -3, 6.5, 0, Math.PI * 2);
      strokeFill(ctx, '#88E34D', 2.4);
    }

    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 118, 130, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-15, -12, 4.8, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(15, -12, 4.8, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive giant eyes
    const angry = state.parryAnim > 0 || state.hp < state.maxHp * 0.35;
    const happy = state.mode === 'SHOP' || state.mode === 'VICTORY';
    drawEye(ctx, -9.5, -19, 6.8, lookX, lookY, angry, happy);
    drawEye(ctx, 9.5, -19, 6.8, lookX, lookY, angry, happy);

    // Mouth (shouting on Parry, joyful smile, or wince)
    ctx.beginPath();
    if (state.parryAnim > 0) {
      ctx.ellipse(0, -9, 7.5, 6.2, 0, 0, Math.PI * 2);
      strokeFill(ctx, '#A62135', 2.2);
    } else if (state.bulboHurt > 0) {
      ctx.arc(0, -6, 5.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.arc(0, -11, 5.5, 0.15, Math.PI - 0.15);
      ctx.closePath();
      strokeFill(ctx, '#C93848', 2);
    }

    ctx.restore();

    // Crisp compact HP bar directly beneath pot
    const hpPct = Math.max(0, state.hp / state.maxHp);
    ctx.save();
    ctx.translate(0, 44);
    ctx.beginPath();
    ctx.roundRect(-34, -5, 68, 10, 5);
    strokeFill(ctx, '#2C1B13', 2);
    if (hpPct > 0) {
      ctx.beginPath();
      ctx.roundRect(-32, -3.2, 64 * hpPct, 6.4, 3.2);
      ctx.fillStyle = hpPct > 0.5 ? '#5CE349' : (hpPct > 0.25 ? '#FFC83D' : '#FF4747');
      ctx.fill();
    }
    ctx.restore();
  }

  drawAlly(ctx, slot, x, y, ringAngle, state, t) {
    const def = ALLIES[slot.id];
    const recoil = slot.recoil || 0;
    const aim = slot.aimAngle ?? ringAngle;
    const facingLeft = Math.cos(aim) < -0.15;
    const bob = Math.sin(t * 5.2 + slot.slotSeed) * 2.2;
    const sx = (1 + recoil * 0.22) * (def.isFusion ? 1.14 : 1.0);
    const sy = (1 - recoil * 0.18) * (def.isFusion ? 1.14 : 1.0);

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(28, 18, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 17, def.isFusion ? 23 : 18, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden aura ring for Superfusions
    if (def.isFusion) {
      ctx.save();
      ctx.rotate(t * 1.6);
      ctx.beginPath();
      ctx.arc(0, 2, 26 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.restore();
    }

    // Directional Shield Arc for Tortoise & Porcupine-Tank
    if (def.blocksProjectiles) {
      ctx.save();
      ctx.rotate(ringAngle);
      ctx.beginPath();
      ctx.arc(12, 0, 28, -0.95, 0.95);
      ctx.lineWidth = def.isFusion ? 7 : 5.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = def.isFusion ? '#7CF7A6' : '#73E4FF';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(0, bob);
    ctx.scale(facingLeft ? -sx : sx, sy);

    const lx = Math.cos(aim) * (facingLeft ? -1 : 1);
    const ly = Math.sin(aim);

    switch (slot.id) {
      case 'cactus':
        this.drawCactus(ctx, lx, ly);
        break;
      case 'snapjaw':
        this.drawSnapJaw(ctx, lx, ly, recoil);
        break;
      case 'chili':
        this.drawChili(ctx, lx, ly, t);
        break;
      case 'frostberry':
        this.drawFrostBerry(ctx, lx, ly, t);
        break;
      case 'hen':
        this.drawHen(ctx, lx, ly, recoil);
        break;
      case 'squirrel':
        this.drawSquirrel(ctx, lx, ly, recoil);
        break;
      case 'viper':
        this.drawViper(ctx, lx, ly, recoil);
        break;
      case 'tortoise':
        this.drawTortoise(ctx, lx, ly);
        break;
      case 'phoenix_hen':
        this.drawPhoenixHen(ctx, lx, ly, recoil, t);
        break;
      case 'cryo_hydra':
        this.drawCryoHydra(ctx, lx, ly, recoil, t);
        break;
      case 'porcupine_tank':
        this.drawPorcupineTank(ctx, lx, ly, t);
        break;
      case 'pyro_ronin':
        this.drawPyroRonin(ctx, lx, ly, recoil, t);
        break;
      case 'swamp_leviathan':
        this.drawSwampLeviathan(ctx, lx, ly, recoil, t);
        break;
      case 'blizzard_penguin':
        this.drawBlizzardPenguin(ctx, lx, ly, recoil, t);
        break;
    }

    ctx.restore();

    // Crisp minimal Lv badge (only if Lv >= 2, no visual clutter!)
    if (slot.level > 1 || def.isFusion) {
      ctx.save();
      ctx.translate(x + 16, y - 22);
      ctx.beginPath();
      ctx.roundRect(-12, -8, 24, 15, 7);
      strokeFill(ctx, def.isFusion ? '#FF6A1A' : '#FFD43B', 1.8);
      ctx.fillStyle = def.isFusion ? '#FFFFFF' : INK;
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.isFusion ? (slot.level > 1 ? `★${slot.level}` : '★') : `L${slot.level}`, 0, 0.5);
      ctx.restore();
    }
  }

  // --- BESPOKE ARTICULATED ALLY CHARACTERS ---
  drawCactus(ctx, lx, ly) {
    // Side arms
    ctx.beginPath();
    ctx.roundRect(-21, -7, 10, 14, 5);
    ctx.roundRect(11, -11, 10, 15, 5);
    strokeFill(ctx, '#47B856', 2.4);
    // Main trunk
    ctx.beginPath();
    ctx.roundRect(-13, -20, 26, 36, 13);
    strokeFill(ctx, '#58CC64', 2.6);
    // Cowboy sheriff hat!
    ctx.beginPath();
    ctx.ellipse(0, -19, 18, 5, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#C78042', 2.2);
    ctx.beginPath();
    ctx.roundRect(-10, -30, 20, 12, 5);
    strokeFill(ctx, '#D9914E', 2.2);
    // Gold sheriff star on hat
    ctx.fillStyle = '#FFE047';
    ctx.beginPath();
    ctx.arc(0, -24, 3.2, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, -4, -6, 4.2, lx, ly, true);
    drawEye(ctx, 6, -6, 4.2, lx, ly, true);
  }

  drawSnapJaw(ctx, lx, ly, recoil) {
    // Leafy collar
    ctx.beginPath();
    ctx.ellipse(0, 10, 16, 7, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#38A84C', 2.4);
    // Big snapping head with articulated jaw opening on bite!
    const biteOpen = 0.25 + recoil * 0.75;
    ctx.save();
    ctx.translate(0, -4);
    // Lower jaw
    ctx.save();
    ctx.rotate(biteOpen * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI);
    ctx.closePath();
    strokeFill(ctx, '#40B855', 2.6);
    ctx.restore();
    // Red mouth inside
    ctx.beginPath();
    ctx.ellipse(5, 0, 11, 5 + recoil * 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#D92B4B';
    ctx.fill();
    // Upper jaw
    ctx.save();
    ctx.rotate(-biteOpen * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, 17, Math.PI, Math.PI * 2);
    ctx.closePath();
    strokeFill(ctx, '#4CD462', 2.6);
    // Sharp comic teeth
    ctx.fillStyle = '#FFFDF5';
    for (let k = -2; k <= 12; k += 6) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k + 3, 5.5);
      ctx.lineTo(k + 6, 0);
      ctx.fill();
    }
    drawEye(ctx, 2, -8, 4.4, lx, ly, true);
    ctx.restore();
    ctx.restore();
  }

  drawChili(ctx, lx, ly, t) {
    // Curvy fiery jalapeño body
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 19, -0.15, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(-12, -16, 12, 16);
    g.addColorStop(0, '#FF683B');
    g.addColorStop(1, '#D62818');
    strokeFill(ctx, g, 2.6);
    // Flame stem cap
    const flicker = Math.sin(t * 16) * 2;
    ctx.beginPath();
    ctx.moveTo(-6, -17);
    ctx.quadraticCurveTo(0, -32 + flicker, 7, -17);
    strokeFill(ctx, '#FFD43B', 2);
    ctx.beginPath();
    ctx.roundRect(-4, -20, 8, 5, 2);
    strokeFill(ctx, '#45A83B', 2);
    drawEye(ctx, -4, -3, 4.2, lx, ly, true);
    drawEye(ctx, 6, -3, 4.2, lx, ly, true);
  }

  drawFrostBerry(ctx, lx, ly, t) {
    // Plump icy blueberry pod
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18);
    g.addColorStop(0, '#9BE6FF');
    g.addColorStop(0.55, '#3AA6F5');
    g.addColorStop(1, '#2369C2');
    strokeFill(ctx, g, 2.6);
    // Frost crystal crown
    ctx.save();
    ctx.translate(0, -15 + Math.sin(t * 5) * 1.2);
    ctx.beginPath();
    ctx.moveTo(-9, 3);
    ctx.lineTo(-4, -8);
    ctx.lineTo(0, -1);
    ctx.lineTo(5, -10);
    ctx.lineTo(9, 3);
    ctx.closePath();
    strokeFill(ctx, '#D8F8FF', 2.1);
    ctx.restore();
    drawEye(ctx, -4, -1, 4.4, lx, ly);
    drawEye(ctx, 6, -1, 4.4, lx, ly);
  }

  drawHen(ctx, lx, ly, recoil) {
    // Plump white cartoon hen!
    ctx.beginPath();
    ctx.ellipse(-2, 3, 17, 14, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#FFF8E8', 2.6);
    // Flapping wing
    ctx.save();
    ctx.translate(-5, 3);
    ctx.rotate(-0.2 - recoil * 0.7);
    ctx.beginPath();
    ctx.ellipse(-4, 2, 9, 6, -0.3, 0, Math.PI * 2);
    strokeFill(ctx, '#F2E5C9', 2.2);
    ctx.restore();
    // Red comb
    ctx.beginPath();
    ctx.arc(2, -14, 5, 0, Math.PI * 2);
    ctx.arc(8, -12, 4.5, 0, Math.PI * 2);
    strokeFill(ctx, '#ED3B2D', 2.2);
    // Orange beak opening when launching egg
    ctx.beginPath();
    ctx.moveTo(13, -5);
    ctx.lineTo(23, -1 - recoil * 3);
    ctx.lineTo(13, 3 + recoil * 3);
    ctx.closePath();
    strokeFill(ctx, '#FFA226', 2.2);
    // Big goofy eye
    drawEye(ctx, 7, -4, 5.2, lx, ly);
  }

  drawSquirrel(ctx, lx, ly, recoil) {
    // Giant fluffy ninja squirrel tail
    ctx.beginPath();
    ctx.arc(-13, -3, 13, 0, Math.PI * 2);
    strokeFill(ctx, '#BA6630', 2.6);
    // Chunky body
    ctx.beginPath();
    ctx.ellipse(2, 4, 13, 14, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#D47E42', 2.6);
    // Cream belly
    ctx.beginPath();
    ctx.ellipse(6, 7, 7, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE4BA';
    ctx.fill();
    // Pointy ears
    ctx.beginPath();
    ctx.moveTo(-3, -10);
    ctx.lineTo(-6, -21);
    ctx.lineTo(2, -13);
    ctx.moveTo(6, -10);
    ctx.lineTo(10, -21);
    ctx.lineTo(12, -10);
    strokeFill(ctx, '#C97036', 2.2);
    // Red ninja headband + trailing ribbons
    ctx.beginPath();
    ctx.roundRect(-8, -11, 20, 6, 3);
    strokeFill(ctx, '#E6323B', 2.1);
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(-20 - recoil * 4, -14);
    ctx.lineTo(-18, -5);
    strokeFill(ctx, '#E6323B', 2);
    drawEye(ctx, 6, -3, 4.4, lx, ly, true);
  }

  drawViper(ctx, lx, ly, recoil) {
    // Coiled blue garden hose body
    ctx.beginPath();
    ctx.ellipse(0, 10, 16, 7, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#1696C9', 2.6);
    ctx.beginPath();
    ctx.ellipse(0, 3, 13, 6.5, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#25B6EB', 2.4);
    // Neck + head
    ctx.beginPath();
    ctx.arc(4, -8, 10, 0, Math.PI * 2);
    strokeFill(ctx, '#2EC2F7', 2.6);
    // Brass garden hose nozzle snout!
    ctx.save();
    ctx.translate(12 + recoil * 3, -7);
    ctx.beginPath();
    ctx.roundRect(-2, -4.5, 13, 9, 2);
    strokeFill(ctx, '#E8B838', 2.2);
    ctx.beginPath();
    ctx.roundRect(9, -6, 4, 12, 1.5);
    strokeFill(ctx, '#FFD866', 2);
    ctx.restore();
    drawEye(ctx, 4, -10, 4.3, lx, ly);
  }

  drawTortoise(ctx, lx, ly) {
    // Armored shell
    ctx.beginPath();
    ctx.arc(-2, 3, 16, Math.PI, Math.PI * 2);
    ctx.lineTo(14, 10);
    ctx.lineTo(-18, 10);
    ctx.closePath();
    strokeFill(ctx, '#8A5A36', 2.6);
    // Shell gold rim
    ctx.beginPath();
    ctx.roundRect(-18, 5, 32, 6, 3);
    strokeFill(ctx, '#F0C754', 2.2);
    // Grumpy green head
    ctx.beginPath();
    ctx.arc(13, 0, 8.5, 0, Math.PI * 2);
    strokeFill(ctx, '#68B84E', 2.4);
    drawEye(ctx, 15, -2, 3.8, lx, ly, true);
  }

  // --- 6 JAW-DROPPING SUPERFUSIONS ---
  drawPhoenixHen(ctx, lx, ly, recoil, t) {
    const fl = Math.sin(t * 18) * 3;
    // Blazing Phoenix flame tail & wings
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-30, -14 + fl, -16, -24);
    ctx.quadraticCurveTo(-8, -8, -4, 4);
    strokeFill(ctx, '#FF4A1C', 2.4);
    ctx.beginPath();
    ctx.ellipse(-1, 3, 18, 15, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(0, -4, 3, 0, 3, 20);
    g.addColorStop(0, '#FFF176');
    g.addColorStop(0.55, '#FF7D24');
    g.addColorStop(1, '#D92B1C');
    strokeFill(ctx, g, 2.8);
    // Flaming wing
    ctx.save();
    ctx.rotate(-0.25 - recoil * 0.8);
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.quadraticCurveTo(-18, -16, -2, -10);
    ctx.quadraticCurveTo(4, -2, -4, 2);
    strokeFill(ctx, '#FFD43B', 2.2);
    ctx.restore();
    // Chili-pepper crown crest!
    ctx.beginPath();
    ctx.ellipse(5, -16, 6, 10, 0.35, 0, Math.PI * 2);
    strokeFill(ctx, '#E62217', 2.2);
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(26, -1 - recoil * 3);
    ctx.lineTo(14, 4 + recoil * 3);
    ctx.closePath();
    strokeFill(ctx, '#FFE047', 2.3);
    drawEye(ctx, 8, -4, 5.4, lx, ly, true);
  }

  drawCryoHydra(ctx, lx, ly, recoil, t) {
    // Frozen twin-headed hydra hose!
    ctx.beginPath();
    ctx.ellipse(0, 10, 18, 8, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#1696C9', 2.6);
    for (const offsetY of [-13, -1]) {
      ctx.save();
      ctx.translate(4, offsetY + Math.sin(t * 8 + offsetY) * 1.5);
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      strokeFill(ctx, '#5CEBFF', 2.5);
      // Frost brass nozzle
      ctx.beginPath();
      ctx.roundRect(7 + recoil * 2.5, -4, 12, 8, 2);
      strokeFill(ctx, '#D4FAFF', 2.1);
      drawEye(ctx, 1, -2, 3.6, lx, ly, true);
      ctx.restore();
    }
    // Ice crystal crown
    ctx.beginPath();
    ctx.moveTo(-7, -18);
    ctx.lineTo(0, -29);
    ctx.lineTo(7, -18);
    ctx.closePath();
    strokeFill(ctx, '#E0FCFF', 2.1);
  }

  drawPorcupineTank(ctx, lx, ly, t) {
    // Spiky steel-cactus armored shell
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14 + 3);
      ctx.lineTo(Math.cos(a) * (25 + Math.sin(t * 8 + i) * 1.5), Math.sin(a) * 25 + 3);
      ctx.lineTo(Math.cos(a + 0.22) * 14, Math.sin(a + 0.22) * 14 + 3);
      strokeFill(ctx, '#FFE047', 2);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(-1, 4, 17, Math.PI, Math.PI * 2);
    ctx.lineTo(16, 11);
    ctx.lineTo(-18, 11);
    ctx.closePath();
    strokeFill(ctx, '#38A852', 2.8);
    // Sheriff tortoise head
    ctx.beginPath();
    ctx.arc(14, 0, 9, 0, Math.PI * 2);
    strokeFill(ctx, '#6FD957', 2.5);
    drawEye(ctx, 16, -2, 4.1, lx, ly, true);
  }

  drawPyroRonin(ctx, lx, ly, recoil, t) {
    // Blazing flame tail
    ctx.beginPath();
    ctx.arc(-14, -4, 14, 0, Math.PI * 2);
    strokeFill(ctx, '#FF5C1A', 2.6);
    ctx.beginPath();
    ctx.arc(-14, -4, 7.5 + Math.sin(t * 14) * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE44D';
    ctx.fill();
    // Samurai squirrel body
    ctx.beginPath();
    ctx.ellipse(2, 4, 14, 14, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#D96426', 2.6);
    // Straw Ronin hat with flame rim!
    ctx.beginPath();
    ctx.moveTo(-18, -11);
    ctx.lineTo(2, -26);
    ctx.lineTo(22, -11);
    ctx.closePath();
    strokeFill(ctx, '#F2C14E', 2.5);
    drawEye(ctx, 7, -3, 4.5, lx, ly, true);
    // Glowing flame shuriken in paw
    ctx.save();
    ctx.translate(15 + recoil * 4, 4);
    ctx.rotate(t * 14);
    ctx.fillStyle = '#FFE44D';
    ctx.strokeStyle = '#E62E19';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a + 0.4) * 3, Math.sin(a + 0.4) * 3);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawSwampLeviathan(ctx, lx, ly, recoil, t) {
    // Coiled water-hose neck + colossal snapping jaws!
    ctx.beginPath();
    ctx.ellipse(-2, 11, 18, 7.5, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#1696A8', 2.6);
    this.drawSnapJaw(ctx, lx, ly, recoil + 0.12);
    // Water droplet crown
    ctx.fillStyle = '#6AEBFF';
    ctx.beginPath();
    ctx.arc(-6, -21 + Math.sin(t * 9) * 2, 4, 0, Math.PI * 2);
    ctx.arc(8, -22 + Math.cos(t * 9) * 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBlizzardPenguin(ctx, lx, ly, recoil, t) {
    // Chubby heroic ice penguin!
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 17, 0, 0, Math.PI * 2);
    strokeFill(ctx, '#23426B', 2.8);
    ctx.beginPath();
    ctx.ellipse(3, 5, 10, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    // Frost scarf!
    ctx.beginPath();
    ctx.roundRect(-13, -6, 26, 6, 3);
    strokeFill(ctx, '#47C9FF', 2);
    // Flipper flapping
    ctx.save();
    ctx.translate(-9, 3);
    ctx.rotate(-0.3 - recoil * 0.7);
    ctx.beginPath();
    ctx.ellipse(-4, 2, 9, 5, -0.4, 0, Math.PI * 2);
    strokeFill(ctx, '#2D558A', 2.2);
    ctx.restore();
    // Yellow beak + icy crest
    ctx.beginPath();
    ctx.moveTo(11, -7);
    ctx.lineTo(22, -3);
    ctx.lineTo(11, 1);
    ctx.closePath();
    strokeFill(ctx, '#FFB92E', 2.2);
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(0, -24 + Math.sin(t * 7) * 1.5);
    ctx.lineTo(5, -14);
    strokeFill(ctx, '#B8F3FF', 2);
    drawEye(ctx, 6, -9, 4.6, lx, ly, true);
  }

  // --- ENEMIES & 3-PHASE BOSS MECH ---
  drawEnemy(ctx, e, t) {
    const facingLeft = e.x > 0;
    const hopOffset = e.hopZ || 0;
    const wobble = Math.sin(t * (e.speed * 0.18) + e.seed) * 0.1;
    const hitScale = e.hitFlash > 0 ? 1.12 : 1;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Drop shadow (stays on ground when hopper jumps!)
    ctx.fillStyle = 'rgba(22, 14, 8, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.68, e.radius * (1 - hopOffset * 0.008), e.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Healer pulsing green ring
    if (e.healer) {
      ctx.beginPath();
      ctx.arc(0, 0, 42 + Math.sin(t * 5) * 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(72, 240, 140, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.translate(0, -hopOffset);
    ctx.rotate(wobble);
    ctx.scale((facingLeft ? -1 : 1) * hitScale, hitScale);

    if (e.boss) {
      this.drawBossOrugon(ctx, e, t);
    } else if (e.id === 'wasp_bomber') {
      // Buzzing wings
      ctx.fillStyle = 'rgba(235, 250, 255, 0.8)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      const wing = Math.sin(t * 36) * 0.45;
      ctx.save();
      ctx.rotate(wing);
      ctx.beginPath();
      ctx.ellipse(-4, -14, 11, 5.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Striped body
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : '#FFC729', 2.4);
      ctx.fillStyle = '#261A14';
      ctx.fillRect(-8, -9, 4.5, 18);
      ctx.fillRect(0, -10, 4.5, 20);
      drawEye(ctx, 10, -2, 4.2, 1, 0, true);
    } else if (e.id === 'snail_tank') {
      // Tin-can armored shell!
      ctx.beginPath();
      ctx.ellipse(2, 9, 22, 8, 0, 0, Math.PI * 2);
      strokeFill(ctx, '#A87856', 2.4);
      ctx.beginPath();
      ctx.arc(-3, -2, 17, 0, Math.PI * 2);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : (e.armor > 0 ? '#9DB2C2' : '#C98A5C'), 2.8);
      if (e.armor > 0) {
        ctx.strokeStyle = '#E6F2FA';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-3, -2, 11, -1.2, 1.2);
        ctx.stroke();
      }
      drawEye(ctx, 14, -2, 4.5, 1, 0, true);
    } else if (e.id === 'mole_mower') {
      // Red mini lawnmower cart + mole head!
      ctx.beginPath();
      ctx.roundRect(-18, -2, 36, 16, 6);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : '#E33B32', 2.6);
      ctx.beginPath();
      ctx.arc(0, -8, 12, 0, Math.PI * 2);
      strokeFill(ctx, '#735342', 2.4);
      // Goggles
      drawEye(ctx, 6, -9, 4.2, 1, 0, true);
      // Front spinning blade
      ctx.fillStyle = '#DCE6EE';
      ctx.beginPath();
      ctx.ellipse(20, 9, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.id === 'armored_rhino') {
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 20, 0, 0, Math.PI * 2);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : '#4C3B69', 3);
      // Giant golden rhino horn!
      ctx.beginPath();
      ctx.moveTo(18, -4);
      ctx.lineTo(35, -18);
      ctx.lineTo(24, 6);
      ctx.closePath();
      strokeFill(ctx, '#F5B536', 2.6);
      drawEye(ctx, 14, -4, 5.2, 1, 0, true);
    } else if (e.id === 'tick_bomber') {
      const pulse = 1 + Math.sin(t * 14) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : '#C92A4C', 2.6);
      // Lit fuse spark on top
      ctx.beginPath();
      ctx.arc(0, -19, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE047';
      ctx.fill();
      drawEye(ctx, 7, -2, 4.6, 1, 0, true);
    } else {
      // Ant Scout, Beetle Grunt, Hopper, Firefly
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius, e.radius * 0.82, 0, 0, Math.PI * 2);
      strokeFill(ctx, e.hitFlash > 0 ? '#FFFFFF' : e.color, 2.5);
      // Helmet shine for beetles
      if (e.id === 'beetle_grunt') {
        ctx.beginPath();
        ctx.arc(2, -5, e.radius * 0.72, Math.PI, Math.PI * 2);
        strokeFill(ctx, '#7F8FD9', 2);
      }
      // Little spear or glow tail
      if (e.healer) {
        ctx.beginPath();
        ctx.arc(-14, 2, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#C6FF5C';
        ctx.fill();
      }
      drawEye(ctx, e.radius * 0.42, -3, Math.max(3.5, e.radius * 0.24), 1, 0, true);
    }

    ctx.restore();

    // Elemental Status Visuals (Frozen Ice Block, Burn Flames, Wet Droplets, Stun Stars)
    ctx.save();
    ctx.translate(e.x, e.y - hopOffset);
    if (e.frozen > 0) {
      ctx.beginPath();
      ctx.roundRect(-e.radius - 4, -e.radius - 4, (e.radius + 4) * 2, (e.radius + 4) * 2, 8);
      ctx.fillStyle = 'rgba(130, 232, 255, 0.56)';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#E0FCFF';
      ctx.stroke();
    } else if (e.frost > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(110, 224, 255, 0.8)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    if (e.wet > 0) {
      ctx.fillStyle = '#47D1FF';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.6, -e.radius * 0.7, 3.5, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.5, -e.radius * 0.8, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.burn > 0) {
      const f = Math.sin(t * 20 + e.seed) * 3;
      ctx.fillStyle = '#FF6A1A';
      ctx.beginPath();
      ctx.arc(0, -e.radius - 2 + f, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE44D';
      ctx.beginPath();
      ctx.arc(0, -e.radius - 1 + f, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.stunned > 0) {
      for (let s = 0; s < 3; s++) {
        const a = t * 8 + s * ((Math.PI * 2) / 3);
        ctx.fillStyle = '#FFE44D';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (e.radius * 0.75), -e.radius - 14 + Math.sin(a) * 5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Compact enemy HP bar (only when damaged, non-boss)
    if (!e.boss && e.hp < e.maxHp) {
      const bw = Math.max(26, e.radius * 1.7);
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#2B1A12';
      ctx.fillRect(-bw * 0.5, -e.radius - 12, bw, 5.5);
      ctx.fillStyle = e.elite ? '#FFA629' : '#FF4E4E';
      ctx.fillRect(-bw * 0.5 + 1, -e.radius - 11, (bw - 2) * pct, 3.5);
    }
    ctx.restore();
  }

  drawBossOrugon(ctx, e, t) {
    // Giant Red Retro Mega-Mower Mech + Spinning Sawblades + Mustachioed Caterpillar Pilot!
    // Left & Right spinning sawblades
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 46, 16);
      ctx.rotate(t * (e.phase === 3 ? 22 : 12) * side);
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const r = k % 2 === 0 ? 22 : 15;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      strokeFill(ctx, '#D4E1EB', 2.4);
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      strokeFill(ctx, '#5B6975', 2);
      ctx.restore();
    }

    // Rear exhaust pipe puffing smoke
    ctx.beginPath();
    ctx.roundRect(-42, -26, 12, 28, 4);
    strokeFill(ctx, '#586470', 2.6);

    // Main chunky retro mower chassis
    ctx.beginPath();
    ctx.roundRect(-38, -8, 76, 36, 12);
    const bodyCol = e.hitFlash > 0 ? '#FFFFFF' : (e.stunned > 0 ? '#FFB84D' : '#DE3528');
    strokeFill(ctx, bodyCol, 3.4);

    // Front grill & golden bumper
    ctx.beginPath();
    ctx.roundRect(22, 0, 14, 22, 4);
    strokeFill(ctx, '#FFD23F', 2.4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let gy = 5; gy <= 17; gy += 6) {
      ctx.beginPath();
      ctx.moveTo(25, gy);
      ctx.lineTo(33, gy);
      ctx.stroke();
    }

    // Heavy treaded tractor wheels
    for (const wx of [-24, 20]) {
      ctx.beginPath();
      ctx.arc(wx, 26, 14, 0, Math.PI * 2);
      strokeFill(ctx, '#30292B', 2.8);
      ctx.beginPath();
      ctx.arc(wx, 26, 6, 0, Math.PI * 2);
      strokeFill(ctx, '#FFD23F', 2);
    }

    // Pilot Cockpit: Don Orugón (Green caterpillar with aviator helmet & grand mustache!)
    ctx.beginPath();
    ctx.arc(0, -18, 17, 0, Math.PI * 2);
    strokeFill(ctx, '#73CC39', 2.8);
    // Brown aviator helmet + goggles
    ctx.beginPath();
    ctx.arc(0, -21, 17, Math.PI, Math.PI * 2);
    strokeFill(ctx, '#8A522C', 2.6);
    drawEye(ctx, -5, -19, 5.2, 1, 0, true);
    drawEye(ctx, 7, -19, 5.2, 1, 0, true);
    // Glorious villain handlebar mustache!
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.quadraticCurveTo(-8, -14, -15, -7);
    ctx.quadraticCurveTo(-7, -3, 2, -8);
    ctx.quadraticCurveTo(11, -3, 18, -8);
    ctx.quadraticCurveTo(11, -14, 2, -10);
    strokeFill(ctx, '#3D2212', 2);
  }

  drawChick(ctx, c, t) {
    const hop = Math.abs(Math.sin(t * 16 + c.seed)) * 6;
    ctx.save();
    ctx.translate(c.x, c.y - hop);
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    const col = c.kind === 'fire' ? '#FF6A1A' : (c.kind === 'ice' ? '#7CE4FF' : '#FFE44D');
    strokeFill(ctx, col, 2.2);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(3, -1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF8C1A';
    ctx.beginPath();
    ctx.moveTo(7, -1);
    ctx.lineTo(12, 1);
    ctx.lineTo(7, 3);
    ctx.fill();
    ctx.restore();
  }

  drawGroundEffects(ctx, state, t) {
    for (const fx of state.groundFx) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * (1.05 - alpha * 0.15), 0, Math.PI * 2);
      ctx.fillStyle = fx.color.replace('ALPHA', (alpha * 0.42).toFixed(2));
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = fx.ringColor.replace('ALPHA', (alpha * 0.85).toFixed(2));
      ctx.stroke();
      ctx.restore();
    }

    // Boss telegraph laser / lane line when charging
    for (const e of state.enemies) {
      if (e.boss && e.telegraph > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 64, ${0.4 + Math.sin(t * 24) * 0.3})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawProjectiles(ctx, state, t) {
    for (const p of state.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));

      if (p.fromEnemy) {
        // High-contrast parryable enemy shots!
        const pulse = 1 + Math.sin(t * 22) * 0.14;
        ctx.scale(pulse, pulse);
        if (p.goldenAcorn) {
          // Big Golden Boss Acorn — SCREAMS "PARRY ME!"
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 232, 72, 0.38)';
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2);
          strokeFill(ctx, '#FFD83B', 2.6);
          ctx.beginPath();
          ctx.arc(-6, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
          strokeFill(ctx, '#9E5A24', 2.2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
          strokeFill(ctx, '#FF4757', 2.2);
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#FFE478';
          ctx.fill();
        }
      } else if (p.kind === 'egg' || p.kind === 'fire_egg' || p.kind === 'ice_egg') {
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 7.5, 0, 0, Math.PI * 2);
        const col = p.kind === 'fire_egg' ? '#FF5E1A' : (p.kind === 'ice_egg' ? '#8CEBFF' : '#FFF7DF');
        strokeFill(ctx, col, 2.2);
        if (p.kind === 'fire_egg') {
          ctx.fillStyle = '#FFE047';
          ctx.beginPath();
          ctx.arc(2, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'acorn') {
        ctx.rotate(t * 22);
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
          ctx.lineTo(Math.cos(a + 0.45) * 3.5, Math.sin(a + 0.45) * 3.5);
        }
        ctx.closePath();
        strokeFill(ctx, p.status === 'burn' ? '#FF6A1A' : '#E89B4C', 2);
      } else if (p.kind === 'water' || p.kind === 'cryo_water') {
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
        strokeFill(ctx, p.kind === 'cryo_water' ? '#9CF4FF' : '#35C8FF', 1.8, '#136C96');
      } else if (p.kind === 'chili') {
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        strokeFill(ctx, '#FF471A', 2.2);
        ctx.beginPath();
        ctx.arc(-2, -2, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE44D';
        ctx.fill();
      } else if (p.kind === 'frost') {
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        strokeFill(ctx, '#6BE2FF', 2);
      } else if (p.kind === 'reflected') {
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        strokeFill(ctx, '#FFE84D', 2.6, '#FF4A1A');
      } else {
        // Needle / thorn
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -4);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 4);
        ctx.closePath();
        strokeFill(ctx, '#7CFF6B', 2);
      }
      ctx.restore();
    }
  }

  drawParryWave(ctx, state) {
    if (state.parryAnim <= 0) return;
    const p = 1 - state.parryAnim / 0.35;
    const rad = 52 + p * 140;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.lineWidth = (1 - p) * 14;
    ctx.strokeStyle = `rgba(255, 232, 92, ${(1 - p) * 0.9})`;
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx, state) {
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + a * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloaters(ctx, state) {
    for (const f of state.floaters) {
      const a = Math.max(0, Math.min(1, f.life / Math.min(0.4, f.maxLife)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      const pop = f.big ? 1 + Math.max(0, (f.life - (f.maxLife - 0.18)) * 2.2) : 1;
      ctx.scale(pop, pop);
      ctx.font = `900 ${f.size || 15}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = f.big ? 4.5 : 3.2;
      ctx.strokeStyle = INK;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || '#FFFFFF';
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }

  drawDragGhost(ctx, state, t) {
    const pos = state.dragWorldPos;
    if (!pos) return;
    const fakeSlot = { id: state.dragItem.allyId, level: state.dragItem.level || 1, recoil: 0, slotSeed: 0 };
    ctx.save();
    ctx.globalAlpha = 0.88;
    this.drawAlly(ctx, fakeSlot, pos.x, pos.y, 0, state, t);
    ctx.restore();
  }

  drawMoodOverlay(ctx, state, t) {
    // Diagonal sunlit god-rays from top-left
    ctx.save();
    const rayGrad = ctx.createLinearGradient(0, 0, this.width * 0.65, this.height * 0.65);
    if (state.mood === 'sunset') {
      rayGrad.addColorStop(0, 'rgba(255, 148, 72, 0.24)');
      rayGrad.addColorStop(0.6, 'rgba(255, 118, 56, 0.08)');
      rayGrad.addColorStop(1, 'rgba(58, 22, 48, 0.14)');
    } else if (state.mood === 'afternoon') {
      rayGrad.addColorStop(0, 'rgba(255, 226, 130, 0.2)');
      rayGrad.addColorStop(0.6, 'rgba(255, 210, 100, 0.05)');
      rayGrad.addColorStop(1, 'rgba(30, 50, 20, 0.08)');
    } else {
      rayGrad.addColorStop(0, 'rgba(255, 248, 196, 0.22)');
      rayGrad.addColorStop(0.55, 'rgba(255, 244, 180, 0.04)');
      rayGrad.addColorStop(1, 'rgba(20, 52, 22, 0.06)');
    }
    ctx.fillStyle = rayGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle parry flash vignette
    if (state.parryAnim > 0.18) {
      ctx.fillStyle = `rgba(255, 245, 160, ${(state.parryAnim - 0.18) * 0.7})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    ctx.restore();
  }
}
