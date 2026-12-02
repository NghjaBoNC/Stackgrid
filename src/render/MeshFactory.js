import * as THREE from 'three';

export class MeshFactory {
  static createBoardBase(size = 61) {
    const group = new THREE.Group();
    const half = (size - 1) / 2;
    const center = half;

    // Bệ nền tối phía dưới
    const baseGeo = new THREE.BoxGeometry(size + 1.2, 0.4, size + 1.2);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x050912, roughness: 0.85, metalness: 0.3 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.25;
    group.add(baseMesh);

    // Dùng 1 InstancedMesh duy nhất cho toàn bộ 3.721 ô lưới
    const total = size * size;
    const tileGeo = new THREE.BoxGeometry(0.92, 0.08, 0.92);
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.2 });
    const instTiles = new THREE.InstancedMesh(tileGeo, tileMat, total);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let idx = 0;

    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        dummy.position.set(x - half, 0, z - half);
        dummy.updateMatrix();
        instTiles.setMatrixAt(idx, dummy.matrix);

        const isSpawn = x === 0 || x === size - 1 || z === 0 || z === size - 1;
        const isCore = Math.abs(x - center) <= 1 && Math.abs(z - center) <= 1;
        if (isCore) color.setHex(0x0369a1);
        else if (isSpawn) color.setHex(0x4c0519);
        else color.setHex((x + z) % 2 === 0 ? 0x0f172a : 0x131d33);

        instTiles.setColorAt(idx, color);
        idx++;
      }
    }
    instTiles.instanceMatrix.needsUpdate = true;
    if (instTiles.instanceColor) instTiles.instanceColor.needsUpdate = true;
    group.add(instTiles);

    return group;
  }

  static createCoreMesh() {
    const group = new THREE.Group();

    const crystalGeo = new THREE.OctahedronGeometry(1.15, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.8
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 1.65;
    group.add(crystal);

    const ringGeo = new THREE.TorusGeometry(1.6, 0.07, 8, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.65;
    group.add(ring);

    const light = new THREE.PointLight(0x38bdf8, 12, 18);
    light.position.set(0, 2.6, 0);
    group.add(light);

    return { group, crystal, ring, light };
  }

  static createWallInstancedMesh(maxCount) {
    const geo = new THREE.BoxGeometry(0.86, 0.78, 0.86);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.7
    });
    const inst = new THREE.InstancedMesh(geo, mat, maxCount);
    inst.count = 0;
    return inst;
  }

  static createArrowInstancedMesh(maxCount) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.24);
    shape.lineTo(0.14, -0.14);
    shape.lineTo(0, -0.05);
    shape.lineTo(-0.14, -0.14);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });
    const inst = new THREE.InstancedMesh(geo, mat, maxCount);
    inst.count = 0;
    return inst;
  }

  static createEnemyMesh() {
    const group = new THREE.Group();
    const geo = new THREE.ConeGeometry(0.35, 0.78, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.7,
      roughness: 0.3
    });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = 0.45;
    group.add(body);
    return group;
  }
}
