import * as THREE from 'three';

export interface FacadePack {
  wallMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Generate high-res 1024px crisp PBR facade + roof textures with masonry plinth, weathering, AC units & glowing windows! */
function createFacadeTextures(zone: 'residential' | 'commercial' | 'civic' | 'industrial' | 'landmark') {
  const size = 1024;
  const col = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const emi = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [col, rough, emi, bump].forEach((c) => {
    c.width = size;
    c.height = size;
  });
  const cx = col.getContext('2d')!;
  const rx = rough.getContext('2d')!;
  const ex = emi.getContext('2d')!;
  const bx = bump.getContext('2d')!;
  const rng = makeRng(
    zone === 'residential' ? 11 : zone === 'commercial' ? 23 : zone === 'civic' ? 37 : zone === 'industrial' ? 53 : 71,
  );

  // Base plaster / cladding color per zone
  const baseHex: Record<string, [string, string, string]> = {
    residential: ['#e2dbd0', '#d0c6b5', '#bfb39f'],
    commercial: ['#cf8150', '#b76c3f', '#9c5832'],
    civic: ['#4c77a3', '#3d648c', '#305173'],
    industrial: ['#788886', '#677776', '#566463'],
    landmark: ['#dab04d', '#c49635', '#997122'],
  };
  const [b1, b2, b3] = baseHex[zone];

  cx.fillStyle = b1;
  cx.fillRect(0, 0, size, size);
  rx.fillStyle = '#dedede';
  rx.fillRect(0, 0, size, size);
  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, size, size);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  // Tactile stucco/plaster brush grain
  for (let i = 0; i < 14000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 1 + rng() * 6;
    const h = 1 + rng() * 5;
    cx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(30,24,18,0.09)';
    cx.fillRect(x, y, w, h);
    bx.fillStyle = rng() > 0.5 ? 'rgba(210,210,210,0.16)' : 'rgba(55,55,55,0.16)';
    bx.fillRect(x, y, w, h);
  }

  // Subtle vertical monsoon weathering streaks across walls
  for (let s = 0; s < 48; s++) {
    const sx = rng() * size;
    const sw = 6 + rng() * 22;
    const sg = cx.createLinearGradient(sx, 0, sx, size * (0.35 + rng() * 0.55));
    sg.addColorStop(0, 'rgba(32,26,20,0.14)');
    sg.addColorStop(1, 'rgba(32,26,20,0)');
    cx.fillStyle = sg;
    cx.fillRect(sx, 0, sw, size);
  }

  // Floors & architectural window bays
  const floors = zone === 'industrial' ? 2 : zone === 'landmark' ? 3 : 4;
  const cols = zone === 'industrial' ? 4 : zone === 'commercial' ? 6 : 5;
  const fh = size / floors;
  const cw = size / cols;

  for (let f = 0; f < floors; f++) {
    const fy = f * fh;
    const isGround = f === floors - 1;

    // Concrete floor slab / cornice band
    cx.fillStyle = b2;
    cx.fillRect(0, fy, size, Math.max(8, fh * 0.11));
    cx.fillStyle = b3;
    cx.fillRect(0, fy + fh - 6, size, 6);
    bx.fillStyle = '#d0d0d0';
    bx.fillRect(0, fy, size, 10);

    // Subtle vertical rain/AO gradient under each slab
    const ao = cx.createLinearGradient(0, fy, 0, fy + fh * 0.35);
    ao.addColorStop(0, 'rgba(25,20,16,0.22)');
    ao.addColorStop(1, 'rgba(25,20,16,0)');
    cx.fillStyle = ao;
    cx.fillRect(0, fy, size, fh * 0.35);

    if (zone === 'industrial') {
      // Vertical corrugated steel ribs
      for (let x = 0; x < size; x += 8) {
        cx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        cx.fillRect(x, fy, 4, fh);
        bx.fillStyle = x % 16 === 0 ? '#a8a8a8' : '#585858';
        bx.fillRect(x, fy, 4, fh);
      }
    }

    for (let c = 0; c < cols; c++) {
      const fx = c * cw;
      const padX = cw * (zone === 'commercial' ? 0.14 : zone === 'civic' ? 0.16 : 0.22);
      const padTop = fh * (zone === 'commercial' && isGround ? 0.18 : 0.24);
      const ww = cw - padX * 2;
      const wh = fh * (zone === 'commercial' && isGround ? 0.72 : zone === 'industrial' ? 0.30 : 0.46);
      const wx = fx + padX;
      const wy = fy + padTop;

      // Ground-floor shopfront shutters & colorful Telangana-style awnings on commercial buildings!
      if (zone === 'commercial' && isGround) {
        cx.fillStyle = '#202b32';
        cx.fillRect(wx, wy, ww, wh);
        rx.fillStyle = '#262626';
        rx.fillRect(wx, wy, ww, wh);
        bx.fillStyle = '#222222';
        bx.fillRect(wx, wy, ww, wh);

        // Bright striped shopfront awning
        const awnCol = ['#1d6d58', '#a33d2e', '#d6972c', '#265378'][c % 4];
        cx.fillStyle = awnCol;
        cx.fillRect(wx - 4, wy - 6, ww + 8, 12);
        bx.fillStyle = '#eeeeee';
        bx.fillRect(wx - 4, wy - 6, ww + 8, 12);

        // Warm lit interior shop glow
        if (rng() > 0.25) {
          ex.fillStyle = rng() > 0.4 ? '#ffca78' : '#fff0c4';
          ex.fillRect(wx + 3, wy + 8, ww - 6, wh - 11);
        }
        continue;
      }

      // Recessed window shadow frame
      cx.fillStyle = '#2e2a25';
      cx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      bx.fillStyle = '#303030';
      bx.fillRect(wx, wy, ww, wh);

      // Glass pane (deep blue-slate reflective tint with diagonal sky sheen!)
      const gGrad = cx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gGrad.addColorStop(0, zone === 'landmark' ? '#3d6175' : '#355068');
      gGrad.addColorStop(0.42, '#182530');
      gGrad.addColorStop(0.54, '#4c718c');
      gGrad.addColorStop(1, '#1d2d3a');
      cx.fillStyle = gGrad;
      cx.fillRect(wx, wy, ww, wh);

      // Glossy window roughness
      rx.fillStyle = '#1a1a1a';
      rx.fillRect(wx, wy, ww, wh);

      // Crisp mullion bars
      cx.fillStyle = b3;
      cx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      if (zone !== 'industrial') {
        cx.fillRect(wx, wy + wh * 0.55, ww, 3.5);
      }

      // Authentic sunshade / chajja overhang casting crisp micro-shadow!
      if (zone === 'residential' || zone === 'civic' || zone === 'landmark') {
        cx.fillStyle = 'rgba(20,16,12,0.28)';
        cx.fillRect(wx - 8, wy + 2, ww + 16, 12);
        cx.fillStyle = '#f2ece0';
        cx.fillRect(wx - 10, wy - 10, ww + 20, 10);
        bx.fillStyle = '#ffffff';
        bx.fillRect(wx - 10, wy - 10, ww + 20, 10);
      }

      // Occasional balcony rail OR mounted outdoor AC condenser unit!
      if ((zone === 'residential' || zone === 'commercial') && !isGround) {
        if (rng() > 0.45) {
          cx.fillStyle = b2;
          cx.fillRect(wx - 8, wy + wh - 14, ww + 16, 16);
          cx.fillStyle = '#2d2d2d';
          for (let bxPos = wx - 4; bxPos < wx + ww + 6; bxPos += 10) {
            cx.fillRect(bxPos, wy + wh - 28, 3, 14);
          }
        } else if (rng() > 0.55) {
          // Compact white split-AC outdoor unit beside window
          cx.fillStyle = '#ddd9d0';
          cx.fillRect(wx + ww + 8, wy + wh * 0.35, 22, 16);
          cx.fillStyle = '#383c40';
          cx.beginPath();
          cx.arc(wx + ww + 16, wy + wh * 0.35 + 8, 5, 0, Math.PI * 2);
          cx.fill();
        }
      }

      // Lit evening window mask (~52% lit with cozy warm variations!)
      const litProb = zone === 'landmark' ? 0.82 : zone === 'civic' ? 0.60 : zone === 'industrial' ? 0.35 : 0.48;
      if (rng() < litProb) {
        ex.fillStyle = rng() > 0.3 ? '#ffcb7a' : '#ffe9b8';
        ex.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        // Subtle mullion stays dark on emissive
        ex.fillStyle = '#000000';
        ex.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
      }
    }
  }

  // Roof texture (weathered Deccan concrete terrace + subtle solar/gravel variation)
  const rCol = document.createElement('canvas');
  rCol.width = 256;
  rCol.height = 256;
  const rctx = rCol.getContext('2d')!;
  const roofBase =
    zone === 'residential'
      ? '#c8c1b3'
      : zone === 'commercial'
        ? '#ad7b59'
        : zone === 'civic'
          ? '#4b6c8d'
          : zone === 'industrial'
            ? '#647272'
            : '#c79f44';
  rctx.fillStyle = roofBase;
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    rctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(25,22,18,0.09)';
    rctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 8, 2 + rng() * 8);
  }
  // Subtle rooftop parapet rim lines & solar panels on civic/landmark/commercial
  rctx.strokeStyle = 'rgba(20,18,16,0.22)';
  rctx.lineWidth = 6;
  rctx.strokeRect(3, 3, 250, 250);
  if (zone === 'civic' || zone === 'commercial' || zone === 'industrial') {
    for (let sx = 28; sx < 200; sx += 44) {
      for (let sy = 36; sy < 170; sy += 60) {
        if (rng() > 0.45) {
          rctx.fillStyle = '#1f3246';
          rctx.fillRect(sx, sy, 32, 22);
          rctx.strokeStyle = '#9bb2c9';
          rctx.lineWidth = 1.5;
          rctx.strokeRect(sx, sy, 32, 22);
        }
      }
    }
  }

  const wrap = (c: HTMLCanvasElement, isColor = true) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const wallMat = new THREE.MeshStandardMaterial({
    map: wrap(col, true),
    roughnessMap: wrap(rough, false),
    bumpMap: wrap(bump, false),
    bumpScale: 0.72,
    emissive: new THREE.Color(0xffb85c),
    emissiveMap: wrap(emi, true),
    emissiveIntensity: 0.0, // Scales dynamically with Sun Elevation!
    roughness: 0.90,
    metalness: zone === 'industrial' ? 0.24 : zone === 'landmark' ? 0.20 : 0.05,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: wrap(rCol, true),
    roughness: 0.92,
    metalness: zone === 'landmark' ? 0.22 : 0.05,
  });

  return { wallMat, roofMat };
}

/**
 * Split a building mesh's faces cleanly into vertical WALLS (material 0) and flat ROOFS (material 1),
 * applying true world-meter box-projected UVs so every window has exact real-world architectural scale!
 */
export function applyArchitecturalDetails(
  mesh: THREE.Mesh,
  zone: 'residential' | 'commercial' | 'civic' | 'industrial' | 'landmark',
  pack: FacadePack,
): THREE.Vector3[] {
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  // World-space meters per full texture tile (4 floors * ~3.4m = 13.6m tall)
  const tileW = zone === 'industrial' ? 24 : zone === 'commercial' ? 18 : 16;
  const tileH = zone === 'industrial' ? 11 : 13.5;

  const wallIdx: number[] = [];
  const roofIdx: number[] = [];
  const roofSamples: THREE.Vector3[] = [];

  for (let i = 0; i < pos.count; i += 3) {
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const isRoof = ny > 0.55;
    if (isRoof) {
      roofIdx.push(i, i + 1, i + 2);
      // Sample occasional rooftop centroids for water tanks / stair cabins
      if (i % 9 === 0) {
        const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
        const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        if (cy > 4.0) roofSamples.push(new THREE.Vector3(cx, cy, cz));
      }
      for (let k = 0; k < 3; k++) {
        const vi = i + k;
        uvs[vi * 2] = pos.getX(vi) / 22.0;
        uvs[vi * 2 + 1] = pos.getZ(vi) / 22.0;
      }
    } else {
      wallIdx.push(i, i + 1, i + 2);
      const nx = Math.abs((norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3);
      const nz = Math.abs((norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3);
      const useZ = nx > nz;
      for (let k = 0; k < 3; k++) {
        const vi = i + k;
        const uCoord = useZ ? pos.getZ(vi) : pos.getX(vi);
        const vCoord = pos.getY(vi);
        uvs[vi * 2] = uCoord / tileW;
        uvs[vi * 2 + 1] = vCoord / tileH;
      }
    }
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  const combined = [...wallIdx, ...roofIdx];
  geo.setIndex(combined);
  geo.clearGroups();
  geo.addGroup(0, wallIdx.length, 0);
  geo.addGroup(wallIdx.length, roofIdx.length, 1);

  mesh.geometry.dispose();
  mesh.geometry = geo;
  mesh.material = [pack.wallMat, pack.roofMat];
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return roofSamples;
}

export function buildAllFacadePacks() {
  return {
    residential: createFacadeTextures('residential'),
    commercial: createFacadeTextures('commercial'),
    civic: createFacadeTextures('civic'),
    industrial: createFacadeTextures('industrial'),
    landmark: createFacadeTextures('landmark'),
  };
}

/** Scatter authentic Indian rooftop Sintex water tanks & stair cabins ("mumty" boxes)! */
export function buildRooftopProps(roofPoints: THREE.Vector3[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Rooftop_Props';
  if (roofPoints.length === 0) return g;

  // Subsample evenly up to 480 rooftops for blazing 60fps performance
  const step = Math.max(1, Math.floor(roofPoints.length / 480));
  const chosen: THREE.Vector3[] = [];
  for (let i = 0; i < roofPoints.length; i += step) {
    chosen.push(roofPoints[i]);
  }
  const rng = makeRng(404);

  // Iconic dark charcoal/blue rooftop water tanks!
  const tankGeo = new THREE.CylinderGeometry(1.15, 1.15, 1.9, 8);
  const tankMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.08 });
  const tanks = new THREE.InstancedMesh(tankGeo, tankMat, chosen.length);
  tanks.castShadow = true;
  tanks.receiveShadow = true;

  // Concrete rooftop parapet stair-cabins / stepped penthouse rooms
  const cabinGeo = new THREE.BoxGeometry(3.4, 2.5, 2.9);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a8, roughness: 0.9 });
  const cabins = new THREE.InstancedMesh(cabinGeo, cabinMat, chosen.length);
  cabins.castShadow = true;
  cabins.receiveShadow = true;

  // Tilted dark-blue reflective solar panel arrays on roofs!
  const solarCount = Math.floor(chosen.length * 0.45);
  const solarGeo = new THREE.BoxGeometry(4.2, 0.25, 2.4);
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x183454,
    roughness: 0.18,
    metalness: 0.65,
  });
  const solars = new THREE.InstancedMesh(solarGeo, solarMat, solarCount);

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let sIdx = 0;
  chosen.forEach((pt, idx) => {
    dummy.position.set(pt.x + (rng() - 0.5) * 3.0, pt.y + 0.95, pt.z + (rng() - 0.5) * 3.0);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const ts = 0.78 + rng() * 0.48;
    dummy.scale.set(ts, ts, ts);
    dummy.updateMatrix();
    tanks.setMatrixAt(idx, dummy.matrix);
    // Mix of iconic black, dark-blue, and cream water tanks
    const pick = rng();
    cTmp.setHex(pick < 0.55 ? 0x20262b : pick < 0.85 ? 0x1e4c73 : 0xd9d2c2);
    tanks.setColorAt(idx, cTmp);

    dummy.position.set(pt.x + (rng() - 0.5) * 4.5, pt.y + 1.25, pt.z + (rng() - 0.5) * 4.5);
    dummy.scale.set(0.75 + rng() * 0.95, 0.75 + rng() * 0.85, 0.75 + rng() * 0.95);
    dummy.updateMatrix();
    cabins.setMatrixAt(idx, dummy.matrix);

    if (sIdx < solarCount && idx % 2 === 0) {
      dummy.position.set(pt.x + (rng() - 0.5) * 4.0, pt.y + 0.9, pt.z + (rng() - 0.5) * 4.0);
      dummy.rotation.set(0.32, Math.PI * 0.1 + (rng() - 0.5) * 0.3, 0);
      dummy.scale.set(0.9 + rng() * 0.6, 1, 0.9 + rng() * 0.5);
      dummy.updateMatrix();
      solars.setMatrixAt(sIdx, dummy.matrix);
      sIdx++;
    }
  });
  tanks.instanceMatrix.needsUpdate = true;
  if (tanks.instanceColor) tanks.instanceColor.needsUpdate = true;
  cabins.instanceMatrix.needsUpdate = true;
  solars.instanceMatrix.needsUpdate = true;

  g.add(tanks);
  g.add(cabins);
  g.add(solars);
  return g;
}
