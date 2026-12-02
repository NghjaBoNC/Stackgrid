import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshFactory } from './MeshFactory.js?v=3';

export class SceneManager {
  constructor(canvas, state, onTileTap) {
    this.canvas = canvas;
    this.state = state;
    this.onTileTap = onTileTap;
    this.half = (state.size - 1) / 2;
    this.showFlow = true;
    this.lastGridVersion = -1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070f);
    this.scene.fog = new THREE.FogExp2(0x04070f, 0.0065);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 36, 32);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 92;

    this.scene.add(new THREE.AmbientLight(0x94a3b8, 1.4));
    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.9);
    dirLight.position.set(22, 42, 18);
    this.scene.add(dirLight);

    // Dựng bàn 61x61 ngoài + bệ 21x21 trong + Core
    this.scene.add(MeshFactory.createBoardBase(state.size, state.buildMin, state.buildMax));
    this.coreObj = MeshFactory.createCoreMesh();
    this.scene.add(this.coreObj.group);

    this.wallInst = MeshFactory.createWallInstancedMesh(21 * 21);
    this.arrowInst = MeshFactory.createArrowInstancedMesh(state.size * state.size);
    this.scene.add(this.wallInst, this.arrowInst);

    this.dummy = new THREE.Object3D();
    this.enemyMeshes = new Map();
    this.coreHitFlash = 0;

    this.setupInput();
    window.addEventListener('resize', () => this.onResize());
  }

  setupInput() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const buildPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.11);
    const hitPoint = new THREE.Vector3();

    let activeId = null;
    let downX = 0, downY = 0, downTime = 0;
    let multiTouch = false;

    this.canvas.addEventListener('pointerdown', e => {
      if (activeId !== null) {
        multiTouch = true;
        return;
      }
      activeId = e.pointerId;
      multiTouch = false;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    }, { passive: true });

    this.canvas.addEventListener('pointerup', e => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      if (multiTouch) return;

      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dt = performance.now() - downTime;
      if (dist > 18 || dt > 450) return;

      const rect = this.canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, this.camera);
      if (raycaster.ray.intersectPlane(buildPlane, hitPoint)) {
        const gx = Math.round(hitPoint.x + this.half);
        const gz = Math.round(hitPoint.z + this.half);
        if (gx >= 0 && gx < this.state.size && gz >= 0 && gz < this.state.size) {
          this.onTileTap(gx, gz);
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('pointercancel', () => {
      activeId = null;
      multiTouch = false;
    }, { passive: true });
  }

  rebuildGridVisuals() {
    const N = this.state.size;
    let wallCount = 0;
    let arrowCount = 0;

    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const cell = this.state.grid[z][x];
        const inBuild = this.state.isBuildZone(x, z);

        if (cell === 1) {
          this.dummy.position.set(x - this.half, 0.5, z - this.half);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.wallInst.setMatrixAt(wallCount++, this.dummy.matrix);
        } else if (cell === 0 && this.showFlow) {
          // Hiển thị dày đặc bên trong 21x21, và thưa mỗi 2 ô ở vùng ngoài 61x61 cho thoáng mắt
          if (!inBuild && (x % 2 !== 0 || z % 2 !== 0)) continue;
          const vx = this.state.flowField.vx[z][x];
          const vz = this.state.flowField.vz[z][x];
          if (vx !== 0 || vz !== 0) {
            this.dummy.position.set(x - this.half, inBuild ? 0.115 : 0.015, z - this.half);
            this.dummy.rotation.set(0, Math.atan2(vx, vz), 0);
            this.dummy.updateMatrix();
            this.arrowInst.setMatrixAt(arrowCount++, this.dummy.matrix);
          }
        }
      }
    }

    this.wallInst.count = wallCount;
    this.wallInst.instanceMatrix.needsUpdate = true;

    this.arrowInst.count = arrowCount;
    this.arrowInst.instanceMatrix.needsUpdate = true;
  }

  triggerCoreHitFx() {
    this.coreHitFlash = 1.0;
  }

  update(dt, elapsed) {
    if (this.lastGridVersion !== this.state.gridVersion) {
      this.rebuildGridVisuals();
      this.lastGridVersion = this.state.gridVersion;
    }

    this.coreObj.crystal.rotation.y = elapsed * 1.4;
    this.coreObj.crystal.position.y = 1.7 + Math.sin(elapsed * 3) * 0.14;
    this.coreObj.ring.rotation.z = -elapsed * 1.1;

    if (this.coreHitFlash > 0) {
      this.coreHitFlash = Math.max(0, this.coreHitFlash - dt * 4);
      this.coreObj.crystal.material.emissive.setHex(0xf43f5e);
      this.coreObj.light.color.setHex(0xf43f5e);
    } else {
      this.coreObj.crystal.material.emissive.setHex(0x0284c7);
      this.coreObj.light.color.setHex(0x38bdf8);
    }

    const activeIds = new Set();
    for (const e of this.state.enemies) {
      activeIds.add(e.id);
      let mesh = this.enemyMeshes.get(e.id);
      if (!mesh) {
        mesh = MeshFactory.createEnemyMesh();
        this.scene.add(mesh);
        this.enemyMeshes.set(e.id, mesh);
      }
      const tx = e.x - this.half;
      const tz = e.z - this.half;
      const dx = tx - mesh.position.x;
      const dz = tz - mesh.position.z;
      if (Math.hypot(dx, dz) > 0.005) {
        mesh.rotation.y = Math.atan2(dx, dz);
      }
      const baseY = this.state.isBuildZone(Math.round(e.x), Math.round(e.z)) ? 0.11 : 0.0;
      mesh.position.set(tx, baseY + Math.abs(Math.sin(elapsed * 9 + e.id)) * 0.08, tz);
    }

    for (const [id, mesh] of this.enemyMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyMeshes.delete(id);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
