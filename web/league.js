"use strict";

const clubs = [
  "Bahia", "Vitória", "Atlético-MG", "Botafogo", "Ceará", "Corinthians",
  "Cruzeiro", "Flamengo", "Fluminense", "Fortaleza", "Grêmio", "Internacional",
  "Juventude", "Mirassol", "Palmeiras", "Red Bull Bragantino", "Santos",
  "São Paulo", "Sport", "Vasco da Gama",
];
const tactics = ["Defensiva", "Equilibrada", "Ofensiva"];
const instructions = [
  {name: "Jogo normal", description: "Seu time joga sem uma orientação extra."},
  {name: "Contra-atacar", description: "Dá espaço ao rival, mas melhora sua próxima chance se ele não marcar."},
  {name: "Chutar de longe", description: "Sua primeira chance fica mais perigosa. As seguintes perdem força."},
  {name: "Pressionar na saída", description: "Dificulta os ataques do rival, mas cansa mais seus titulares."},
];
const roles = ["Goleiro", "Defesa", "Meio", "Ataque"];
const formations = [0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3];
const firstNames = ["Caio", "Davi", "Léo", "Ravi", "Nino", "Gui", "Theo", "Iuri", "Breno", "Yan", "Renan", "André", "Vini", "João", "Ariel"];
const lastNames = ["Luz", "Maré", "Santana", "Costa", "Reis", "Rocha", "Lima", "Vale", "Moura", "Azevedo", "Sales", "Viana", "Duarte", "Neves", "Silva", "Nunes", "Matos", "Souza", "Ramos", "Campo"];

function calendar() {
  const wheel = clubs.map((_, id) => id);
  const first = Array.from({length: clubs.length - 1}, (_, round) => {
    const fixtures = wheel.slice(0, wheel.length / 2).map((club, slot) => {
      const opponent = wheel[wheel.length - 1 - slot];
      return (slot === 0 && round % 2) ? [opponent, club] : [club, opponent];
    });
    wheel.splice(1, 0, wheel.pop());
    return fixtures;
  });
  return first.concat(first.map(round => round.map(([home, away]) => [away, home])));
}

const rounds = calendar();

function athlete(club, id, role, quality) {
  return {
    name: firstNames[(id + club) % firstNames.length] + " " + lastNames[(club + id * 7) % lastNames.length],
    role, quality, energy: 90,
  };
}

function newGame(club, season = 1) {
  const roster = formations.concat([0, 1, 2, 3]).map((role, id) => athlete(club, id, role, 56 + (id * 11 + club * 3) % 23));
  return {
    club, season, round: 0, phase: "pre", tactic: 1, instruction: 0, lineup: formations.map((_, id) => id),
    score: [0, 0], logs: [], roster, budget: 100, prepared: false, substitutions: 0, replaced: [],
    previous: [], history: [], table: clubs.map(() => ({games: 0, points: 0, balance: 0, wins: 0, goals: 0})),
  };
}

function fixture(game) {
  if (game.friendlyOpponent !== undefined) return [game.club, game.friendlyOpponent];
  return rounds[game.round].find(pair => pair.includes(game.club));
}

function record(table, pair, score) {
  for (const [index, club] of pair.entries()) {
    const difference = score[index] - score[1 - index];
    const row = table[club];
    row.games++;
    row.goals += score[index];
    row.balance += difference;
    row.wins += Number(difference > 0);
    row.points += difference > 0 ? 3 : Number(difference === 0);
  }
}

function standings(game) {
  return game.table.map((row, id) => ({...row, id})).sort((a, b) =>
    b.points - a.points || b.wins - a.wins || b.balance - a.balance || b.goals - a.goals
    || clubs[a.id].localeCompare(clubs[b.id], "pt-BR"));
}

function rivalGoals(random, home) {
  return Array.from({length: 5}, () => Number(random() < (home ? 0.29 : 0.23))).reduce((total, goal) => total + goal, 0);
}

const misses = [
  [
    "bate cruzado. A bola passa raspando!",
    "arranca pela ponta e cruza. A zaga corta!",
    "chuta de primeira. O goleiro espalma!",
    "arrisca de fora da área. A bola passa por cima!",
    "entra na área e finaliza. A bola bate na trave e sai!",
  ],
  [
    "recebe na área e cabeceia para fora!",
    "avança pelo meio. O goleiro sai e fica com a bola!",
    "bate firme. A zaga trava o chute!",
    "tenta encobrir o goleiro. A bola sai pela linha de fundo!",
    "chuta no canto. O goleiro desvia para escanteio!",
  ],
];

function playHalf(game, random = Math.random, onEvent = () => {}) {
  const first = game.phase === "pre";
  if (!first && game.phase !== "interval") return [];
  const pair = fixture(game);
  const coach = pair.indexOf(game.club);
  const players = game.lineup.map(id => game.roster[id]);
  const strength = players.reduce((total, player) => total + (player.quality + player.energy) / 2, 0) / players.length;
  const audio = first ? [...(pair.every(id => id < 2) ? ["bavi"] : []), "inicio"] : ["segundo"];
  const instruction = game.instruction ?? 0;
  let ownChances = 0;
  let rivalMissed = false;
  for (const [slot, minute] of [9, 17, 26, 36, 43].entries()) {
    const side = (slot % 2 === 0) === first ? coach : 1 - coach;
    const attack = side === coach
      ? 0.19 + game.tactic * 0.075 + (strength - 65) / 160
      : 0.23 + (game.tactic - 1) * 0.055;
    const ours = side === coach;
    const adjustment = [
      0,
      ours ? (rivalMissed ? 0.16 : 0) : 0.05,
      ours ? (ownChances === 0 ? 0.20 : -0.045) : 0,
      ours ? 0 : -0.10,
    ][instruction] ?? 0;
    const goal = random() < attack + adjustment + (side === 0 ? 0.035 : 0);
    if (ours) {
      ownChances++;
      rivalMissed = false;
    } else {
      rivalMissed = !goal;
    }
    if (goal) game.score[side]++;
    const club = pair[side];
    const clock = minute + (first ? 0 : 45);
    const half = Number(!first);
    const variation = (slot + game.round) % misses[half].length;
    const log = `${clock}′ · ${clubs[club]} ${goal ? "marca! A torcida explode!" : misses[half][variation]}`;
    const clip = goal ? `gol-${club}` : `lance-${half}-${variation}`;
    game.logs.push(log);
    audio.push(clip);
    onEvent({clock, log, clip, score: [...game.score], goal});
  }
  for (const player of players) player.energy = Math.max(25, player.energy - 8 - game.tactic - (instruction === 3 ? 5 : 0));
  if (first) {
    game.phase = "interval";
    return [...audio, "intervalo"];
  }

  game.phase = "finished";
  if (game.friendlyOpponent !== undefined) return [...audio, "fim"];
  const results = rounds[game.round].map(other => {
    const score = other === pair ? [...game.score] : [rivalGoals(random, true), rivalGoals(random, false)];
    record(game.table, other, score);
    return {pair: other, score};
  });
  game.previous = results;
  game.history ??= [];
  game.history[game.round] = results;
  game.budget += 8 + (game.score[coach] > game.score[1 - coach] ? 5 : 0);
  return [...audio, "fim"];
}

function nextRound(game) {
  if (game.phase !== "finished") return game;
  if (game.round === rounds.length - 1) {
    const next = newGame(game.club, game.season + 1);
    next.roster = game.roster.map(player => ({...player, energy: 90}));
    next.lineup = [...game.lineup];
    next.budget = game.budget + 30;
    next.tactic = game.tactic;
    next.instruction = game.instruction ?? 0;
    return next;
  }
  for (const player of game.roster) player.energy = Math.min(100, player.energy + 11);
  return {...game, round: game.round + 1, phase: "pre", score: [0, 0], logs: [], prepared: false, substitutions: 0, replaced: []};
}

function signPlayer(game, role) {
  if (game.phase !== "pre" || game.budget < 30 || game.roster.length >= 24 || !roles[role]) return false;
  game.roster.push(athlete(game.club + game.season, game.roster.length, role, 80));
  game.budget -= 30;
  return true;
}

if (typeof module !== "undefined") {
  module.exports = {clubs, misses, rounds, newGame, fixture, playHalf, nextRound, standings, signPlayer};
}
