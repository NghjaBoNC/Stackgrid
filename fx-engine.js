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

  function spawnParticles(x, y, color, count, speed = 2.3) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      anims.push({
        type: 'PARTICLE', dur: 350 + Math.random() * 160,
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 1.6 + Math.random() * 2.2, color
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
        const rad = 8 + p * 18;
        ctx.strokeStyle = `rgba(250, 204, 21, ${inv})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(a.x, a.y, rad, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === 'PULSE_ORB') {
        const cx = a.x0 + (a.x1 - a.x0) * p, cy = a.y0 + (a.y1 - a.y0) * p;
        const grad = ctx.createLinearGradient(cx, cy + 24, cx, cy - 5);
        grad.addColorStop(0, 'rgba(56,189,248,0)'); grad.addColorStop(1, '#e0f2fe');
        ctx.strokeStyle = grad; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(cx, Math.min(a.y0, cy + 24)); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      } else if (a.type === 'THERMAL_SHELL') {
        const cx = a.x0 + (a.x1 - a.x0) * p, cy = a.y0 + (a.y1 - a.y0) * p;
        ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(cx, cy, 5.5 + Math.sin(p * Math.PI) * 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (a.type === 'PIERCE_BEAM') {
        ctx.strokeStyle = `rgba(192, 132, 252, ${inv})`; ctx.lineWidth = (8 + a.boost * 3) * inv + 2;
        ctx.beginPath(); ctx.moveTo(a.x0, a.y0); ctx.lineTo(a.x1, a.y1); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${inv})`; ctx.lineWidth = 2.5 * inv + 1;
        ctx.beginPath(); ctx.moveTo(a.x0, a.y0); ctx.lineTo(a.x1, a.y1); ctx.stroke();
      } else if (a.type === 'SHRAPNEL_ARC') {
        const cx = a.x0 + (a.x1 - a.x0) * p, cy = a.y0 + (a.y1 - a.y0) * p - Math.sin(p * Math.PI) * 22;
        ctx.fillStyle = a.homing ? `rgba(253, 224, 71, ${inv + 0.2})` : `rgba(244, 63, 94, ${inv + 0.2})`;
        ctx.beginPath(); ctx.arc(cx, cy, a.homing ? 4.2 : 3.4, 0, Math.PI * 2); ctx.fill();
      } else if (a.type === 'TILE_FLASH') {
        ctx.fillStyle = a.color; ctx.globalAlpha = inv * 0.42; ctx.fillRect(a.l + 1, a.t + 1, a.w - 2, a.h - 2);
        ctx.strokeStyle = a.color; ctx.globalAlpha = inv * 0.88; ctx.lineWidth = 1.8; ctx.strokeRect(a.l + 1, a.t + 1, a.w - 2, a.h - 2);
        ctx.globalAlpha = 1;
      } else if (a.type === 'SHOCK_RING') {
        ctx.strokeStyle = a.color; ctx.globalAlpha = inv; ctx.lineWidth = 2.8 * inv + 1;
        ctx.beginPath(); ctx.arc(a.x, a.y, 5 + p * a.maxR, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (a.type === 'PARTICLE') {
        a.x += a.vx; a.y += a.vy;
        ctx.fillStyle = a.color; ctx.globalAlpha = inv;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r * inv, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (p >= 1) anims.splice(i, 1);
    }

    ctx.globalCompositeOperation = 'source-over';
    if (anims.length > 0) requestAnimationFrame(loop);
    else running = false;
  }

  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

  window.FXEngine = {
    playAmpCharge(src) {
      anims.push({ type: 'AMP_RING', dur: 300, x: src.x, y: src.y });
      kick();
    },
    playPulseShot(src, dst) {
      anims.push({ type: 'PULSE_ORB', dur: 150, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      setTimeout(() => {
        anims.push({ type: 'SHOCK_RING', dur: 220, x: dst.x, y: dst.y, maxR: 15, color: '#38bdf8' });
        spawnParticles(dst.x, dst.y, '#7dd3fc', 6, 1.9);
        kick();
      }, 125);
      kick();
    },
    playThermalBomb(src, dst, areaBoxes, sqLevel, aftershocks = 1) {
      anims.push({ type: 'THERMAL_SHELL', dur: 180, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      for (let wave = 0; wave < aftershocks; wave++) {
        setTimeout(() => {
          anims.push({ type: 'SHOCK_RING', dur: 360, x: dst.x, y: dst.y, maxR: 22 + sqLevel * 20, color: wave === 0 ? '#fb923c' : '#fde047' });
          areaBoxes.forEach(b => anims.push({ type: 'TILE_FLASH', dur: 340, l: b.l, t: b.t, w: b.w, h: b.h, color: wave === 0 ? '#f97316' : '#eab308' }));
          spawnParticles(dst.x, dst.y, '#fdba74', 10 + sqLevel * 3, 2.8);
          kick();
        }, 155 + wave * 140);
      }
      kick();
    },
    playPierceLaser(src, dst, hitBoxes, boost = 0) {
      anims.push({ type: 'PIERCE_BEAM', dur: 320, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y, boost });
      hitBoxes.forEach(b => {
        anims.push({ type: 'TILE_FLASH', dur: 300, l: b.l, t: b.t, w: b.w, h: b.h, color: '#c084fc' });
        spawnParticles(b.x, b.y, '#e879f9', 5, 2.3);
      });
      kick();
    },
    playShrapnelBarrage(src, dst, areaBoxes, homingBoxes = []) {
      anims.push({ type: 'PULSE_ORB', dur: 150, x0: src.x, y0: src.y, x1: dst.x, y1: dst.y });
      setTimeout(() => {
        areaBoxes.forEach(b => {
          anims.push({ type: 'SHRAPNEL_ARC', dur: 210, x0: dst.x, y0: dst.y, x1: b.x, y1: b.y, homing: false });
          setTimeout(() => {
            anims.push({ type: 'TILE_FLASH', dur: 300, l: b.l, t: b.t, w: b.w, h: b.h, color: '#f43f5e' });
            spawnParticles(b.x, b.y, '#fda4af', 4, 2.0);
            kick();
          }, 170);
        });
        homingBoxes.forEach((b, idx) => {
          setTimeout(() => {
            anims.push({ type: 'SHRAPNEL_ARC', dur: 210, x0: dst.x, y0: dst.y, x1: b.x, y1: b.y, homing: true });
            setTimeout(() => {
              anims.push({ type: 'TILE_FLASH', dur: 280, l: b.l, t: b.t, w: b.w, h: b.h, color: '#fde047' });
              spawnParticles(b.x, b.y, '#fef08a', 5, 2.2);
              kick();
            }, 170);
          }, 60 + idx * 45);
        });
        kick();
      }, 130);
      kick();
    }
  };
})();
