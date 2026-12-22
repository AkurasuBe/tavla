let ctx: AudioContext;
function rollSound(audio: AudioContext, speed: number) {
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(2, Math.ceil(rate * 0.8), rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  // The two landing sequences follow the bounce keyframes in style.css.
  for (const [duration, pan] of [
    [0.59, -0.22],
    [0.655, 0.22],
  ]) {
    for (const [phase, force] of [
      [0.07, 0.24],
      [0.48, 1],
      [0.83, 0.54],
      [1, 0.23],
    ]) {
      const start = Math.round(
        (phase * duration + Math.random() * 0.008) * rate,
      );
      const pitch = 0.93 + Math.random() * 0.14;
      const gain = force * (0.85 + Math.random() * 0.15);
      let noise = 0;
      for (let i = 0; i < rate * 0.11; i++) {
        const t = i / rate;
        const angle = 2 * Math.PI * t;
        noise += 0.42 * (Math.random() * 2 - 1 - noise);
        const click =
          (0.47 * noise + 0.13 * Math.sin(angle * 2180 * pitch)) *
          Math.exp(-t * 440);
        const wood =
          0.14 * Math.sin(angle * 243) * Math.exp(-t * 65) +
          0.19 * Math.sin(angle * 468 * pitch) * Math.exp(-t * 103) +
          0.12 * Math.sin(angle * 827 * pitch) * Math.exp(-t * 167);
        const sample = gain * (click + wood) * Math.min(1, t * 4600);
        left[start + i] += sample * (1 - pan);
        right[start + i] += sample * (1 + pan);
      }
    }
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = speed;
  source.connect(audio.destination);
  source.start();
}
export function sound(roll = false, speed = 1) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    if (roll) return rollSound(ctx, speed);
    for (const dt of [0, 0.045]) {
      const b = ctx.createBuffer(
          1,
          Math.floor(ctx.sampleRate * 0.09),
          ctx.sampleRate,
        ),
        a = b.getChannelData(0);
      const f = 540;
      for (let i = 0; i < a.length; i++) {
        const t = i / b.sampleRate;
        a[i] =
          (0.35 * (Math.random() - 0.5) +
            0.28 * Math.sin(6.28 * f * t) +
            0.18 * Math.sin(10 * f * t)) *
          Math.exp(-t * 74);
      }
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(ctx.destination);
      src.start(ctx.currentTime + dt);
    }
  } catch {}
}
