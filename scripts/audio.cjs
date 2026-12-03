const {execFileSync} = require("node:child_process");
const {mkdirSync} = require("node:fs");
const {clubs, misses} = require("../web/league");

const phrases = {
  inicio: "Começa o primeiro tempo no estádio. A equipe de casa troca passes no campo de defesa, buscando espaços na marcação adversária. O camisa oito recebe no círculo central, gira e faz o lançamento para a ponta direita. O atacante domina a bola próximo à linha lateral, encara o marcador e recua o jogo para o meio-campo. A posse de bola segue controlada pela equipe mandante, que avança em bloco até a intermediária. O meia arrisca o passe em profundidade para a grande área, mas o zagueiro se antecipa e faz o corte de cabeça para a linha de fundo. É escanteio para o time da casa.",
  segundo: "Começa o segundo tempo. A equipe visitante fica com a bola e troca passes no meio-campo. O lateral sobe pela esquerda, recebe perto da linha e toca por dentro. O meia domina de costas, gira e abre o jogo para a direita. O atacante tenta o cruzamento na altura da marca do pênalti, mas a defesa se antecipa e afasta o perigo.",
  bavi: "É dia de clássico baiano. Bahia e Vitória já estão em campo.",
  intervalo: "Fim do primeiro tempo. Hora de ajustar o time!",
  fim: "Apitou! Fim de jogo!",
  troca: "Tem jogador novo em campo!",
};
misses.forEach((half, index) => half.forEach((line, id) => {
  phrases[`lance-${index}-${id}`] = line.charAt(0).toUpperCase() + line.slice(1);
}));
const goalMoves = [
  "O camisa oito encontra espaço e enfia a bola entre os zagueiros. O atacante chega antes do goleiro e bate no canto.",
  "A jogada começa pela ponta direita. O lateral cruza rasteiro, e o atacante se antecipa à marcação para bater de primeira.",
  "O time troca passes na entrada da área. O meia domina, ajeita a bola e acerta o chute no canto.",
];
goalMoves.forEach((move, id) => { phrases[`jogada-${id}`] = move; });
clubs.forEach((club, id) => {
  const name = club === "Atlético-MG" ? "Atlético Mineiro" : club;
  phrases[`gol-${id}`] = `Gol! A bola tá na rede! Marca ${name}!`;
});

const clipIds = process.argv.slice(2);
const selected = clipIds.length
  ? Object.fromEntries(clipIds.map(id => {
    if (!Object.hasOwn(phrases, id)) throw new Error(`Clipe desconhecido: ${id}`);
    return [id, phrases[id]];
  }))
  : phrases;

mkdirSync("web/audio", {recursive: true});
// Com piper-tts em build/piper-env e a voz Faber em build/voice/faber.onnx.
execFileSync("build/piper-env/bin/python", ["-c", `
import json
import sys
import wave
from piper import PiperVoice, SynthesisConfig

voice = PiperVoice.load("build/voice/faber.onnx")
config = SynthesisConfig(length_scale=0.91)
for key, phrase in json.load(sys.stdin).items():
    with wave.open(f"build/voice/{key}.wav", "wb") as output:
        voice.synthesize_wav(phrase, output, syn_config=config)
`], {input: JSON.stringify(selected), stdio: ["pipe", "inherit", "inherit"]});
for (const id of Object.keys(selected)) {
  const wav = `build/voice/${id}.wav`;
  execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", wav,
    "-af", "apad=pad_dur=0.18,alimiter", "-ac", "1", "-ar", "24000", "-b:a", "48k",
    `web/audio/${id}.mp3`]);
}
