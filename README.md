# 레트로 100M

스페이스바를 연타해서 CPU 선수 5명과 겨루는 8비트 100m 게임입니다.

**▶ 플레이: https://setana7714.github.io/retro-sprint/**

## 조작

| 입력 | 동작 |
| --- | --- |
| 스타트 버튼 / Enter | 출발 준비 |
| 스페이스바 연타 (모바일: 달리기 버튼·화면 터치) | 달리기 |
| ← → | 난이도 (동네 / 전국 / 세계 대회) |
| M | 소리 켜기/끄기 |

"출발!" 신호 전에 누르면 부정출발입니다. 최고기록은 이 브라우저에 난이도별로 저장됩니다.

## 개발

```
npm test                      # 게임 규칙 테스트
python -m http.server 8765    # http://localhost:8765
```

글꼴은 [Galmuri](https://github.com/quiple/galmuri)를 사용합니다.
