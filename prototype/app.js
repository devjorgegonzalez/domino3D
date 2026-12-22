import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VenezuelanDominoGame } from "./domino-rules.js";

// ============================================================================
// Audio sintético (golpe seco de ficha sobre mesa de madera venezolana)
// ============================================================================
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  _ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === "suspended") this.ctx.resume();
  }
  playClack(pitch = 1.0) {
    if (!this.enabled) return;
    this._ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Golpe agudo de resina/marfil
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(140 * pitch, now + 0.055);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Cuerpo grave de la mesa de madera
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thud.connect(thudGain).connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.1);
  }
  playKnock() {
    // Doble toque de mesa ("paso")
    this.playClack(0.7);
    setTimeout(() => this.playClack(0.68), 110);
  }
}

// ============================================================================
// Generador de Texturas Procedurales para Caras de Fichas + Carga PBR IA
// ============================================================================
const PIP_LAYOUTS = {
  0: [],
  1: [[0.5, 0.5]],
  2: [
    [0.25, 0.25],
    [0.75, 0.75],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  5: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.5, 0.5],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  6: [
    [0.25, 0.2],
    [0.75, 0.2],
    [0.25, 0.5],
    [0.75, 0.5],
    [0.25, 0.8],
    [0.75, 0.8],
  ],
};

// Colores clásicos opcionales sutiles o negro clásico de club venezolano
const faceTextureCache = new Map();

function createDominoFaceTexture(topVal, bottomVal) {
  const key = `${topVal}-${bottomVal}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const w = 256;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Marfil cálido con ligero degradado de relieve
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#fdfaf0");
  grad.addColorStop(0.5, "#f7f1df");
  grad.addColorStop(1, "#ece2c8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Borde sutil interior
  ctx.strokeStyle = "rgba(160, 145, 118, 0.45)";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Línea divisoria central
  ctx.strokeStyle = "#2b2621";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(24, h / 2);
  ctx.lineTo(w - 24, h / 2);
  ctx.stroke();

  const drawHalf = (val, yOffset) => {
    const padX = 28;
    const padY = 26;
    const areaW = w - padX * 2;
    const areaH = h / 2 - padY * 2;

    for (const [nx, ny] of PIP_LAYOUTS[val]) {
      const cx = padX + nx * areaW;
      const cy = yOffset + padY + ny * areaH;

      // Sombra de hendidura
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.arc(cx + 1.5, cy + 2, 18, 0, Math.PI * 2);
      ctx.fill();

      // Pinta negra profunda
      ctx.fillStyle = "#141418";
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();

      // Brillo sutil esmaltado
      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawHalf(topVal, 0);
  drawHalf(bottomVal, h / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  faceTextureCache.set(key, tex);
  return tex;
}

// ============================================================================
// Escena 3D (Three.js)
// ============================================================================
const TILE_W = 0.86; // ancho corto
const TILE_L = 1.72; // largo (2:1)
const TILE_H = 0.26; // grosor
const TABLE_Y = 0;

class DominoScene3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0d1512");
    this.scene.fog = new THREE.FogExp2("#0d1512", 0.022);

    this.camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / container.clientHeight,
      0.1,
      120
    );
    this.camera.position.set(0, 12.2, 13.8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0, 0.4);
    this.controls.minDistance = 8;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI / 2.25;

    this.textureLoader = new THREE.TextureLoader();
    this.backTexture = this._loadTexture("../assets/texture-domino-back.jpg", false);

    this.boardGroup = new THREE.Group();
    this.handsGroup = new THREE.Group();
    this.markersGroup = new THREE.Group();
    this.scene.add(this.boardGroup, this.handsGroup, this.markersGroup);

    this.animations = [];
    this.tileGeom = this._createBeveledTileGeometry();
    this.ivorySideMat = new THREE.MeshStandardMaterial({
      color: "#f2ead6",
      roughness: 0.28,
      metalness: 0.05,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: "#d4af37",
      roughness: 0.25,
      metalness: 0.88,
    });

    this._setupLights();
    this._buildTable();

    window.addEventListener("resize", () => this._onResize());
    this._clock = new THREE.Clock();
    this._animate();
  }

  _loadTexture(url, repeat = true, repX = 3, repY = 3) {
    const tex = this.textureLoader.load(url, undefined, undefined, () => {
      // Fallback silencioso si la textura aún no existe
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX, repY);
    }
    return tex;
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight("#fff7e8", "#1e3a2d", 1.15);
    this.scene.add(hemi);

    // Lámpara cálida colgante de club venezolano sobre la mesa
    const mainSpot = new THREE.SpotLight("#ffefd4", 110, 48, Math.PI / 3.1, 0.52, 1.2);
    mainSpot.position.set(0, 15.5, 2.2);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.set(2048, 2048);
    mainSpot.shadow.bias = -0.0004;
    this.scene.add(mainSpot);

    // Luz de relleno cálida lateral
    const rim = new THREE.DirectionalLight("#ffe2b5", 0.85);
    rim.position.set(-10, 11, -8);
    this.scene.add(rim);
  }

  _buildTable() {
    const tableGroup = new THREE.Group();

    const feltTex = this._loadTexture("../assets/texture-felt-table.jpg", true, 3, 3);
    const woodTex = this._loadTexture("../assets/texture-mahogany-wood.jpg", true, 2, 1);

    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      color: "#ffffff",
      roughness: 0.88,
      metalness: 0.02,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: "#ffffff",
      roughness: 0.34,
      metalness: 0.08,
    });

    // Superficie del tapete verde esmeralda (16 x 12)
    const felt = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.4, 12.2), feltMat);
    felt.position.set(0, TABLE_Y - 0.2, 0);
    felt.receiveShadow = true;
    tableGroup.add(felt);

    // Marco de caoba venezolana (4 bordes elevados)
    const railH = 0.72;
    const railThick = 1.05;
    const railLong = new THREE.BoxGeometry(16.2 + railThick * 2, railH, railThick);
    const railShort = new THREE.BoxGeometry(railThick, railH, 12.2);

    const northRail = new THREE.Mesh(railLong, woodMat);
    northRail.position.set(0, TABLE_Y + 0.04, -6.1 - railThick / 2);
    northRail.castShadow = true;
    northRail.receiveShadow = true;

    const southRail = northRail.clone();
    southRail.position.z = 6.1 + railThick / 2;

    const westRail = new THREE.Mesh(railShort, woodMat);
    westRail.position.set(-8.1 - railThick / 2, TABLE_Y + 0.04, 0);
    westRail.castShadow = true;
    westRail.receiveShadow = true;

    const eastRail = westRail.clone();
    eastRail.position.x = 8.1 + railThick / 2;

    tableGroup.add(northRail, southRail, westRail, eastRail);

    // Esquinas decorativas de bronce
    const cornerGeo = new THREE.BoxGeometry(1.18, 0.76, 1.18);
    const corners = [
      [-8.6, -6.6],
      [8.6, -6.6],
      [-8.6, 6.6],
      [8.6, 6.6],
    ];
    for (const [cx, cz] of corners) {
      const cap = new THREE.Mesh(cornerGeo, this.brassMat);
      cap.position.set(cx, TABLE_Y + 0.05, cz);
      cap.castShadow = true;
      tableGroup.add(cap);
    }

    // Faldón inferior de la mesa
    const apron = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.4, 12.8), woodMat);
    apron.position.set(0, TABLE_Y - 1.0, 0);
    tableGroup.add(apron);

    this.scene.add(tableGroup);
  }

  _createBeveledTileGeometry() {
    // Caja con ligera suavidad; las caras superior e inferior soportan UV limpio
    return new THREE.BoxGeometry(TILE_W, TILE_H, TILE_L);
  }

  createTileMesh(a, b, { showFace = true } = {}) {
    const group = new THREE.Group();

    const faceTex = createDominoFaceTexture(a, b);
    const topMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.22,
      metalness: 0.06,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: this.backTexture,
      color: "#f5efe0",
      roughness: 0.3,
      metalness: 0.12,
    });

    // BoxGeometry material order: +x, -x, +y (top), -y (bottom), +z, -z
    const mats = showFace
      ? [this.ivorySideMat, this.ivorySideMat, topMat, backMat, this.ivorySideMat, this.ivorySideMat]
      : [this.ivorySideMat, this.ivorySideMat, backMat, topMat, this.ivorySideMat, this.ivorySideMat];

    const body = new THREE.Mesh(this.tileGeom, mats);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Remache metálico central de bronce ("spinner") en la cara con pintas
    if (showFace) {
      const spinner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.03, 18),
        this.brassMat
      );
      spinner.position.y = TILE_H / 2 + 0.01;
      group.add(spinner);
    }

    return group;
  }

  /**
   * Calcula las coordenadas 3D (x, z, rotY) de toda la cadena de dominó
   * doblando automáticamente cerca de los bordes de la mesa para que jamás se salga.
   */
  renderBoard(boardEntries, animateTileId = null) {
    while (this.boardGroup.children.length > 0) {
      this.boardGroup.remove(this.boardGroup.children[0]);
    }
    if (boardEntries.length === 0) return { leftPos: null, rightPos: null };

    // Encontrar la ficha inicial (la primera jugada) o el centro lógico
    const centerIdx = Math.max(
      0,
      boardEntries.findIndex((e) => e.side === "center")
    );

    const placements = new Array(boardEntries.length);

    // 1. Colocar la ficha central
    const centerEntry = boardEntries[centerIdx];
    const centerIsDouble = centerEntry.tile.isDouble;
    // En nuestra geometría, local -Z es la mitad `topVal` (leftVal) y +Z es `bottomVal` (rightVal).
    // Si rotY = -Math.PI/2 => local -Z apunta a +X? Vamos a ser exactos:
    // Local +Z rotado por rotY apunta a (sin(rotY), 0, cos(rotY)).
    // Local -Z rotado por rotY apunta a (-sin(rotY), 0, -cos(rotY)).
    // Queremos que para una ficha horizontal normal en el centro:
    //   leftVal (-Z) apunte a -X (-1, 0)  => -sin(rotY) = -1 => rotY = +Math.PI/2
    //   rightVal (+Z) apunte a +X (+1, 0) =>  sin(rotY) = +1 => rotY = +Math.PI/2
    placements[centerIdx] = {
      x: 0,
      z: 0,
      rotY: centerIsDouble ? 0 : Math.PI / 2,
      entry: centerEntry,
    };

    const halfExtent = (entry, dirX) => {
      // Si es doble se coloca perpendicular al avance (ocupa TILE_W a lo largo del avance)
      if (entry.tile.isDouble) return TILE_W / 2;
      return TILE_L / 2;
    };

    const GAP = 0.05;
    const LIMIT_X = 6.2;

    // 2. Extender brazo DERECHO (desde centerIdx + 1 hasta final)
    let curX = 0;
    let curZ = 0;
    let dirX = 1; // avanza hacia +X, luego dobla hacia +Z y regresa hacia -X
    let dirZ = 0;
    let prevHalf = halfExtent(centerEntry);

    for (let i = centerIdx + 1; i < boardEntries.length; i++) {
      const entry = boardEntries[i];
      const isDouble = entry.tile.isDouble;
      const myHalf = isDouble ? TILE_W / 2 : TILE_L / 2;

      // Verificar si nos pasamos del borde X para doblar ordenadamente
      let nextX = curX + dirX * (prevHalf + myHalf + GAP);
      let nextZ = curZ + dirZ * (prevHalf + myHalf + GAP);

      if (dirX === 1 && nextX > LIMIT_X) {
        // Doblar hacia abajo (+Z) y cambiar dirección hacia -X
        dirX = -1;
        curZ += 2.05;
        nextX = curX;
        nextZ = curZ;
      } else if (dirX === -1 && nextX < -LIMIT_X) {
        dirX = 1;
        curZ += 2.05;
        nextX = curX;
        nextZ = curZ;
      }

      // Orientar la ficha: leftVal (local -Z) debe mirar hacia la ficha anterior (-dirX)
      // Si dirX === 1: -Z mira a -X => rotY = +Math.PI/2
      // Si dirX === -1: -Z mira a +X => rotY = -Math.PI/2
      const rotY = isDouble ? 0 : dirX === 1 ? Math.PI / 2 : -Math.PI / 2;
      placements[i] = { x: nextX, z: nextZ, rotY, entry };
      curX = nextX;
      curZ = nextZ;
      prevHalf = myHalf;
    }
    const rightEndPos = { x: curX + dirX * (prevHalf + 0.75), z: curZ };

    // 3. Extender brazo IZQUIERDO (desde centerIdx - 1 hacia 0)
    curX = 0;
    curZ = 0;
    dirX = -1; // avanza hacia -X, luego dobla hacia -Z y regresa hacia +X
    prevHalf = halfExtent(centerEntry);

    for (let i = centerIdx - 1; i >= 0; i--) {
      const entry = boardEntries[i];
      const isDouble = entry.tile.isDouble;
      const myHalf = isDouble ? TILE_W / 2 : TILE_L / 2;

      let nextX = curX + dirX * (prevHalf + myHalf + GAP);
      let nextZ = curZ;

      if (dirX === -1 && nextX < -LIMIT_X) {
        dirX = 1;
        curZ -= 2.05;
        nextX = curX;
        nextZ = curZ;
      } else if (dirX === 1 && nextX > LIMIT_X) {
        dirX = -1;
        curZ -= 2.05;
        nextX = curX;
        nextZ = curZ;
      }

      // En el brazo izquierdo, entry.rightVal (local +Z) conecta hacia el centro (-dirX)
      // Si dirX === -1: +Z debe mirar a +X => rotY = +Math.PI/2
      // Si dirX === +1: +Z debe mirar a -X => rotY = -Math.PI/2
      const rotY = isDouble ? 0 : dirX === -1 ? Math.PI / 2 : -Math.PI / 2;
      placements[i] = { x: nextX, z: nextZ, rotY, entry };
      curX = nextX;
      curZ = nextZ;
      prevHalf = myHalf;
    }
    const leftEndPos = { x: curX + dirX * (prevHalf + 0.75), z: curZ };

    // 4. Instanciar mallas 3D
    for (const p of placements) {
      const mesh = this.createTileMesh(p.entry.leftVal, p.entry.rightVal, { showFace: true });
      mesh.position.set(p.x, TABLE_Y + TILE_H / 2 + 0.01, p.z);
      mesh.rotation.y = p.rotY;

      if (animateTileId !== null && p.entry.tile.id === animateTileId) {
        const targetY = mesh.position.y;
        mesh.position.y = targetY + 2.4;
        mesh.scale.setScalar(1.08);
        this.animations.push({
          mesh,
          startY: targetY + 2.4,
          targetY,
          t: 0,
          duration: 0.24,
        });
      }
      this.boardGroup.add(mesh);
    }

    return { leftPos: leftEndPos, rightPos: rightEndPos };
  }

  /**
   * Dibuja las fichas de los oponentes de pie alrededor de los bordes de la mesa
   */
  renderOpponentHands(players, hands) {
    while (this.handsGroup.children.length > 0) {
      this.handsGroup.remove(this.handsGroup.children[0]);
    }

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.isHuman) continue;
      const count = hands[i].length;
      const spacing = 0.96;
      const start = -((count - 1) * spacing) / 2;

      for (let k = 0; k < count; k++) {
        const mesh = this.createTileMesh(0, 0, { showFace: false });
        // Poner la ficha parada de pie sobre el borde del tapete
        mesh.rotation.x = Math.PI / 2;

        if (p.seat === "north") {
          mesh.position.set(start + k * spacing, TABLE_Y + TILE_L / 2, -5.3);
        } else if (p.seat === "east") {
          mesh.rotation.z = Math.PI / 2;
          mesh.position.set(7.2, TABLE_Y + TILE_L / 2, start + k * spacing);
        } else if (p.seat === "west") {
          mesh.rotation.z = -Math.PI / 2;
          mesh.position.set(-7.2, TABLE_Y + TILE_L / 2, start + k * spacing);
        }
        this.handsGroup.add(mesh);
      }
    }
  }

  /**
   * Indicadores dorados luminosos en los extremos válidos cuando el jugador selecciona una ficha
   */
  showEndMarkers(positions) {
    while (this.markersGroup.children.length > 0) {
      this.markersGroup.remove(this.markersGroup.children[0]);
    }
    if (!positions) return;

    const ringGeo = new THREE.RingGeometry(0.32, 0.52, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: "#ffd970",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });

    for (const pos of positions) {
      if (!pos) continue;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, TABLE_Y + 0.04, pos.z);
      this.markersGroup.add(ring);
    }
  }

  setCameraPreset(mode) {
    if (mode === "top") {
      this.camera.position.set(0, 17.5, 0.1);
      this.controls.target.set(0, 0, 0);
    } else {
      this.camera.position.set(0, 12.2, 13.8);
      this.controls.target.set(0, 0, 0.4);
    }
    this.controls.update();
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this._clock.getDelta(), 0.05);

    for (let i = this.animations.length - 1; i >= 0; i--) {
      const anim = this.animations[i];
      anim.t += dt / anim.duration;
      const k = Math.min(1, anim.t);
      const ease = 1 - Math.pow(1 - k, 3);
      anim.mesh.position.y = anim.startY + (anim.targetY - anim.startY) * ease;
      const s = 1.08 - 0.08 * ease;
      anim.mesh.scale.setScalar(s);
      if (k >= 1) this.animations.splice(i, 1);
    }

    // Pulso suave de marcadores dorados
    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.1;
    for (const child of this.markersGroup.children) {
      child.scale.setScalar(pulse);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// Controlador del Juego + UI
// ============================================================================
const sfx = new SoundFX();
const scene3D = new DominoScene3D(document.getElementById("canvas-container"));

let game = new VenezuelanDominoGame({ playerCount: 4, targetScore: 100 });
let selectedTileId = null;
let selectedModePlayers = 4;
let botTimer = null;
let lastEndPositions = { leftPos: null, rightPos: null };

// Elementos DOM
const scoreBoardEl = document.getElementById("score-board");
const turnLabelEl = document.getElementById("turn-label");
const turnDotEl = document.getElementById("turn-dot");
const statusBannerEl = document.getElementById("status-banner");
const handTrayEl = document.getElementById("hand-tray");
const moveLogEl = document.getElementById("move-log");
const sidePromptEl = document.getElementById("side-prompt");
const btnDraw = document.getElementById("btn-draw");
const btnPass = document.getElementById("btn-pass");

const modalSetup = document.getElementById("modal-setup");
const modalRound = document.getElementById("modal-round");
const modalConcept = document.getElementById("modal-concept");

function renderHalfDOM(val) {
  const half = document.createElement("div");
  half.className = "tile-half";
  const gridMap = {
    0: [],
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const cells = gridMap[val];
  for (let i = 0; i < 9; i++) {
    const slot = document.createElement("div");
    if (cells.includes(i)) {
      const pip = document.createElement("div");
      pip.className = "pip";
      slot.appendChild(pip);
    }
    half.appendChild(slot);
  }
  return half;
}

function updateUI(animateTileId = null) {
  // 1. Escena 3D
  lastEndPositions = scene3D.renderBoard(game.board, animateTileId);
  scene3D.renderOpponentHands(game.players, game.hands);

  // 2. Marcador
  scoreBoardEl.innerHTML = "";
  if (game.isTeamMode) {
    scoreBoardEl.innerHTML = `
      <div class="score-pill">
        <span class="score-label">Nosotros</span>
        <span class="score-val">${game.scores[0]} <span>/ ${game.targetScore}</span></span>
      </div>
      <div class="score-pill">
        <span class="score-label">Ellos</span>
        <span class="score-val">${game.scores[1]} <span>/ ${game.targetScore}</span></span>
      </div>
    `;
  } else {
    game.players.forEach((p, idx) => {
      const pill = document.createElement("div");
      pill.className = "score-pill";
      pill.innerHTML = `
        <span class="score-label">${p.name}</span>
        <span class="score-val">${game.scores[idx]} <span>/ ${game.targetScore}</span></span>
      `;
      scoreBoardEl.appendChild(pill);
    });
  }

  // 3. Turno
  const activePlayer = game.players[game.currentTurn];
  turnLabelEl.textContent = game.roundOver
    ? "Mano finalizada"
    : `Turno: ${activePlayer.name} (Mano #${game.roundNumber})`;
  turnDotEl.style.background = activePlayer.isHuman && !game.roundOver ? "#4ade80" : "#f59e0b";

  // 4. Banner de extremos / pote
  if (game.board.length === 0) {
    statusBannerEl.textContent =
      game.requiredOpeningTileId !== null
        ? `Salida obligatoria (Mano #1): ${activePlayer.name} abre con la ficha más alta (6|6)`
        : `Mesa libre: ${activePlayer.name} sale con cualquier ficha`;
  } else {
    const poteTxt = game.boneyard.length > 0 ? ` · Pote: ${game.boneyard.length} fichas` : "";
    statusBannerEl.textContent = `Extremos abiertos: [ ${game.leftEnd} ] ━━ [ ${game.rightEnd} ]${poteTxt}`;
  }

  // 5. Historial
  moveLogEl.innerHTML = game.moveLog
    .slice(-7)
    .map((m) => `<div>${m}</div>`)
    .join("");
  moveLogEl.scrollTop = moveLogEl.scrollHeight;

  // 6. Mano del jugador humano (índice 0)
  const isHumanTurn = !game.roundOver && !game.matchOver && game.currentTurn === 0;
  const playableMoves = isHumanTurn ? game.getPlayableMoves(0) : [];
  const playableIds = new Set(playableMoves.map((m) => m.tile.id));

  handTrayEl.innerHTML = "";
  for (const tile of game.hands[0]) {
    const btn = document.createElement("button");
    btn.className = "tile-btn";
    const canPlay = playableIds.has(tile.id);
    if (canPlay) btn.classList.add("playable");
    else if (isHumanTurn) btn.classList.add("disabled");
    if (selectedTileId === tile.id) btn.classList.add("selected");

    btn.appendChild(renderHalfDOM(tile.a));
    const div = document.createElement("div");
    div.className = "tile-divider";
    btn.appendChild(div);
    btn.appendChild(renderHalfDOM(tile.b));

    btn.disabled = !canPlay;
    btn.addEventListener("click", () => onHumanSelectTile(tile.id));
    handTrayEl.appendChild(btn);
  }

  // 7. Botones Pote / Paso
  const canDraw = isHumanTurn && game.canDrawFromBoneyard(0);
  const mustPass = isHumanTurn && playableMoves.length === 0 && !canDraw;
  btnDraw.style.display = canDraw ? "inline-flex" : "none";
  btnDraw.textContent = `Agarrar del Pote (${game.boneyard.length})`;
  btnPass.style.display = mustPass ? "inline-flex" : "none";

  // 8. Fin de mano
  if (game.roundOver && game.lastRoundSummary) {
    showRoundModal(game.lastRoundSummary);
  } else if (!activePlayer.isHuman && !game.roundOver) {
    scheduleBotTurn();
  }
}

function onHumanSelectTile(tileId) {
  const moves = game.getPlayableMoves(0).filter((m) => m.tile.id === tileId);
  if (moves.length === 0) return;

  if (moves.length === 1 || (game.board.length === 1 && game.leftEnd === game.rightEnd)) {
    selectedTileId = null;
    sidePromptEl.classList.remove("visible");
    scene3D.showEndMarkers(null);
    executePlay(0, tileId, moves[0].side);
    return;
  }

  // Entra por ambos extremos: pedir lado y resaltar en 3D
  selectedTileId = tileId;
  sidePromptEl.classList.add("visible");
  scene3D.showEndMarkers([lastEndPositions.leftPos, lastEndPositions.rightPos]);
  updateUI();
}

function executePlay(playerIndex, tileId, side) {
  const res = game.playTile(playerIndex, tileId, side);
  if (!res.ok) return;
  sfx.playClack(0.95 + Math.random() * 0.14);
  selectedTileId = null;
  sidePromptEl.classList.remove("visible");
  scene3D.showEndMarkers(null);
  updateUI(tileId);
}

function scheduleBotTurn() {
  clearTimeout(botTimer);
  botTimer = setTimeout(() => {
    if (game.roundOver || game.matchOver || game.players[game.currentTurn].isHuman) return;

    const pIdx = game.currentTurn;
    const move = game.chooseBotMove(pIdx);
    if (move) {
      executePlay(pIdx, move.tile.id, move.side);
    } else if (game.canDrawFromBoneyard(pIdx)) {
      game.drawFromBoneyard(pIdx);
      sfx.playClack(1.25);
      updateUI();
    } else {
      game.passTurn(pIdx);
      sfx.playKnock();
      updateUI();
    }
  }, 750);
}

function showRoundModal(summary) {
  document.getElementById("round-title").textContent = summary.matchOver
    ? `🏆 ¡Partida Ganada por ${summary.winnerLabel}!`
    : summary.title;
  document.getElementById("round-subtitle").textContent =
    summary.pointsAwarded > 0
      ? `${summary.winnerLabel} suma +${summary.pointsAwarded} puntos.`
      : "No se asignaron puntos en esta mano. La salida rota hacia la derecha.";

  const tbody = document.getElementById("round-breakdown");
  tbody.innerHTML = summary.handBreakdown
    .map(
      (h) => `
      <tr>
        <td>${h.name}</td>
        <td>${h.tiles}</td>
        <td><strong>${h.points} pts</strong></td>
      </tr>
    `
    )
    .join("");

  const nextBtn = document.getElementById("btn-next-round");
  nextBtn.textContent = summary.matchOver ? "Nueva Partida" : "Siguiente Mano";
  if (!modalRound.open) modalRound.showModal();
}

// ============================================================================
// Eventos de botones y modales
// ============================================================================
document.getElementById("btn-play-left").addEventListener("click", () => {
  if (selectedTileId !== null) executePlay(0, selectedTileId, "left");
});
document.getElementById("btn-play-right").addEventListener("click", () => {
  if (selectedTileId !== null) executePlay(0, selectedTileId, "right");
});
document.getElementById("btn-cancel-side").addEventListener("click", () => {
  selectedTileId = null;
  sidePromptEl.classList.remove("visible");
  scene3D.showEndMarkers(null);
  updateUI();
});

btnDraw.addEventListener("click", () => {
  game.drawFromBoneyard(0);
  sfx.playClack(1.25);
  updateUI();
});

btnPass.addEventListener("click", () => {
  game.passTurn(0);
  sfx.playKnock();
  updateUI();
});

document.getElementById("btn-cam-player").addEventListener("click", () => {
  scene3D.setCameraPreset("player");
});
document.getElementById("btn-cam-top").addEventListener("click", () => {
  scene3D.setCameraPreset("top");
});

const btnSound = document.getElementById("btn-sound");
btnSound.addEventListener("click", () => {
  sfx.enabled = !sfx.enabled;
  btnSound.textContent = `Sonido: ${sfx.enabled ? "ON" : "OFF"}`;
});

document.getElementById("btn-concept").addEventListener("click", () => modalConcept.showModal());
document.getElementById("btn-close-concept").addEventListener("click", () => modalConcept.close());

document.getElementById("btn-new-game").addEventListener("click", () => modalSetup.showModal());
document.getElementById("btn-close-setup").addEventListener("click", () => modalSetup.close());

document.querySelectorAll(".mode-option").forEach((el) => {
  el.addEventListener("click", () => {
    document.querySelectorAll(".mode-option").forEach((o) => o.classList.remove("active"));
    el.classList.add("active");
    selectedModePlayers = Number(el.dataset.players);
  });
});

document.getElementById("btn-start-match").addEventListener("click", () => {
  clearTimeout(botTimer);
  selectedTileId = null;
  sidePromptEl.classList.remove("visible");
  scene3D.showEndMarkers(null);
  game = new VenezuelanDominoGame({ playerCount: selectedModePlayers, targetScore: 100 });
  modalSetup.close();
  updateUI();
});

document.getElementById("btn-next-round").addEventListener("click", () => {
  modalRound.close();
  if (game.matchOver) {
    game = new VenezuelanDominoGame({ playerCount: game.playerCount, targetScore: 100 });
  } else {
    game.startNewRound();
  }
  updateUI();
});

// Arrancar prototipo
updateUI();
