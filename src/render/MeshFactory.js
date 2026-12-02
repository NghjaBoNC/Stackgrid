import * as THREE from 'three';

export class MeshFactory {
  static createBoardBase(size = 61, buildMin = 20, buildMax = 40) {
    const group = new THREE.Group();
    const half = (size - 1) / 2; // 30
    const center = half;
    const buildSize = buildMax - buildMin + 1; // 21

    // 1. Khối liền 61x61 bao trọn bên ngoài (Mặt trên nằm tại y = 0)
    const outerGeo = new THREE.BoxGeometry(size + 0.6, 0.55, size + 0.6);
    const outerMat = new THREE.MeshStandardMaterial({ color: 0x070c18, roughness: 0.85, metalness: 0.25 });
    const outerSlab = new THREE.Mesh(outerGeo, outerMat);
    outerSlab.position.y = -0.275;
    group.add(outerSlab);

    // Đường kẻ mờ trên khối 61x61 ngoài để tạo chiều sâu không gian
    const outerGrid = new THREE.GridHelper(size, size, 0x162238, 0x0d1526);
    outerGrid.position.y = 0.004;
    group.add(outerGrid);

    // Viền đỏ bao quanh rìa 61x61 nơi quái xuất hiện
    const spawnRimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.04, size));
    const spawnRim = new THREE.LineSegments(spawnRimGeo, new THREE.LineBasicMaterial({ color: 0xe11d48 }));
    spawnRim.position.y = 0.02;
    group.add(spawnRim);

    // 2. Bệ nâng và khung viền phát sáng cho Khu Căn Cứ 21x21 ở giữa
    const citadelPadGeo = new THREE.BoxGeometry(buildSize + 0.24, 0.08, buildSize + 0.24);
    const citadelPadMat = new THREE.MeshStandardMaterial({ color: 0x061526, roughness: 0.5, metalness: 0.5 });
    const citadelPad = new THREE.Mesh(citadelPadGeo, citadelPadMat);
    citadelPad.position.y = 0.04;
    group.add(citadelPad);

    const citadelRimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(buildSize + 0.28, 0.1, buildSize + 0.28));
    const citadelRim = new THREE.LineSegments(citadelRimGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
    citadelRim.position.y = 0.05;
    group.add(citadelRim);

    // 3. 441 ô lưới chi tiết bên trong vùng xây dựng 21x21 (Mặt trên nằm tại y = 0.11)
    const tileGeo = new THREE.BoxGeometry(0.92, 0.06, 0.92);
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.2 });
    const instTiles = new THREE.InstancedMesh(tileGeo, tileMat, buildSize * buildSize);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let idx = 0;

    for (let z = buildMin; z <= buildMax; z++) {
      for (let x = buildMin; x <= buildMax; x++) {
        dummy.position.set(x - half, 0.08, z - half);
        dummy.updateMatrix();
        instTiles.setMatrixAt(idx, dummy.matrix);

        const isCore = Math.abs(x - center) <= 1 && Math.abs(z - center) <= 1;
        if (isCore) color.setHex(0x0369a1);
        else color.setHex((x + z) % 2 === 0 ? 0x111c33 : 0x162440);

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
    crystal.position.y = 1.7;
    group.add(crystal);

    const ringGeo = new THREE.TorusGeometry(1.6, 0.07, 8, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.7;
    group.add(ring);

    const light = new THREE.PointLight(0x38bdf8, 12, 20);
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
      opacity: 0.32,
      side: THREE.DoubleSide
    });
    const inst = new THREE.InstancedMesh(geo, mat, maxCount);
    inst.count = 0;
    return inst;
  }

  static createEnemyMesh() {
    const group = new THREE.Group();
    const geo = new THREE.ConeGeometry(0.36, 0.8, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.7,
      roughness: 0.3
    });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = 0.48;
    group.add(body);
    return group;
  }
}
