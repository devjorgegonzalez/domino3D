import { DominoScene3D, getRelativeEdge } from "/scene3d.js";

// ============================================================================
// Sonido sintético de fichas sobre madera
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

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(140 * pitch, now + 0.055);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    thudGain.gain.setValueAtTime(0.25, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thud.connect(thudGain).connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.1);
  }
  playKnock() {
    this.playClack(0.7);
    setTimeout(() => this.playClack(0.68), 115);
  }
}

// ============================================================================
// Inicialización de Escena 3D y Socket.IO
// ============================================================================
const sfx = new SoundFX();
const scene3D = new DominoScene3D(document.getElementById("canvas-container"));
const socket = io();

let currentRoom = null;
let selectedTileId = null;
let handHidden = false;
let lastEndPositions = { leftPos: null, rightPos: null };
let lastRenderedTileId = null;
let lanBaseUrl = window.location.origin;
const activeBubbles = new Map(); // seat -> { text, timer }

const LEFT_MARKER_COLOR = "#38bdf8"; // Azul cian = Izquierda
const RIGHT_MARKER_COLOR = "#fb923c"; // Naranja = Derecha

// DOM refs
const viewLobby = document.getElementById("view-lobby");
const viewWaiting = document.getElementById("view-waiting");
const viewGame = document.getElementById("view-game");

const inputName = document.getElementById("input-name");
const selectPlayers = document.getElementById("select-players");
const selectTarget = document.getElementById("select-target");
const inputCode = document.getElementById("input-code");
const lobbyError = document.getElementById("lobby-error");
const roomsListEl = document.getElementById("rooms-list");
const lanUrlEl = document.getElementById("lan-url");

const waitingCodeEl = document.getElementById("waiting-code");
const waitingSubtitleEl = document.getElementById("waiting-subtitle");
const waitingSeatsEl = document.getElementById("waiting-seats");
const waitingErrorEl = document.getElementById("waiting-error");
const waitingHintEl = document.getElementById("waiting-hint");
const wrapFillBots = document.getElementById("wrap-fill-bots");
const chkFillBots = document.getElementById("chk-fill-bots");
const btnStartMatch = document.getElementById("btn-start-match");

const scoreBoardEl = document.getElementById("score-board");
const hudRoomCodeEl = document.getElementById("hud-room-code");
const turnLabelEl = document.getElementById("turn-label");
const turnDotEl = document.getElementById("turn-dot");
const statusBannerEl = document.getElementById("status-banner");
const handTrayEl = document.getElementById("hand-tray");
const moveLogEl = document.getElementById("move-log");
const sidePromptEl = document.getElementById("side-prompt");
const btnDraw = document.getElementById("btn-draw");
const btnPass = document.getElementById("btn-pass");
const btnToggleHand = document.getElementById("btn-toggle-hand");
const spectatorBannerEl = document.getElementById("spectator-banner");
const modalRound = document.getElementById("modal-round");
const modalQr = document.getElementById("modal-qr");
const qrImageEl = document.getElementById("qr-image");
const qrRoomCodeEl = document.getElementById("qr-room-code");
const qrLinkTextEl = document.getElementById("qr-link-text");
const toastEl = document.getElementById("toast");

const badgeEls = {
  north: document.getElementById("badge-north"),
  east: document.getElementById("badge-east"),
  west: document.getElementById("badge-west"),
  south: document.getElementById("badge-south"),
};

// Restaurar nombre guardado y leer código de URL si viene por invitación / QR
inputName.value = localStorage.getItem("domino_player_name") || "";
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("room")) {
  const invitedCode = urlParams.get("room").trim().toUpperCase();
  inputCode.value = invitedCode;
  lobbyError.style.color = "#ffd970";
  lobbyError.textContent = `Invitación detectada para la Mesa ${invitedCode}: escribe tu nombre y toca "Entrar".`;
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2600);
}

function getPlayerName() {
  const val = inputName.value.trim() || `Jugador ${Math.floor(Math.random() * 90 + 10)}`;
  localStorage.setItem("domino_player_name", val);
  return val;
}

function saveSession(code, playerToken) {
  sessionStorage.setItem("domino_session", JSON.stringify({ code, playerToken }));
}

function clearSession() {
  sessionStorage.removeItem("domino_session");
}

function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem("domino_session") || "null");
  } catch {
    return null;
  }
}

// Cargar IP de Red Local del servidor
fetch("/api/network-info")
  .then((r) => r.json())
  .then((info) => {
    const ip = info.hostHint || info.lanIps?.[0];
    if (ip) {
      lanBaseUrl = `http://${ip}:${info.port}`;
    }
    lanUrlEl.textContent = lanBaseUrl;
  })
  .catch(() => {
    lanUrlEl.textContent = window.location.origin;
  });

function copyText(text, label) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label));
  } else {
    showToast(text);
  }
}

// ============================================================================
// Render de pantallas
// ============================================================================
function showView(name) {
  viewLobby.classList.toggle("hidden", name !== "lobby");
  viewWaiting.classList.toggle("hidden", name !== "waiting");
  viewGame.classList.toggle("hidden", name !== "game");
}

function renderLobbyRooms(list) {
  if (!list || list.length === 0) {
    roomsListEl.innerHTML = `<small style="color: var(--muted)">No hay mesas abiertas aún. ¡Crea la primera!</small>`;
    return;
  }

  roomsListEl.innerHTML = "";
  for (const r of list) {
    const item = document.createElement("div");
    item.className = "room-item";
    const statusTxt = r.status === "playing" ? "En juego" : "Esperando";
    const modeTxt = r.maxPlayers === 4 ? "4P Parejas" : `${r.maxPlayers} Jugadores`;
    const specTxt = r.spectatorCount > 0 ? ` · ${r.spectatorCount} 👁` : "";
    item.innerHTML = `
      <div class="room-meta">
        <strong>Mesa ${r.code} · ${r.hostName}</strong>
        <small>${modeTxt} · ${r.targetScore} pts · ${r.occupiedCount}/${r.maxPlayers} (${statusTxt})${specTxt}</small>
      </div>
    `;

    const actions = document.createElement("div");
    actions.className = "room-actions";

    if (r.status === "lobby" && r.occupiedCount < r.maxPlayers) {
      const btnJoin = document.createElement("button");
      btnJoin.className = "btn btn-gold";
      btnJoin.textContent = "Entrar";
      btnJoin.addEventListener("click", () => joinByCode(r.code));
      actions.appendChild(btnJoin);
    }

    const btnSpec = document.createElement("button");
    btnSpec.className = "btn btn-spectate";
    btnSpec.textContent = "👁 Ver";
    btnSpec.title = "Entrar como espectador";
    btnSpec.addEventListener("click", () => spectateByCode(r.code));
    actions.appendChild(btnSpec);

    item.appendChild(actions);
    roomsListEl.appendChild(item);
  }
}

function renderWaitingRoom(room) {
  showView("waiting");
  waitingCodeEl.textContent = room.code;
  const modeLabel =
    room.maxPlayers === 4
      ? "4 Jugadores (Parejas A vs B)"
      : room.maxPlayers === 3
      ? "3 Jugadores (Con pote)"
      : "2 Jugadores (1 vs 1)";
  waitingSubtitleEl.textContent = `${modeLabel} · Meta ${room.targetScore} puntos`;

  waitingSeatsEl.innerHTML = "";
  room.seats.forEach((seatObj, idx) => {
    const card = document.createElement("div");
    card.className = "seat-card";
    if (!seatObj) card.classList.add("empty");
    if (idx === room.mySeat) card.classList.add("mine");

    const teamBadge =
      room.maxPlayers === 4
        ? `<span class="team-pill ${idx % 2 === 0 ? "team-a" : "team-b"}">${
            idx % 2 === 0 ? "Pareja A" : "Pareja B"
          }</span>`
        : `<span class="team-pill team-a">Puesto ${idx + 1}</span>`;

    if (seatObj) {
      card.innerHTML = `
        <div>
          ${teamBadge}
          <div><strong>${seatObj.name}${idx === room.mySeat ? " (Tú)" : ""}</strong></div>
          <small style="color: var(--muted)">${seatObj.isHost ? "Anfitrión" : "Conectado"}</small>
        </div>
        <span style="color: var(--green-ok); font-size: 0.8rem">● Listo</span>
      `;
    } else {
      card.innerHTML = `
        <div>
          ${teamBadge}
          <div style="color: var(--muted)">Puesto disponible</div>
          <small style="color: var(--muted)">${room.isSpectator ? "Modo espectador" : "Clic para sentarte aquí"}</small>
        </div>
        <span style="color: var(--gold); font-size: 0.82rem">${room.isSpectator ? "Libre" : "+ Mover"}</span>
      `;
      if (!room.isSpectator) {
        card.addEventListener("click", () => {
          socket.emit("room:change-seat", idx, (res) => {
            if (!res?.ok && res?.reason) waitingErrorEl.textContent = res.reason;
            else waitingErrorEl.textContent = "";
          });
        });
      }
    }
    waitingSeatsEl.appendChild(card);
  });

  btnStartMatch.classList.toggle("hidden", !room.isHost);
  wrapFillBots.classList.toggle("hidden", !room.isHost);
  waitingHintEl.textContent = room.isHost
    ? ""
    : room.isSpectator
    ? `👁 Observando como espectador · Esperando a que ${room.hostName} inicie...`
    : `Esperando a que ${room.hostName} reparta las fichas...`;
}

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

function renderSeatBadges(game) {
  for (const el of Object.values(badgeEls)) {
    el.classList.add("hidden");
    el.classList.remove("active-turn");
  }

  const isSpectator = game.viewerSeat < 0;
  for (const p of game.players) {
    const edge = getRelativeEdge(p.seat, game.viewerSeat, game.playerCount);
    if (edge === "south" && !isSpectator) continue;
    const el = badgeEls[edge];
    if (!el) continue;

    el.classList.remove("hidden");
    if (!game.roundOver && game.currentTurn === p.seat) {
      el.classList.add("active-turn");
    }

    const seatMeta = currentRoom?.seats?.[p.seat];
    const offlineTag = seatMeta && !seatMeta.isBot && !seatMeta.connected ? " (Reconectando...)" : "";
    let teamTag = "";
    if (game.isTeamMode) {
      if (isSpectator) {
        teamTag = p.team === 0 ? " · Pareja A" : " · Pareja B";
      } else {
        teamTag = p.team === game.players[game.viewerSeat].team ? " · Compañero" : " · Rival";
      }
    }
    const bubble = activeBubbles.get(p.seat);
    const colorDot = p.color
      ? `<span class="player-color-dot" style="background:${p.color};box-shadow:0 0 8px ${p.color}"></span>`
      : "";

    el.style.borderLeft = p.color ? `3px solid ${p.color}` : "";
    el.innerHTML = `
      <strong>${colorDot}${p.name}${offlineTag}</strong>
      <small>${p.tilesCount} fichas${teamTag}</small>
      ${bubble ? `<div class="chat-bubble">${bubble.text}</div>` : ""}
    `;
  }
}

function renderGame(room) {
  showView("game");
  const game = room.game;
  const isSpectator = Boolean(room.isSpectator || game.viewerSeat < 0);
  const specTag = room.spectatorCount > 0 ? ` · ${room.spectatorCount} 👁` : "";
  hudRoomCodeEl.textContent = `${room.code}${specTag}`;

  // 1. Escena 3D
  const animateId =
    game.lastPlayedTileId !== null && game.lastPlayedTileId !== lastRenderedTileId
      ? game.lastPlayedTileId
      : null;
  lastRenderedTileId = game.lastPlayedTileId;

  lastEndPositions = scene3D.renderBoard(game.board, animateId);
  scene3D.renderOpponentHands(game.players, game.viewerSeat);
  renderSeatBadges(game);

  // 2. Marcador
  scoreBoardEl.innerHTML = "";
  if (game.isTeamMode) {
    const myTeam = isSpectator ? 0 : game.players[game.viewerSeat].team;
    const oppTeam = myTeam === 0 ? 1 : 0;
    const labelA = isSpectator ? "Pareja A" : "Nosotros";
    const labelB = isSpectator ? "Pareja B" : "Ellos";
    scoreBoardEl.innerHTML = `
      <div class="score-pill">
        <span class="score-label">${labelA}</span>
        <span class="score-val">${game.scores[myTeam]} <span>/ ${game.targetScore}</span></span>
      </div>
      <div class="score-pill">
        <span class="score-label">${labelB}</span>
        <span class="score-val">${game.scores[oppTeam]} <span>/ ${game.targetScore}</span></span>
      </div>
    `;
  } else {
    game.players.forEach((p, idx) => {
      const pill = document.createElement("div");
      pill.className = "score-pill";
      pill.innerHTML = `
        <span class="score-label">${!isSpectator && p.seat === game.viewerSeat ? "Tú" : p.name}</span>
        <span class="score-val">${game.scores[idx]} <span>/ ${game.targetScore}</span></span>
      `;
      scoreBoardEl.appendChild(pill);
    });
  }

  // 3. Indicador de turno
  const activePlayer = game.players[game.currentTurn];
  const myPlayer = !isSpectator ? game.players[game.viewerSeat] : null;
  const isMyTurn = !isSpectator && !game.roundOver && !game.matchOver && game.currentTurn === game.viewerSeat;
  turnLabelEl.textContent = game.roundOver
    ? "Mano finalizada"
    : isMyTurn
    ? `¡Tu turno! (Mano #${game.roundNumber})`
    : `Turno: ${activePlayer.name} (Mano #${game.roundNumber})`;
  turnDotEl.style.background = activePlayer?.color || (isMyTurn ? "#4ade80" : "#f59e0b");
  turnDotEl.style.boxShadow = `0 0 10px ${activePlayer?.color || "#4ade80"}`;
  handTrayEl.style.borderColor = myPlayer?.color ? `${myPlayer.color}88` : "";

  // 4. Banner de extremos / pote
  if (game.board.length === 0) {
    statusBannerEl.textContent =
      game.requiredOpeningTileId !== null
        ? `Salida obligatoria (Mano #1): ${activePlayer.name} abre con la cochina (6|6)`
        : `Mesa libre: ${activePlayer.name} sale con cualquier ficha`;
  } else {
    const poteTxt = game.boneyardCount > 0 ? ` · Pote: ${game.boneyardCount} fichas` : "";
    statusBannerEl.textContent = `Extremos abiertos: [ ${game.leftEnd} ] ━━ [ ${game.rightEnd} ]${poteTxt}`;
  }

  // 5. Registro de jugadas con color asignado a cada jugador
  moveLogEl.innerHTML = "";
  for (const item of game.moveLog) {
    const entry = typeof item === "string" ? { text: item, color: null } : item;
    const row = document.createElement("div");
    row.className = "log-entry";
    if (entry.color) {
      row.style.color = entry.color;
      const dot = document.createElement("span");
      dot.className = "player-color-dot";
      dot.style.background = entry.color;
      row.appendChild(dot);
    }
    const span = document.createElement("span");
    span.textContent = entry.text;
    row.appendChild(span);
    moveLogEl.appendChild(row);
  }
  moveLogEl.scrollTop = moveLogEl.scrollHeight;

  // 6. Mano local o Modo Espectador
  spectatorBannerEl.classList.toggle("hidden", !isSpectator);
  handTrayEl.classList.toggle("hidden", isSpectator);
  btnToggleHand.classList.toggle("hidden", isSpectator);

  if (!isSpectator) {
    btnToggleHand.textContent = handHidden
      ? `👁 Mostrar Fichas (${game.myHand.length})`
      : "🙈 Ocultar Fichas";

    const playableIds = new Set(game.playableMoves.map((m) => m.tileId));
    handTrayEl.innerHTML = "";
    for (const tile of game.myHand) {
      const btn = document.createElement("button");
      btn.className = "tile-btn";

      if (handHidden) {
        btn.classList.add("face-down");
        btn.title = "Fichas ocultas — pulsa Mostrar Fichas para jugar";
        btn.innerHTML = `<div class="tile-back-ornament">✦</div>`;
        btn.addEventListener("click", () => {
          handHidden = false;
          renderGame(currentRoom);
        });
      } else {
        const canPlay = isMyTurn && playableIds.has(tile.id);
        if (canPlay) btn.classList.add("playable");
        else if (isMyTurn) btn.classList.add("disabled");
        if (selectedTileId === tile.id) btn.classList.add("selected");

        btn.appendChild(renderHalfDOM(tile.a));
        const div = document.createElement("div");
        div.className = "tile-divider";
        btn.appendChild(div);
        btn.appendChild(renderHalfDOM(tile.b));

        btn.disabled = !canPlay;
        btn.addEventListener("click", () => onSelectTile(tile.id));
      }
      handTrayEl.appendChild(btn);
    }
  }

  // 7. Botones Pote / Paso
  btnDraw.classList.toggle("hidden", isSpectator || !game.canDraw);
  btnDraw.textContent = `Agarrar del Pote (${game.boneyardCount})`;
  btnPass.classList.toggle("hidden", isSpectator || !game.canPass);

  // Limpiar selección si ya no es mi turno o si se ocultaron las fichas
  if (!isMyTurn || handHidden) {
    selectedTileId = null;
    delete sidePromptEl.dataset.tileId;
    sidePromptEl.classList.remove("visible");
    scene3D.showEndMarkers(null);
  }

  // 8. Modal fin de mano
  if (game.roundOver && game.lastRoundSummary) {
    const s = game.lastRoundSummary;
    document.getElementById("round-title").textContent = s.matchOver
      ? `🏆 ¡Partida Ganada por ${s.winnerLabel}!${s.zapatero ? " (¡ZAPATERO!)" : ""}`
      : s.title;
    document.getElementById("round-subtitle").textContent =
      s.pointsAwarded > 0
        ? `${s.winnerLabel} suma +${s.pointsAwarded} puntos.`
        : "Empate sin puntos. La salida pasa al siguiente jugador.";

    document.getElementById("round-breakdown").innerHTML = s.handBreakdown
      .map((h) => {
        const tilesStr = h.tiles.length
          ? h.tiles.map((t) => `[${t.a}|${t.b}]`).join(" ")
          : "Pegó (0 fichas)";
        const dot = h.color
          ? `<span class="player-color-dot" style="background:${h.color}"></span>`
          : "";
        return `
          <tr>
            <td><strong style="color:${h.color || "inherit"}">${dot}${h.name}</strong></td>
            <td>${tilesStr}</td>
            <td><strong>${h.points} pts</strong></td>
          </tr>
        `;
      })
      .join("");

    const nextBtn = document.getElementById("btn-next-round");
    nextBtn.textContent = isSpectator
      ? "Cerrar Resumen"
      : s.matchOver
      ? "Jugar Otra Partida"
      : "Siguiente Mano";
    if (!modalRound.open) modalRound.showModal();
  } else if (modalRound.open) {
    modalRound.close();
  }
}

function onSelectTile(tileId) {
  const game = currentRoom?.game;
  if (!game) return;
  const moves = game.playableMoves.filter((m) => m.tileId === tileId);
  if (moves.length === 0) return;

  // Si solo entra por un lado, O si solo hay 1 ficha en mesa con extremos iguales (ej. doble 4 o doble 6),
  // colocar directamente sin pedir confirmación innecesaria
  if (moves.length === 1 || (game.board.length === 1 && game.leftEnd === game.rightEnd)) {
    sendPlay(tileId, moves[0].side);
    return;
  }

  selectedTileId = tileId;
  sidePromptEl.dataset.tileId = String(tileId);
  document.getElementById("btn-play-left").textContent = `● Izquierda [${game.leftEnd}]`;
  document.getElementById("btn-play-right").textContent = `● Derecha [${game.rightEnd}]`;
  sidePromptEl.classList.add("visible");
  scene3D.showEndMarkers([
    { pos: lastEndPositions.leftPos, color: LEFT_MARKER_COLOR },
    { pos: lastEndPositions.rightPos, color: RIGHT_MARKER_COLOR },
  ]);
  renderGame(currentRoom);
}

function getAuthPayload() {
  const saved = loadSession();
  return {
    code: currentRoom?.code || saved?.code || null,
    playerToken: saved?.playerToken || null,
  };
}

function sendPlay(tileId, side) {
  const idToPlay = Number(tileId);
  if (Number.isNaN(idToPlay)) return;

  selectedTileId = null;
  delete sidePromptEl.dataset.tileId;
  sidePromptEl.classList.remove("visible");
  scene3D.showEndMarkers(null);

  socket.emit("game:play", { ...getAuthPayload(), tileId: idToPlay, side }, (res) => {
    if (!res?.ok) {
      if (res?.reason) showToast(res.reason);
      socket.emit("room:sync", getAuthPayload());
    }
  });
}

function joinByCode(code, token = null) {
  lobbyError.style.color = "";
  lobbyError.textContent = "";
  socket.emit(
    "room:join",
    { code, playerName: getPlayerName(), playerToken: token },
    (res) => {
      if (!res?.ok) {
        if (token) clearSession();
        lobbyError.textContent = res?.reason || "No se pudo entrar a la mesa.";
        return;
      }
      saveSession(res.code, res.playerToken);
      if (res.reconnected) showToast(`Reconectado a la mesa ${res.code}`);
    }
  );
}

// ============================================================================
// Eventos de Socket.IO
// ============================================================================
socket.on("connect", () => {
  // Intentar reconexión automática si el jugador recargó la página
  const saved = loadSession();
  if (saved?.code && saved?.playerToken) {
    joinByCode(saved.code, saved.playerToken);
  }
});

socket.on("lobby:rooms", (list) => {
  renderLobbyRooms(list);
});

socket.on("room:state", (room) => {
  currentRoom = room;
  if (room.status === "lobby") {
    scene3D.clearTable();
    renderWaitingRoom(room);
  } else {
    renderGame(room);
  }
});

socket.on("game:sfx", ({ type }) => {
  if (type === "clack") sfx.playClack(0.95 + Math.random() * 0.14);
  else if (type === "draw") sfx.playClack(1.25);
  else if (type === "knock") sfx.playKnock();
});

socket.on("room:chat", ({ seat, name, text }) => {
  if (activeBubbles.has(seat)) clearTimeout(activeBubbles.get(seat).timer);
  const timer = setTimeout(() => {
    activeBubbles.delete(seat);
    if (currentRoom?.game) renderSeatBadges(currentRoom.game);
  }, 3200);
  activeBubbles.set(seat, { text, timer });

  if (currentRoom?.game) {
    renderSeatBadges(currentRoom.game);
    if (seat === currentRoom.mySeat) {
      showToast(`Tú: ${text}`);
    }
  } else {
    showToast(`${name}: ${text}`);
  }
});

// ============================================================================
// Eventos de UI
// ============================================================================
document.getElementById("btn-copy-lan").addEventListener("click", () => {
  copyText(lanBaseUrl, "Enlace de red local copiado");
});

document.getElementById("btn-create-room").addEventListener("click", () => {
  lobbyError.textContent = "";
  socket.emit(
    "room:create",
    {
      playerName: getPlayerName(),
      maxPlayers: Number(selectPlayers.value),
      targetScore: Number(selectTarget.value),
    },
    (res) => {
      if (!res?.ok) {
        lobbyError.textContent = res?.reason || "No se pudo crear la mesa.";
        return;
      }
      saveSession(res.code, res.playerToken);
    }
  );
});

function spectateByCode(code) {
  lobbyError.textContent = "";
  clearSession();
  socket.emit("room:spectate", { code, playerName: getPlayerName() }, (res) => {
    if (!res?.ok) {
      lobbyError.textContent = res?.reason || "No se pudo entrar como espectador.";
      return;
    }
    showToast(`Observando mesa ${res.code} en vivo`);
  });
}

document.getElementById("btn-join-code").addEventListener("click", () => {
  const code = inputCode.value.trim().toUpperCase();
  if (!code) {
    lobbyError.textContent = "Escribe un código de mesa.";
    return;
  }
  joinByCode(code);
});

document.getElementById("btn-spectate-code").addEventListener("click", () => {
  const code = inputCode.value.trim().toUpperCase();
  if (!code) {
    lobbyError.textContent = "Escribe el código de la mesa que quieres ver.";
    return;
  }
  spectateByCode(code);
});

document.getElementById("btn-refresh-rooms").addEventListener("click", () => {
  socket.emit("lobby:refresh");
});

function getInviteUrl() {
  if (!currentRoom) return lanBaseUrl;
  return `${lanBaseUrl}/?room=${currentRoom.code}`;
}

document.getElementById("btn-copy-invite").addEventListener("click", () => {
  if (!currentRoom) return;
  copyText(getInviteUrl(), `Enlace de invitación copiado (${currentRoom.code})`);
});

document.getElementById("btn-show-qr").addEventListener("click", () => {
  if (!currentRoom) return;
  const inviteUrl = getInviteUrl();
  qrRoomCodeEl.textContent = currentRoom.code;
  qrLinkTextEl.textContent = inviteUrl;
  qrImageEl.src = `/api/qr?text=${encodeURIComponent(inviteUrl)}`;
  modalQr.showModal();
});

document.getElementById("btn-qr-copy").addEventListener("click", () => {
  if (!currentRoom) return;
  copyText(getInviteUrl(), `Enlace de invitación copiado (${currentRoom.code})`);
});

document.getElementById("btn-close-qr").addEventListener("click", () => {
  modalQr.close();
});

btnStartMatch.addEventListener("click", () => {
  waitingErrorEl.textContent = "";
  socket.emit("room:start", { fillWithBots: chkFillBots.checked }, (res) => {
    if (!res?.ok) waitingErrorEl.textContent = res?.reason || "No se pudo iniciar.";
  });
});

function leaveRoom() {
  clearSession();
  handHidden = false;
  socket.emit("room:leave", () => {
    currentRoom = null;
    lastRenderedTileId = null;
    if (modalRound.open) modalRound.close();
    if (modalQr.open) modalQr.close();
    scene3D.clearTable();
    showView("lobby");
    socket.emit("lobby:refresh");
  });
}

document.getElementById("btn-leave-waiting").addEventListener("click", leaveRoom);
document.getElementById("btn-leave-game").addEventListener("click", leaveRoom);

document.getElementById("btn-play-left").addEventListener("click", (e) => {
  e.stopPropagation();
  const id = selectedTileId ?? (sidePromptEl.dataset.tileId != null ? Number(sidePromptEl.dataset.tileId) : null);
  if (id !== null) sendPlay(id, "left");
});
document.getElementById("btn-play-right").addEventListener("click", (e) => {
  e.stopPropagation();
  const id = selectedTileId ?? (sidePromptEl.dataset.tileId != null ? Number(sidePromptEl.dataset.tileId) : null);
  if (id !== null) sendPlay(id, "right");
});
document.getElementById("btn-cancel-side").addEventListener("click", (e) => {
  e.stopPropagation();
  selectedTileId = null;
  delete sidePromptEl.dataset.tileId;
  sidePromptEl.classList.remove("visible");
  scene3D.showEndMarkers(null);
  if (currentRoom?.game) renderGame(currentRoom);
});

btnDraw.addEventListener("click", () => {
  socket.emit("game:draw", getAuthPayload(), (res) => {
    if (!res?.ok && res?.reason) showToast(res.reason);
  });
});

btnPass.addEventListener("click", () => {
  socket.emit("game:pass", getAuthPayload(), (res) => {
    if (!res?.ok && res?.reason) showToast(res.reason);
  });
});

btnToggleHand.addEventListener("click", () => {
  handHidden = !handHidden;
  if (currentRoom?.game) renderGame(currentRoom);
});

document.getElementById("btn-next-round").addEventListener("click", () => {
  if (currentRoom?.isSpectator) {
    modalRound.close();
    return;
  }
  socket.emit("game:next-round", getAuthPayload(), (res) => {
    if (!res?.ok && res?.reason) showToast(res.reason);
  });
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

document.querySelectorAll(".chat-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    socket.emit("room:chat", btn.dataset.msg);
  });
});
