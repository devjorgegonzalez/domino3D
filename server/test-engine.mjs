import assert from "node:assert/strict";
import { VenezuelanDominoEngine } from "./domino-engine.js";

for (const count of [2, 3, 4]) {
  const players = Array.from({ length: count }, (_, i) => ({
    name: `Jugador ${i + 1}`,
    isBot: true,
  }));
  const engine = new VenezuelanDominoEngine({ players, targetScore: 100 });

  // Verificar sanitización: viewer 0 no debe ver las manos reveladas de otros durante la ronda
  const state0 = engine.getStateForSeat(0);
  assert.equal(state0.myHand.length, 7);
  assert.equal(state0.players[1].revealedHand, null);
  assert.equal(state0.players[1].tilesCount, 7);

  let steps = 0;
  while (!engine.roundOver && steps++ < 250) {
    const turn = engine.currentTurn;
    const move = engine.chooseBotMove(turn);
    if (move) {
      const res = engine.playTile(turn, move.tile.id, move.side);
      assert.equal(res.ok, true, res.reason);
    } else if (engine.canDrawFromBoneyard(turn)) {
      const res = engine.drawFromBoneyard(turn);
      assert.equal(res.ok, true, res.reason);
    } else {
      const res = engine.passTurn(turn);
      assert.equal(res.ok, true, res.reason);
    }
  }

  assert.equal(engine.roundOver, true, `La mano de ${count}P no finalizó`);
  const endState = engine.getStateForSeat(0);
  assert.ok(endState.lastRoundSummary, "Debe existir resumen de mano");
  assert.ok(Array.isArray(endState.players[1].revealedHand), "Al terminar la mano se revelan las fichas");
  console.log(
    `[OK ${count}P] ${endState.lastRoundSummary.title} (+${endState.lastRoundSummary.pointsAwarded} pts, tablero=${endState.board.length} fichas)`
  );
}

console.log("Todas las pruebas del motor autoritativo pasaron.");

// Pruebas de regresión específicas: doble 4 y jugadas por ambos extremos
{
  const e = new VenezuelanDominoEngine({
    players: [
      { name: "Jugador 1", isBot: false },
      { name: "Jugador 2", isBot: false },
    ],
    targetScore: 100,
  });
  e.requiredOpeningTileId = null;
  e.currentTurn = 0;
  e.hands[0][0] = { id: 901, a: 4, b: 4, isDouble: true, pips: 8 };
  e.hands[1][0] = { id: 902, a: 2, b: 4, isDouble: false, pips: 6 };
  e.hands[0][1] = { id: 903, a: 2, b: 4, isDouble: false, pips: 6 };

  assert.equal(e.playTile(0, 901, "center").ok, true);
  assert.equal(e.leftEnd, 4);
  assert.equal(e.rightEnd, 4);

  const s1 = e.getStateForSeat(1);
  const moves902 = s1.playableMoves.filter((m) => m.tileId === 902);
  assert.equal(moves902.length, 2, "2|4 debe poder entrar por izquierda o derecha sobre 4|4");
  assert.equal(e.playTile(1, 902, "right").ok, true);
  assert.equal(e.leftEnd, 4);
  assert.equal(e.rightEnd, 2);

  // Ahora extremos son [4] y [2], y seat 0 tiene [2|4] que entra por ambos extremos
  const s0 = e.getStateForSeat(0);
  const moves903 = s0.playableMoves.filter((m) => m.tileId === 903);
  assert.equal(moves903.length, 2);
  assert.equal(e.playTile(0, 903, "left").ok, true);
  assert.equal(e.leftEnd, 2);
  assert.equal(e.rightEnd, 2);
  console.log("[OK Regresión] Doble 4 y jugadas izquierda/derecha verificadas.");
}

// Pruebas de colores asignados por partida, log coloreado y rotación estricta del salidor
{
  const e = new VenezuelanDominoEngine({
    players: [
      { name: "Ana", isBot: true },
      { name: "Luis", isBot: true },
      { name: "Sofía", isBot: true },
      { name: "Pedro", isBot: true },
    ],
    targetScore: 500,
  });

  const colors = new Set(e.players.map((p) => p.color));
  assert.equal(colors.size, 4, "Cada jugador debe recibir un color distinto al inicio de la partida");

  const firstStarter = e.starterSeat;
  // Simular que el jugador opuesto gana la mano #1 (no el siguiente)
  e.hands[firstStarter] = [{ id: 1, a: 1, b: 1, isDouble: true, pips: 2 }];
  e.hands[(firstStarter + 2) % 4] = [];
  e._resolveDomino((firstStarter + 2) % 4);
  assert.equal(e.lastHandWinner, (firstStarter + 2) % 4);

  // Verificar que en las siguientes 4 manos SIEMPRE rota al siguiente del salidor anterior
  let prevStarter = firstStarter;
  for (let r = 2; r <= 5; r++) {
    e.startNewRound();
    const expectedStarter = (prevStarter + 1) % 4;
    assert.equal(
      e.starterSeat,
      expectedStarter,
      `Mano #${r}: debía salir el asiento ${expectedStarter}, no ${e.starterSeat}`
    );
    assert.equal(e.currentTurn, expectedStarter);

    // Jugar una ficha y verificar color en tablero y log
    const move = e.chooseBotMove(expectedStarter);
    assert.ok(move);
    assert.equal(e.playTile(expectedStarter, move.tile.id, move.side).ok, true);
    const placed = e.board[0];
    assert.equal(placed.playerColor, e.players[expectedStarter].color);

    const lastLog = e.moveLog[e.moveLog.length - 1];
    assert.equal(lastLog.seat, expectedStarter);
    assert.equal(lastLog.color, e.players[expectedStarter].color);

    // Forzar ganador distinto cada vez
    e._resolveDomino((expectedStarter + 3) % 4);
    prevStarter = expectedStarter;
  }

  console.log("[OK Regresión] Colores por jugador, log coloreado, borde de ficha y rotación de salida verificados.");
}
