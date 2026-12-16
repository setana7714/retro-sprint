// 파일 없이 만드는 8비트 효과음
let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function beep(freq, duration, { type = 'square', volume = 0.08, delay = 0 } = {}) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration);
  } catch {
    // 소리를 지원하지 않아도 게임은 계속된다
  }
}

const jingle = (notes, gap) => notes.forEach((f, i) => beep(f, gap * 1.5, { delay: i * gap }));

export const sound = {
  ready: () => beep(440, 0.2),
  set: () => beep(440, 0.2),
  gun: () => { beep(880, 0.4); beep(110, 0.25, { type: 'sawtooth', volume: 0.15 }); },
  step: (speed) => beep(120 + speed * 18, 0.05, { type: 'triangle', volume: 0.12 }),
  foul: () => jingle([220, 165, 110], 0.18),
  win: () => jingle([523, 659, 784, 1047, 784, 1047], 0.11),
  lose: () => jingle([392, 330, 262, 196], 0.18),
};
