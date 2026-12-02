import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshFactory } from './MeshFactory.js';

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
    this.scene.fog = new THREE.FogExp2(0x04070f, 0.018);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.set(0, 21, 18);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 36;

    // Ánh sáng Sci-fi
    this.scene.add(new THREE.AmbientLight(0x94a3b8, 1.3));
    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.8);
    dirLight.position.set(12, 24, 10);
    this.scene.add(dirLight);

    // Dựng bàn cờ & Core
    const board = MeshFactory.createBoardBase(state.size);
    this.scene.add(board.group);
    this.pickables = board.pickables;

    this.coreObj = MeshFactory.createCoreMesh();
    this.scene.add(this.coreObj.group);

    this.wallGroup = new THREE.Group();
    this.flowGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.wallGroup, this.flowGroup, this.fxGroup);

    this.enemyMeshes = new Map();
    this.coreHitFlash = 0;

    this.setupInput();
    window.addEventListener('resize', () => this.onResize());
  }

  setupInput() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0, downY = 0, downTime = 0;

    this.canvas.addEventListener('pointerdown', e => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    });

    this.canvas.addEventListener('pointerup', e => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dt = performance.now() - downTime;
      if (dist > 9 || dt > 350) return;

      const rect = this.canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, this.camera);
      const hits = raycaster.intersectObjects(this.pickables, false);
      if (hits.length > 0) {
        const { gx, gz } = hits[0].object.userData;
        this.onTileTap(gx, gz);
      }
    });
  }

  rebuildGridVisuals() {
    while (this.wallGroup.children.length) this.wallGroup.remove(this.wallGroup.children[0]);
    while (this.flowGroup.children.length) this.flowGroup.remove(this.flowGroup.children[0]);

    const N = this.state.size;
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const cell = this.state.grid[z][x];
        if (cell === 1) {
          const wall = MeshFactory.createWallMesh();
          wall.position.set(x - this.half, 0, z - this.half);
          this.wallGroup.add(wall);
        } else if (cell === 0 && this.showFlow) {
          const vx = this.state.flowField.vx[z][x];
          const vz = this.state.flowField.vz[z][x];
          if (vx !== 0 || vz !== 0) {
            const arrow = MeshFactory.createArrowHelper();
            arrow.position.set(x - this.half, 0.06, z - this.half);
            arrow.rotation.y = Math.atan2(vx, vz);
            this.flowGroup.add(arrow);
          }
        }
      }
    }
  }

  triggerCoreHitFx() {
    this.coreHitFlash = 1.0;
  }

  update(dt, elapsed) {
    if (this.lastGridVersion !== this.state.gridVersion) {
      this.rebuildGridVisuals();
      this.lastGridVersion = this.state.gridVersion;
    }

    // Hiệu ứng Core xoay & nháy đỏ khi trúng đòn
    this.coreObj.crystal.rotation.y = elapsed * 1.4;
    this.coreObj.crystal.position.y = 1.45 + Math.sin(elapsed * 3) * 0.12;
    this.coreObj.ring.rotation.z = -elapsed * 1.1;

    if (this.coreHitFlash > 0) {
      this.coreHitFlash = Math.max(0, this.coreHitFlash - dt * 4);
      this.coreObj.crystal.material.emissive.setHex(0xf43f5e);
      this.coreObj.light.color.setHex(0xf43f5e);
    } else {
      this.coreObj.crystal.material.emissive.setHex(0x0284c7);
      this.coreObj.light.color.setHex(0x38bdf8);
    }

    // Đồng bộ danh sách quái 3D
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
      mesh.position.set(tx, Math.abs(Math.sin(elapsed * 9 + e.id)) * 0.08, tz);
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
