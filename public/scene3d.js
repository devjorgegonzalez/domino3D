import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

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

const faceTextureCache = new Map();

function createDominoFaceTexture(topVal, bottomVal, borderColor = null) {
  const key = `${topVal}-${bottomVal}-${borderColor || "none"}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const w = 256;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#fdfaf0");
  grad.addColorStop(0.5, "#f7f1df");
  grad.addColorStop(1, "#ece2c8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (borderColor) {
    // Borde perimetral del color asignado al jugador (+30% más intenso)
    ctx.save();
    ctx.strokeStyle = borderColor;
    ctx.globalAlpha = 0.68;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.globalAlpha = 0.30;
    ctx.lineWidth = 7;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.restore();
  } else {
    ctx.strokeStyle = "rgba(160, 145, 118, 0.45)";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  }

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

      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.arc(cx + 1.5, cy + 2, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#141418";
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();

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

const TILE_W = 0.86;
const TILE_L = 1.72;
const TILE_H = 0.26;
const TABLE_Y = 0;

/**
 * Mapea un asiento absoluto (0..N-1) a una posición relativa en la mesa 3D
 * para que el jugador local SIEMPRE esté en "south".
 */
export function getRelativeEdge(seat, mySeat, playerCount) {
  const anchor = mySeat >= 0 ? mySeat : 0;
  const rel = (seat - anchor + playerCount) % playerCount;
  if (rel === 0) return "south";
  if (playerCount === 2) return "north";
  if (playerCount === 3) return rel === 1 ? "east" : "west";
  if (rel === 1) return "east";
  if (rel === 2) return "north";
  return "west";
}

export class DominoScene3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0d1512");
    this.scene.fog = new THREE.FogExp2("#0d1512", 0.02);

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
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0, 0.4);
    this.controls.minDistance = 8;
    this.controls.maxDistance = 68;
    this.controls.maxPolarAngle = Math.PI / 2.22;
    this.currentCameraMode = "player";

    this.textureLoader = new THREE.TextureLoader();
    this.backTexture = this._loadTexture("/assets/texture-domino-back.jpg", false);

    this.boardGroup = new THREE.Group();
    this.handsGroup = new THREE.Group();
    this.markersGroup = new THREE.Group();
    this.scene.add(this.boardGroup, this.handsGroup, this.markersGroup);

    this.animations = [];
    this.tileGeom = new THREE.BoxGeometry(TILE_W, TILE_H, TILE_L);
    this.ivorySideMat = new THREE.MeshStandardMaterial({
      color: "#f2ead6",
      roughness: 0.28,
      metalness: 0.05,
    });
    this.tintedSideMatCache = new Map();
    this.brassMat = new THREE.MeshStandardMaterial({
      color: "#d4af37",
      roughness: 0.25,
      metalness: 0.88,
    });

    this._setupLights();
    this._buildTable();
    this.setCameraPreset("player");

    window.addEventListener("resize", () => this._onResize());
    this._clock = new THREE.Clock();
    this._animate();
  }

  _loadTexture(url, repeat = true, repX = 3, repY = 3) {
    const tex = this.textureLoader.load(url);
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

    const mainSpot = new THREE.SpotLight("#ffefd4", 115, 48, Math.PI / 3.1, 0.52, 1.2);
    mainSpot.position.set(0, 15.5, 2.2);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.set(2048, 2048);
    mainSpot.shadow.bias = -0.0004;
    this.scene.add(mainSpot);

    const rim = new THREE.DirectionalLight("#ffe2b5", 0.85);
    rim.position.set(-10, 11, -8);
    this.scene.add(rim);
  }

  _buildTable() {
    const tableGroup = new THREE.Group();

    const feltTex = this._loadTexture("/assets/texture-felt-table.jpg", true, 3, 3);
    const woodTex = this._loadTexture("/assets/texture-mahogany-wood.jpg", true, 2, 1);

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

    const felt = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.4, 12.2), feltMat);
    felt.position.set(0, TABLE_Y - 0.2, 0);
    felt.receiveShadow = true;
    tableGroup.add(felt);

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

    const cornerGeo = new THREE.BoxGeometry(1.18, 0.76, 1.18);
    for (const [cx, cz] of [
      [-8.6, -6.6],
      [8.6, -6.6],
      [-8.6, 6.6],
      [8.6, 6.6],
    ]) {
      const cap = new THREE.Mesh(cornerGeo, this.brassMat);
      cap.position.set(cx, TABLE_Y + 0.05, cz);
      cap.castShadow = true;
      tableGroup.add(cap);
    }

    const apron = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.4, 12.8), woodMat);
    apron.position.set(0, TABLE_Y - 1.0, 0);
    tableGroup.add(apron);

    this.scene.add(tableGroup);
  }

  _getSideMaterial(borderColor = null) {
    if (!borderColor) return this.ivorySideMat;
    if (this.tintedSideMatCache.has(borderColor)) {
      return this.tintedSideMatCache.get(borderColor);
    }
    const tinted = new THREE.Color("#f2ead6").lerp(new THREE.Color(borderColor), 0.45);
    const mat = new THREE.MeshStandardMaterial({
      color: tinted,
      roughness: 0.3,
      metalness: 0.06,
    });
    this.tintedSideMatCache.set(borderColor, mat);
    return mat;
  }

  createTileMesh(a, b, { showFace = true, borderColor = null } = {}) {
    const group = new THREE.Group();
    const faceTex = createDominoFaceTexture(a, b, showFace ? borderColor : null);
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
    const sideMat = showFace ? this._getSideMaterial(borderColor) : this.ivorySideMat;

    const mats = showFace
      ? [sideMat, sideMat, topMat, backMat, sideMat, sideMat]
      : [this.ivorySideMat, this.ivorySideMat, backMat, topMat, this.ivorySideMat, this.ivorySideMat];

    const body = new THREE.Mesh(this.tileGeom, mats);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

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

  clearTable() {
    while (this.boardGroup.children.length > 0) this.boardGroup.remove(this.boardGroup.children[0]);
    while (this.handsGroup.children.length > 0) this.handsGroup.remove(this.handsGroup.children[0]);
    while (this.markersGroup.children.length > 0) this.markersGroup.remove(this.markersGroup.children[0]);
  }

  renderBoard(boardEntries, animateTileId = null) {
    while (this.boardGroup.children.length > 0) {
      this.boardGroup.remove(this.boardGroup.children[0]);
    }
    if (!boardEntries || boardEntries.length === 0) {
      return { leftPos: null, rightPos: null };
    }

    const centerIdx = Math.max(
      0,
      boardEntries.findIndex((e) => e.side === "center")
    );
    const placements = new Array(boardEntries.length);

    const centerEntry = boardEntries[centerIdx];
    const centerIsDouble = centerEntry.tile.isDouble;
    placements[centerIdx] = {
      x: 0,
      z: 0,
      rotY: centerIsDouble ? 0 : Math.PI / 2,
      entry: centerEntry,
    };

    const halfExtent = (entry) => (entry.tile.isDouble ? TILE_W / 2 : TILE_L / 2);
    const GAP = 0.05;
    const LIMIT_X = 6.2;

    // Brazo derecho
    let curX = 0;
    let curZ = 0;
    let dirX = 1;
    let prevHalf = halfExtent(centerEntry);

    for (let i = centerIdx + 1; i < boardEntries.length; i++) {
      const entry = boardEntries[i];
      const isDouble = entry.tile.isDouble;
      const myHalf = isDouble ? TILE_W / 2 : TILE_L / 2;
      let nextX = curX + dirX * (prevHalf + myHalf + GAP);
      let nextZ = curZ;

      if (dirX === 1 && nextX > LIMIT_X) {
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

      const rotY = isDouble ? 0 : dirX === 1 ? Math.PI / 2 : -Math.PI / 2;
      placements[i] = { x: nextX, z: nextZ, rotY, entry };
      curX = nextX;
      curZ = nextZ;
      prevHalf = myHalf;
    }
    const rightEndPos = { x: curX + dirX * (prevHalf + 0.75), z: curZ };

    // Brazo izquierdo
    curX = 0;
    curZ = 0;
    dirX = -1;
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

      const rotY = isDouble ? 0 : dirX === -1 ? Math.PI / 2 : -Math.PI / 2;
      placements[i] = { x: nextX, z: nextZ, rotY, entry };
      curX = nextX;
      curZ = nextZ;
      prevHalf = myHalf;
    }
    const leftEndPos = { x: curX + dirX * (prevHalf + 0.75), z: curZ };

    for (const p of placements) {
      const mesh = this.createTileMesh(p.entry.leftVal, p.entry.rightVal, {
        showFace: true,
        borderColor: p.entry.playerColor || null,
      });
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

  renderOpponentHands(players, mySeat) {
    while (this.handsGroup.children.length > 0) {
      this.handsGroup.remove(this.handsGroup.children[0]);
    }

    const isSpectator = mySeat < 0;
    const total = players.length;
    for (const p of players) {
      const edge = getRelativeEdge(p.seat, mySeat, total);
      if (edge === "south" && !isSpectator) continue;

      const count = p.tilesCount;
      const spacing = 0.96;
      const start = -((count - 1) * spacing) / 2;

      for (let k = 0; k < count; k++) {
        const revealed = p.revealedHand?.[k];
        const mesh = revealed
          ? this.createTileMesh(revealed.a, revealed.b, { showFace: true })
          : this.createTileMesh(0, 0, { showFace: false });

        if (!revealed) {
          mesh.rotation.x = Math.PI / 2;
          if (edge === "north") {
            mesh.position.set(start + k * spacing, TABLE_Y + TILE_L / 2, -5.3);
          } else if (edge === "south") {
            mesh.position.set(start + k * spacing, TABLE_Y + TILE_L / 2, 5.3);
          } else if (edge === "east") {
            mesh.rotation.z = Math.PI / 2;
            mesh.position.set(7.2, TABLE_Y + TILE_L / 2, start + k * spacing);
          } else if (edge === "west") {
            mesh.rotation.z = -Math.PI / 2;
            mesh.position.set(-7.2, TABLE_Y + TILE_L / 2, start + k * spacing);
          }
        } else {
          // Al terminar la mano, acostar las fichas boca arriba para contar pintas
          if (edge === "north") {
            mesh.position.set(start + k * spacing, TABLE_Y + TILE_H / 2 + 0.01, -5.0);
          } else if (edge === "south") {
            mesh.position.set(start + k * spacing, TABLE_Y + TILE_H / 2 + 0.01, 5.0);
          } else if (edge === "east") {
            mesh.rotation.y = Math.PI / 2;
            mesh.position.set(6.9, TABLE_Y + TILE_H / 2 + 0.01, start + k * spacing);
          } else if (edge === "west") {
            mesh.rotation.y = Math.PI / 2;
            mesh.position.set(-6.9, TABLE_Y + TILE_H / 2 + 0.01, start + k * spacing);
          }
        }
        this.handsGroup.add(mesh);
      }
    }
  }

  /**
   * Círculos indicadores 3D con colores distintos que coinciden con los botones:
   * Izquierda = Azul Cian (#38bdf8), Derecha = Naranja (#fb923c)
   */
  showEndMarkers(markers) {
    while (this.markersGroup.children.length > 0) {
      this.markersGroup.remove(this.markersGroup.children[0]);
    }
    if (!markers || markers.length === 0) return;

    const outerRingGeo = new THREE.RingGeometry(0.42, 0.68, 32);
    const innerDiscGeo = new THREE.CircleGeometry(0.32, 28);

    for (const item of markers) {
      if (!item?.pos) continue;
      const color = item.color || "#ffd970";
      const group = new THREE.Group();

      const outerMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      });
      const outer = new THREE.Mesh(outerRingGeo, outerMat);
      outer.rotation.x = -Math.PI / 2;

      const innerMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35,
      });
      const inner = new THREE.Mesh(innerDiscGeo, innerMat);
      inner.rotation.x = -Math.PI / 2;

      group.add(outer, inner);
      group.position.set(item.pos.x, TABLE_Y + 0.05, item.pos.z);
      this.markersGroup.add(group);
    }
  }

  setCameraPreset(mode) {
    this.currentCameraMode = mode;
    const aspect = Math.max(0.42, this.container.clientWidth / Math.max(1, this.container.clientHeight));
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));

    if (mode === "top") {
      // Abarcar toda la mesa (19.6 x 15.2) con margen cómodo para el HUD superior e inferior
      const distForHeight = 11.2 / tanHalfFov; // ~27.7 en desktop
      const distForWidth = 11.4 / (tanHalfFov * aspect);
      const topY = Math.max(26.5, distForHeight, distForWidth);
      this.camera.position.set(0, topY, 0.25);
      this.controls.target.set(0, 0, 0.2);
    } else {
      // Vista 3/4 jugador: se aleja suavemente en pantallas angostas / celulares verticales
      const narrowBoost = aspect < 1.05 ? Math.min(2.1, 1.08 / aspect) : 1.0;
      this.camera.position.set(0, 13.0 * narrowBoost, 14.5 * narrowBoost);
      this.controls.target.set(0, 0, 0.6);
    }
    this.controls.update();
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.setCameraPreset(this.currentCameraMode || "player");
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
      anim.mesh.scale.setScalar(1.08 - 0.08 * ease);
      if (k >= 1) this.animations.splice(i, 1);
    }

    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.1;
    for (const child of this.markersGroup.children) {
      child.scale.setScalar(pulse);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
