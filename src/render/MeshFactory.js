import * as THREE from 'three';

export class MeshFactory {
  static createBoardBase(size = 21) {
    const group = new THREE.Group();
    const half = (size - 1) / 2;

    // Bệ nền tối phía dưới
    const baseGeo = new THREE.BoxGeometry(size + 0.8, 0.4, size + 0.8);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x060b16, roughness: 0.8, metalness: 0.3 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.25;
    group.add(baseMesh);

    // Từng ô lưới 21x21
    const tileGeo = new THREE.BoxGeometry(0.92, 0.08, 0.92);
    const matBuild = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.2 });
    const matSpawn = new THREE.MeshStandardMaterial({ color: 0x260b15, emissive: 0x4c0519, emissiveIntensity: 0.35 });
    const matCorePad = new THREE.MeshStandardMaterial({ color: 0x082f49, emissive: 0x0284c7, emissiveIntensity: 0.5 });

    const pickables = [];
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const isSpawn = x === 0 || x === size - 1 || z === 0 || z === size - 1;
        const isCore = x >= 9 && x <= 11 && z >= 9 && z <= 11;
        const mat = isCore ? matCorePad : (isSpawn ? matSpawn : matBuild);
        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(x - half, 0, z - half);
        tile.userData = { gx: x, gz: z };
        group.add(tile);
        pickables.push(tile);
      }
    }

    return { group, pickables };
  }

  static createCoreMesh() {
    const group = new THREE.Group();

    const crystalGeo = new THREE.OctahedronGeometry(0.95, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.8
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 1.45;
    group.add(crystal);

    const ringGeo = new THREE.TorusGeometry(1.35, 0.06, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    group.add(ring);

    const light = new THREE.PointLight(0x38bdf8, 8, 12);
    light.position.set(0, 2.2, 0);
    group.add(light);

    return { group, crystal, ring, light };
  }

  static createWallMesh() {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.84, 0.72, 0.84);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x0f172a,
      roughness: 0.4,
      metalness: 0.6
    });
    const box = new THREE.Mesh(geo, mat);
    box.position.y = 0.4;
    group.add(box);

    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
    line.position.copy(box.position);
    group.add(line);

    return group;
  }

  static createEnemyMesh() {
    const group = new THREE.Group();
    const geo = new THREE.ConeGeometry(0.32, 0.72, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.65,
      roughness: 0.3
    });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = 0.42;
    group.add(body);
    return group;
  }

  static createArrowHelper() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.24);
    shape.lineTo(0.14, -0.14);
    shape.lineTo(0, -0.05);
    shape.lineTo(-0.14, -0.14);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
    return new THREE.Mesh(geo, mat);
  }
}
