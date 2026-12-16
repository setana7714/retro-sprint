// 게임 규칙: 화면, 소리와 무관한 순수 로직
export const DISTANCE = 100;
export const LEVELS = {
  easy: { label: '동네 대회', time: 15.0 },
  normal: { label: '전국 대회', time: 12.3 },
  hard: { label: '세계 대회', time: 10.6 },
};

const SET_AT = 1.2;            // 차렷 시점(초)
export const GO_AT_MIN = 2.4;  // 가장 이른 출발 신호(초)
const GO_RANDOM = 1.4;
const BOOST = 1.6;             // 한 번 누를 때 가속
const DRAG = 0.6;              // 초당 감속 비율
export const MAX_SPEED = 14;   // m/s
const CPU_RAMP = 1.2;          // CPU 가속 시간 상수
// 레인 순서대로, 가장 빠른 CPU보다 몇 초 늦게 들어오는지
const CPU_GAPS = [1.3, 0.4, 0, 0.8, 1.9];

// target초에 정확히 100m를 통과하는 가속 곡선
export function cpuDistance(t, target) {
  const curve = (x) => x - CPU_RAMP * (1 - Math.exp(-x / CPU_RAMP));
  return t <= 0 ? 0 : (DISTANCE * curve(t)) / curve(target);
}

export function createRace(level, random = Math.random) {
  return {
    level,
    random,
    phase: 'idle', // idle | ready | set | go | done | foul
    clock: 0,      // 출발 준비부터 흐른 시간
    goAt: 0,
    time: 0,       // 출발 신호 이후 시간
    player: { dist: 0, speed: 0 },
    cpus: CPU_GAPS.map((gap) => ({ dist: 0, time: LEVELS[level].time + gap })),
    playerTime: null,
    rank: null,
    won: null,
  };
}

export function start(race) {
  race.phase = 'ready';
  race.goAt = GO_AT_MIN + race.random() * GO_RANDOM;
}

export function tap(race) {
  if (race.phase === 'ready' || race.phase === 'set') {
    race.phase = 'foul';
  } else if (race.phase === 'go') {
    const p = race.player;
    p.speed += BOOST * (1 - p.speed / MAX_SPEED);
  }
}

export function update(race, dt) {
  if (race.phase === 'ready' || race.phase === 'set') {
    race.clock += dt;
    if (race.clock >= race.goAt) race.phase = 'go';
    else if (race.clock >= SET_AT) race.phase = 'set';
    return;
  }
  if (race.phase !== 'go') return;

  const p = race.player;
  const before = p.dist;
  race.time += dt;
  p.speed -= p.speed * DRAG * dt;
  p.dist += p.speed * dt;
  for (const cpu of race.cpus) cpu.dist = cpuDistance(race.time, cpu.time);

  if (p.dist >= DISTANCE) {
    // 결승선을 넘은 순간을 프레임 사이에서 보간
    race.playerTime = race.time - dt * ((p.dist - DISTANCE) / (p.dist - before));
    race.rank = 1 + race.cpus.filter((cpu) => cpu.time <= race.playerTime).length;
    race.won = race.rank === 1;
    race.phase = 'done';
  }
}
