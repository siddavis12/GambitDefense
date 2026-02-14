# Gambit Defense

체스 + 포커 하이브리드 로그라이크 턴제 라인 디펜스 웹 게임

## 기술 스택
- 언어: TypeScript 5.9 (strict 모드)
- 프레임워크: Phaser 3.90
- 빌드: Vite 7.3
- 데이터 파싱: PapaParse 5.5
- 패키지 관리: npm

## 주요 명령어
- 설치: `npm install --legacy-peer-deps`
- 개발: `npm run dev` (localhost:3000, 자동 브라우저 오픈)
- 빌드: `npx tsc && npx vite build`
- 타입 체크: `npx tsc --noEmit`

## 디렉토리 구조
- `src/main.ts` - Phaser 게임 인스턴스 생성 (1024x768, FIT 스케일)
- `src/models/types.ts` - 공유 타입/인터페이스 (모든 모듈의 계약)
- `src/config/ConfigManager.ts` - 싱글턴 CSV 데이터 로더
- `src/managers/` - GridManager, CardManager, BindingManager, WaveManager, TurnManager
- `src/engine/` - MovementLogic, CombatEngine, EnemyAI
- `src/scenes/` - BootScene(CSV 로드), GameScene(메인 루프), GameOverScene
- `public/data/` - 11개 CSV 밸런스 데이터 파일

## 코딩 컨벤션
- 들여쓰기: 2칸 스페이스
- 세미콜론: 없음 (ASI 의존)
- 문자열: 쌍따옴표
- 주석 언어: 한국어
- 경로 alias: `@/` -> `src/` (tsconfig paths + vite alias)
- 네이밍: 클래스 PascalCase, 함수/변수 camelCase, 타입/인터페이스 PascalCase

## 핵심 설계 원칙
- 모든 밸런스 수치는 CSV에서 로드 (하드코딩 절대 금지)
- ConfigManager 싱글턴으로 CSV 데이터 접근
- types.ts의 인터페이스가 모듈 간 계약 역할
- 게임 해상도: 1024x768, 배경색 #1a1a2e

## CSV 데이터 파일 (public/data/)
| 파일 | 용도 |
|------|------|
| draw_table.csv | 웨이브별 턴당 드로우 수 |
| class_table.csv | 클래스(melee/ranged/tank/healer) 스탯 배율 |
| hand_synergy_table.csv | 포커 족보 배율 |
| flush_skill_table.csv | 플러시 스킬 데이터 |
| player_piece_table.csv | 플레이어 기물 기본 스탯 |
| starting_formation.csv | 초기 배치 위치 |
| king_table.csv | 킹 라이프 시스템 |
| enemy_piece_table.csv | 적 기물 스탯 |
| enemy_wave_table.csv | 웨이브별 적 구성 |
| card_pack_table.csv | 웨이브 보상 카드팩 |
| combat_formula.csv | 전투 공식 상수 |

## 턴 진행 순서
draw -> binding -> player_action -> healer_heal -> enemy_move -> enemy_attack -> death_check -> wave_clear_check
