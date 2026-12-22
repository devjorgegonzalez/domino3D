/**
 * Motor de Reglas Básicas de Dominó Venezolano (2 a 4 jugadores)
 * Diseñado como módulo ES puro para reutilizarse tanto en el prototipo local
 * como en el servidor autoritativo Node.js + Socket.IO en Docker (Fase 2).
 */

export function createFullDeck() {
  const tiles = [];
  let id = 0;
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: id++, a, b, isDouble: a === b, pips: a + b });
    }
  }
  return tiles;
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class VenezuelanDominoGame {
  constructor({ playerCount = 4, targetScore = 100 } = {}) {
    this.playerCount = Math.min(4, Math.max(2, playerCount));
    this.targetScore = targetScore;
    this.isTeamMode = this.playerCount === 4;
    this.roundNumber = 0;

    // En 4 jugadores: Equipos [0, 2] ("Nosotros") vs [1, 3] ("Ellos")
    this.scores = this.isTeamMode ? [0, 0] : Array(this.playerCount).fill(0);
    this.players = this._buildPlayers();

    this.hands = [];
    this.boneyard = [];
    this.board = []; // Array ordenado de izquierda a derecha: { tile, leftVal, rightVal, playedBy }
    this.leftEnd = null;
    this.rightEnd = null;
    this.currentTurn = 0;
    this.starterIndex = 0;
    this.requiredOpeningTileId = null;
    this.consecutivePasses = 0;
    this.lastHandWinner = null; // playerIndex o null si hubo empate
    this.roundOver = false;
    this.matchOver = false;
    this.lastRoundSummary = null;
    this.moveLog = [];

    this.startNewRound();
  }

  _buildPlayers() {
    if (this.playerCount === 2) {
      return [
        { id: 0, name: "Tú", seat: "south", isHuman: true, team: 0 },
        { id: 1, name: "Rival (Bot)", seat: "north", isHuman: false, team: 1 },
      ];
    }
    if (this.playerCount === 3) {
      return [
        { id: 0, name: "Tú", seat: "south", isHuman: true, team: 0 },
        { id: 1, name: "Carlos (Bot)", seat: "east", isHuman: false, team: 1 },
        { id: 2, name: "Sofía (Bot)", seat: "west", isHuman: false, team: 2 },
      ];
    }
    // 4 jugadores — Sentido antihorario venezolano: Sur(0) -> Este(1) -> Norte(2) -> Oeste(3)
    return [
      { id: 0, name: "Tú", seat: "south", isHuman: true, team: 0 },
      { id: 1, name: "Rival Der.", seat: "east", isHuman: false, team: 1 },
      { id: 2, name: "Compañero", seat: "north", isHuman: false, team: 0 },
      { id: 3, name: "Rival Izq.", seat: "west", isHuman: false, team: 1 },
    ];
  }

  startNewRound() {
    this.roundNumber += 1;
    const deck = shuffle(createFullDeck());
    this.hands = [];
    for (let i = 0; i < this.playerCount; i++) {
      this.hands.push(deck.splice(0, 7));
    }
    this.boneyard = deck; // 0 en 4P, 7 en 3P, 14 en 2P
    this.board = [];
    this.leftEnd = null;
    this.rightEnd = null;
    this.consecutivePasses = 0;
    this.roundOver = false;
    this.lastRoundSummary = null;
    this.requiredOpeningTileId = null;

    // Determinar salidor
    if (this.roundNumber === 1) {
      const opening = this._findHighestOpeningTile();
      this.starterIndex = opening.playerIndex;
      this.requiredOpeningTileId = opening.tile.id;
    } else {
      // Siguiente jugador al que comenzó la mano anterior (rotación antihoraria)
      this.starterIndex = (this.starterIndex + 1) % this.playerCount;
    }

    this.currentTurn = this.starterIndex;
    this.moveLog = [
      `Mano #${this.roundNumber}: Sale ${this.players[this.starterIndex].name}` +
        (this.requiredOpeningTileId !== null ? " con la ficha más alta (6|6 si está en juego)." : "."),
    ];
  }

  _findHighestOpeningTile() {
    // Regla venezolana: en la primera mano sale la cochina (6|6).
    // Si en modo 2-3 jugadores nadie tiene 6|6, sale el doble más alto, o la ficha más alta.
    let best = null;
    for (let p = 0; p < this.playerCount; p++) {
      for (const tile of this.hands[p]) {
        const rank = (tile.isDouble ? 1000 : 0) + tile.b * 10 + tile.a;
        if (!best || rank > best.rank) {
          best = { playerIndex: p, tile, rank };
        }
      }
    }
    return best;
  }

  getPlayableMoves(playerIndex = this.currentTurn) {
    if (this.roundOver || this.matchOver) return [];
    const hand = this.hands[playerIndex];

    // Primera ficha de la mano
    if (this.board.length === 0) {
      if (this.requiredOpeningTileId !== null) {
        const req = hand.find((t) => t.id === this.requiredOpeningTileId);
        if (req) return [{ tile: req, side: "center" }];
      }
      return hand.map((tile) => ({ tile, side: "center" }));
    }

    const moves = [];
    for (const tile of hand) {
      const matchesLeft = tile.a === this.leftEnd || tile.b === this.leftEnd;
      const matchesRight = tile.a === this.rightEnd || tile.b === this.rightEnd;

      if (matchesLeft) {
        moves.push({ tile, side: "left" });
      }
      if (matchesRight) {
        moves.push({ tile, side: "right" });
      }
    }
    return moves;
  }

  canDrawFromBoneyard(playerIndex = this.currentTurn) {
    if (this.roundOver || this.matchOver) return false;
    if (this.boneyard.length === 0) return false;
    return this.getPlayableMoves(playerIndex).length === 0;
  }

  drawFromBoneyard(playerIndex = this.currentTurn) {
    if (playerIndex !== this.currentTurn || !this.canDrawFromBoneyard(playerIndex)) {
      return null;
    }
    const tile = this.boneyard.pop();
    this.hands[playerIndex].push(tile);
    this.moveLog.push(`${this.players[playerIndex].name} agarró del pote (quedan ${this.boneyard.length}).`);
    return tile;
  }

  playTile(playerIndex, tileId, side) {
    if (this.roundOver || this.matchOver || playerIndex !== this.currentTurn) {
      return { ok: false, reason: "No es tu turno." };
    }

    const hand = this.hands[playerIndex];
    const idx = hand.findIndex((t) => t.id === tileId);
    if (idx === -1) return { ok: false, reason: "Ficha no encontrada." };

    const tile = hand[idx];

    if (this.board.length === 0) {
      if (this.requiredOpeningTileId !== null && tile.id !== this.requiredOpeningTileId) {
        return { ok: false, reason: "Debes salir con la cochina / ficha de salida obligatoria." };
      }
      hand.splice(idx, 1);
      const entry = {
        tile,
        leftVal: tile.a,
        rightVal: tile.b,
        playedBy: playerIndex,
        side: "center",
      };
      this.board.push(entry);
      this.leftEnd = entry.leftVal;
      this.rightEnd = entry.rightVal;
      this.consecutivePasses = 0;
      this.requiredOpeningTileId = null;
      this.moveLog.push(`${this.players[playerIndex].name} salió con [${tile.a}|${tile.b}].`);
      this._afterMove(playerIndex);
      return { ok: true, entry };
    }

    if (side === "left") {
      if (tile.a !== this.leftEnd && tile.b !== this.leftEnd) {
        return { ok: false, reason: "No coincide con el extremo izquierdo." };
      }
      hand.splice(idx, 1);
      // El lado que conecta con leftEnd va a la derecha de esta nueva ficha
      const leftVal = tile.b === this.leftEnd ? tile.a : tile.b;
      const rightVal = this.leftEnd;
      const entry = { tile, leftVal, rightVal, playedBy: playerIndex, side: "left" };
      this.board.unshift(entry);
      this.leftEnd = leftVal;
      this.consecutivePasses = 0;
      this.moveLog.push(`${this.players[playerIndex].name} jugó [${tile.a}|${tile.b}] a la izquierda.`);
      this._afterMove(playerIndex);
      return { ok: true, entry };
    }

    if (side === "right") {
      if (tile.a !== this.rightEnd && tile.b !== this.rightEnd) {
        return { ok: false, reason: "No coincide con el extremo derecho." };
      }
      hand.splice(idx, 1);
      // El lado que conecta con rightEnd va a la izquierda de esta nueva ficha
      const leftVal = this.rightEnd;
      const rightVal = tile.a === this.rightEnd ? tile.b : tile.a;
      const entry = { tile, leftVal, rightVal, playedBy: playerIndex, side: "right" };
      this.board.push(entry);
      this.rightEnd = rightVal;
      this.consecutivePasses = 0;
      this.moveLog.push(`${this.players[playerIndex].name} jugó [${tile.a}|${tile.b}] a la derecha.`);
      this._afterMove(playerIndex);
      return { ok: true, entry };
    }

    return { ok: false, reason: "Lado inválido." };
  }

  passTurn(playerIndex = this.currentTurn) {
    if (this.roundOver || this.matchOver || playerIndex !== this.currentTurn) {
      return { ok: false };
    }
    if (this.getPlayableMoves(playerIndex).length > 0) {
      return { ok: false, reason: "Tienes fichas jugables." };
    }
    if (this.boneyard.length > 0) {
      return { ok: false, reason: "Debes agarrar del pote primero." };
    }

    this.consecutivePasses += 1;
    this.moveLog.push(`${this.players[playerIndex].name} pasó (toca mesa).`);

    if (this.consecutivePasses >= this.playerCount) {
      this._resolveTranca();
      return { ok: true, tranca: true };
    }

    this.currentTurn = (this.currentTurn + 1) % this.playerCount;
    return { ok: true, tranca: false };
  }

  _afterMove(playerIndex) {
    if (this.hands[playerIndex].length === 0) {
      this._resolveDomino(playerIndex);
      return;
    }
    this.currentTurn = (this.currentTurn + 1) % this.playerCount;
  }

  _handPoints(playerIndex) {
    return this.hands[playerIndex].reduce((sum, t) => sum + t.pips, 0);
  }

  _resolveDomino(winnerPlayerIndex) {
    this.roundOver = true;
    this.lastHandWinner = winnerPlayerIndex;

    const handBreakdown = this.players.map((p, i) => ({
      name: p.name,
      team: p.team,
      points: this._handPoints(i),
      tiles: this.hands[i].length,
    }));

    let pointsAwarded = 0;
    let winnerLabel = "";

    if (this.isTeamMode) {
      const winnerTeam = this.players[winnerPlayerIndex].team;
      const loserTeam = winnerTeam === 0 ? 1 : 0;
      // Regla clásica venezolana: la pareja que pega suma las pintas de la pareja rival
      pointsAwarded = handBreakdown
        .filter((h) => h.team === loserTeam)
        .reduce((s, h) => s + h.points, 0);
      this.scores[winnerTeam] += pointsAwarded;
      winnerLabel = winnerTeam === 0 ? "Nosotros (Tú + Compañero)" : "Ellos (Rivales)";
      if (this.scores[winnerTeam] >= this.targetScore) {
        this.matchOver = true;
      }
    } else {
      pointsAwarded = handBreakdown
        .filter((_, idx) => idx !== winnerPlayerIndex)
        .reduce((s, h) => s + h.points, 0);
      this.scores[winnerPlayerIndex] += pointsAwarded;
      winnerLabel = this.players[winnerPlayerIndex].name;
      if (this.scores[winnerPlayerIndex] >= this.targetScore) {
        this.matchOver = true;
      }
    }

    this.lastRoundSummary = {
      type: "domino",
      title: `¡Dominó! Pegó ${this.players[winnerPlayerIndex].name}`,
      winnerLabel,
      pointsAwarded,
      handBreakdown,
      matchOver: this.matchOver,
    };
    this.moveLog.push(`¡DOMINÓ! ${winnerLabel} gana +${pointsAwarded} pts.`);
  }

  _resolveTranca() {
    this.roundOver = true;

    const handBreakdown = this.players.map((p, i) => ({
      name: p.name,
      team: p.team,
      points: this._handPoints(i),
      tiles: this.hands[i].length,
    }));

    if (this.isTeamMode) {
      const team0Pts = handBreakdown.filter((h) => h.team === 0).reduce((s, h) => s + h.points, 0);
      const team1Pts = handBreakdown.filter((h) => h.team === 1).reduce((s, h) => s + h.points, 0);

      if (team0Pts === team1Pts) {
        this.lastHandWinner = null;
        this.lastRoundSummary = {
          type: "tranca-tie",
          title: "¡Tranca Empatada!",
          winnerLabel: "Empate (sin puntos)",
          pointsAwarded: 0,
          handBreakdown,
          matchOver: false,
        };
        this.moveLog.push(`¡TRANCA EMPATADA! Ambos equipos quedaron con ${team0Pts} pts.`);
        return;
      }

      const winnerTeam = team0Pts < team1Pts ? 0 : 1;
      const pointsAwarded = winnerTeam === 0 ? team1Pts : team0Pts;
      this.scores[winnerTeam] += pointsAwarded;
      this.lastHandWinner = winnerTeam === 0 ? 0 : 1;
      const winnerLabel = winnerTeam === 0 ? "Nosotros (Tú + Compañero)" : "Ellos (Rivales)";
      if (this.scores[winnerTeam] >= this.targetScore) {
        this.matchOver = true;
      }

      this.lastRoundSummary = {
        type: "tranca",
        title: `¡Tranca! Gana ${winnerLabel}`,
        winnerLabel,
        pointsAwarded,
        handBreakdown,
        matchOver: this.matchOver,
      };
      this.moveLog.push(`¡TRANCA! ${winnerLabel} gana +${pointsAwarded} pts (${team0Pts} vs ${team1Pts}).`);
      return;
    }

    // Modo 2-3 jugadores
    const minPts = Math.min(...handBreakdown.map((h) => h.points));
    const winners = handBreakdown
      .map((h, idx) => ({ ...h, idx }))
      .filter((h) => h.points === minPts);

    if (winners.length > 1) {
      this.lastHandWinner = null;
      this.lastRoundSummary = {
        type: "tranca-tie",
        title: "¡Tranca Empatada!",
        winnerLabel: "Empate (sin puntos)",
        pointsAwarded: 0,
        handBreakdown,
        matchOver: false,
      };
      return;
    }

    const winnerIdx = winners[0].idx;
    const pointsAwarded = handBreakdown
      .filter((_, idx) => idx !== winnerIdx)
      .reduce((s, h) => s + h.points, 0);
    this.scores[winnerIdx] += pointsAwarded;
    this.lastHandWinner = winnerIdx;
    if (this.scores[winnerIdx] >= this.targetScore) {
      this.matchOver = true;
    }

    this.lastRoundSummary = {
      type: "tranca",
      title: `¡Tranca! Gana ${this.players[winnerIdx].name}`,
      winnerLabel: this.players[winnerIdx].name,
      pointsAwarded,
      handBreakdown,
      matchOver: this.matchOver,
    };
  }

  /**
   * IA heurística simple para bots del prototipo:
   * - Prioriza dobles altos para evitar quedar ahorcado.
   * - Luego descarga las fichas de mayor puntaje.
   */
  chooseBotMove(playerIndex = this.currentTurn) {
    const moves = this.getPlayableMoves(playerIndex);
    if (moves.length === 0) return null;

    // Frecuencia de pintas en la mano del bot
    const freq = Array(7).fill(0);
    for (const t of this.hands[playerIndex]) {
      freq[t.a] += 1;
      if (t.a !== t.b) freq[t.b] += 1;
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const m of moves) {
      let score = m.tile.pips * 2;
      if (m.tile.isDouble) score += 14 + m.tile.a * 2;
      // Favorecer dejar un extremo que también tenemos en mano
      const newEnd =
        m.side === "left"
          ? m.tile.b === this.leftEnd
            ? m.tile.a
            : m.tile.b
          : m.side === "right"
          ? m.tile.a === this.rightEnd
            ? m.tile.b
            : m.tile.a
          : m.tile.a;
      score += freq[newEnd] * 3;
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
    }

    return bestMove;
  }
}
