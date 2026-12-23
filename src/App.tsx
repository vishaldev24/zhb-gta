import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Layers,
  Eye,
  EyeOff,
  Sun,
  Compass,
  Play,
  X,
  RotateCw,
  Route,
  Pause,
  Search,
  Car,
  Bike,
  Volume2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Zap,
} from 'lucide-react';
import {
  applyArchitecturalDetails,
  buildAllFacadePacks,
  buildRooftopProps,
  FacadePack,
} from './scene/buildingDetails';
import { buildLivingCity, LivingCityHandles, OsmPathsData } from './scene/livingCity';
import { buildRealisticWorld, RealisticWorldHandles } from './scene/realisticWorld';
import { GtaTelemetry, GtaVehicleController, VehicleKind } from './scene/gtaVehicleController';
import {
  applyWorldXZUVs,
  buildRealisticRailTrack,
  makeRailwayBallastMaterial,
  makeRealisticAsphaltMaterial,
  makeRealisticGroundMaterial,
} from './scene/surfaceTextures';
import { buildOrganicCityTrees } from './scene/organicTrees';

type TravelMode = 'orbit' | 'gta' | 'journey';

type LayerKey =
  | 'residential'
  | 'commercial'
  | 'civic'
  | 'industrial'
  | 'landmarks'
  | 'roads'
  | 'water'
  | 'vegetation'
  | 'living'
  | 'labels';

interface LayerDef {
  key: LayerKey;
  label: string;
  color: string;
}

const LAYERS: LayerDef[] = [
  { key: 'residential', label: 'Residential Facades', color: '#dcd6c7' },
  { key: 'commercial', label: 'Commercial (NH-65)', color: '#d1804d' },
  { key: 'civic', label: 'Civic & Public', color: '#4f7dab' },
  { key: 'industrial', label: 'Industrial / Depot', color: '#738582' },
  { key: 'landmarks', label: 'Landmarks (ZB Station)', color: '#dbaa3e' },
  { key: 'roads', label: 'Roads & Railway', color: '#383d42' },
  { key: 'water', label: 'Water Bodies', color: '#2b6a7a' },
  { key: 'vegetation', label: 'Trees & Parks', color: '#3e6931' },
  { key: 'living', label: 'Traffic, Train & People', color: '#f5cb70' },
  { key: 'labels', label: 'Place Names', color: '#f5efe0' },
];

interface CameraPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

const PRESETS: CameraPreset[] = [
  { id: 'overview', label: 'Overview', pos: [0, 2950, 920], target: [0, 0, 0] },
  { id: 'nh65', label: 'NH-65', pos: [-420, 120, 260], target: [60, 10, -10] },
  { id: 'station', label: 'ZB Station', pos: [-320, 110, 740], target: [-500, 12, 578] },
  { id: 'stadium', label: 'Stadium', pos: [-160, 130, 520], target: [-295, 8, 372] },
  { id: 'water', label: 'North Tank', pos: [-140, 185, -420], target: [-390, 5, -740] },
];

interface PlacePin {
  id: string;
  name: string;
  x: number;
  z: number;
  cat: string;
  priority: number;
  pos?: THREE.Vector3;
}

const CAT_COLORS: Record<string, string> = {
  station: '#f2bd4e',
  road: '#e5b24f',
  transit: '#58b3d1',
  water: '#38a3bd',
  park: '#67c26d',
  health: '#ef6b63',
  education: '#5b9bd5',
  worship: '#d990e6',
  landmark: '#f0b857',
  shop: '#e08b55',
  area: '#eae4d5',
};

const CAT_LABELS: Record<string, string> = {
  station: 'Railway Station',
  road: 'Highway / Street',
  transit: 'Bus Transit',
  water: 'Water Body',
  park: 'Park & Green',
  health: 'Hospital / Health',
  education: 'School / Education',
  worship: 'Place of Worship',
  landmark: 'Landmark',
  shop: 'Market / Shop',
  area: 'Neighborhood / Colony',
};

function classifyMeshLayer(name: string): LayerKey | 'terrain' | 'blender_label' {
  if (name.startsWith('Buildings_Residential')) return 'residential';
  if (name.startsWith('Buildings_Commercial')) return 'commercial';
  if (name.startsWith('Buildings_Civic')) return 'civic';
  if (name.startsWith('Buildings_Industrial')) return 'industrial';
  if (name.startsWith('Buildings_Landmarks')) return 'landmarks';
  if (name.startsWith('Roads_') || name.startsWith('NH65_') || name.startsWith('Railway_')) return 'roads';
  if (name.startsWith('Zaheerabad_Water')) return 'water';
  if (name.startsWith('Tree_') || name.startsWith('Zones_Green')) return 'vegetation';
  if (name.startsWith('Label_')) return 'blender_label';
  return 'terrain';
}

const INFO_MAP: Record<string, { cat: string; title: string; desc: string }> = {
  Buildings_Residential: {
    cat: 'Residential Zone',
    title: 'Zaheerabad Neighborhoods',
    desc: 'Detailed plastered facades with recessed windows, chajja sunshades, balconies, solar panels, and rooftop water tanks.',
  },
  Buildings_Commercial: {
    cat: 'Commercial Corridor',
    title: 'NH-65 Arterial Frontage',
    desc: 'Ground-floor shopfronts with colorful awnings, upper-story glass offices, and evening interior lighting.',
  },
  Buildings_Civic: {
    cat: 'Civic & Institutional',
    title: 'Public & Community Assets',
    desc: 'Area Hospital, schools, clinics, banks, and community halls across Zaheerabad.',
  },
  Buildings_Industrial: {
    cat: 'Industrial & Depot',
    title: 'Utility & Logistics Sheds',
    desc: 'Corrugated steel sheds, depots, and warehouses supporting regional trade.',
  },
  Buildings_Landmarks: {
    cat: 'Key Landmark',
    title: 'Zahirabad Railway Station (ZB)',
    desc: 'South Central Railway station on the Vikarabad–Bidar line with live express train.',
  },
  Roads_NH65_Primary: {
    cat: 'National Highway',
    title: 'NH-65 (Pune–Machilipatnam)',
    desc: 'Exact OSM dual-carriageway highway with live cars, Telangana autos, TGSRTC buses & trucks.',
  },
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pinElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  const [loaded, setLoaded] = useState(false);
  const [places, setPlaces] = useState<PlacePin[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 1080);
  const [travelMode, setTravelMode] = useState<TravelMode>('orbit');
  const [vehicleKind, setVehicleKind] = useState<VehicleKind>('car');
  const [telemetry, setTelemetry] = useState<GtaTelemetry>({
    speedKmh: 0,
    headingRad: 0,
    x: -420,
    z: 102,
    kind: 'car',
    braking: false,
    boosting: false,
  });
  const [journeyPaused, setJourneyPaused] = useState(false);
  const [activePreset, setActivePreset] = useState('overview');
  const [autoTour, setAutoTour] = useState(false);
  const [sunAngle, setSunAngle] = useState(42);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedInfo, setSelectedInfo] = useState<{ cat: string; title: string; desc: string } | null>(null);
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    residential: true,
    commercial: true,
    civic: true,
    industrial: true,
    landmarks: true,
    roads: true,
    water: true,
    vegetation: true,
    living: true,
    labels: true,
  });

  const layerMeshesRef = useRef<Record<LayerKey, THREE.Object3D[]>>({
    residential: [],
    commercial: [],
    civic: [],
    industrial: [],
    landmarks: [],
    roads: [],
    water: [],
    vegetation: [],
    living: [],
    labels: [],
  });
  const placesRef = useRef<PlacePin[]>([]);
  const facadePacksRef = useRef<Record<string, FacadePack> | null>(null);
  const livingRef = useRef<LivingCityHandles | null>(null);
  const worldRef = useRef<RealisticWorldHandles | null>(null);
  const gtaRef = useRef<GtaVehicleController | null>(null);
  const rooftopPropsRef = useRef<THREE.Group | null>(null);
  const camRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const modeRef = useRef<TravelMode>('orbit');
  const autoTourRef = useRef(false);
  const journeyPausedRef = useRef(false);
  const labelsOnRef = useRef(true);
  const panelOpenRef = useRef(panelOpen);
  const sunAngleRef = useRef(42);
  const keysRef = useRef<Record<string, boolean>>({});
  const draggingLookRef = useRef(false);
  const lastDragXRef = useRef(0);
  const journeyURef = useRef(0);
  const lastHudEmitRef = useRef(0);

  const tweenRef = useRef<{
    active: boolean;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTgt: THREE.Vector3;
    endTgt: THREE.Vector3;
    t: number;
  }>({
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTgt: new THREE.Vector3(),
    endTgt: new THREE.Vector3(),
    t: 1,
  });

  useEffect(() => { modeRef.current = travelMode; }, [travelMode]);
  useEffect(() => { autoTourRef.current = autoTour; }, [autoTour]);
  useEffect(() => { journeyPausedRef.current = journeyPaused; }, [journeyPaused]);
  useEffect(() => { labelsOnRef.current = layers.labels; }, [layers.labels]);
  useEffect(() => { panelOpenRef.current = panelOpen; }, [panelOpen]);
  useEffect(() => { sunAngleRef.current = sunAngle; }, [sunAngle]);

  useEffect(() => {
    fetch('/zaheerabad_places.json')
      .then((r) => r.json())
      .then((data: PlacePin[]) => {
        const enriched = data.map((p) => ({
          ...p,
          pos: new THREE.Vector3(p.x, p.priority >= 9 ? 36 : p.priority >= 7 ? 28 : 22, p.z),
        }));
        placesRef.current = enriched;
        setPlaces(enriched);
      })
      .catch((err) => console.error('Failed to load places JSON:', err));
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fb5c8);
    scene.fog = new THREE.FogExp2(0x9fb5c8, 0.00014);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 1.5, 24000);
    camera.position.set(0, 2950, 920);
    camRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 40;
    controls.maxDistance = 6800;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      if (modeRef.current === 'orbit') {
        tweenRef.current.active = false;
        setAutoTour(false);
      }
    });

    const hemi = new THREE.HemisphereLight(0xdcebff, 0x453b2d, 0.85);
    scene.add(hemi);
    hemiRef.current = hemi;

    const sun = new THREE.DirectionalLight(0xfff1dc, 2.45);
    sun.position.set(-1400, 1750, 1400);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 200;
    sun.shadow.camera.far = 6500;
    sun.shadow.camera.left = -1500;
    sun.shadow.camera.right = 1500;
    sun.shadow.camera.top = 1500;
    sun.shadow.camera.bottom = -1500;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    sunRef.current = sun;

    const facadePacks = buildAllFacadePacks();
    facadePacksRef.current = facadePacks;

    // Build GTA Playable Car + Bike Controller!
    const gta = new GtaVehicleController(scene);
    gtaRef.current = gta;

    let journeyCamCurve: THREE.CatmullRomCurve3 | null = null;
    let journeyLookCurve: THREE.CatmullRomCurve3 | null = null;

    // Load EXACT stitched OSM paths + Zaheerabad GLB simultaneously!
    const loadPaths = fetch('/zaheerabad_paths.json')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<OsmPathsData | null>;

    const loadGlb = new Promise<THREE.Group>((resolve, reject) => {
      new GLTFLoader().load('/zaheerabad_masterplan.glb', (g) => resolve(g.scene), undefined, reject);
    });

    const pickables: THREE.Object3D[] = [];
    Promise.all([loadPaths, loadGlb])
      .then(([osmPaths, root]) => {
        const living = buildLivingCity(scene, osmPaths);
        livingRef.current = living;
        layerMeshesRef.current.living = [living.group];

        const realisticWorld = buildRealisticWorld(scene, living.nh65Curve);
        worldRef.current = realisticWorld;

        // Add high-res PBR Ground, Weathered Asphalt, Ballast, Steel Rails & Alpha-Leaf Neem Trees!
        const groundMat = makeRealisticGroundMaterial();
        const asphaltPrimaryMat = makeRealisticAsphaltMaterial(true);
        const asphaltLocalMat = makeRealisticAsphaltMaterial(false);
        const ballastMat = makeRailwayBallastMaterial();

        const steelTrack = buildRealisticRailTrack(living.railCurve);
        scene.add(steelTrack);

        const organicTrees = buildOrganicCityTrees([living.nh65Curve, living.nh65CurveB]);
        scene.add(organicTrees);

        journeyCamCurve = new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-980, 24, 152),
            new THREE.Vector3(-540, 20, 118),
            new THREE.Vector3(-120, 18, 22),
            new THREE.Vector3(340, 24, -10),
            new THREE.Vector3(560, 82, 320),
            new THREE.Vector3(80, 56, 635),
            new THREE.Vector3(-480, 48, 610),
            new THREE.Vector3(-820, 108, 220),
            new THREE.Vector3(-680, 120, -280),
            new THREE.Vector3(-440, 92, -560),
          ],
          true,
          'centripetal',
        );
        journeyLookCurve = new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-520, 12, 112),
            new THREE.Vector3(-140, 12, 22),
            new THREE.Vector3(320, 12, -10),
            new THREE.Vector3(640, 18, 40),
            new THREE.Vector3(160, 14, 590),
            new THREE.Vector3(-480, 18, 578),
            new THREE.Vector3(-760, 16, 420),
            new THREE.Vector3(-690, 16, -240),
            new THREE.Vector3(-420, 10, -700),
            new THREE.Vector3(-860, 14, -40),
          ],
          true,
          'centripetal',
        );

        const map = layerMeshesRef.current;
        (['residential', 'commercial', 'civic', 'industrial', 'landmarks', 'roads', 'water', 'vegetation', 'labels'] as LayerKey[]).forEach(
          (k) => { map[k] = []; },
        );

        const allRoofs: THREE.Vector3[] = [];
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            const layer = classifyMeshLayer(mesh.name);
            if (layer === 'blender_label' || mesh.name === 'Terrain_Plinth' || mesh.name === 'Zaheerabad_WaterBodies' || mesh.name === 'Tree_Canopies' || mesh.name === 'Tree_Trunks') {
              mesh.visible = false;
              return;
            }
            if (
              layer === 'residential' ||
              layer === 'commercial' ||
              layer === 'civic' ||
              layer === 'industrial' ||
              layer === 'landmarks'
            ) {
              const zoneKey = layer === 'landmarks' ? 'landmark' : layer;
              const roofs = applyArchitecturalDetails(mesh, zoneKey, facadePacks[zoneKey]);
              allRoofs.push(...roofs);
              map[layer].push(mesh);
              if (INFO_MAP[mesh.name]) pickables.push(mesh);
              return;
            }
            mesh.castShadow = layer !== 'terrain' && layer !== 'water' && layer !== 'roads';
            mesh.receiveShadow = true;
            if (layer !== 'terrain') map[layer].push(mesh);
            if (mesh.name === 'Zaheerabad_Terrain') {
              applyWorldXZUVs(mesh, 110);
              mesh.material = groundMat;
            } else if (mesh.name === 'Roads_NH65_Primary') {
              applyWorldXZUVs(mesh, 38);
              mesh.material = asphaltPrimaryMat;
            } else if (mesh.name === 'Roads_Secondary_Tertiary' || mesh.name === 'Roads_Local') {
              applyWorldXZUVs(mesh, 30);
              mesh.material = asphaltLocalMat;
            } else if (mesh.name === 'Railway_ZB_Corridor') {
              applyWorldXZUVs(mesh, 26);
              mesh.material = ballastMat;
            }
            if (INFO_MAP[mesh.name]) pickables.push(mesh);
          }
        });

        const roofProps = buildRooftopProps(allRoofs);
        rooftopPropsRef.current = roofProps;
        root.add(roofProps);
        layerMeshesRef.current.vegetation.push(organicTrees);
        layerMeshesRef.current.roads.push(steelTrack);
        scene.add(root);
        setLoaded(true);
      })
      .catch((err) => console.error('Load error:', err));

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== canvas) return;
      if (modeRef.current === 'gta') {
        draggingLookRef.current = true;
        lastDragXRef.current = e.clientX;
        return;
      }
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0 && INFO_MAP[hits[0].object.name]) {
        setSelectedInfo(INFO_MAP[hits[0].object.name]);
      } else {
        setSelectedInfo(null);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingLookRef.current || modeRef.current !== 'gta') return;
      const dx = e.clientX - lastDragXRef.current;
      lastDragXRef.current = e.clientX;
      gta.addCameraYaw(-dx * 0.006);
    };
    const onPointerUp = () => { draggingLookRef.current = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (modeRef.current === 'gta') {
        if (e.code === 'KeyV') {
          const next: VehicleKind = gta.kind === 'car' ? 'bike' : 'car';
          gta.setVehicle(next);
          setVehicleKind(next);
        } else if (e.code === 'KeyH') {
          gta.triggerHorn();
        } else if (e.code === 'Escape') {
          gta.hide();
          setTravelMode('orbit');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      // Slightly widen FOV on narrow portrait phones so the city & highway stay comfortably framed!
      if (modeRef.current === 'orbit') {
        camera.fov = w < h ? 58 : 48;
      }
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      if (w < 1024 && panelOpenRef.current) {
        setPanelOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    onResize();

    const drawMinimap = (tel: GtaTelemetry) => {
      const mc = minimapCanvasRef.current;
      const lv = livingRef.current;
      if (!mc || !lv) return;
      const ctx = mc.getContext('2d');
      if (!ctx) return;
      const s = mc.width;
      const half = s * 0.5;
      const scale = 0.095; // zoom radar scale

      ctx.clearRect(0, 0, s, s);
      ctx.fillStyle = '#12191e';
      ctx.fillRect(0, 0, s, s);

      ctx.save();
      ctx.translate(half, half);
      // World relative to player position
      const wx = (x: number) => (x - tel.x) * scale;
      const wz = (z: number) => (z - tel.z) * scale;

      // Subtle radar rings
      ctx.strokeStyle = 'rgba(229,178,79,0.12)';
      ctx.lineWidth = 1;
      [26, 52, 74].forEach((r) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // North Tank water circle
      ctx.fillStyle = 'rgba(56,163,189,0.55)';
      ctx.beginPath();
      ctx.ellipse(wx(-390), wz(-740), 165 * scale, 112 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Exact Real NH-65 Highway
      ctx.strokeStyle = '#d9b56a';
      ctx.lineWidth = 3;
      lv.rawNh65.forEach((chain) => {
        ctx.beginPath();
        chain.forEach(([x, , z], i) => {
          if (i === 0) ctx.moveTo(wx(x), wz(z));
          else ctx.lineTo(wx(x), wz(z));
        });
        ctx.stroke();
      });

      // Exact Real Railway Track
      ctx.strokeStyle = '#a07855';
      ctx.lineWidth = 2;
      ctx.beginPath();
      lv.rawRail.forEach(([x, , z], i) => {
        if (i === 0) ctx.moveTo(wx(x), wz(z));
        else ctx.lineTo(wx(x), wz(z));
      });
      ctx.stroke();

      // Landmark blips
      placesRef.current.forEach((p) => {
        if (p.priority < 8) return;
        ctx.fillStyle = CAT_COLORS[p.cat] || '#fff';
        ctx.beginPath();
        ctx.arc(wx(p.x), wz(p.z), 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player glowing arrow rotated to heading!
      ctx.rotate(-tel.headingRad + Math.PI);
      ctx.fillStyle = '#48f0a4';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const projVec = new THREE.Vector3();
    let raf = 0;
    let last = performance.now();

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const timeSec = now * 0.001;

      const nightBlend = THREE.MathUtils.clamp((28 - sunAngleRef.current) / 16, 0, 1);
      if (livingRef.current) livingRef.current.update(timeSec, nightBlend);
      if (worldRef.current && sunRef.current) {
        worldRef.current.update(timeSec, sunAngleRef.current, sunRef.current.position);
      }
      if (facadePacksRef.current) {
        Object.values(facadePacksRef.current).forEach((p) => {
          p.wallMat.emissiveIntensity = nightBlend * 1.35;
        });
      }

      if (modeRef.current === 'orbit') {
        controls.enabled = true;
        const tw = tweenRef.current;
        if (tw.active) {
          tw.t = Math.min(1, tw.t + dt * 1.15);
          const e = tw.t < 0.5 ? 4 * tw.t * tw.t * tw.t : 1 - Math.pow(-2 * tw.t + 2, 3) / 2;
          camera.position.lerpVectors(tw.startPos, tw.endPos, e);
          controls.target.lerpVectors(tw.startTgt, tw.endTgt, e);
          if (tw.t >= 1) tw.active = false;
        } else if (autoTourRef.current) {
          const angle = now * 0.00018;
          camera.position.set(
            Math.cos(angle) * 1580,
            880 + Math.sin(angle * 1.5) * 240,
            Math.sin(angle) * 1580,
          );
          controls.target.set(0, 0, 0);
        }
        controls.update();
      } else if (modeRef.current === 'gta') {
        controls.enabled = false;
        const tel = gta.update(dt, keysRef.current, camera);
        drawMinimap(tel);
        if (now - lastHudEmitRef.current > 65) {
          setTelemetry(tel);
          lastHudEmitRef.current = now;
        }
      } else if (modeRef.current === 'journey' && journeyCamCurve && journeyLookCurve) {
        controls.enabled = false;
        if (!journeyPausedRef.current) {
          journeyURef.current = (journeyURef.current + dt * 0.021) % 1;
        }
        const u = journeyURef.current;
        camera.position.lerp(journeyCamCurve.getPointAt(u), 1 - Math.exp(-3.5 * dt));
        camera.lookAt(journeyLookCurve.getPointAt(u));
      }

      renderer.render(scene, camera);

      // Smart Decluttered Real Place Pins!
      const w = window.innerWidth;
      const h = window.innerHeight;
      const activePlaces = placesRef.current;
      const placedBoxes: [number, number, number, number][] = [];
      const maxRight = panelOpenRef.current && w >= 680 ? w - 300 : w - 18;
      const topCut = w <= 680 ? 64 : 30;
      for (const pin of activePlaces) {
        const el = pinElsRef.current[pin.id];
        if (!el || !pin.pos) continue;
        if (!labelsOnRef.current) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        projVec.copy(pin.pos).project(camera);
        const dist = camera.position.distanceTo(pin.pos);
        if (projVec.z > 1 || projVec.z < -1 || dist < 42 || (pin.priority < 5 && dist > 1650)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        if (sx < 20 || sx > maxRight || sy < topCut || sy > h - 78) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const estW = Math.min(185, pin.name.length * 6.4 + 26);
        const estH = 26;
        const x0 = sx - estW * 0.5 - 7;
        const x1 = sx + estW * 0.5 + 7;
        const y0 = sy - estH - 16;
        const y1 = sy + 4;
        if (placedBoxes.some(([bx0, by0, bx1, by1]) => x0 < bx1 && x1 > bx0 && y0 < by1 && y1 > by0)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        placedBoxes.push([x0, y0, x1, y1]);
        el.style.opacity = dist > 2600 && pin.priority < 7 ? '0' : '1';
        el.style.pointerEvents = el.style.opacity === '1' ? 'auto' : 'none';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const sun = sunRef.current;
    const hemi = hemiRef.current;
    const scene = sceneRef.current;
    if (!sun || !hemi || !scene) return;
    const el = THREE.MathUtils.degToRad(sunAngle);
    const az = THREE.MathUtils.degToRad(-128);
    const r = 2800;
    sun.position.set(
      Math.cos(el) * Math.cos(az) * r,
      Math.sin(el) * r,
      Math.cos(el) * Math.sin(az) * r,
    );
    const warm = 1 - Math.min(1, Math.max(0, (sunAngle - 12) / 42));
    const night = THREE.MathUtils.clamp((26 - sunAngle) / 14, 0, 1);
    sun.color.setRGB(1.0, 0.94 - warm * 0.25, 0.86 - warm * 0.42);
    sun.intensity = THREE.MathUtils.lerp(2.55, 0.55, night);
    hemi.intensity = THREE.MathUtils.lerp(0.92, 0.28, night);
    const skyDay = new THREE.Color(0x9fb5c8);
    const skyGold = new THREE.Color(0xdc935b);
    const skyNight = new THREE.Color(0x161f2e);
    const bg = skyDay.clone().lerp(skyGold, warm * 0.65).lerp(skyNight, night);
    scene.background = bg;
    (scene.fog as THREE.FogExp2).color.copy(bg);
    (scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(0.00014, 0.00032, night);
  }, [sunAngle]);

  const enterGtaMode = (kind?: VehicleKind) => {
    const gta = gtaRef.current;
    const cam = camRef.current;
    if (!gta || !cam) return;
    const chosen = kind ?? vehicleKind;
    gta.setVehicle(chosen);
    setVehicleKind(chosen);
    setAutoTour(false);
    setSelectedInfo(null);
    setTravelMode('gta');
    // Spawn directly ON the exact stitched NH-65 asphalt lane facing east toward Commercial Core!
    const lv = livingRef.current;
    if (lv && lv.rawNh65[0]?.length > 10) {
      const p0 = lv.rawNh65[0][14];
      const p1 = lv.rawNh65[0][15];
      const heading = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]);
      gta.spawnAt(p0[0], p0[2], heading, cam);
    } else {
      gta.spawnAt(-420, 102, Math.PI * 0.44, cam);
    }
  };

  const enterJourney = () => {
    gtaRef.current?.hide();
    setAutoTour(false);
    setSelectedInfo(null);
    setJourneyPaused(false);
    journeyURef.current = 0;
    setTravelMode('journey');
  };

  const exitToOrbit = () => {
    gtaRef.current?.hide();
    setTravelMode('orbit');
    const cam = camRef.current;
    const ctr = controlsRef.current;
    if (cam && ctr) {
      cam.fov = 48;
      cam.updateProjectionMatrix();
      tweenRef.current = {
        active: true,
        startPos: cam.position.clone(),
        endPos: new THREE.Vector3(0, 2950, 920),
        startTgt: ctr.target.clone(),
        endTgt: new THREE.Vector3(0, 0, 0),
        t: 0,
      };
      setActivePreset('overview');
    }
  };

  const toggleLayer = (key: LayerKey) => {
    setLayers((prev) => {
      const next = !prev[key];
      layerMeshesRef.current[key].forEach((m) => { m.visible = next; });
      if (key === 'residential' && rooftopPropsRef.current) {
        rooftopPropsRef.current.visible = next;
      }
      return { ...prev, [key]: next };
    });
  };

  const flyToPreset = (preset: CameraPreset) => {
    gtaRef.current?.hide();
    const cam = camRef.current;
    const ctr = controlsRef.current;
    if (!cam || !ctr) return;
    setTravelMode('orbit');
    setAutoTour(false);
    setSelectedInfo(null);
    setActivePreset(preset.id);
    tweenRef.current = {
      active: true,
      startPos: cam.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTgt: ctr.target.clone(),
      endTgt: new THREE.Vector3(...preset.target),
      t: 0,
    };
  };

  const flyToPlace = (pin: PlacePin) => {
    gtaRef.current?.hide();
    const cam = camRef.current;
    const ctr = controlsRef.current;
    if (!cam || !ctr) return;
    setTravelMode('orbit');
    setAutoTour(false);
    setSearchFocused(false);
    setSearchQuery('');
    setSelectedInfo({
      cat: CAT_LABELS[pin.cat] || 'Location',
      title: pin.name,
      desc: `Zaheerabad Digital Twin (${pin.x}m E, ${-pin.z}m N).`,
    });
    tweenRef.current = {
      active: true,
      startPos: cam.position.clone(),
      endPos: new THREE.Vector3(pin.x - 160, 185, pin.z + 240),
      startTgt: ctr.target.clone(),
      endTgt: new THREE.Vector3(pin.x, 12, pin.z),
      t: 0,
    };
  };

  const setTouchKey = (code: string, pressed: boolean) => {
    keysRef.current[code] = pressed;
  };

  const filteredPlaces = searchQuery.trim()
    ? places.filter((p) => p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())).slice(0, 12)
    : places.slice(0, 10);

  return (
    <div className="viewer-root">
      <canvas ref={canvasRef} className="viewer-canvas" />

      <div className="pins-layer">
        {places.map((pin) => (
          <div
            key={pin.id}
            ref={(el) => { pinElsRef.current[pin.id] = el; }}
            className="city-pin"
            style={{ opacity: 0 }}
          >
            <button
              type="button"
              className={`city-pin-pill ${pin.priority >= 8 ? 'major' : ''} ${
                pin.cat === 'station' || pin.cat === 'road' ? 'gold' : ''
              }`}
              onClick={() => flyToPlace(pin)}
            >
              <span
                className="city-pin-dot"
                style={{ background: CAT_COLORS[pin.cat] || '#e5b24f' }}
              />
              {pin.name}
            </button>
            <div className="city-pin-stem" />
          </div>
        ))}
      </div>

      <div className="brand-card">
        <div className="brand-eyebrow">Telangana • Open-World Twin</div>
        <div className="brand-title">Zaheerabad 3D City</div>
        <div className="brand-meta">{places.length} Real Places • OSM Traffic • GTA Mode</div>
      </div>

      <div className={`search-wrap ${mobileSearchOpen ? 'mobile-open' : ''}`}>
        <div className="search-box">
          <Search size={14} color="#e5b24f" />
          <input
            type="text"
            className="search-input"
            placeholder="Search colonies, hospital, road..."
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {mobileSearchOpen && (
            <button
              type="button"
              className="search-close-btn"
              aria-label="Close search"
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchFocused(false);
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
        {searchFocused && filteredPlaces.length > 0 && (
          <div className="search-results">
            {filteredPlaces.map((p) => (
              <button
                key={p.id}
                type="button"
                className="search-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setMobileSearchOpen(false);
                  flyToPlace(p);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <span className="city-pin-dot" style={{ background: CAT_COLORS[p.cat] || '#e5b24f' }} />
                  {p.name}
                </span>
                <span className="search-cat">{p.cat}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* GTA-Style Minimap Radar & Live Speedometer + Car/Bike Switcher! */}
      {travelMode === 'gta' && (
        <>
          <canvas
            ref={minimapCanvasRef}
            width={158}
            height={158}
            className="gta-minimap"
          />
          <div className="gta-speedo">
            <div className="vehicle-toggle-row">
              <button
                type="button"
                className={`veh-btn ${vehicleKind === 'car' ? 'active' : ''}`}
                onClick={() => {
                  gtaRef.current?.setVehicle('car');
                  setVehicleKind('car');
                }}
              >
                <Car size={14} /> Car
              </button>
              <button
                type="button"
                className={`veh-btn ${vehicleKind === 'bike' ? 'active' : ''}`}
                onClick={() => {
                  gtaRef.current?.setVehicle('bike');
                  setVehicleKind('bike');
                }}
              >
                <Bike size={14} /> Bike
              </button>
              <button
                type="button"
                className="veh-btn"
                onClick={() => gtaRef.current?.triggerHorn()}
                title="Horn (H)"
              >
                <Volume2 size={14} />
              </button>
            </div>
            <div className="speedo-card">
              <div className={`speedo-val ${telemetry.boosting ? 'boost' : ''}`}>
                {telemetry.speedKmh}
              </div>
              <div className="speedo-unit">
                {vehicleKind === 'bike' ? 'BIKE · KM/H' : 'CAR · KM/H'}
                {telemetry.boosting ? ' · TURBO' : ''}
              </div>
            </div>
          </div>
          <div className="drive-hint is-gta">
            <span><span className="kbd">W</span><span className="kbd">A</span><span className="kbd">S</span><span className="kbd">D</span> Drive</span>
            <span><span className="kbd">Shift</span> Turbo</span>
            <span><span className="kbd">Space</span> Drift</span>
            <span><span className="kbd">V</span> Car/Bike</span>
            <span><span className="kbd">H</span> Horn</span>
            <span><span className="kbd">Esc</span> Exit</span>
          </div>
          {/* Mobile / Tablet Multi-Touch GTA Driving Controls */}
          <div className="touch-controls">
            <div className="touch-cluster">
              <button
                type="button"
                className="touch-btn"
                aria-label="Steer left"
                onPointerDown={() => setTouchKey('KeyA', true)}
                onPointerUp={() => setTouchKey('KeyA', false)}
                onPointerLeave={() => setTouchKey('KeyA', false)}
                onPointerCancel={() => setTouchKey('KeyA', false)}
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                className="touch-btn"
                aria-label="Steer right"
                onPointerDown={() => setTouchKey('KeyD', true)}
                onPointerUp={() => setTouchKey('KeyD', false)}
                onPointerLeave={() => setTouchKey('KeyD', false)}
                onPointerCancel={() => setTouchKey('KeyD', false)}
              >
                <ChevronRight size={24} />
              </button>
            </div>
            <div className="touch-cluster">
              <div className="touch-stack">
                <button
                  type="button"
                  className="touch-btn turbo"
                  aria-label="Turbo boost"
                  onPointerDown={() => setTouchKey('ShiftLeft', true)}
                  onPointerUp={() => setTouchKey('ShiftLeft', false)}
                  onPointerLeave={() => setTouchKey('ShiftLeft', false)}
                  onPointerCancel={() => setTouchKey('ShiftLeft', false)}
                >
                  <Zap size={14} />
                  NOS
                </button>
                <button
                  type="button"
                  className="touch-btn brake"
                  aria-label="Brake or reverse"
                  onPointerDown={() => setTouchKey('KeyS', true)}
                  onPointerUp={() => setTouchKey('KeyS', false)}
                  onPointerLeave={() => setTouchKey('KeyS', false)}
                  onPointerCancel={() => setTouchKey('KeyS', false)}
                >
                  <ChevronDown size={22} />
                </button>
              </div>
              <button
                type="button"
                className="touch-btn gas"
                aria-label="Accelerate"
                onPointerDown={() => setTouchKey('KeyW', true)}
                onPointerUp={() => setTouchKey('KeyW', false)}
                onPointerLeave={() => setTouchKey('KeyW', false)}
                onPointerCancel={() => setTouchKey('KeyW', false)}
              >
                <ChevronUp size={26} />
              </button>
            </div>
          </div>
        </>
      )}

      {travelMode === 'journey' && (
        <div className="drive-hint">
          <span>Auto Journey: NH-65 → ZB Station → Old Town → North Tank</span>
          <button
            type="button"
            className="mode-chip active"
            onClick={() => setJourneyPaused((v) => !v)}
          >
            {journeyPaused ? <Play size={12} /> : <Pause size={12} />}
            {journeyPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      )}

      <div className="top-right-actions">
        <button
          type="button"
          className="mobile-search-btn"
          aria-label="Search places"
          onClick={() => {
            setPanelOpen(false);
            setMobileSearchOpen((v) => !v);
            setSearchFocused(true);
          }}
        >
          <Search size={15} />
        </button>
        <button
          type="button"
          className="layers-toggle"
          aria-label="Layers and sun controls"
          onClick={() => {
            setMobileSearchOpen(false);
            setPanelOpen((v) => !v);
          }}
        >
          <Layers size={15} />
          <span className="layers-label">Layers &amp; Sun</span>
        </button>
      </div>

      {panelOpen && (
        <aside className="layers-panel">
          <div>
            <div className="panel-section-title">City Layers</div>
            <div className="layer-list">
              {LAYERS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  className={`layer-row ${layers[l.key] ? '' : 'off'}`}
                  onClick={() => toggleLayer(l.key)}
                >
                  <span className="layer-left">
                    <span className="swatch" style={{ background: l.color }} />
                    {l.label}
                  </span>
                  {layers[l.key] ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="sun-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <Sun size={14} color="#e5b24f" />
                Sun Elevation {sunAngle < 24 ? '· Night On' : ''}
              </span>
              <span style={{ color: '#e5b24f', fontWeight: 700 }}>{sunAngle}°</span>
            </div>
            <input
              type="range"
              min={12}
              max={78}
              value={sunAngle}
              className="sun-slider"
              onChange={(e) => setSunAngle(Number(e.target.value))}
            />
          </div>

          <button type="button" className="video-btn" onClick={() => setShowVideo(true)}>
            <Play size={14} />
            Watch Blender Flythrough
          </button>
        </aside>
      )}

      {selectedInfo && travelMode === 'orbit' && (
        <div className="inspect-pill">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div className="inspect-cat">{selectedInfo.cat}</div>
            <button
              type="button"
              onClick={() => setSelectedInfo(null)}
              aria-label="Close info"
              style={{ border: 'none', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', display: 'flex', padding: 0 }}
            >
              <X size={14} />
            </button>
          </div>
          <div className="inspect-name">{selectedInfo.title}</div>
          <div className="inspect-desc">{selectedInfo.desc}</div>
        </div>
      )}

      <nav className="presets-bar" aria-label="Travel modes and camera presets">
        <div className="mode-switch">
          <button type="button" className={`mode-chip ${travelMode === 'orbit' ? 'active' : ''}`} onClick={exitToOrbit}>
            <Compass size={13} /> Orbit
          </button>
          <button
            type="button"
            className={`mode-chip ${travelMode === 'gta' && vehicleKind === 'car' ? 'active' : ''}`}
            onClick={() => enterGtaMode('car')}
          >
            <Car size={13} /> Drive Car
          </button>
          <button
            type="button"
            className={`mode-chip ${travelMode === 'gta' && vehicleKind === 'bike' ? 'active' : ''}`}
            onClick={() => enterGtaMode('bike')}
          >
            <Bike size={13} /> Ride Bike
          </button>
          <button type="button" className={`mode-chip ${travelMode === 'journey' ? 'active' : ''}`} onClick={enterJourney}>
            <Route size={13} /> Journey
          </button>
        </div>

        <div className="preset-divider" />

        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`preset-btn ${travelMode === 'orbit' && activePreset === p.id && !autoTour ? 'active' : ''}`}
            onClick={() => flyToPreset(p)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className={`preset-btn ${travelMode === 'orbit' && autoTour ? 'active' : ''}`}
          onClick={() => {
            gtaRef.current?.hide();
            setTravelMode('orbit');
            tweenRef.current.active = false;
            setAutoTour((v) => !v);
          }}
        >
          <RotateCw size={13} /> Tour
        </button>
      </nav>

      {showVideo && (
        <div className="modal-backdrop" onClick={() => setShowVideo(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span>Zaheerabad 3D Flythrough (Blender 4.5 EEVEE Next • 1280×720)</span>
              <button type="button" className="modal-close" aria-label="Close video" onClick={() => setShowVideo(false)}>
                <X size={18} />
              </button>
            </div>
            <video className="modal-video" src="/zaheerabad_flythrough.mp4" controls autoPlay loop />
          </div>
        </div>
      )}

      <div className={`loading-screen ${loaded ? 'done' : ''}`}>
        <div className="spinner" />
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>
          Loading Zaheerabad Open World
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          Syncing real OSM highways, railway tracks, traffic &amp; pedestrians...
        </div>
      </div>
    </div>
  );
}
