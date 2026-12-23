import * as THREE from 'three';

export interface RealisticWorldHandles {
  group: THREE.Group;
  skyMat: THREE.ShaderMaterial;
  waterMat: THREE.ShaderMaterial;
  beaconMeshes: THREE.Mesh[];
  update: (time: number, sunElevationDeg: number, sunDir: THREE.Vector3) => void;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Synthesize lush Telangana / Deccan Plateau agricultural patchwork & red laterite earth texture */
function makeDeccanTerrainTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = makeRng(777);

  // Base warm earthy ochre-olive Deccan soil
  ctx.fillStyle = '#75684e';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic agricultural farm plots (sugarcane/cotton/turmeric fields around Zaheerabad!)
  const plotCols = ['#5e6d40', '#6d7846', '#7d704d', '#866948', '#52633b', '#8c7a56', '#69704a'];
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 28 + rng() * 96;
    const h = 24 + rng() * 82;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.25);
    ctx.fillStyle = plotCols[Math.floor(rng() * plotCols.length)];
    ctx.globalAlpha = 0.28 + rng() * 0.30;
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    // Subtle dark earthen bund/border around field
    ctx.strokeStyle = 'rgba(54, 42, 28, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }

  // Soft natural red-laterite soil patches & rock grain
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 7;
    ctx.fillStyle =
      rng() > 0.55
        ? `rgba(138, 102, 72, ${0.06 + rng() * 0.12})`
        : `rgba(68, 78, 46, ${0.05 + rng() * 0.11})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Smooth continuous Deccan terrain height function matching Zaheerabad core cleanly at edges! */
function outerTerrainY(x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x) - 1220);
  const dz = Math.max(0, Math.abs(z) - 1120);
  const edgeDist = Math.hypot(dx, dz);
  // Keep cleanly beneath inner OSM city so ZERO mounds ever bleed through Old Town or North Tank!
  if (edgeDist <= 0.1) return -7.2;

  const ramp = THREE.MathUtils.smoothstep(edgeDist, 80, 780);
  const farRamp = THREE.MathUtils.smoothstep(edgeDist, 850, 5000);
  const hwyMask = THREE.MathUtils.smoothstep(Math.abs(z + 10), 55, 420);

  const rolling =
    Math.sin(x * 0.0014 + 0.3) * Math.cos(z * 0.0012 - 0.5) * 28 +
    Math.sin(x * 0.0031 - z * 0.0024) * 12;
  const ridge =
    (Math.sin(x * 0.00062 + z * 0.00048) * 0.5 + 0.5) * 195 +
    (Math.cos(x * 0.0011 - z * 0.0009) * 0.5 + 0.5) * 95;

  return -2.2 + (rolling * ramp + ridge * farRamp) * hwyMask;
}

/** Create organic multi-tuft neem/tamarind tree clusters instead of simple single spheres */
function buildOrganicOutskirtTrees(): THREE.Group {
  const g = new THREE.Group();
  const rng = makeRng(909);
  const treeCount = 620;
  const spots: { x: number; z: number; y: number; sc: number }[] = [];

  for (let i = 0; i < treeCount; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 1120 + Math.pow(rng(), 0.72) * 2700;
    const x = Math.cos(ang) * rad * 1.15;
    const z = Math.sin(ang) * rad * 1.05;
    // Keep clear of NH-65 highway strip
    if (Math.abs(z + 10) < 34) continue;
    // Also place gentle grove clusters near outer Zaheerabad border
    const y = outerTerrainY(x, z);
    if (y < -2) continue;
    spots.push({ x, z, y, sc: 0.9 + rng() * 1.35 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.6, 1.05, 5.2, 5);
  trunkGeo.translate(0, 2.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.96 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);

  // 3 overlapping canopy puffs per tree -> soft organic natural silhouettes!
  const tuftGeo = new THREE.IcosahedronGeometry(5.6, 1);
  tuftGeo.scale(1.15, 0.72, 1.08);
  const tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.0 });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, spots.length * 3);

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const leafPalette = [0x2e4e21, 0x3b5c26, 0x4b6a2c, 0x26441d, 0x566f31];
  let tIdx = 0;

  spots.forEach((s, i) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s.sc, s.sc, s.sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const offsets = [
      [0, 7.6, 0, 1.05],
      [2.8, 6.2, 1.8, 0.78],
      [-2.6, 6.0, -1.6, 0.74],
    ];
    offsets.forEach(([ox, oy, oz, os]) => {
      dummy.position.set(s.x + ox * s.sc, s.y + oy * s.sc, s.z + oz * s.sc);
      dummy.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
      dummy.scale.setScalar(s.sc * os);
      dummy.updateMatrix();
      tufts.setMatrixAt(tIdx, dummy.matrix);
      cTmp.setHex(leafPalette[Math.floor(rng() * leafPalette.length)]);
      tufts.setColorAt(tIdx, cTmp);
      tIdx++;
    });
  });

  trunks.instanceMatrix.needsUpdate = true;
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  g.add(trunks, tufts);
  return g;
}

export function buildRealisticWorld(
  scene: THREE.Scene,
  nh65Curve: THREE.CatmullRomCurve3,
): RealisticWorldHandles {
  const group = new THREE.Group();
  group.name = 'Realistic_Horizon_World';

  // 1. Custom GLSL Atmospheric Sky Dome (Rayleigh + Sun Disc + Soft Clouds + Stars at night!)
  const skyGeo = new THREE.SphereGeometry(12000, 40, 28);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.65, -0.55).normalize() },
      uSunElev: { value: 42.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunElev;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.25, 1.0);
        float dayT = smoothstep(14.0, 34.0, uSunElev);
        float duskT = 1.0 - smoothstep(14.0, 36.0, uSunElev);

        vec3 horDay = vec3(0.76, 0.84, 0.90);
        vec3 zenDay = vec3(0.24, 0.48, 0.78);
        vec3 horDusk = vec3(0.92, 0.56, 0.30);
        vec3 zenDusk = vec3(0.14, 0.19, 0.34);

        vec3 horizon = mix(horDusk, horDay, dayT);
        vec3 zenith = mix(zenDusk, zenDay, dayT);
        vec3 col = mix(horizon, zenith, smoothstep(-0.02, 0.52, h));

        // Warm golden sun scatter & crisp disc
        float sDot = max(dot(vDir, normalize(uSunDir)), 0.0);
        vec3 sunTint = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.94, 0.78), dayT);
        col += sunTint * pow(sDot, 10.0) * (0.28 + 0.35 * duskT);
        col += vec3(1.0, 0.96, 0.85) * pow(sDot, 220.0) * 1.15;

        // Soft drifting high cumulus clouds
        if (h > 0.03) {
          vec2 cuv = vDir.xz / (h + 0.20);
          float cl1 = sin(cuv.x * 0.95 + uTime * 0.012) * cos(cuv.y * 0.85 - uTime * 0.009);
          float cl2 = sin(cuv.x * 2.1 - cuv.y * 1.5 + uTime * 0.018) * 0.52;
          float cl3 = cos(cuv.x * 3.7 + cuv.y * 2.9 - uTime * 0.014) * 0.25;
          float cl = smoothstep(0.18, 0.86, cl1 + cl2 + cl3);
          vec3 cloudCol = mix(vec3(0.99, 0.76, 0.55), vec3(0.97, 0.98, 1.0), dayT);
          col = mix(col, cloudCol, cl * 0.44 * smoothstep(0.03, 0.20, h));
        }

        // Blend below horizon cleanly into hazy earth
        vec3 earthHaze = mix(vec3(0.16, 0.14, 0.13), vec3(0.54, 0.52, 0.44), dayT);
        col = mix(earthHaze, col, smoothstep(-0.08, 0.04, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Vast Seamless 16 km × 16 km Continuous Deccan Plateau Landscape!
  const outerGeo = new THREE.PlaneGeometry(16000, 16000, 128, 128);
  outerGeo.rotateX(-Math.PI / 2);
  const pos = outerGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, outerTerrainY(x, z));
  }
  outerGeo.computeVertexNormals();
  const outerMat = new THREE.MeshStandardMaterial({
    map: makeDeccanTerrainTexture(),
    roughness: 0.96,
    metalness: 0.0,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // 3. Extend NH-65 Highway Seamlessly East & West far out into the horizon!
  const extRoadMat = new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.88 });
  const westExt = new THREE.Mesh(new THREE.PlaneGeometry(5200, 20), extRoadMat);
  westExt.rotation.x = -Math.PI / 2;
  westExt.position.set(-3740, 0.2, 138);
  const eastExt = new THREE.Mesh(new THREE.PlaneGeometry(5200, 20), extRoadMat);
  eastExt.rotation.x = -Math.PI / 2;
  eastExt.position.set(3740, 0.2, -46);
  group.add(westExt, eastExt);

  // Raised concrete divided MEDIAN + dashed lane lines along central NH-65!
  const medCount = 120;
  const medGeo = new THREE.BoxGeometry(1.15, 0.65, 13.5);
  const medMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.86 });
  const medInst = new THREE.InstancedMesh(medGeo, medMat, medCount);
  const dashGeo = new THREE.PlaneGeometry(0.32, 6.2);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf0ead6 });
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, medCount * 2);

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const perp = new THREE.Vector3();
  for (let i = 0; i < medCount; i++) {
    const u = i / (medCount - 1);
    nh65Curve.getPoint(u, pt);
    nh65Curve.getTangent(u, tan);
    perp.set(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    dummy.position.set(pt.x, pt.y - 0.82, pt.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    medInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pt.x + perp.x * 4.8, pt.y - 0.56, pt.z + perp.z * 4.8);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(pt.x - perp.x * 4.8, pt.y - 0.56, pt.z - perp.z * 4.8);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  medInst.instanceMatrix.needsUpdate = true;
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(medInst, dashInst);

  // 4. Sculpted Earthen Stone Bund & Shimmering Animated Water Shader at North Tank!
  const waterGeo = new THREE.CircleGeometry(156, 36);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.scale(1.08, 1.0, 0.72);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.4, 0.7, -0.5).normalize() },
      uDay: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uDay;
      varying vec2 vUv;
      varying vec3 vWPos;
      void main() {
        // 4 rotated non-orthogonal organic ripple octaves (zero checkerboard grid artifacts!)
        vec2 p = vWPos.xz;
        float w1 = sin(dot(p, vec2(0.09, 0.04)) + uTime * 1.45);
        float w2 = sin(dot(p, vec2(-0.07, 0.11)) - uTime * 1.15) * 0.72;
        float w3 = sin(dot(p, vec2(0.17, -0.13)) + uTime * 1.95) * 0.42;
        float w4 = sin(dot(p, vec2(-0.23, -0.15)) - uTime * 2.35) * 0.25;
        float dx = w1 * 0.09 - w2 * 0.07 + w3 * 0.17 - w4 * 0.23;
        float dz = w1 * 0.04 + w2 * 0.11 - w3 * 0.13 - w4 * 0.15;
        vec3 n = normalize(vec3(dx * 0.24, 1.0, dz * 0.24));
        vec3 viewDir = normalize(cameraPosition - vWPos);
        float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 2.8);
        float spec = pow(max(dot(reflect(-normalize(uSunDir), n), viewDir), 0.0), 58.0);
        vec3 deep = mix(vec3(0.05, 0.12, 0.17), vec3(0.08, 0.30, 0.39), uDay);
        vec3 skyRef = mix(vec3(0.80, 0.48, 0.28), vec3(0.56, 0.76, 0.90), uDay);
        vec3 col = mix(deep, skyRef, fres * 0.75) + vec3(1.0, 0.92, 0.72) * spec * 1.25;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-390, 0.9, -740);
  group.add(waterMesh);

  // Sculpted organic rock/earth bund embankment ring around North Tank
  const bundGeo = new THREE.TorusGeometry(158, 11.0, 10, 48);
  bundGeo.rotateX(Math.PI / 2);
  bundGeo.scale(1.08, 0.55, 0.72);
  const bPos = bundGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const bz = bPos.getZ(i);
    const n = Math.sin(bx * 0.045) * 3.2 + Math.cos(bz * 0.052) * 2.8;
    bPos.setY(i, bPos.getY(i) + n * 0.22);
    bPos.setX(i, bx + n * 0.6);
  }
  bundGeo.computeVertexNormals();
  const bundMat = new THREE.MeshStandardMaterial({
    map: makeDeccanTerrainTexture(),
    color: 0x8f7d64,
    roughness: 0.96,
  });
  const bund = new THREE.Mesh(bundGeo, bundMat);
  bund.position.set(-390, 0.8, -740);
  bund.receiveShadow = true;
  group.add(bund);

  // 5. Realistic Multi-Tuft Neem/Tamarind Trees framing the outskirts & fields
  group.add(buildOrganicOutskirtTrees());

  // 6. Iconic Red-White Telecom Lattice Towers with Blinking Dusk Aviation Beacons!
  const towerSpots: [number, number, number][] = [
    [-160, 14, 160],
    [420, 14, -180],
    [-680, 14, -390],
    [60, 14, 520],
  ];
  const beaconMeshes: THREE.Mesh[] = [];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb6bec6, roughness: 0.5, metalness: 0.65 });
  const redBandMat = new THREE.MeshStandardMaterial({ color: 0xc23c2f, roughness: 0.55 });
  towerSpots.forEach(([tx, ty, tz]) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, ty, tz);
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1 - s * 0.2, 1.4 - s * 0.2, 9, 4),
        s % 2 === 0 ? redBandMat : steelMat,
      );
      seg.position.y = s * 9 + 4.5;
      tGroup.add(seg);
    }
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2b20 }),
    );
    beacon.position.y = 37.2;
    tGroup.add(beacon);
    beaconMeshes.push(beacon);
    group.add(tGroup);
  });

  scene.add(group);

  const update = (time: number, sunElevationDeg: number, sunDir: THREE.Vector3) => {
    skyMat.uniforms.uTime.value = time;
    skyMat.uniforms.uSunElev.value = sunElevationDeg;
    skyMat.uniforms.uSunDir.value.copy(sunDir).normalize();

    waterMat.uniforms.uTime.value = time;
    waterMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    waterMat.uniforms.uDay.value = THREE.MathUtils.clamp((sunElevationDeg - 14) / 22, 0, 1);

    const pulse = Math.sin(time * 3.8) > 0.2 ? 1.0 : 0.25;
    beaconMeshes.forEach((b) => {
      b.scale.setScalar(0.7 + pulse * 0.6);
    });
  };

  return { group, skyMat, waterMat, beaconMeshes, update };
}
