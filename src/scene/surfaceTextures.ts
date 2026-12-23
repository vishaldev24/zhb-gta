import * as THREE from 'three';

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTex(c: HTMLCanvasElement, isColor = true, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** World-space planar XZ UVs so ground, roads & rail ballast never stretch or blur! */
export function applyWorldXZUVs(mesh: THREE.Mesh, metersPerTile: number) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) / metersPerTile;
    uvs[i * 2 + 1] = pos.getZ(i) / metersPerTile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.attributes.uv.needsUpdate = true;
}

/** High-resolution 1024px Deccan Urban Ground (sandy laterite soil, gravel, dry grass, subtle paving) */
export function makeRealisticGroundMaterial(): THREE.MeshStandardMaterial {
  const size = 1024;
  const col = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [col, bump, rough].forEach((c) => { c.width = size; c.height = size; });
  const cx = col.getContext('2d')!;
  const bx = bump.getContext('2d')!;
  const rx = rough.getContext('2d')!;
  const rng = makeRng(314);

  // Base warm ochre-olive Deccan earth
  cx.fillStyle = '#7b6d52';
  cx.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#efefef';
  rx.fillRect(0, 0, size, size);

  // Broad organic laterite / olive-grass / sandy patches
  const patchCols = ['#6c6346', '#8a6f4e', '#5d6b3e', '#917f60', '#705e44', '#63684a'];
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 18 + rng() * 78;
    const g = cx.createRadialGradient(x, y, 2, x, y, rad);
    const pCol = patchCols[Math.floor(rng() * patchCols.length)];
    g.addColorStop(0, pCol + '66');
    g.addColorStop(1, pCol + '00');
    cx.fillStyle = g;
    cx.beginPath();
    cx.arc(x, y, rad, 0, Math.PI * 2);
    cx.fill();
  }

  // Crushed grit, pebbles & soil grain
  for (let i = 0; i < 22000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.8 + rng() * 2.4;
    const light = rng() > 0.5;
    cx.fillStyle = light ? 'rgba(204,186,152,0.14)' : 'rgba(48,38,26,0.17)';
    cx.fillRect(x, y, r, r);
    bx.fillStyle = light ? 'rgba(215,215,215,0.22)' : 'rgba(55,55,55,0.22)';
    bx.fillRect(x, y, r, r);
  }

  // Scattered tiny dry savanna grass wisps
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const ln = 2 + rng() * 5;
    cx.strokeStyle = rng() > 0.45 ? 'rgba(84,102,48,0.28)' : 'rgba(136,122,74,0.26)';
    cx.lineWidth = 1;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + Math.cos(ang) * ln, y + Math.sin(ang) * ln);
    cx.stroke();
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(col, true, 1),
    bumpMap: finalizeTex(bump, false, 1),
    bumpScale: 0.65,
    roughnessMap: finalizeTex(rough, false, 1),
    roughness: 0.96,
    metalness: 0.0,
  });
}

/** High-resolution 1024px Weathered Asphalt (aggregate grain, tire wear, tar cracks, subtle oil patches!) */
export function makeRealisticAsphaltMaterial(isPrimary = false): THREE.MeshStandardMaterial {
  const size = 1024;
  const col = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [col, bump, rough].forEach((c) => { c.width = size; c.height = size; });
  const cx = col.getContext('2d')!;
  const bx = bump.getContext('2d')!;
  const rx = rough.getContext('2d')!;
  const rng = makeRng(isPrimary ? 101 : 202);

  cx.fillStyle = isPrimary ? '#24272c' : '#2d3035';
  cx.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);
  rx.fillStyle = '#c8c8c8';
  rx.fillRect(0, 0, size, size);

  // Subtle dusty shoulder wear blotches
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 20 + rng() * 90;
    const g = cx.createRadialGradient(x, y, 2, x, y, rad);
    const warm = rng() > 0.62;
    g.addColorStop(0, warm ? 'rgba(92,82,66,0.16)' : 'rgba(18,20,24,0.22)');
    g.addColorStop(1, 'rgba(30,30,30,0)');
    cx.fillStyle = g;
    cx.beginPath();
    cx.arc(x, y, rad, 0, Math.PI * 2);
    cx.fill();
  }

  // Fine crushed basalt aggregate speckle (crisp road texture close-up!)
  for (let i = 0; i < 38000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 1.8;
    const bright = rng() > 0.48;
    cx.fillStyle = bright ? 'rgba(145,148,154,0.16)' : 'rgba(12,13,16,0.26)';
    cx.fillRect(x, y, s, s);
    bx.fillStyle = bright ? 'rgba(215,215,215,0.28)' : 'rgba(45,45,45,0.28)';
    bx.fillRect(x, y, s, s);
    if (i % 6 === 0) {
      rx.fillStyle = bright ? 'rgba(110,110,110,0.3)' : 'rgba(235,235,235,0.3)';
      rx.fillRect(x, y, s * 1.6, s * 1.6);
    }
  }

  // Subtle tar-sealed hairline road cracks
  cx.strokeStyle = 'rgba(10,10,12,0.52)';
  bx.strokeStyle = 'rgba(20,20,20,0.65)';
  for (let c = 0; c < 18; c++) {
    let x = rng() * size;
    let y = rng() * size;
    let ang = rng() * Math.PI * 2;
    cx.lineWidth = 1.2 + rng() * 1.6;
    bx.lineWidth = 1.6;
    cx.beginPath();
    bx.beginPath();
    cx.moveTo(x, y);
    bx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      ang += (rng() - 0.5) * 0.9;
      x += Math.cos(ang) * (10 + rng() * 18);
      y += Math.sin(ang) * (10 + rng() * 18);
      cx.lineTo(x, y);
      bx.lineTo(x, y);
    }
    cx.stroke();
    bx.stroke();
  }

  // Subtle faint tire-polish tracks running east-west on primary highway
  if (isPrimary) {
    [0.22, 0.36, 0.64, 0.78].forEach((f) => {
      const y = f * size;
      cx.fillStyle = 'rgba(12,14,18,0.18)';
      cx.fillRect(0, y - 16, size, 32);
      rx.fillStyle = 'rgba(130,130,130,0.28)';
      rx.fillRect(0, y - 16, size, 32);
    });
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(col, true, 1),
    bumpMap: finalizeTex(bump, false, 1),
    bumpScale: 0.38,
    roughnessMap: finalizeTex(rough, false, 1),
    roughness: 0.88,
    metalness: 0.04,
  });
}

/** Realistic crushed granite railway ballast + subtle dark gravel tone */
export function makeRailwayBallastMaterial(): THREE.MeshStandardMaterial {
  const size = 512;
  const col = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [col, bump].forEach((c) => { c.width = size; c.height = size; });
  const cx = col.getContext('2d')!;
  const bx = bump.getContext('2d')!;
  const rng = makeRng(505);

  cx.fillStyle = '#5c4e41';
  cx.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  // Coarse angular granite ballast stones
  for (let i = 0; i < 16000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.2 + rng() * 3.2;
    const tone = rng();
    cx.fillStyle =
      tone < 0.35
        ? 'rgba(132,122,112,0.45)'
        : tone < 0.7
          ? 'rgba(70,60,52,0.52)'
          : 'rgba(165,146,122,0.34)';
    cx.fillRect(x, y, r, r * 0.8);
    bx.fillStyle = tone > 0.5 ? 'rgba(220,220,220,0.45)' : 'rgba(35,35,35,0.45)';
    bx.fillRect(x, y, r, r * 0.8);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(col, true, 1),
    bumpMap: finalizeTex(bump, false, 1),
    bumpScale: 0.78,
    roughness: 0.96,
    metalness: 0.04,
  });
}

/** Add twin gleaming parallel steel rails + concrete sleeper ties directly along the REAL OSM rail curve! */
export function buildRealisticRailTrack(railCurve: THREE.CatmullRomCurve3): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Realistic_Steel_Rail_Track';

  const sleeperCount = 560;
  const sGeo = new THREE.BoxGeometry(3.6, 0.24, 0.44);
  const sMat = new THREE.MeshStandardMaterial({ color: 0x6b6761, roughness: 0.92 });
  const sleepers = new THREE.InstancedMesh(sGeo, sMat, sleeperCount);

  const railSegGeo = new THREE.BoxGeometry(0.18, 0.28, 6.2);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.32, metalness: 0.88 });
  const rails = new THREE.InstancedMesh(railSegGeo, railMat, sleeperCount * 2);

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const perp = new THREE.Vector3();

  for (let i = 0; i < sleeperCount; i++) {
    const u = i / (sleeperCount - 1);
    railCurve.getPoint(u, pt);
    railCurve.getTangent(u, tan);
    perp.set(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    dummy.position.set(pt.x, pt.y + 0.05, pt.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);

    [-0.84, 0.84].forEach((off, k) => {
      dummy.position.set(pt.x + perp.x * off, pt.y + 0.24, pt.z + perp.z * off);
      dummy.updateMatrix();
      rails.setMatrixAt(i * 2 + k, dummy.matrix);
    });
  }
  sleepers.instanceMatrix.needsUpdate = true;
  rails.instanceMatrix.needsUpdate = true;
  g.add(sleepers, rails);
  return g;
}
