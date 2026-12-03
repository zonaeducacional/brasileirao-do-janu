"use strict";

const saveKey = "brasileirao-de-banco-season-v1";
const board = document.querySelector("#board");
const subtitle = document.querySelector("#subtitle");
const sound = document.querySelector("#sound");
const volume = document.querySelector("#volume");
const message = document.querySelector("#message");
const audio = new Audio();
const crowd = new Audio();
const theme = new Audio();
const themeButton = document.querySelector("#theme");
crowd.loop = true;
let queue = [];
let audioRun = 0;
let game = null;
let finishPlayback;
let playbackPaused = false;
let section = "club";
let inspectedClub;
let careerBeforeFriendly;
let choosingClub = false;

try {
  game = JSON.parse(localStorage.getItem(saveKey));
  sound.checked = localStorage.getItem("banco-sound") === "on";
  volume.value = localStorage.getItem("banco-volume") ?? "65";
} catch {
  message.textContent = "O armazenamento local está indisponível.";
}

function save() {
  if (careerBeforeFriendly) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(game));
    if (game) localStorage.setItem(`${saveKey}-club-${game.club}`, JSON.stringify(game));
  } catch {
    message.textContent = "O jogo não conseguiu salvar neste dispositivo.";
  }
}

function stopAudio() {
  audioRun++;
  queue = [];
  audio.pause();
}

function audioSource(clip) {
  return (globalThis.embeddedAudio ?? {})[clip] ?? `audio/${clip}.mp3`;
}

function updateAudioVolume() {
  const level = Number(volume.value) / 100;
  audio.volume = level;
  crowd.volume = level * (audio.paused || audio.ended ? 0.85 : 0.42);
  theme.volume = level * 0.8;
}

function startCrowd() {
  if (!sound.checked || playbackPaused || !crowd.paused) return;
  if (!crowd.src) crowd.src = audioSource("estadio");
  updateAudioVolume();
  crowd.play().catch(() => {});
}

function stopCrowd() {
  crowd.pause();
  if (crowd.readyState) crowd.currentTime = 0;
}

function updateThemeButton() {
  const playing = !theme.paused && !theme.ended;
  themeButton.setAttribute("aria-pressed", String(playing));
  themeButton.textContent = playing ? "Pausar tema" : "Ouvir tema do Canal 100";
}

theme.addEventListener("play", updateThemeButton);
theme.addEventListener("pause", updateThemeButton);
theme.addEventListener("ended", updateThemeButton);
themeButton.addEventListener("click", () => {
  if (finishPlayback) return;
  if (!theme.paused) {
    theme.pause();
    return;
  }
  stopAudio();
  if (!theme.src) theme.src = audioSource("tema-canal-100");
  updateAudioVolume();
  theme.play().catch(() => {
    message.textContent = "A música tema não pôde tocar.";
  });
});

function playClip() {
  if (!sound.checked || !queue.length) return;
  const run = audioRun;
  const clip = queue.shift();
  audio.src = audioSource(clip);
  updateAudioVolume();
  audio.play().catch(() => {
    if (audioRun === run) {
      stopAudio();
      message.textContent = "O áudio não pôde tocar. Ative o som e use Ouvir teste.";
    }
  });
}

function narrate(clips) {
  stopAudio();
  queue = [...clips];
  playClip();
}
audio.addEventListener("ended", playClip);
for (const event of ["play", "pause", "ended"]) {
  audio.addEventListener(event, updateAudioVolume);
}
sound.addEventListener("change", () => {
  if (!sound.checked) {
    stopAudio();
    stopCrowd();
  } else if (finishPlayback) {
    startCrowd();
  }
  try { localStorage.setItem("banco-sound", sound.checked ? "on" : "off"); } catch {}
});
volume.addEventListener("input", () => {
  updateAudioVolume();
  try { localStorage.setItem("banco-volume", volume.value); } catch {}
});
document.querySelector("#sound-test").addEventListener("click", () => {
  sound.checked = true;
  sound.dispatchEvent(new Event("change"));
  if (!finishPlayback) {
    theme.pause();
    narrate(["inicio"]);
  }
});

function showHalf() {
  const events = [];
  const pair = fixture(game);
  const previousScore = [...game.score];
  const first = game.phase === "pre";
  const clips = playHalf(game, Math.random, event => events.push(event));
  save();

  board.querySelectorAll("button, select").forEach(control => { control.disabled = true; });
  const pause = board.querySelector("[data-action='pause']");
  pause.disabled = false;
  board.querySelector("[data-action='skip']").disabled = false;
  board.querySelector(".match-controls").hidden = true;
  board.querySelector(".match-playback").hidden = false;
  const clock = board.querySelector(".match-clock");
  const score = board.querySelector(".score");
  const logList = board.querySelector(".match-log");
  const showScore = values => {
    score.textContent = `${clubs[pair[0]]} ${values[0]} × ${values[1]} ${clubs[pair[1]]}`;
  };
  showScore(previousScore);
  clock.textContent = first ? "0′ · Bola rolando" : "45′ · Segundo tempo";
  board.querySelector("[data-action='skip']").focus();
  theme.pause();
  themeButton.disabled = true;
  startCrowd();
  narrate(clips.slice(0, clips.length - events.length - 1));

  let index = 0;
  let startedAt = performance.now();
  let pausedAt = 0;
  let pausedVoiceRun;
  const togglePause = () => {
    playbackPaused = !playbackPaused;
    pause.textContent = playbackPaused ? "Continuar partida" : "Pausar partida";
    if (playbackPaused) {
      pausedAt = performance.now();
      pausedVoiceRun = !audio.paused && !audio.ended ? audioRun : undefined;
      audio.pause();
      crowd.pause();
      return;
    }
    startedAt += performance.now() - pausedAt;
    if (sound.checked && pausedVoiceRun === audioRun) {
      const run = audioRun;
      audio.play().catch(() => {
        if (audioRun === run) stopAudio();
      });
    }
    startCrowd();
  };
  pause.addEventListener("click", togglePause);
  const interval = window.setInterval(() => {
    if (playbackPaused) return;
    const elapsed = performance.now() - startedAt;
    if (elapsed < 1200) return;
    // Wait for the current clip and any queued introduction before showing the next play.
    if (sound.checked && elapsed < 90000 && (queue.length || (!audio.paused && !audio.ended))) return;
    const event = events[index++];
    if (!event) {
      finishPlayback(clips[clips.length - 1]);
      return;
    }
    clock.textContent = `${event.clock}′ · ${event.goal ? "Gol!" : "Bola rolando"}`;
    showScore(event.score);
    const line = document.createElement("li");
    line.textContent = event.log;
    logList.prepend(line);
    const goals = event.score[0] + event.score[1];
    narrate(event.goal ? [`jogada-${(goals - 1) % 3}`, event.clip] : [event.clip]);
    startedAt = performance.now();
  }, 200);

  finishPlayback = clip => {
    window.clearInterval(interval);
    finishPlayback = undefined;
    playbackPaused = false;
    stopCrowd();
    themeButton.disabled = false;
    if (clip) narrate([clip]);
    else stopAudio();
    render();
    board.querySelector("#phase")?.focus();
  };
}

const sections = [
  ["club", "Meu clube"],
  ["match", "Partida"],
  ["calendar", "Calendário"],
  ["league", "Série A"],
];

function friendlySetup() {
  const options = clubs.map((club, id) => `<option value="${id}" ${id === game.club ? "disabled" : ""}>${club}</option>`).join("");
  return `<section class="card"><h2>Jogar amistoso</h2>
    <p>Escolha seu time e o adversário. O amistoso não conta para a carreira.</p>
    <label for="friendly-club">Seu time</label><select id="friendly-club">${clubs.map((club, id) =>
      `<option value="${id}" ${id === game.club ? "selected" : ""}>${club}</option>`).join("")}</select>
    <label for="friendly-opponent">Adversário</label><select id="friendly-opponent">${options}</select>
    <button data-action="friendly-start">Abrir amistoso</button></section>`;
}

function clubSection(pair, position) {
  const opponent = pair.find(id => id !== game.club);
  const status = game.phase === "pre" ? "Próximo jogo" : game.phase === "interval" ? "Em andamento" : "Último jogo";
  return `<section class="card">
    <h2>${clubs[game.club]}</h2>
    <dl class="club-stats">
      <div><dt>Posição</dt><dd>${game.table[game.club].games ? `${position}ª` : "—"}</dd></div>
      <div><dt>Pontos</dt><dd>${game.table[game.club].points}</dd></div>
      <div><dt>Caixa</dt><dd>${game.budget} moedas</dd></div>
    </dl>
    <h3>${status}</h3><p>${clubs[opponent]} · ${pair[0] === game.club ? "Em casa" : "Fora de casa"}</p>
    ${game.phase === "pre" ? "" : `<p><strong>${clubs[pair[0]]} ${game.score[0]} × ${game.score[1]} ${clubs[pair[1]]}</strong></p>`}
    <div class="actions"><button data-section="match">${game.phase === "finished" ? "Ver resultado" : "Abrir partida e táticas"}</button>
      ${game.phase === "pre" ? '<button class="secondary" data-action="simulate">Simular rodada</button>' : ""}
      <button class="secondary" data-action="choose-club">Trocar de clube</button>
    </div>
  </section>${friendlySetup()}`;
}

function calendarSection() {
  const lastRound = game.phase === "finished" ? game.round : game.round - 1;
  return `<section class="card"><h2>Calendário de ${clubs[game.club]}</h2>
    <table class="calendar"><thead><tr><th>Rodada</th><th>Adversário</th><th>Mando</th><th>Placar</th></tr></thead>
    <tbody>${rounds.map((fixtures, index) => {
      const pair = fixtures.find(teams => teams.includes(game.club));
      const played = game.history?.[index] ?? (index === lastRound ? game.previous : []);
      const result = played?.find(({pair: teams}) => teams.includes(game.club));
      const home = pair[0] === game.club;
      const score = result ? (home ? result.score : [...result.score].reverse()).join(" × ") : "—";
      return `<tr class="${index === game.round ? "selected" : ""}"><th scope="row">${index + 1}</th>
        <td>${clubs[pair[home ? 1 : 0]]}</td><td>${home ? "Casa" : "Fora"}</td><td>${score}</td></tr>`;
    }).join("")}</tbody></table></section>`;
}

function clubProfile(table) {
  const id = inspectedClub ?? game.club;
  const selected = table.find(row => row.id === id);
  const upcomingRound = game.round + Number(game.phase === "finished");
  const pair = rounds[upcomingRound]?.find(teams => teams.includes(id));
  const roster = id === game.club ? game.roster : newGame(id).roster;
  return `<section class="card"><h2>Clubes da Série A</h2>
    <label for="inspect-club">Consultar clube</label>
    <select id="inspect-club">${clubs.map((club, index) => `<option value="${index}" ${index === id ? "selected" : ""}>${club}</option>`).join("")}</select>
    <h3>${clubs[id]}</h3>
    <p>${selected.games ? `${table.indexOf(selected) + 1}ª posição` : "Sem jogos concluídos"} · ${selected.points} pontos · ${selected.wins} vitórias</p>
    <p>${pair ? `Próximo jogo: ${clubs[pair[0]]} × ${clubs[pair[1]]}` : "Temporada encerrada"}</p>
    <details><summary>Elenco fictício</summary><ul>${roster.map(player =>
      `<li>${player.name} · ${roles[player.role]} · Força ${player.quality}</li>`).join("")}</ul></details></section>`;
}

function render() {
  if (!game || choosingClub) {
    subtitle.textContent = "Escolha seu clube. Você é o treinador e disputa o título em 38 rodadas.";
    board.innerHTML = `${game ? '<button class="secondary" data-action="cancel-choose">Voltar à carreira</button>' : ""}<section class="card"><h2>Clubes da Bahia</h2><div class="choices">
      ${clubs.slice(0, 2).map((club, id) => `<button class="club ${id ? "vitoria" : ""}" data-club="${id}">${club}</button>`).join("")}
      </div></section><section class="card"><h2>Outros clubes da Série A</h2><div class="club-grid">
      ${clubs.slice(2).map((club, id) => `<button class="secondary" data-club="${id + 2}">${club}</button>`).join("")}</div></section>`;
    return;
  }

  const {club, round, season, phase, score, logs, tactic, budget, lineup, roster, substitutions} = game;
  const pair = fixture(game);
  const classic = pair.every(id => id < 2);
  const friendly = game.friendlyOpponent !== undefined;
  const final = !friendly && phase === "finished" && round === rounds.length - 1;
  const table = standings(game);
  const phaseName = {pre:"Pré-jogo", interval:"Intervalo", finished:"Fim de jogo"}[phase];
  subtitle.textContent = friendly ? `Amistoso · ${clubs[club]}` : `${clubs[club]} · Temporada ${season} · Rodada ${round + 1} de ${rounds.length}`;
  const changeLineup = phase === "pre" || (phase === "interval" && substitutions < 3);
  const formation = lineup.map((id, slot) => {
    const player = roster[id];
    const label = `${player.name} · Força ${player.quality} · Energia ${player.energy}`;
    if (!changeLineup) return `<li>${roles[player.role]} · ${label}</li>`;
    const eligible = roster.map((candidate, index) => ({candidate,index}))
      .filter(({candidate,index}) => candidate.role === player.role && (index === id || (!lineup.includes(index) && !game.replaced.includes(index))));
    return `<li><label for="lineup-${slot}">${roles[player.role]} ${slot + 1}</label>
      <select id="lineup-${slot}" data-slot="${slot}">${eligible.map(({candidate,index}) =>
        `<option value="${index}" ${index === id ? "selected" : ""}>${candidate.name} · Força ${candidate.quality} · Energia ${candidate.energy}</option>`).join("")}</select></li>`;
  }).join("");
  const action = phase === "pre" ? "Começar partida" : phase === "interval" ? "Jogar segundo tempo"
    : friendly ? "Voltar à carreira" : final ? "Começar próxima temporada" : "Próxima rodada";
  const results = game.previous.length ? `<section class="card"><h2>Resultados da rodada anterior ou concluída</h2>
    <ul>${game.previous.map(({pair,score}) => `<li>${clubs[pair[0]]} ${score[0]} × ${score[1]} ${clubs[pair[1]]}</li>`).join("")}</ul></section>` : "";
  const instruction = instructions[game.instruction ?? 0] ?? instructions[0];
  const guidance = phase === "pre"
    ? "Escolha como seu time vai jogar e aperte Começar partida. Você pode mexer na escalação antes de começar."
    : phase === "interval"
      ? "Você pode mudar a tática e trocar até três jogadores antes do segundo tempo."
      : friendly ? "Confira o resultado antes de voltar à carreira."
      : `Veja o resultado e siga para ${final ? "a próxima temporada" : "a próxima rodada"}.`;
  const target = friendly ? "Amistoso" : classic ? "Clássico Ba-Vi" : "Brasileirão Série A";
  const navigation = friendly ? '<div class="actions"><button class="secondary" data-action="friendly-end">Sair do amistoso</button></div>' : `<nav class="club-nav" aria-label="Central do clube">${sections.map(([id, label]) =>
    `<button class="secondary" data-section="${id}" ${section === id ? 'aria-current="page"' : ""}>${label}</button>`).join("")}</nav>`;
  board.innerHTML = `${navigation}
    ${section === "club" ? clubSection(pair, table.findIndex(row => row.id === club) + 1) : ""}
    ${section === "calendar" ? calendarSection() : ""}
    ${section === "league" ? clubProfile(table) : ""}
    <div class="grid" ${section === "match" ? "" : "hidden"}><div>
    <section class="card"><p class="tag" id="phase" tabindex="-1">${target} · ${phaseName}</p>
    <p class="score">${clubs[pair[0]]} ${score[0]} × ${score[1]} ${clubs[pair[1]]}</p>
    ${final ? `<p><strong>Campeão: ${clubs[table[0].id]}</strong></p>` : ""}
    <div class="match-playback" hidden><p class="match-clock" role="status"></p>
    <div class="actions"><button data-action="pause">Pausar partida</button>
    <button class="secondary" data-action="skip">Ver resumo agora</button></div></div>
    <div class="match-controls"><p class="guidance">${guidance}</p>
    ${phase === "finished" ? "" : `<label for="tactic">Postura da equipe</label><select id="tactic">
      ${tactics.map((name,index) => `<option value="${index}" ${index === tactic ? "selected" : ""}>${name}</option>`).join("")}</select>`}
    ${phase === "finished" ? "" : `<p class="muted tactic-help">${[
      "Fecha espaços e reduz suas chances de gol.",
      "Divide a atenção entre atacar e defender.",
      "Cria mais chances, mas deixa espaço para o rival.",
    ][tactic]}</p>
    <label for="instruction">Instrução para este tempo</label><select id="instruction">
    ${instructions.map(({name}, index) => `<option value="${index}" ${(game.instruction ?? 0) === index ? "selected" : ""}>${name}</option>`).join("")}
    </select><p class="muted tactic-help">${instruction.description}</p>`}
    <div class="actions"><button data-action="advance">${action}</button><button class="secondary" data-action="quiet">Parar narração</button></div></div></section>
    <section class="card"><h2>Rádio da partida</h2><ul class="match-log" aria-live="polite">${[...logs].reverse().map(log => `<li>${log}</li>`).join("")}</ul></section>
    <section class="card"><h2>Gestão do clube</h2><p>Caixa: <strong>${budget} moedas</strong></p>
    ${phase !== "pre" ? '<p class="muted">O treino e as contratações abrem no pré-jogo.</p>' : `
      <label for="market">Reforço fictício · 30 moedas</label><select id="market">${roles.map((role,id) => `<option value="${id}">${role}</option>`).join("")}</select>
      <div class="actions"><button data-action="sign" ${budget < 30 || roster.length >= 24 ? "disabled" : ""}>Contratar</button>
      <button class="secondary" data-action="rest" ${game.prepared ? "disabled" : ""}>Recuperar energia (+8)</button></div>`}</section>
    ${results}</div><div>
    <section class="card"><details ${phase === "interval" ? "open" : ""}><summary>Escalação ${phase === "interval" ? `· ${3-substitutions} trocas restantes` : ""}</summary>
       <ol class="roster">${formation}</ol></details></section>
    </div></div>
    <section class="card" ${section === "league" ? "" : "hidden"}><h2>Classificação</h2><table><thead><tr><th>Clube</th><th>Pts</th><th>J</th><th>V</th><th>SG</th></tr></thead>
    <tbody>${table.map((row,id) => `<tr ${row.id === club ? 'class="selected"' : ""}><th scope="row">${id + 1}. ${clubs[row.id]}</th>
    <td>${row.points}</td><td>${row.games}</td><td>${row.wins}</td><td>${row.balance}</td></tr>`).join("")}</tbody></table></section>
    <button class="secondary" data-action="reset" ${section === "club" ? "" : "hidden"}>Apagar carreira e recomeçar</button>`;
}

board.addEventListener("change", event => {
  const select = event.target;
  if (finishPlayback) return;
  if (select.id === "friendly-club") {
    const opponent = board.querySelector("#friendly-opponent");
    for (const option of opponent.options) option.disabled = option.value === select.value;
    if (opponent.value === select.value || !opponent.value) {
      opponent.value = select.value === "0" ? "1" : "0";
    }
    return;
  }
  if (select.id === "inspect-club") {
    inspectedClub = Number(select.value);
    render();
    board.querySelector("#inspect-club").focus();
    return;
  }
  if (select.id === "tactic") game.tactic = Number(select.value);
  else if (select.id === "instruction") game.instruction = Number(select.value);
  else if (select.dataset.slot !== undefined) {
    const slot = Number(select.dataset.slot);
    const incoming = Number(select.value);
    const outgoing = game.lineup[slot];
    game.lineup[slot] = incoming;
    if (game.phase === "interval") {
      game.substitutions++;
      game.replaced.push(outgoing);
      game.logs.push(`Intervalo · ${game.roster[incoming].name} entra no lugar de ${game.roster[outgoing].name}.`);
      narrate(["troca"]);
    }
  } else return;
  save();
  render();
  const replacement = document.getElementById(select.id);
  if (replacement) {
    const details = replacement.closest("details");
    if (details) details.open = true;
    replacement.focus();
  }
});

board.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (finishPlayback) {
    if (button.dataset.action === "skip") finishPlayback();
    return;
  }
  message.textContent = "";
  if (button.dataset.section) {
    section = button.dataset.section;
    render();
    board.querySelector('[aria-current="page"]')?.focus();
    return;
  }
  if (button.dataset.club !== undefined) {
    if (choosingClub) save();
    const id = Number(button.dataset.club);
    let saved;
    try { saved = JSON.parse(localStorage.getItem(`${saveKey}-club-${id}`)); } catch {}
    game = saved ?? newGame(id);
    choosingClub = false;
    section = "club";
    inspectedClub = undefined;
  }
  switch (button.dataset.action) {
    case "choose-club":
      choosingClub = true;
      render();
      board.querySelector("[data-club]").focus();
      return;
    case "cancel-choose":
      choosingClub = false;
      render();
      board.querySelector("[data-action='choose-club']").focus();
      return;
    case "friendly-start": {
      const club = Number(board.querySelector("#friendly-club").value);
      const opponent = Number(board.querySelector("#friendly-opponent").value);
      if (club === opponent) return;
      stopAudio();
      careerBeforeFriendly = game;
      game = newGame(club);
      game.friendlyOpponent = opponent;
      section = "match";
      break;
    }
    case "friendly-end":
      stopAudio();
      game = careerBeforeFriendly;
      careerBeforeFriendly = undefined;
      section = "club";
      break;
    case "simulate":
      playHalf(game);
      playHalf(game);
      section = "match";
      break;
    case "advance":
      if (game.phase === "finished") {
        stopAudio();
        if (careerBeforeFriendly) {
          game = careerBeforeFriendly;
          careerBeforeFriendly = undefined;
          section = "club";
        } else game = nextRound(game);
      } else {
        showHalf();
        return;
      }
      break;
    case "quiet":
      stopAudio();
      return;
    case "sign":
      if (signPlayer(game, Number(document.querySelector("#market").value))) {
        message.textContent = `${game.roster.at(-1).name} chegou ao elenco.`;
      }
      break;
    case "rest":
      game.prepared = true;
      for (const player of game.roster) player.energy = Math.min(100, player.energy + 8);
      message.textContent = "Energia recuperada antes da partida.";
      break;
    case "reset":
      if (!window.confirm("Apagar a carreira atual?")) return;
      stopAudio();
      try { localStorage.removeItem(`${saveKey}-club-${game.club}`); } catch {}
      game = null;
      break;
  }
  save();
  render();
  board.querySelector("#phase, [data-club]")?.focus();
});

render();
