import * as THREE from 'three';

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Synthesize lush 512px alpha-cutout neem/tamarind leaf cluster card texture! */
function makeLeafClusterTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const rng = makeRng(818);

  // Branch twigs subtly underneath leaves
  ctx.strokeStyle = '#3b2c1d';
  ctx.lineWidth = 6;
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2 + rng() * 0.4;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(a) * 140, 256 + Math.sin(a) * 140);
    ctx.stroke();
  }

  // Dense overlapping serrated leaf silhouettes with deep shadow-core & sunlit tips!
  const palette = ['#213f18', '#2c521f', '#386325', '#46742b', '#568534', '#26481c', '#608c39'];
  for (let i = 0; i < 290; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.62) * 208;
    const x = 256 + Math.cos(ang) * rad;
    const y = 256 + Math.sin(ang) * rad;
    const lAng = ang + (rng() - 0.5) * 1.6;
    const lw = 11 + rng() * 14;
    const lh = 26 + rng() * 26;

    // Darker inside, brighter sunlit outer crown
    const pIdx = rad > 125 ? Math.floor(2 + rng() * 5) : Math.floor(rng() * 4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lAng);
    ctx.fillStyle = palette[pIdx];
    ctx.beginPath();
    ctx.ellipse(0, 0, lw * 0.5, lh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny midrib vein highlight
    ctx.strokeStyle = 'rgba(180,210,120,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.42);
    ctx.lineTo(0, lh * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Synthesize crisp rough vertical tree bark texture */
function makeBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rng = makeRng(212);
  ctx.fillStyle = '#473626';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const h = 14 + rng() * 42;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(32,22,14,0.42)' : 'rgba(110,88,66,0.28)';
    ctx.fillRect(x, y, 2 + rng() * 4, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Replaces blocky low-poly single-ball trees with LUSH, ORGANIC, ALPHA-LEAF
 * Indian Neem / Banyan / Tamarind trees safely placed along the real NH-65 outer avenues
 * (offset ±14.8 m clear of white road shoulders!), parks, and North Tank bund!
 */
export function buildOrganicCityTrees(
  nh65Curves: THREE.CatmullRomCurve3[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Organic_Neem_Trees';
  const rng = makeRng(626);

  const spots: { x: number; y: number; z: number; sc: number }[] = [];
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const perp = new THREE.Vector3();

  // 1. NH-65 Highway avenues — placed safely outside the white shoulders (±14.8m)!
  nh65Curves.forEach((cv, ci) => {
    const count = 34;
    const side = ci === 0 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.35 + (rng() - 0.5) * 0.25) / count;
      if (u <= 0.02 || u >= 0.98) continue;
      cv.getPoint(u, pt);
      cv.getTangent(u, tan);
      perp.set(-tan.z, 0, tan.x).normalize();
      spots.push({
        x: pt.x + perp.x * side * 14.8 + (rng() - 0.5) * 1.4,
        y: pt.y - 0.5,
        z: pt.z + perp.z * side * 14.8 + (rng() - 0.5) * 1.4,
        sc: 0.92 + rng() * 0.42,
      });
    }
  });

  // 2. Lush groves lining North Tank (Cheruvu) embankment
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rx = 186 + (rng() - 0.5) * 26;
    const rz = 128 + (rng() - 0.5) * 20;
    spots.push({
      x: -390 + Math.cos(a) * rx,
      y: 0.6,
      z: -740 + Math.sin(a) * rz,
      sc: 0.95 + rng() * 0.55,
    });
  }

  // 3. Organic grove clusters in town green parks & outskirts
  const groves: [number, number, number][] = [
    [-210, -340, 22],
    [260, 290, 18],
    [740, -380, 24],
    [-80, 960, 22], // Housing Board Park!
    [-860, 420, 18],
    [680, 560, 20],
  ];
  groves.forEach(([gx, gz, cnt]) => {
    for (let i = 0; i < cnt; i++) {
      const a = rng() * Math.PI * 2;
      const r = 12 + Math.pow(rng(), 0.7) * 78;
      spots.push({
        x: gx + Math.cos(a) * r,
        y: 0.2,
        z: gz + Math.sin(a) * r,
        sc: 0.9 + rng() * 0.62,
      });
    }
  });

  const trunkGeo = new THREE.CylinderGeometry(0.42, 0.95, 5.4, 7);
  trunkGeo.translate(0, 2.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: makeBarkTexture(),
    roughness: 0.95,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  // Build 4 intersecting curved leaf-cluster cards per tree -> fluffy, sunlit, organic canopy from EVERY angle!
  const cardGeo = new THREE.PlaneGeometry(10.8, 10.2);
  const leafMat = new THREE.MeshStandardMaterial({
    map: makeLeafClusterTexture(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
  });
  const cardsPerTree = 5;
  const leafCards = new THREE.InstancedMesh(cardGeo, leafMat, spots.length * cardsPerTree);
  leafCards.castShadow = true;
  leafCards.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const tints = [0xdce8c8, 0xbdd49e, 0xa8c288, 0xe8eed4, 0xcadba8];
  let ci = 0;

  spots.forEach((s, i) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    dummy.scale.set(s.sc, s.sc, s.sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const cardConfigs: [number, number, number, number, number, number][] = [
      [0, 7.6, 0, -0.35, 0.0, 1.05],
      [0, 7.6, 0, -0.35, Math.PI * 0.52, 1.02],
      [0, 8.2, 0, 1.25, 0.4, 0.96],
      [1.8, 6.4, 1.1, 0.25, 1.1, 0.78],
      [-1.7, 6.5, -1.2, -0.22, -0.8, 0.76],
    ];
    cardConfigs.forEach(([ox, oy, oz, rx, ry, scMul]) => {
      dummy.position.set(s.x + ox * s.sc, s.y + oy * s.sc, s.z + oz * s.sc);
      dummy.rotation.set(rx, ry + (i * 0.7), (rng() - 0.5) * 0.18);
      dummy.scale.setScalar(s.sc * scMul);
      dummy.updateMatrix();
      leafCards.setMatrixAt(ci, dummy.matrix);
      cTmp.setHex(tints[(i + ci) % tints.length]);
      leafCards.setColorAt(ci, cTmp);
      ci++;
    });
  });

  trunks.instanceMatrix.needsUpdate = true;
  leafCards.instanceMatrix.needsUpdate = true;
  if (leafCards.instanceColor) leafCards.instanceColor.needsUpdate = true;
  g.add(trunks, leafCards);
  return g;
}
