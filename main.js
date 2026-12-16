import { createRace, start, tap, update, LEVELS, DISTANCE, MAX_SPEED } from './logic.js';
import { sound, toggleMute } from './sound.js';

const W = 320;
const H = 180;
const PX_PER_M = 24;
const PLAYER_X = 80;
const STEP = 1 / 120;
const FONT = 'Galmuri11, monospace';
const RUNNERS = 6;
const TRACK_TOP = 76;
const LANE_H = 17;
const TRACK_H = RUNNERS * LANE_H;
const PLAYER_LANE = RUNNERS - 1; // 맨 앞 레인: 다른 선수에게 가려지지 않는다
// 선수 그림(28px)의 발끝이 레인 아래에 닿는 y 좌표
const laneY = (lane) => TRACK_TOP + (lane + 1) * LANE_H - 29;

const canvas = document.getElementById('screen');
const g = canvas.getContext('2d');
const levelButtons = [...document.querySelectorAll('[data-level]')];
const levelKeys = Object.keys(LEVELS);

// ---------- 저장 (사생활 보호 모드 등에서 실패해도 무시) ----------
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* 저장 생략 */ } };
const bestOf = (level) => Number(load(`sprint-best-${level}`)) || null;

let level = levelKeys.includes(load('sprint-level')) ? load('sprint-level') : 'easy';
let race = createRace(level);
let newRecord = false;
let stride = 0;      // 달리기 동작 위상
let cpuStride = 0;

function selectLevel(next) {
  if (!['idle', 'done', 'foul'].includes(race.phase)) return;
  level = next;
  save('sprint-level', level);
  race = createRace(level);
  for (const b of levelButtons) b.setAttribute('aria-pressed', String(b.dataset.level === level));
}

const canStart = () => ['idle', 'done', 'foul'].includes(race.phase);

// 스타트: 직접 눌러야만 출발 준비가 시작된다
function begin() {
  if (!canStart()) return;
  race = createRace(level);
  newRecord = false;
  stride = cpuStride = 0;
  start(race);
  sound.ready();
}

// 달리기: 경기 중의 연타만 처리한다
function press() {
  const before = race.phase;
  tap(race);
  if (race.phase === 'go') sound.step(race.player.speed);
  else if (before !== race.phase) sound.foul();
}

// ---------- 입력 ----------
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) press(); // 꾹 누르기는 연타로 치지 않는다
  } else if (e.key === 'Enter') {
    e.preventDefault(); // 포커스된 버튼이 함께 눌리지 않게 한다
    if (!e.repeat) begin();
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    const i = levelKeys.indexOf(level) + (e.code === 'ArrowRight' ? 1 : -1);
    if (levelKeys[i]) selectLevel(levelKeys[i]);
  } else if (e.code === 'KeyM') {
    mute();
  }
});
// 버튼에 포커스가 있어도 스페이스가 클릭으로 중복 처리되지 않게 한다
addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });

for (const el of [canvas, document.getElementById('run')]) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
}
const startButton = document.getElementById('start');
startButton.addEventListener('click', begin);
for (const b of levelButtons) b.addEventListener('click', () => selectLevel(b.dataset.level));

const muteButton = document.getElementById('mute');
function mute() {
  muteButton.textContent = toggleMute() ? '소리 꺼짐' : '소리 켜짐';
}
muteButton.addEventListener('click', mute);

// ---------- 진행 ----------
function step() {
  const before = race.phase;
  update(race, STEP);
  if (before !== race.phase) {
    if (race.phase === 'set') sound.set();
    if (race.phase === 'go') sound.gun();
    if (race.phase === 'done') finish();
  }
  if (race.phase === 'go') {
    stride += race.player.speed * STEP * 1.6;
    cpuStride += STEP * 14;
  }
}

function finish() {
  const best = bestOf(level);
  if (!best || race.playerTime < best) {
    save(`sprint-best-${level}`, race.playerTime.toFixed(3));
    newRecord = true;
  }
  (race.won ? sound.win : sound.lose)();
}

// ---------- 그리기 ----------
// 선수 픽셀 그림: h 머리, s 피부, c 유니폼, p 바지, k 신발
const HEAD = [
  '....hhh.....',
  '...hhhhh....',
  '...hssss....',
  '....sss.....',
];
const POSES = {
  stand: [...HEAD,
    '...cccc.....', '..scccs.....', '..scccs.....', '..s.cc.s....',
    '....pppp....', '....p..p....', '....s..s....', '....s..s....',
    '....s..s....', '....kk.kk...'],
  run0: [...HEAD,
    '...cccc.....', '..ccccccs...', '.s.ccc..s...', 's..ccc......',
    '...pppp.....', '..pp..ppp...', '.ss.....ss..', 'ss.......s..',
    'k........s..', '.........kk.'],
  run1: [...HEAD,
    '...cccc.....', '..scccc.....', '..scccss....', '...ccc......',
    '...pppp.....', '....pppp....', '...ss..s....', '.kss...s....',
    '.k.....s....', '.......kk...'],
  run2: [...HEAD,
    '...cccc.....', '...cccc.....', '...ccs......', '...ccss.....',
    '...ppp......', '...pppp.....', '....s.ss....', '....s..kk...',
    '....s.......', '....kk......'],
  crouch: [
    '............', '............', '............', '............',
    '........hh..', '.......hhhh.', '....cccsss..', '..ppccccs...',
    '.ppppcc.s...', '.pp.ss..s...', '.s...s..s...', 'ss..ss..s...',
    's...s...s...', 'k..kk...s...'],
};
const RUN_CYCLE = ['run0', 'run1', 'run2', 'run1'];
const PLAYER_COLORS = { h: '#3a2418', s: '#f2b98a', c: '#e83b3b', p: '#f4f4f4', k: '#ffd23f' };
const CPU_COLORS = [
  { h: '#111111', s: '#b9794f', c: '#2f7df0', p: '#10194a', k: '#f4f4f4' },
  { h: '#d9a441', s: '#f7cda6', c: '#2fbf5f', p: '#f4f4f4', k: '#111111' },
  { h: '#111111', s: '#7a4a2e', c: '#ffd23f', p: '#1f6b3a', k: '#e83b3b' },
  { h: '#8a3b1c', s: '#f2b98a', c: '#9f5ae8', p: '#111111', k: '#4fd1c5' },
  { h: '#222222', s: '#e0a878', c: '#f4f4f4', p: '#2f7df0', k: '#ff8a3d' },
];

function sprite(pose, colors, x, y) {
  POSES[pose].forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] === '.') continue;
      g.fillStyle = colors[row[dx]];
      g.fillRect(Math.round(x) + dx * 2, y + dy * 2, 2, 2);
    }
  });
}

function rect(color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

function text(str, x, y, { size = 11, color = '#fff', align = 'center' } = {}) {
  g.font = `${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = '#000';
  g.fillText(str, x + 1, y + 1);
  g.fillStyle = color;
  g.fillText(str, x, y);
}

const CROWD = ['#ffd23f', '#e0457b', '#4fd1c5', '#f4f4f4', '#9f7aea', '#f2b98a'];

function background(camera) {
  rect('#5fb4f5', 0, 0, W, 40);
  // 구름은 천천히 흐른다
  for (let i = 0; i < 4; i++) {
    const x = ((i * 110 - camera * 0.1) % 440 + 440) % 440 - 50;
    rect('#fff', x, 24 + (i % 2) * 8, 28, 6);
    rect('#fff', x + 6, 20 + (i % 2) * 8, 14, 4);
  }
  // 관중석
  rect('#39345f', 0, 38, W, 24);
  const scroll = camera * 0.5;
  const first = Math.floor(scroll / 8);
  const cheering = race.phase === 'go' || race.phase === 'done';
  const beat = Math.floor(performance.now() / 160);
  for (let i = first; i < first + 42; i++) {
    for (let row = 0; row < 3; row++) {
      const seed = Math.abs(i * 7 + row * 13);
      const jump = cheering && (seed + beat) % 5 === 0 ? 2 : 0;
      const x = i * 8 - scroll + (row % 2) * 4;
      rect(CROWD[seed % CROWD.length], x, 42 + row * 7 - jump, 4, 4);
    }
  }
  rect('#e8e6ff', 0, 62, W, 3);
  rect('#2f9e55', 0, 65, W, TRACK_TOP - 65);
  rect('#c2543a', 0, TRACK_TOP, W, TRACK_H);
  rect('#2f9e55', 0, TRACK_TOP + TRACK_H, W, H - TRACK_TOP - TRACK_H);
  for (let i = 0; i <= RUNNERS; i++) rect('#f4f4f4', 0, TRACK_TOP + i * LANE_H, W, 1);
}

function markers(camera) {
  for (let m = 0; m <= DISTANCE; m += 10) {
    const x = m * PX_PER_M - camera + PLAYER_X + 20;
    if (x < -20 || x > W + 20) continue;
    if (m === DISTANCE) {
      // 체크무늬 결승선
      for (let i = 0; i * 4 < TRACK_H; i++) {
        const size = Math.min(4, TRACK_H - i * 4);
        rect(i % 2 ? '#000' : '#fff', x, TRACK_TOP + i * 4, 4, size);
        rect(i % 2 ? '#fff' : '#000', x + 4, TRACK_TOP + i * 4, 4, size);
      }
      text('FINISH', x + 4, 70, { color: '#ffd23f' });
    } else {
      rect('#e88f7a', x, TRACK_TOP + 1, 2, TRACK_H - 1);
      text(m === 0 ? 'START' : `${m}m`, x, 70);
    }
  }
}

function hud() {
  rect('#14102b', 0, 0, W, 17);
  const shown = race.playerTime ?? race.time;
  text(`${shown.toFixed(2)}초`, 4, 9, { align: 'left', color: '#ffd23f' });
  const best = bestOf(level);
  text(`최고 ${best ? best.toFixed(2) : '--.--'}`, W - 4, 9, { align: 'right' });
  // 전체 코스에서의 위치
  rect('#4a4480', 90, 8, 140, 2);
  const mark = (dist, color, y) => rect(color, 90 + Math.min(dist / DISTANCE, 1) * 136, y, 4, 5);
  race.cpus.forEach((cpu, i) => mark(cpu.dist, CPU_COLORS[i].c, 3));
  mark(race.player.dist, PLAYER_COLORS.c, 9);
  // 속도 게이지
  const bars = Math.round((race.player.speed / MAX_SPEED) * 20);
  text('속도', 4, 25, { align: 'left' });
  for (let i = 0; i < 20; i++) {
    const color = i >= bars ? '#2c2557' : i < 9 ? '#4fd1c5' : i < 14 ? '#ffd23f' : '#e0457b';
    rect(color, 30 + i * 5, 21, 4, 8);
  }
}

// 선수들이 보이도록 화면 위쪽에만 띄운다
function banner(title, lines, color) {
  rect('rgba(10,8,30,0.94)', 30, 18, W - 60, 24 + lines.length * 12);
  text(title, W / 2, 30, { size: 22, color });
  lines.forEach((line, i) => text(line, W / 2, 47 + i * 12));
}

function draw() {
  const { phase, player, cpus } = race;
  const camera = player.dist * PX_PER_M;
  background(camera);
  markers(camera);

  const poseOf = (moving, s) => {
    if (phase === 'set') return 'crouch';
    return phase === 'go' && moving ? RUN_CYCLE[Math.floor(s) % 4] : 'stand';
  };
  // 뒤 레인부터 그려야 앞 선수가 위에 겹친다
  cpus.forEach((cpu, lane) => {
    const x = PLAYER_X + (cpu.dist - player.dist) * PX_PER_M;
    sprite(poseOf(true, cpuStride + lane), CPU_COLORS[lane], x, laneY(lane));
  });
  sprite(poseOf(player.speed > 0.5, stride), PLAYER_COLORS, PLAYER_X, laneY(PLAYER_LANE));
  text('나', PLAYER_X - 8, laneY(PLAYER_LANE) + 16, { color: '#ffd23f' });
  hud();

  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  const again = blink ? '스타트 버튼 / Enter로 다시 도전' : ' ';
  startButton.disabled = !canStart();
  if (phase === 'idle') {
    banner('100M 달리기', [`${LEVELS[level].label} · 6명 · 1등 CPU ${LEVELS[level].time.toFixed(2)}초`, blink ? '스타트 버튼 / Enter를 누르세요' : ' '], '#ffd23f');
  } else if (phase === 'ready') {
    text('제자리에...', W / 2, 50, { size: 22 });
  } else if (phase === 'set') {
    text('차렷...', W / 2, 50, { size: 22, color: '#ffd23f' });
  } else if (phase === 'go' && race.time < 0.8) {
    text('출발!', W / 2, 50, { size: 33, color: '#ff5a5a' });
  } else if (phase === 'foul') {
    banner('부정출발!', ['출발 신호를 기다리세요', again], '#ff5a5a');
  } else if (phase === 'done') {
    const time = race.playerTime.toFixed(2);
    banner(race.won ? '우승!' : `${race.rank}위`, [
      newRecord ? `${time}초 ★ 새 최고기록! ★` : `${time}초 · 1등 CPU ${LEVELS[level].time.toFixed(2)}초`,
      again,
    ], race.won ? '#ffd23f' : '#a9a3d6');
  }
}

let last = performance.now();
let pending = 0;
function frame(now) {
  // 탭이 멈췄다 돌아와도 한꺼번에 건너뛰지 않도록 제한
  pending += Math.min((now - last) / 1000, 0.25);
  last = now;
  while (pending >= STEP) { step(); pending -= STEP; }
  draw();
  requestAnimationFrame(frame);
}

selectLevel(level);
requestAnimationFrame(frame);
