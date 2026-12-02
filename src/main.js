import { GameState } from './core/GameState.js';
import { WaveDirector } from './core/WaveDirector.js';
import { SceneManager } from './render/SceneManager.js';

const state = new GameState();
const director = new WaveDirector(state);

const canvas = document.getElementById('gameCanvas');
const sceneMgr = new SceneManager(canvas, state, (gx, gz) => {
  state.toggleTestWall(gx, gz);
});

const coreHpLbl = document.getElementById('coreHpLbl');
const waveLbl = document.getElementById('waveLbl');
const mobLbl = document.getElementById('mobLbl');
const toastEl = document.getElementById('toast');
const btnFlow = document.getElementById('btnFlow');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
}

btnFlow.onclick = () => {
  sceneMgr.showFlow = !sceneMgr.showFlow;
  btnFlow.textContent = `🧭 Lưới Flow: ${sceneMgr.showFlow ? 'BẬT' : 'TẮT'}`;
  btnFlow.classList.toggle('active', sceneMgr.showFlow);
  sceneMgr.rebuildGridVisuals();
};

document.getElementById('btnWave').onclick = () => {
  director.triggerWave();
  showToast(`⚡ Đã triệu hồi đợt quái mới!`);
};

document.getElementById('btnClear').onclick = () => {
  state.clearAllWalls();
  showToast('🧹 Đã dọn toàn bộ tường thử nghiệm');
};

// Vòng lặp chính: Fixed Timestep 20 TPS cho Core + 60 FPS cho Render 3D
const FIXED_DT = 0.05;
let accumulator = 0;
let lastTime = performance.now();
const startTime = lastTime;

function loop(now) {
  const frameDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += frameDt;

  while (accumulator >= FIXED_DT) {
    director.step(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  while (state.events.length > 0) {
    const ev = state.events.shift();
    if (ev.type === 'TOAST') showToast(ev.msg);
    else if (ev.type === 'CORE_HIT') sceneMgr.triggerCoreHitFx();
  }

  coreHpLbl.textContent = `💠 CORE ${state.coreHp}`;
  waveLbl.textContent = `🌊 ĐỢT ${state.wave - 1}`;
  mobLbl.textContent = `👾 ${state.enemies.length}`;

  sceneMgr.update(frameDt, (now - startTime) / 1000);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
