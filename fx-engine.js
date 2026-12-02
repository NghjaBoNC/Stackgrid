(() => {
  const anims = [];
  let ctx = null, canvas = null, running = false;

  function ensureCanvas() {
    if (!canvas) {
      canvas = document.getElementById('fxCanvas');
      if (canvas) ctx = canvas.getContext('2d');
    }
    if (!canvas) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  function spawnParticles(x, y, color, count, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      anims.push({
        type: 'PARTICLE', t: 0, dur: 380 + Math.random() * 180,
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 1.8 + Math.random() * 2.4, color
      });
    }
  }

  function loop(now) {
    if (!ensureCanvas()) { running = false; return; }
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      if (!a.start) a.start = now;
      const p = Math.min(1, (now - a.start) / a.dur);
      const inv = 1 - p;

      if (a.type === 'AMP_RING') {
        const rad = 10 + p * 22;
        ctx.strokeStyle = `rgba(250, 204, 21, ${inv})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ang = p * 5 + (k * Math.PI) / 2;
          ctx.fillStyle = `rgba(254, 240, 138, ${inv})`;
          ctx.fillRect(a.x + Math.cos(ang) * rad - 2, a.y + Math.sin(ang) * rad - 2, 4, 4);
        }
      } else if (a.type === 'PULSE_ORB') {
        const cx = a.x0 + (a.x1 - a.x0) * p;
        const cy = a.y0 + (a.y1 - a.y0) * p;
        const grad = ctx.createLinearGradient(cx, cy + 28, cx, cy - 6);
        grad.addColorStop(0, 'rgba(56,189,248,0)');
        grad.addColorStop(1, '#e0f2fe');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx, Math.min(a.y0, cy + 28));
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.type === 'THERMAL_SHELL') {
        const cx = a.x0 + (a.x1 - a.x0) * p;
        const cy = a.y0 + (a.y1 - a.y0) * p;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + Math.sin(p * Math.PI) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.type === 'PIERCE_BEAM') {
        ctx.strokeStyle = `rgba(192, 132, 252, ${inv})`;
        ctx.lineWidth = 10 * inv + 2;
        ctx.beginPath();
        ctx.moveTo(a.x0, a.y0);
        ctx.lineTo(a.x1, a.y1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${inv})`;
        ctx.lineWidth = 3 * inv + 1;
        ctx.beginPath();
        ctx.moveTo(a.x0, a.y0);
        ctx.lineTo(a.x1, a.y1);
        ctx.stroke();
      } else if (a.type === 'SHRAPNEL_ARC') {
        const cx = a.x0 + (a.x1 - a.x0) * p;
        const cy = a.y0 + (a.y1 - a.y0) * p - Math.sin(p * Math.PI) * 26;
        ctx.fillStyle = `rgba(244, 63, 94, ${inv + 0.2})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.type === 'TILE_FLASH') {
        ctx.fillStyle = a.color;
        ctx.globalAlpha = inv * 0.45;
        ctx.fillRect(a.l + 1, a.t + 1, a.w - 2, a.h - 2);
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = inv * 0.9;
        ctx.lineWidth = 2;
        ctx.strokeRect(a.l + 1, a.t + 1, a.w - 2, a.h - 2);
        ctx.globalAlpha = 1;
      } else if (a.type === 'SHOCK_RING') {
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = inv;
        ctx.lineWidth = 3 * inv + 1;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 6 + p * a.maxR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (a.type === 'PARTICLE') {
        a.x += a.vx; a.y += a.vy;
        ctx.fillStyle = a.color;
        ctx.globalAlpha = inv;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r * inv, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (p >= 1) anims.splice(i, 1);
    }

    ctx.globalCompositeOperation = 'source-over';
    if (anims.length > 0) requestAnimationFrame(loop);
    else running = false;
  }

  function kick() {
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  window.FXEngine = {
    playAmpCharge(src) {
      anims.push({ type: 'AMP_RING', dur: 320, x: src.x, y: src.y });
      kick();
    },
    playPulseShot(src, dst) {
      anims.push({ type: 'PULSE_ORB', dur: 170, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      setTimeout(() => {
        anims.push({ type: 'SHOCK_RING', dur: 240, x: dst.x, y: dst.y, maxR: 18, color: '#38bdf8' });
        spawnParticles(dst.x, dst.y, '#7dd3fc', 7, 2.0);
        kick();
      }, 140);
      kick();
    },
    playThermalBomb(src, dst, areaBoxes, alpha) {
      anims.push({ type: 'THERMAL_SHELL', dur: 200, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      setTimeout(() => {
        anims.push({ type: 'SHOCK_RING', dur: 380, x: dst.x, y: dst.y, maxR: 26 + alpha * 22, color: '#fb923c' });
        areaBoxes.forEach(b => anims.push({ type: 'TILE_FLASH', dur: 420, l: b.l, t: b.t, w: b.w, h: b.h, color: '#f97316' }));
        spawnParticles(dst.x, dst.y, '#fdba74', 14 + alpha * 4, 3.1);
        kick();
      }, 170);
      kick();
    },
    playPierceLaser(src, dst, hitBoxes) {
      anims.push({ type: 'PIERCE_BEAM', dur: 340, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      hitBoxes.forEach(b => {
        anims.push({ type: 'TILE_FLASH', dur: 320, l: b.l, t: b.t, w: b.w, h: b.h, color: '#c084fc' });
        spawnParticles(b.x, b.y, '#e879f9', 6, 2.5);
      });
      kick();
    },
    playShrapnelBarrage(src, dst, areaBoxes) {
      anims.push({ type: 'PULSE_ORB', dur: 160, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      setTimeout(() => {
        areaBoxes.forEach(b => {
          anims.push({ type: 'SHRAPNEL_ARC', dur: 240, x0: dst.x, y0: dst.y, x1: b.x, y1: b.y });
          setTimeout(() => {
            anims.push({ type: 'TILE_FLASH', dur: 340, l: b.l, t: b.t, w: b.w, h: b.h, color: '#f43f5e' });
            spawnParticles(b.x, b.y, '#fda4af', 5, 2.2);
            kick();
          }, 190);
        });
        kick();
      }, 140);
      kick();
    }
  };
})();
