import * as THREE from 'three';

export type VehicleKind = 'car' | 'bike';

export interface GtaTelemetry {
  speedKmh: number;
  headingRad: number;
  x: number;
  z: number;
  kind: VehicleKind;
  braking: boolean;
  boosting: boolean;
}

const terrainY = (x: number, z: number) => {
  const blY = -z;
  return (
    Math.sin(x * 0.0022 + 0.4) * Math.cos(blY * 0.0019 - 0.3) * 3.8 +
    Math.sin(x * 0.0055 - blY * 0.0042) * 1.4 +
    (x * 0.0012 - blY * 0.0008)
  );
};

function playHorn(kind: VehicleKind) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t = ctx.currentTime;
    const freqs = kind === 'car' ? [415, 520] : [640, 820];
    freqs.forEach((f) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'car' ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.3);
    });
    setTimeout(() => ctx.close().catch(() => {}), 450);
  } catch {
    // ignore autoplay error
  }
}

export class GtaVehicleController {
  public group = new THREE.Group();
  public kind: VehicleKind = 'car';

  private carMesh: THREE.Group;
  private bikeMesh: THREE.Group;
  private carWheels: THREE.Mesh[] = [];
  private bikeWheels: THREE.Mesh[] = [];
  private carBrakeMat: THREE.MeshBasicMaterial;
  private bikeBrakeMat: THREE.MeshBasicMaterial;
  private bikeLeanPivot = new THREE.Group();

  public pos = new THREE.Vector3(-420, 0, 102);
  public heading = Math.PI * 0.44; // Facing east down NH-65
  private speed = 0; // m/s
  private steerAngle = 0;
  private camYawOffset = 0;
  private smoothCamPos = new THREE.Vector3();
  private smoothLook = new THREE.Vector3();
  private lean = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'GTA_Player_Vehicle';
    this.group.visible = false;

    this.carBrakeMat = new THREE.MeshBasicMaterial({ color: 0x991818 });
    this.bikeBrakeMat = new THREE.MeshBasicMaterial({ color: 0x991818 });

    this.carMesh = this.buildCar();
    this.bikeMesh = this.buildBike();
    this.bikeMesh.visible = false;

    this.group.add(this.carMesh, this.bikeMesh);
    scene.add(this.group);
  }

  private buildCar(): THREE.Group {
    const g = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({ color: 0x1e60a8, roughness: 0.28, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.6, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x122230, roughness: 0.08, metalness: 0.85 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.85 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });

    // Lower chassis body
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.92, 5.1), paintMat);
    body.position.y = 0.88;
    body.castShadow = true;
    g.add(body);

    // Sculpted sporty hood slope & bumpers
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.42, 0.35), trimMat);
    bumperF.position.set(0, 0.56, 2.52);
    const bumperR = bumperF.clone();
    bumperR.position.z = -2.52;
    g.add(bumperF, bumperR);

    // Greenhouse cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.82, 2.65), glassMat);
    cabin.position.set(0, 1.66, -0.25);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 2.25), paintMat);
    roof.position.set(0, 2.1, -0.28);
    g.add(cabin, roof);

    // Twin glowing headlights + flaring brake taillights
    [-0.78, 0.78].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.12), hlMat);
      hl.position.set(lx, 0.92, 2.56);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.12), this.carBrakeMat);
      tl.position.set(lx, 0.95, -2.56);
      g.add(hl, tl);
    });

    // Subtle ground headlight light cone
    const spot = new THREE.SpotLight(0xfff1cc, 42, 65, Math.PI * 0.24, 0.65, 1.2);
    spot.position.set(0, 1.0, 2.5);
    spot.target.position.set(0, 0.2, 26);
    g.add(spot, spot.target);

    // 4 wheels with alloy rims
    const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 10);
    rGeo.rotateZ(Math.PI / 2);
    const wPos: [number, number][] = [
      [-1.18, 1.56],
      [1.18, 1.56],
      [-1.18, -1.52],
      [1.18, -1.52],
    ];
    wPos.forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wGeo, wheelMat);
      w.position.set(wx, 0.46, wz);
      w.add(new THREE.Mesh(rGeo, rimMat));
      w.castShadow = true;
      g.add(w);
      this.carWheels.push(w);
    });

    // Soft contact shadow disc underneath
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 5.7),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.08;
    g.add(sh);

    return g;
  }

  private buildBike(): THREE.Group {
    const g = new THREE.Group();
    g.add(this.bikeLeanPivot);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc93226, roughness: 0.3, metalness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.72, metalness: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.9 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.22, metalness: 0.3 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x26323f, roughness: 0.7 });

    // Sporty street motorcycle frame + sculpted fuel tank + exhaust
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 1.75), frameMat);
    body.position.set(0, 0.85, 0);
    body.castShadow = true;
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.82), frameMat);
    tank.position.set(0, 1.24, 0.32);
    tank.rotation.x = -0.18;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.78), darkMat);
    seat.position.set(0, 1.05, -0.42);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), darkMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.45, 0.82);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
    hl.position.set(0, 1.28, 1.12);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.1), this.bikeBrakeMat);
    tl.position.set(0, 1.02, -0.96);

    // Rider with leaning torso & helmet!
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.76, 0.38), jacketMat);
    torso.position.set(0, 1.56, -0.16);
    torso.rotation.x = 0.42;
    torso.castShadow = true;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), helmetMat);
    helmet.position.set(0, 2.02, 0.06);
    helmet.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.16), darkMat);
    visor.position.set(0, 2.02, 0.24);

    // Two spinning wheels
    const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14);
    wGeo.rotateZ(Math.PI / 2);
    [0.98, -0.98].forEach((wz) => {
      const w = new THREE.Mesh(wGeo, tireMat);
      w.position.set(0, 0.42, wz);
      w.castShadow = true;
      this.bikeLeanPivot.add(w);
      this.bikeWheels.push(w);
    });

    const spot = new THREE.SpotLight(0xfff1cc, 38, 55, Math.PI * 0.22, 0.65, 1.2);
    spot.position.set(0, 1.25, 1.1);
    spot.target.position.set(0, 0.2, 24);
    this.bikeLeanPivot.add(body, tank, seat, bar, hl, tl, torso, helmet, visor, spot, spot.target);

    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 3.0),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.08;
    g.add(sh);

    return g;
  }

  public setVehicle(kind: VehicleKind) {
    this.kind = kind;
    this.carMesh.visible = kind === 'car';
    this.bikeMesh.visible = kind === 'bike';
  }

  public spawnAt(x: number, z: number, heading: number, camera: THREE.PerspectiveCamera) {
    const y = terrainY(x, z) + 0.65;
    this.pos.set(x, y, z);
    this.heading = heading;
    this.speed = 0;
    this.camYawOffset = 0;
    this.lean = 0;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    this.group.visible = true;

    const backDist = this.kind === 'bike' ? 11.5 : 15.5;
    const height = this.kind === 'bike' ? 5.2 : 6.8;
    this.smoothCamPos.set(
      this.pos.x - Math.sin(this.heading) * backDist,
      this.pos.y + height,
      this.pos.z - Math.cos(this.heading) * backDist,
    );
    this.smoothLook.set(this.pos.x, this.pos.y + 1.8, this.pos.z);
    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothLook);
  }

  public addCameraYaw(delta: number) {
    this.camYawOffset = THREE.MathUtils.clamp(this.camYawOffset + delta, -2.4, 2.4);
  }

  public triggerHorn() {
    playHorn(this.kind);
  }

  public hide() {
    this.group.visible = false;
  }

  public update(
    dt: number,
    keys: Record<string, boolean>,
    camera: THREE.PerspectiveCamera,
  ): GtaTelemetry {
    const isBike = this.kind === 'bike';
    const maxSpeed = isBike ? 46 : 38;
    const boostMult = keys.ShiftLeft || keys.ShiftRight ? 1.55 : 1.0;
    const accel = (isBike ? 28 : 20) * boostMult;
    const throttle = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const steerInput = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
    const handbrake = Boolean(keys.Space);
    const braking = (throttle < 0 && this.speed > 1.0) || handbrake;

    if (throttle > 0) {
      this.speed += accel * dt;
    } else if (throttle < 0) {
      this.speed -= accel * (this.speed > 0 ? 1.6 : 0.75) * dt;
    } else {
      // Natural rolling friction
      this.speed *= Math.exp(-2.1 * dt);
      if (Math.abs(this.speed) < 0.25) this.speed = 0;
    }
    if (handbrake) this.speed *= Math.exp(-4.5 * dt);

    this.speed = THREE.MathUtils.clamp(this.speed, -14, maxSpeed * boostMult);

    // Steering & authentic motorcycle lean angle!
    const steerRate = (isBike ? 2.45 : 1.85) * (handbrake ? 1.45 : 1.0);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, steerInput * 0.45, 10 * dt);
    const turnFactor = Math.min(1, Math.abs(this.speed) / 6.0) * (this.speed >= -0.1 ? 1 : -1);
    this.heading += steerInput * steerRate * turnFactor * dt;

    // Move along heading & hug exact terrain height!
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -1150, 1150);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -1050, 1050);
    this.pos.y = THREE.MathUtils.lerp(this.pos.y, terrainY(this.pos.x, this.pos.z) + 0.65, 1 - Math.exp(-14 * dt));

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;

    // Spin wheels proportionally to real distance rolled
    const spin = this.speed * dt * 2.2;
    this.carWheels.forEach((w, i) => {
      w.rotation.x += spin;
      if (i < 2) w.rotation.y = this.steerAngle;
    });
    this.bikeWheels.forEach((w) => {
      w.rotation.x += spin;
    });

    // Dramatic motorcycle lean into corners!
    const targetLean = -steerInput * Math.min(1, Math.abs(this.speed) / 22) * 0.48;
    this.lean = THREE.MathUtils.lerp(this.lean, targetLean, 9 * dt);
    this.bikeLeanPivot.rotation.z = this.lean;

    // Brighten brake taillights when braking/reversing
    const brakeHex = braking ? 0xff2b20 : 0x771010;
    this.carBrakeMat.color.setHex(brakeHex);
    this.bikeBrakeMat.color.setHex(brakeHex);

    // Smooth auto-recenter chase camera yaw while accelerating
    if (Math.abs(this.speed) > 2.5) {
      this.camYawOffset = THREE.MathUtils.lerp(this.camYawOffset, 0, 1.8 * dt);
    }

    const boostActive = (keys.ShiftLeft || keys.ShiftRight) && this.speed > 10;
    const targetFov = boostActive ? 62 : 50 + Math.min(8, Math.abs(this.speed) * 0.16);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 6 * dt);
    camera.updateProjectionMatrix();

    const camAngle = this.heading + this.camYawOffset;
    const backDist = (isBike ? 11.5 : 15.5) + Math.abs(this.speed) * 0.11;
    const camH = (isBike ? 5.2 : 6.8) + Math.abs(this.speed) * 0.03;
    const desiredCam = new THREE.Vector3(
      this.pos.x - Math.sin(camAngle) * backDist,
      this.pos.y + camH,
      this.pos.z - Math.cos(camAngle) * backDist,
    );
    const desiredLook = new THREE.Vector3(
      this.pos.x + Math.sin(this.heading) * 12,
      this.pos.y + 2.2,
      this.pos.z + Math.cos(this.heading) * 12,
    );
    this.smoothCamPos.lerp(desiredCam, 1 - Math.exp(-8.5 * dt));
    this.smoothLook.lerp(desiredLook, 1 - Math.exp(-12 * dt));
    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothLook);

    return {
      speedKmh: Math.round(Math.abs(this.speed) * 3.6),
      headingRad: this.heading,
      x: this.pos.x,
      z: this.pos.z,
      kind: this.kind,
      braking,
      boosting: boostActive,
    };
  }
}
