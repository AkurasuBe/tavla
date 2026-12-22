type Effect = "move" | "capture" | "off" | "dice" | "win" | "end";
type Preferences = { volume: number; sound: boolean; speed: number };
let ctx: AudioContext | undefined, master: GainNode | undefined;
let current: AudioBufferSourceNode | undefined;
let envelope: GainNode | undefined;

// Each strike excites a low wooden body and a few rapidly damped overtones.
// Only the interval between impacts follows the dice animation speed.
export function renderEffect(effect: Effect, rate: number, speed: number) {
  const duration =
    effect === "dice"
      ? 0.66 / speed + 0.12
      : effect === "win" || effect === "end"
        ? 0.58
        : 0.24;
  const out = new Float32Array(Math.ceil(duration * rate));
  function knock(
    at: number,
    frequency: number,
    force: number,
    decay = 68,
    brightness = 1,
  ) {
    const start = Math.round(at * rate);
    const f = frequency * (0.98 + Math.random() * 0.04);
    let noise = 0,
      soft = 0;
    for (let i = 0; i < (rate * 7) / decay && start + i < out.length; i++) {
      const t = i / rate,
        phase = 2 * Math.PI * f * t;
      noise += (Math.random() * 2 - 1 - noise) * (1 - Math.exp(-9500 / rate));
      soft += (noise - soft) * (1 - Math.exp(-10800 / rate));
      const body =
        0.43 *
        Math.sin(phase + 0.24 * (1 - Math.exp(-180 * t))) *
        Math.exp(-decay * t);
      const contact =
        0.27 * Math.sin(phase * 1.72 + 0.7) * Math.exp(-decay * t * 1.45) +
        0.17 * Math.sin(phase * 3.13) * Math.exp(-decay * t * 2.7) +
        0.44 * soft * Math.exp(-190 * t);
      out[start + i] +=
        force * (1 - Math.exp(-1800 * t)) * (body + brightness * contact);
    }
  }
  function tone(at: number, hz: number, volume: number) {
    const start = Math.round(at * rate);
    for (let i = 0; i < out.length - start; i++) {
      const t = i / rate,
        a = 2 * Math.PI * hz * t;
      out[start + i] +=
        volume *
        (1 - Math.exp(-155 * t)) *
        Math.exp(-15 * t) *
        (Math.sin(a) + 0.18 * Math.sin(a * 2) * Math.exp(-14 * t));
    }
  }
  switch (effect) {
    case "move":
      knock(0, 296, 0.74, 77);
      break;
    case "capture":
      knock(0, 423, 0.47, 98);
      knock(0.053, 215, 0.78, 56, 0.82);
      break;
    case "off":
      knock(0, 345, 0.56, 65);
      knock(0.058, 501, 0.22, 78, 0.75);
      break;
    case "dice":
      for (const [d, f] of [
        [0.59, 425],
        [0.655, 530],
      ]) {
        knock((0.08 * d) / speed, f, 0.18, 115);
        knock((0.48 * d) / speed, f, 0.49, 88);
        knock((0.83 * d) / speed, f * 0.91, 0.26, 103);
        knock(d / speed, f, 0.12, 115);
      }
      break;
    case "win":
      tone(0, 392, 0.18);
      tone(0.094, 493.88, 0.16);
      tone(0.19, 587.33, 0.16);
      break;
    case "end":
      tone(0, 329.63, 0.15);
      tone(0.12, 261.63, 0.13);
      break;
  }
  return out;
}
export function setVolume(prefs: Preferences) {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(
    prefs.sound ? prefs.volume / 100 : 0,
    ctx.currentTime,
    0.009,
  );
}
export function sound(effect: Effect, prefs: Preferences) {
  if (!prefs.sound || !prefs.volume) return;
  try {
    ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (!master) {
      master = ctx.createGain();
      master.gain.value = prefs.volume / 100;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const samples = renderEffect(effect, ctx.sampleRate, prefs.speed);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    const now = ctx.currentTime;
    // Crossfade rapid taps instead of stacking their peaks.
    if (current && envelope) {
      envelope.gain.setTargetAtTime(0, now, 0.004);
      current.stop(now + 0.025);
    }
    current = ctx.createBufferSource();
    envelope = ctx.createGain();
    current.buffer = buffer;
    current.connect(envelope).connect(master);
    current.start(now);
  } catch {
    /* Playing remains possible when browser audio is unavailable. */
  }
}
