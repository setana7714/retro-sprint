import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, start, tap, update, cpuDistance, LEVELS, GO_AT_MIN } from './logic.js';

const STEP = 1 / 120;

// 초당 rate번 연타하며 결승까지 진행
function run(rate, level = 'normal') {
  const race = createRace(level, () => 0);
  start(race);
  while (race.phase !== 'go') update(race, STEP);
  let next = 0.15;
  while (race.phase === 'go' && race.time < 60) {
    update(race, STEP);
    if (rate && race.time >= next) { tap(race); next += 1 / rate; }
  }
  return race;
}

test('제자리에 → 차렷 → 출발 순서로 진행한다', () => {
  const race = createRace('easy', () => 0);
  start(race);
  const seen = [race.phase];
  for (let t = 0; t < GO_AT_MIN + 0.1; t += STEP) {
    update(race, STEP);
    if (seen.at(-1) !== race.phase) seen.push(race.phase);
  }
  assert.deepEqual(seen, ['ready', 'set', 'go']);
});

test('출발 신호 전에 누르면 부정출발', () => {
  const race = createRace('easy', () => 0);
  start(race);
  tap(race);
  assert.equal(race.phase, 'foul');
});

test('누르지 않으면 선수는 움직이지 않는다', () => {
  const race = run(0);
  assert.equal(race.player.dist, 0);
});

test('빨리 연타할수록 기록이 좋아진다', () => {
  const slow = run(5).playerTime;
  const mid = run(8).playerTime;
  const fast = run(12).playerTime;
  assert.ok(slow > mid && mid > fast, `${slow} ${mid} ${fast}`);
  assert.ok(fast > 9 && slow < 18, `${slow} ${fast}`);
});

test('CPU는 난이도별 목표 기록에 100m를 통과한다', () => {
  for (const { time } of Object.values(LEVELS)) {
    assert.ok(Math.abs(cpuDistance(time, time) - 100) < 0.01);
  }
});

test('연타가 빠르면 승리, 느리면 패배', () => {
  assert.equal(run(12, 'normal').won, true);
  assert.equal(run(4, 'hard').won, false);
});
