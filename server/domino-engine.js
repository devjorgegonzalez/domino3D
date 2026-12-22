/**
 * Motor Autoritativo de Dominó Venezolano (2 a 4 jugadores)
 * - 28 fichas (0|0 a 6|6)
 * - 4 jugadores: Parejas (Asientos 0 y 2 = Pareja A, Asientos 1 y 3 = Pareja B), 7 fichas c/u, sin pote
 * - 2-3 jugadores: Individual, 7 fichas c/u, resto en pote para agarrar al no tener jugada
 * - Salida Mano #1: obligatoria con la cochina (6|6) o ficha más alta en juego
 * - Turnos en sentido antihorario (asiento 0 -> 1 -> 2 -> 3)
 * - Dominó, Tranca (menor puntaje gana) y conteo a meta configurable (defecto 100 pts)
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

const PLAYER_COLORS = [
  "#38bdf8", // Azul cielo
  "#fb923c", // Naranja coral
  "#e879f9", // Magenta lavanda
  "#facc15", // Amarillo dorado
];

export class VenezuelanDominoEngine {
  constructor({ players, targetScore = 100 }) {
    if (!players || players.length < 2 || players.length > 4) {
      throw new Error("Se requieren entre 2 y 4 jugadores.");
    }
    this.playerCount = players.length;
    this.targetScore = targetScore;
    this.isTeamMode = this.playerCount === 4;
    this.roundNumber = 0;

    const assignedColors = shuffle(PLAYER_COLORS);
    this.players = players.map((p, idx) => ({
      seat: idx,
      name: p.name,
      isBot: Boolean(p.isBot),
      team: this.isTeamMode ? idx % 2 : idx, // En 4P: asientos 0 y 2 = equipo 0, asientos 1 y 3 = equipo 1
      color: assignedColors[idx % assignedColors.length],
    }));

    this.scores = this.isTeamMode ? [0, 0] : Array(this.playerCount).fill(0);
    this.hands = [];
    this.boneyard = [];
    this.board = [];
    this.leftEnd = null;
    this.rightEnd = null;
    this.currentTurn = 0;
    this.starterSeat = 0;
    this.requiredOpeningTileId = null;
    this.consecutivePasses = 0;
    this.lastHandWinner = null;
    this.roundOver = false;
    this.matchOver = false;
    this.lastRoundSummary = null;
    this.lastPlayedTileId = null;
    this.moveLog = [];

    this.startNewRound();
  }

  _log(text, seat = null) {
    const color = seat !== null && this.players[seat] ? this.players[seat].color : null;
    this.moveLog.push({ text, seat, color });
  }

  startNewRound() {
    if (this.matchOver) return;

    this.roundNumber += 1;
    const deck = shuffle(createFullDeck());
    this.hands = [];
    for (let i = 0; i < this.playerCount; i++) {
      this.hands.push(deck.splice(0, 7));
    }
    this.boneyard = deck;
    this.board = [];
    this.leftEnd = null;
    this.rightEnd = null;
    this.consecutivePasses = 0;
    this.roundOver = false;
    this.lastRoundSummary = null;
    this.requiredOpeningTileId = null;
    this.lastPlayedTileId = null;

    if (this.roundNumber === 1) {
      const opening = this._findHighestOpeningTile();
      this.starterSeat = opening.seat;
      this.requiredOpeningTileId = opening.tile.id;
    } else {
      // Regla oficial del dominó: en cada mano siguiente sale el jugador siguiente
      // al que comenzó la mano anterior (rotación antihoraria), sin importar quién ganó.
      this.starterSeat = (this.starterSeat + 1) % this.playerCount;
    }

    this.currentTurn = this.starterSeat;
    const starterName = this.players[this.starterSeat].name;
    this.moveLog = [];
    this._log(
      `Mano #${this.roundNumber}: Sale ${starterName}` +
        (this.requiredOpeningTileId !== null ? " con la cochina / ficha más alta." : "."),
      this.starterSeat
    );
  }

  _findHighestOpeningTile() {
    let best = null;
    for (let seat = 0; seat < this.playerCount; seat++) {
      for (const tile of this.hands[seat]) {
        const rank = (tile.isDouble ? 1000 : 0) + tile.b * 10 + tile.a;
        if (!best || rank > best.rank) {
          best = { seat, tile, rank };
        }
      }
    }
    return best;
  }

  getPlayableMoves(seat = this.currentTurn) {
    if (this.roundOver || this.matchOver) return [];
    const hand = this.hands[seat] || [];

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
      if (matchesLeft) moves.push({ tile, side: "left" });
      if (matchesRight) moves.push({ tile, side: "right" });
    }
    return moves;
  }

  canDrawFromBoneyard(seat = this.currentTurn) {
    if (this.roundOver || this.matchOver) return false;
    if (this.boneyard.length === 0) return false;
    return this.getPlayableMoves(seat).length === 0;
  }

  drawFromBoneyard(seat) {
    if (seat !== this.currentTurn || !this.canDrawFromBoneyard(seat)) {
      return { ok: false, reason: "No puedes agarrar del pote en este momento." };
    }
    const tile = this.boneyard.pop();
    this.hands[seat].push(tile);
    this._log(`${this.players[seat].name} agarró del pote (quedan ${this.boneyard.length}).`, seat);
    return { ok: true, tile };
  }

  playTile(seat, tileId, side) {
    if (this.roundOver || this.matchOver) {
      return { ok: false, reason: "La mano ya finalizó." };
    }
    if (seat !== this.currentTurn) {
      return { ok: false, reason: "No es tu turno." };
    }

    const hand = this.hands[seat];
    const idx = hand.findIndex((t) => t.id === tileId);
    if (idx === -1) return { ok: false, reason: "Esa ficha no está en tu mano." };

    const tile = hand[idx];
    const playerColor = this.players[seat].color;

    if (this.board.length === 0) {
      if (this.requiredOpeningTileId !== null && tile.id !== this.requiredOpeningTileId) {
        return { ok: false, reason: "Debes salir con la cochina / ficha de salida obligatoria." };
      }
      hand.splice(idx, 1);
      const entry = {
        tile,
        leftVal: tile.a,
        rightVal: tile.b,
        playedBy: seat,
        playerColor,
        side: "center",
      };
      this.board.push(entry);
      this.leftEnd = entry.leftVal;
      this.rightEnd = entry.rightVal;
      this.consecutivePasses = 0;
      this.requiredOpeningTileId = null;
      this.lastPlayedTileId = tile.id;
      this._log(`${this.players[seat].name} salió con [${tile.a}|${tile.b}].`, seat);
      this._afterMove(seat);
      return { ok: true, entry };
    }

    if (side === "left") {
      if (tile.a !== this.leftEnd && tile.b !== this.leftEnd) {
        return { ok: false, reason: "No coincide con el extremo izquierdo." };
      }
      hand.splice(idx, 1);
      const leftVal = tile.b === this.leftEnd ? tile.a : tile.b;
      const rightVal = this.leftEnd;
      const entry = { tile, leftVal, rightVal, playedBy: seat, playerColor, side: "left" };
      this.board.unshift(entry);
      this.leftEnd = leftVal;
      this.consecutivePasses = 0;
      this.lastPlayedTileId = tile.id;
      this._log(`${this.players[seat].name} jugó [${tile.a}|${tile.b}] por la izquierda.`, seat);
      this._afterMove(seat);
      return { ok: true, entry };
    }

    if (side === "right") {
      if (tile.a !== this.rightEnd && tile.b !== this.rightEnd) {
        return { ok: false, reason: "No coincide con el extremo derecho." };
      }
      hand.splice(idx, 1);
      const leftVal = this.rightEnd;
      const rightVal = tile.a === this.rightEnd ? tile.b : tile.a;
      const entry = { tile, leftVal, rightVal, playedBy: seat, playerColor, side: "right" };
      this.board.push(entry);
      this.rightEnd = rightVal;
      this.consecutivePasses = 0;
      this.lastPlayedTileId = tile.id;
      this._log(`${this.players[seat].name} jugó [${tile.a}|${tile.b}] por la derecha.`, seat);
      this._afterMove(seat);
      return { ok: true, entry };
    }

    return { ok: false, reason: "Extremo inválido." };
  }

  passTurn(seat) {
    if (this.roundOver || this.matchOver || seat !== this.currentTurn) {
      return { ok: false, reason: "No es tu turno." };
    }
    if (this.getPlayableMoves(seat).length > 0) {
      return { ok: false, reason: "Tienes fichas jugables." };
    }
    if (this.boneyard.length > 0) {
      return { ok: false, reason: "Debes agarrar del pote primero." };
    }

    this.consecutivePasses += 1;
    this._log(`${this.players[seat].name} pasó (toca mesa).`, seat);

    if (this.consecutivePasses >= this.playerCount) {
      this._resolveTranca();
      return { ok: true, tranca: true };
    }

    this.currentTurn = (this.currentTurn + 1) % this.playerCount;
    return { ok: true, tranca: false };
  }

  _afterMove(seat) {
    if (this.hands[seat].length === 0) {
      this._resolveDomino(seat);
      return;
    }
    this.currentTurn = (this.currentTurn + 1) % this.playerCount;
  }

  _handPoints(seat) {
    return this.hands[seat].reduce((sum, t) => sum + t.pips, 0);
  }

  _buildBreakdown() {
    return this.players.map((p, i) => ({
      seat: i,
      name: p.name,
      team: p.team,
      color: p.color,
      points: this._handPoints(i),
      tilesCount: this.hands[i].length,
      tiles: this.hands[i].map((t) => ({ a: t.a, b: t.b })),
    }));
  }

  _resolveDomino(winnerSeat) {
    this.roundOver = true;
    this.lastHandWinner = winnerSeat;
    const handBreakdown = this._buildBreakdown();

    let pointsAwarded = 0;
    let winnerLabel = "";
    let winnerTeam = this.players[winnerSeat].team;

    if (this.isTeamMode) {
      const loserTeam = winnerTeam === 0 ? 1 : 0;
      pointsAwarded = handBreakdown
        .filter((h) => h.team === loserTeam)
        .reduce((s, h) => s + h.points, 0);
      this.scores[winnerTeam] += pointsAwarded;
      const names = this.players
        .filter((p) => p.team === winnerTeam)
        .map((p) => p.name)
        .join(" & ");
      winnerLabel = `Pareja ${winnerTeam === 0 ? "A" : "B"} (${names})`;
      if (this.scores[winnerTeam] >= this.targetScore) {
        this.matchOver = true;
      }
    } else {
      pointsAwarded = handBreakdown
        .filter((h) => h.seat !== winnerSeat)
        .reduce((s, h) => s + h.points, 0);
      this.scores[winnerSeat] += pointsAwarded;
      winnerLabel = this.players[winnerSeat].name;
      if (this.scores[winnerSeat] >= this.targetScore) {
        this.matchOver = true;
      }
    }

    const zapatero =
      this.matchOver &&
      this.isTeamMode &&
      this.scores[winnerTeam === 0 ? 1 : 0] === 0;

    this.lastRoundSummary = {
      type: "domino",
      title: `¡Dominó! Pegó ${this.players[winnerSeat].name}`,
      winnerLabel,
      winnerTeam,
      pointsAwarded,
      handBreakdown,
      matchOver: this.matchOver,
      zapatero,
    };
    this._log(`¡DOMINÓ! ${winnerLabel} suma +${pointsAwarded} pts.`, winnerSeat);
  }

  _resolveTranca() {
    this.roundOver = true;
    const handBreakdown = this._buildBreakdown();

    if (this.isTeamMode) {
      const team0Pts = handBreakdown.filter((h) => h.team === 0).reduce((s, h) => s + h.points, 0);
      const team1Pts = handBreakdown.filter((h) => h.team === 1).reduce((s, h) => s + h.points, 0);

      if (team0Pts === team1Pts) {
        this.lastHandWinner = null;
        this.lastRoundSummary = {
          type: "tranca-tie",
          title: "¡Tranca Empatada!",
          winnerLabel: "Empate (sin puntos)",
          winnerTeam: null,
          pointsAwarded: 0,
          handBreakdown,
          matchOver: false,
          zapatero: false,
        };
        this._log(`¡TRANCA EMPATADA! Ambos equipos quedaron con ${team0Pts} pts.`);
        return;
      }

      const winnerTeam = team0Pts < team1Pts ? 0 : 1;
      const pointsAwarded = winnerTeam === 0 ? team1Pts : team0Pts;
      this.scores[winnerTeam] += pointsAwarded;
      this.lastHandWinner = winnerTeam === 0 ? 0 : 1;
      const names = this.players
        .filter((p) => p.team === winnerTeam)
        .map((p) => p.name)
        .join(" & ");
      const winnerLabel = `Pareja ${winnerTeam === 0 ? "A" : "B"} (${names})`;
      if (this.scores[winnerTeam] >= this.targetScore) {
        this.matchOver = true;
      }
      const zapatero = this.matchOver && this.scores[winnerTeam === 0 ? 1 : 0] === 0;

      this.lastRoundSummary = {
        type: "tranca",
        title: `¡Tranca! Gana ${winnerLabel}`,
        winnerLabel,
        winnerTeam,
        pointsAwarded,
        handBreakdown,
        matchOver: this.matchOver,
        zapatero,
      };
      this._log(`¡TRANCA! ${winnerLabel} suma +${pointsAwarded} pts (${team0Pts} vs ${team1Pts}).`);
      return;
    }

    const minPts = Math.min(...handBreakdown.map((h) => h.points));
    const winners = handBreakdown.filter((h) => h.points === minPts);

    if (winners.length > 1) {
      this.lastHandWinner = null;
      this.lastRoundSummary = {
        type: "tranca-tie",
        title: "¡Tranca Empatada!",
        winnerLabel: "Empate (sin puntos)",
        winnerTeam: null,
        pointsAwarded: 0,
        handBreakdown,
        matchOver: false,
        zapatero: false,
      };
      this._log(`¡TRANCA EMPATADA! Empate con ${minPts} pts.`);
      return;
    }

    const winnerSeat = winners[0].seat;
    const pointsAwarded = handBreakdown
      .filter((h) => h.seat !== winnerSeat)
      .reduce((s, h) => s + h.points, 0);
    this.scores[winnerSeat] += pointsAwarded;
    this.lastHandWinner = winnerSeat;
    if (this.scores[winnerSeat] >= this.targetScore) {
      this.matchOver = true;
    }

    this.lastRoundSummary = {
      type: "tranca",
      title: `¡Tranca! Gana ${this.players[winnerSeat].name}`,
      winnerLabel: this.players[winnerSeat].name,
      winnerTeam: winnerSeat,
      pointsAwarded,
      handBreakdown,
      matchOver: this.matchOver,
      zapatero: false,
    };
    this._log(`¡TRANCA! ${this.players[winnerSeat].name} suma +${pointsAwarded} pts.`, winnerSeat);
  }

  chooseBotMove(seat = this.currentTurn) {
    const moves = this.getPlayableMoves(seat);
    if (moves.length === 0) return null;

    const freq = Array(7).fill(0);
    for (const t of this.hands[seat]) {
      freq[t.a] += 1;
      if (t.a !== t.b) freq[t.b] += 1;
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const m of moves) {
      let score = m.tile.pips * 2;
      if (m.tile.isDouble) score += 14 + m.tile.a * 2;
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

  /**
   * Estado sanitizado para un asiento específico:
   * Nunca expone las fichas de los oponentes mientras la mano está activa.
   */
  getStateForSeat(viewerSeat) {
    const isMyTurn = !this.roundOver && !this.matchOver && viewerSeat === this.currentTurn;
    const playableMoves = isMyTurn ? this.getPlayableMoves(viewerSeat) : [];

    return {
      viewerSeat,
      playerCount: this.playerCount,
      isTeamMode: this.isTeamMode,
      targetScore: this.targetScore,
      roundNumber: this.roundNumber,
      scores: [...this.scores],
      players: this.players.map((p, idx) => ({
        ...p,
        tilesCount: this.hands[idx].length,
        revealedHand: this.roundOver ? this.hands[idx] : null,
      })),
      myHand: viewerSeat >= 0 && viewerSeat < this.playerCount ? this.hands[viewerSeat] : [],
      boneyardCount: this.boneyard.length,
      board: this.board,
      leftEnd: this.leftEnd,
      rightEnd: this.rightEnd,
      currentTurn: this.currentTurn,
      requiredOpeningTileId: this.requiredOpeningTileId,
      playableMoves: playableMoves.map((m) => ({ tileId: m.tile.id, side: m.side })),
      canDraw: isMyTurn && this.canDrawFromBoneyard(viewerSeat),
      canPass: isMyTurn && playableMoves.length === 0 && this.boneyard.length === 0,
      roundOver: this.roundOver,
      matchOver: this.matchOver,
      lastRoundSummary: this.lastRoundSummary,
      lastPlayedTileId: this.lastPlayedTileId,
      moveLog: this.moveLog.slice(-12),
    };
  }
}
