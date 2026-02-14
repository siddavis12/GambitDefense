# [PRD] Project: Gambit Defense (MVP Prototype)

## 1. 개요 (Project Overview)

* **장르:** 로그라이크 턴제 라인 디펜스 (Chess + Poker Hybrid)
* **핵심 가치:** 체스의 공간 전술과 포커의 수치적 성장을 결합한 도파민 기반 전략 게임. 발라트로의 "덱을 맞추는 과정에서 랜덤성이 폭발적 시너지를 만드는 쾌감"을 핵심 레퍼런스로 삼는다.
* **플랫폼:** Web
* **MVP 목표:** 아래 명시된 전체 게임 룰이 정상 작동하는지 검증. 연출, 밸런스 최적화, 메타 진행은 MVP 이후 단계에서 다룬다.

---

## 2. 게임 루프 (Core Game Loop)

1. **드로우(Draw):** 매 턴 시작 시 카드 풀에서 카드를 공급받는다. 공급 장수는 웨이브 진행에 따라 점진적으로 증가한다.
2. **바인딩(Binding):** 아군 기물의 카드 슬롯(최대 5칸)에 드로우한 카드를 장착한다. 바인딩은 **누적 방식**이며, 한번 장착한 카드는 해당 런이 끝날 때까지 유지된다.
3. **이동 및 공격(Action):** 아군 기물을 체스 룰에 따라 이동시켜 적을 공격한다.
4. **턴 종료(End Turn):** 적 기물들이 하단으로 전진하고 공격한다.
5. **웨이브 클리어(Wave Clear):** 현재 웨이브의 적을 모두 처치하면 새 카드 팩을 획득한다.
6. **패배 조건:** 아군 킹의 체력이 0이 되면 게임 오버.

---

## 3. 핵심 시스템 상세 스펙 (Functional Specs)

### 3.1 카드 시스템

#### 3.1.1 카드 구성

표준 포커 덱(52장)을 기본으로 사용한다. 문양 4종 × 랭크 13종(A~K).

#### 3.1.2 카드 공급

카드 공급은 웨이브 단위로 이루어진다. 각 웨이브 시작 시 새 카드 팩을 개봉하며, 해당 웨이브 동안 매 턴 일정 장수를 드로우한다. 턴당 드로우 장수는 웨이브가 진행될수록 점진적으로 증가한다.

플레이어는 자신의 덱에서 어떤 카드를 사용했고 어떤 카드가 남아 있는지를 추적(카드 카운팅)하여 전략적 판단에 활용할 수 있다. 카드 카운팅 정보는 UI에서 확인 가능하도록 한다.

#### 3.1.3 카드 바인딩 규칙

카드 바인딩은 **누적 방식**이다. 매 턴 드로우한 카드를 기존에 바인딩된 카드 위에 추가로 장착한다. 하스스톤의 마나 크리스탈이 매 턴 누적되는 것과 유사한 구조.

각 기물의 카드 슬롯은 최대 5칸이며, **첫 번째 슬롯(Slot 0)이 해당 기물의 클래스를 결정**한다.

**클래스 변경 규칙:** 첫 번째 슬롯의 카드를 교체하면 클래스가 변경되지만, 교체된 카드를 제외한 나머지 슬롯의 카드가 모두 소멸한다. 이는 클래스 전환에 대한 의미 있는 비용을 부여하여, "지금 탱커인데 힐러로 바꿀까? 대신 쌓아둔 족보가 날아가는데..."라는 전략적 딜레마를 만든다.

### 3.2 클래스 시스템 (Suit → Class)

기물의 첫 번째 슬롯에 바인딩된 카드의 **문양(Suit)**이 해당 기물의 클래스를 결정한다.

| 문양 | 클래스 | 기본 효과 |
| --- | --- | --- |
| ♠ 스페이드 | 전사 (Melee) | 공격력 배율 적용, 인접한 적 타격 |
| ◆ 다이아몬드 | 궁수 (Ranged) | 이동 경로상의 적을 저격 |
| ♣ 클로버 | 탱커 (Tank) | 체력 배율 적용, 적 전진 저지 (Block) |
| ♥ 하트 | 힐러 (Healer) | 턴 종료 시 주변 아군 체력 회복 |

상세 수치는 **섹션 6. 데이터 테이블**의 `class_table.csv`에서 관리한다.

### 3.3 포커 족보 시너지 (Hand Synergy)

한 기물에 바인딩된 카드 조합(최대 5장)에 따라 배율이 적용된다.

| 족보 | 조건 | 효과 |
| --- | --- | --- |
| One Pair | 같은 랭크 2장 | 효과 배율 적용 |
| Two Pair | 다른 랭크 페어 2조 | 효과 배율 적용 |
| Three of a Kind | 같은 랭크 3장 | 효과 배율 적용 |
| Straight | 연속 랭크 5장 | 이동 제약 해제 (해당 턴 퀸 이동) |
| Flush | 동일 문양 5장 | 클래스 고유 스킬 발동 |
| Full House | 3장 + 2장 | 효과 배율 적용 |
| Four of a Kind | 같은 랭크 4장 | 효과 배율 적용 |

상세 배율 수치는 `hand_synergy_table.csv`에서 관리한다.

**Flush 스킬 (클래스별):**

| 클래스 | Flush 발동 시 효과 |
| --- | --- |
| 전사 | 광역 공격 (주변 N칸 적 전체 타격) |
| 궁수 | 관통 저격 (일직선상 모든 적 타격) |
| 탱커 | 보호막 생성 (N턴간 피해 감소) |
| 힐러 | 전체 회복 (모든 아군 체력 회복) |

Flush 스킬 상세 수치는 `flush_skill_table.csv`에서 관리한다.

### 3.4 킹 시스템

킹은 보드 위에 존재하는 특수 기물이다.

- 킹은 체스 룰에 따라 이동 가능하다 (상하좌우 및 대각선 1칸).
- 킹에도 카드 바인딩이 가능하며, 클래스 시스템이 동일하게 적용된다.
- 킹의 체력이 0이 되면 게임 오버.
- 킹의 초기 위치는 보드 최하단 중앙이다.

킹의 초기 체력 및 기타 수치는 `king_table.csv`에서 관리한다.

### 3.5 아군 기물

- 게임 시작 시 킹 + 아군 기물 N개가 보드 하단에 배치된다.
- 모든 아군 기물은 체스 룰에 따른 이동 타입을 가진다 (Pawn, Knight, Bishop, Rook, Queen).
- 각 기물의 기본 스탯(체력, 공격력)은 체스 기물 타입에 따라 다르다.

아군 기물의 초기 배치, 기본 스탯은 `player_piece_table.csv`와 `starting_formation.csv`에서 관리한다.

### 3.6 적 시스템

#### 3.6.1 적 스폰

- 웨이브 시작 시 보드 최상단(1~2행)에서 적 체스 기물이 생성된다.
- 적의 종류, 수량, 스탯은 웨이브별로 다르다.

#### 3.6.2 적 이동

- 매 턴 종료 시 적 기물은 아래로 1칸 전진한다.
- 기물 특성에 따라 대각선 전진이 가능하다.

#### 3.6.3 적 공격

- 적이 아군 기물과 인접하면 공격한다.
- 적이 킹에게 도달하면 킹에게 직접 피해를 준다.

적의 웨이브별 구성, 스탯은 `enemy_wave_table.csv`와 `enemy_piece_table.csv`에서 관리한다.

### 3.7 전투 시스템

#### 3.7.1 데미지 계산

기본 데미지 = 기물 기본 공격력 × 클래스 배율 × 족보 배율 + 카드 랭크 보너스

카드 랭크 보너스 계산 방식: 바인딩된 카드의 랭크 합산을 기반으로 보너스를 산출한다. 구체적 공식은 `combat_formula.csv`에서 관리한다.

#### 3.7.2 회복 계산

힐러의 회복량 = 기본 회복력 × 족보 배율 + 카드 랭크 보너스

#### 3.7.3 턴 진행 순서

1. 플레이어 드로우
2. 플레이어 바인딩
3. 플레이어 이동 및 공격 (각 기물 순차 행동)
4. 힐러 회복 처리
5. 적 이동
6. 적 공격
7. 사망 판정 및 정리
8. 웨이브 클리어 판정

---

## 4. 웨이브 및 진행 구조

### 4.1 웨이브 구조

하나의 런은 여러 웨이브로 구성된다. 각 웨이브는 다음 흐름을 따른다.

1. 웨이브 시작 → 새 카드 팩 개봉 (덱에 카드 추가)
2. 해당 웨이브의 적 스폰 패턴에 따라 적 배치
3. 적을 모두 처치하면 웨이브 클리어
4. 다음 웨이브로 진행

### 4.2 카드 팩

웨이브 클리어 시 카드 팩을 획득한다. 카드 팩은 플레이어의 덱에 새 카드를 추가한다. 팩의 구성(장수, 랭크 범위 등)은 웨이브에 따라 다르다.

카드 팩 구성은 `card_pack_table.csv`에서 관리한다.

---

## 5. 기술 스택 (Tech Stack)

### 5.1 기술 선택 기준

이 프로젝트는 **빠른 웹 프로토타이핑**이 목표이다. 선택 기준은 다음과 같다.

- 브라우저에서 바로 실행되어 빌드/설치 없이 빠르게 테스트 가능할 것
- 2D 타일 기반 보드게임에 적합할 것
- CSV 파일을 런타임에 로드하여 밸런스 수치를 코드 수정 없이 변경할 수 있을 것
- AI 코딩 툴(Cursor, Claude 등)이 잘 지원하는 대중적 스택일 것

### 5.2 선택 스택

| 영역 | 기술 | 선택 이유 |
| --- | --- | --- |
| 게임 엔진 | **Phaser 3** | 2D 웹 게임에 특화. 타일맵, 스프라이트, 입력 처리, 씬 관리가 내장. 커뮤니티 레퍼런스가 풍부하여 AI 코딩 툴 호환성이 높음 |
| 언어 | **TypeScript** | 타입 안전성이 데이터 모델 기반 게임에 유리. Phaser 3 공식 지원 |
| 빌드 툴 | **Vite** | HMR(핫 모듈 리로드)로 코드 변경 시 즉시 반영. 설정이 최소화되어 프로토타이핑에 적합 |
| CSV 파싱 | **PapaParse** | 브라우저에서 CSV를 바로 파싱. 경량이며 TypeScript 호환 |
| 패키지 관리 | **npm** | 표준 |

### 5.3 프로젝트 구조

```
gambit-defense/
├── public/
│   └── data/                    # ★ CSV 데이터 테이블 (밸런스 수치)
│       ├── draw_table.csv
│       ├── class_table.csv
│       ├── hand_synergy_table.csv
│       ├── flush_skill_table.csv
│       ├── player_piece_table.csv
│       ├── starting_formation.csv
│       ├── king_table.csv
│       ├── enemy_piece_table.csv
│       ├── enemy_wave_table.csv
│       ├── card_pack_table.csv
│       └── combat_formula.csv
├── src/
│   ├── config/
│   │   └── ConfigManager.ts     # CSV 로드 및 파싱, 전역 데이터 접근
│   ├── scenes/
│   │   ├── BootScene.ts         # CSV 프리로드
│   │   ├── GameScene.ts         # 메인 게임 씬
│   │   └── GameOverScene.ts
│   ├── managers/
│   │   ├── GridManager.ts       # 8x8 보드 좌표 및 기물 위치
│   │   ├── CardManager.ts       # 덱, 드로우, 족보 판정, 카드 카운팅
│   │   ├── BindingManager.ts    # 카드 바인딩, 클래스 결정, 변경 패널티
│   │   ├── WaveManager.ts       # 웨이브 진행, 카드 팩 지급, 클리어 판정
│   │   └── TurnManager.ts       # 턴 진행 순서 관리
│   ├── engine/
│   │   ├── MovementLogic.ts     # 체스 기물별 유효 이동 경로
│   │   ├── CombatEngine.ts      # 데미지 계산, 회복 처리, 사망 판정
│   │   └── EnemyAI.ts           # 적 스폰, 이동, 공격 로직
│   ├── models/
│   │   └── types.ts             # Card, ChessPiece, GameState 등 인터페이스
│   └── main.ts                  # Phaser 게임 인스턴스 생성
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### 5.4 CSV 데이터 로딩 방식

게임 시작 시 `BootScene`에서 `public/data/` 디렉토리의 모든 CSV 파일을 프리로드한다. `ConfigManager`가 PapaParse로 각 CSV를 파싱하여 타입이 지정된 데이터 객체로 변환하고, 다른 매니저/엔진이 이를 참조한다.

**밸런스 수정 워크플로우:**
1. `public/data/` 폴더의 CSV 파일을 스프레드시트(구글 시트, 엑셀 등)이나 텍스트 에디터에서 열어서 수치를 수정
2. 저장 후 브라우저 새로고침 (Vite HMR이 자동 반영)
3. 즉시 변경된 수치로 게임 테스트

이 워크플로우를 통해 코드를 전혀 건드리지 않고 밸런스 이터레이션이 가능하다.

### 5.5 데이터 모델 (Data Model)

```typescript
interface Card {
  suit: 'spades' | 'diamonds' | 'clubs' | 'hearts';
  rank: number; // 1(A) ~ 13(K)
}

interface ChessPiece {
  id: string;
  type: 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
  position: { x: number; y: number };
  boundCards: Card[]; // 최대 5장, index 0이 클래스 결정 슬롯
  hp: number;
  maxHp: number;
  attack: number;
  isPlayer: boolean;
  currentClass: 'melee' | 'ranged' | 'tank' | 'healer' | null;
}

interface GameState {
  wave: number;
  turn: number;
  playerPieces: ChessPiece[];
  enemyPieces: ChessPiece[];
  deck: Card[];           // 현재 덱에 남은 카드
  usedCards: Card[];      // 사용(바인딩)된 카드 추적
  hand: Card[];           // 현재 턴 드로우한 카드
}
```

---

## 6. 데이터 테이블 (CSV Balance Config)

모든 밸런스 관련 수치는 하드코딩하지 않고, `public/data/` 디렉토리의 CSV 파일로 분리한다. 프로토타이핑 과정에서 스프레드시트나 텍스트 에디터로 CSV를 수정하고 브라우저를 새로고침하면 코드 수정 없이 밸런스를 조정할 수 있다.

아래는 각 CSV 파일의 구조와 초기값이다. 모든 수치는 프로토타이핑용 임시값이며, 테스트하면서 자유롭게 조정한다.

### 6.1 draw_table.csv — 웨이브별 턴당 드로우 장수

```csv
wave,cards_per_turn
1,3
2,4
3,5
4,5
5,6
```

- `wave`: 웨이브 번호. 마지막 행의 값이 이후 모든 웨이브에 적용된다.
- `cards_per_turn`: 해당 웨이브에서 매 턴 드로우하는 카드 장수.

### 6.2 class_table.csv — 클래스별 배율 및 효과

```csv
class_id,suit,attack_multiplier,hp_multiplier,attack_range_min,attack_range_max,block_enabled,heal_range,heal_amount_base,description
melee,spades,1.5,1.0,1,1,false,0,0,인접 1칸 적 타격
ranged,diamonds,1.0,0.8,3,5,false,0,0,이동 경로상 적 저격
tank,clubs,0.7,2.0,1,1,true,0,0,적 전진 저지
healer,hearts,0.5,1.0,1,1,false,1,5,턴 종료 시 주변 아군 회복
```

### 6.3 hand_synergy_table.csv — 족보별 배율

```csv
hand_id,hand_name,multiplier,special
high_card,High Card,1.0,none
one_pair,One Pair,1.2,none
two_pair,Two Pair,1.5,none
three_of_a_kind,Three of a Kind,2.0,none
straight,Straight,1.8,queen_movement
flush,Flush,2.0,class_skill
full_house,Full House,2.5,none
four_of_a_kind,Four of a Kind,3.5,none
```

- `special`: `none`이면 배율만 적용. `queen_movement`면 해당 턴 퀸 이동. `class_skill`이면 Flush 스킬 발동.

### 6.4 flush_skill_table.csv — Flush 발동 시 클래스별 스킬

```csv
class_id,skill_type,range,max_targets,damage_ratio,duration_turns,damage_reduction,heal_ratio,target
melee,aoe_attack,2,0,0.8,0,0,0,nearby_enemies
ranged,pierce,0,99,1.0,0,0,0,line_enemies
tank,shield,0,0,0,3,0.5,0,self
healer,team_heal,0,0,0,0,0,1.0,all_allies
```

- 각 클래스는 자기 skill_type에 해당하는 컬럼만 사용한다. 사용하지 않는 컬럼은 0으로 둔다.

### 6.5 player_piece_table.csv — 아군 기물 타입별 기본 스탯

```csv
piece_type,base_hp,base_attack,max_cards
pawn,10,3,5
knight,15,5,5
bishop,12,4,5
rook,20,6,5
queen,18,7,5
```

### 6.6 starting_formation.csv — 아군 초기 배치

```csv
piece_type,pos_x,pos_y
rook,0,7
knight,1,7
bishop,2,7
king,3,7
bishop,4,7
knight,5,7
```

- 좌표계: (0,0)이 좌상단, (7,7)이 우하단. y=7이 보드 최하단(플레이어 진영).

### 6.7 king_table.csv — 킹 전용 스탯

```csv
key,value
base_hp,30
base_attack,2
max_cards,5
```

### 6.8 enemy_piece_table.csv — 적 기물 타입별 스탯

```csv
piece_type,base_hp,base_attack,move_pattern
pawn,5,2,forward_1
knight,10,4,forward_1
bishop,8,3,diagonal_1
rook,15,5,forward_1
```

- `move_pattern`: 적의 턴 종료 시 이동 방식. `forward_1`은 아래로 1칸, `diagonal_1`은 대각선 1칸.

### 6.9 enemy_wave_table.csv — 웨이브별 적 구성

```csv
wave,enemy_type,count,spawn_row,spawn_delay_turns
1,pawn,3,0,0
2,pawn,4,0,0
2,knight,1,1,0
3,pawn,3,0,0
3,bishop,2,0,0
3,rook,1,1,0
```

- 같은 wave 번호에 여러 행이 있으면, 해당 웨이브에 복수 종류의 적이 스폰된다.
- `spawn_row`: 스폰 위치의 y좌표 (0이 최상단).
- `spawn_delay_turns`: 웨이브 시작 후 몇 턴 뒤에 스폰할지.

### 6.10 card_pack_table.csv — 웨이브 클리어 보상 카드 팩

```csv
after_wave,card_count,rank_min,rank_max
1,8,1,10
2,10,1,13
3,10,3,13
```

- `after_wave`: 해당 웨이브를 클리어한 후 지급되는 팩.
- `rank_min` / `rank_max`: 팩에 포함되는 카드의 랭크 범위 (1=A, 13=K).

### 6.11 combat_formula.csv — 전투 공식 파라미터

```csv
key,value
rank_bonus_per_point,0.5
min_damage,1
```

- 최종 데미지 공식: `base_attack × class_multiplier × hand_multiplier + (sum_of_ranks × rank_bonus_per_point)`
- 결과가 `min_damage` 미만이면 `min_damage`로 보정한다.

---

## 7. UI/UX 요구사항 (MVP)

MVP에서는 룰 검증에 필요한 최소한의 UI만 구현한다.

- **보드:** 8x8 체스판 스타일 타일 그리드. 아군/적 기물이 구분 가능해야 한다.
- **기물 정보:** 기물 클릭 시 현재 바인딩된 카드, 적용 중인 클래스, 족보, 스탯(HP/ATK)을 표시한다.
- **카드 슬롯:** 기물 선택 후 하단에 5칸 슬롯 표시. 첫 번째 슬롯이 클래스 결정 슬롯임을 시각적으로 구분한다.
- **핸드 UI:** 현재 드로우한 카드를 하단에 표시. 드래그 또는 클릭으로 기물에 바인딩한다.
- **이동 하이라이트:** 기물 선택 시 체스 룰에 따른 이동 가능 칸을 하이라이트한다.
- **카드 카운팅 UI:** 현재 덱에 남은 카드 수와 문양별/랭크별 잔여 카드를 확인할 수 있는 패널.
- **웨이브 정보:** 현재 웨이브 번호, 남은 적 수를 표시한다.
- **킹 체력:** 킹의 현재 HP를 항상 화면에 표시한다.
- **족보 연출:** 족보 완성 시 텍스트 팝업 (예: "FULL HOUSE!"). MVP에서는 간단한 텍스트 연출로 충분하다.

---

## 8. MVP 빌드 스코프 및 구현 순서

### 8.1 MVP에 포함되는 것

- 8x8 보드 + 기물 배치 및 이동 (체스 룰)
- 카드 덱 생성, 드로우, 바인딩 (누적 방식)
- 클래스 결정 (첫 번째 슬롯) 및 클래스 변경 패널티
- 포커 족보 판정 및 배율 적용
- 4개 클래스의 기본 효과 (전사/궁수/탱커/힐러)
- Flush 스킬 발동
- 적 스폰, 이동, 공격
- 킹 라이프 시스템 및 게임 오버 조건
- 웨이브 진행 및 카드 팩 지급
- 카드 카운팅 정보 표시
- 전체 데이터 테이블을 CSV로 분리

### 8.2 MVP에 포함되지 않는 것

- 유물(Relic) 시스템
- 메타 진행 (런 간 영구 성장)
- 사운드 및 정교한 연출
- 밸런스 최적화 (CSV 수치 조정하면서 후속 진행)
- 모바일 대응

### 8.3 권장 구현 순서

구현은 각 단계가 독립적으로 테스트 가능하도록 나눈다.

**Phase 0 — 프로젝트 세팅 및 데이터 파이프라인**
- Vite + Phaser 3 + TypeScript 프로젝트 초기화
- PapaParse 설치 및 ConfigManager 구현
- 전체 CSV 파일 생성 및 BootScene에서 프리로드
- CSV 로드 → 타입 변환 → 런타임 접근 파이프라인 동작 확인

**Phase 1 — 보드 및 기물 기초**
- 8x8 그리드 렌더링
- 아군 기물 배치 (`starting_formation.csv` 기반)
- 체스 룰 기반 이동 로직 및 하이라이트
- 기물 선택/이동 UI

**Phase 2 — 카드 시스템**
- 52장 덱 생성 및 셔플
- 턴 시작 시 드로우 (`draw_table.csv` 기반)
- 핸드 UI 및 기물에 카드 바인딩 (드래그/클릭)
- 첫 번째 슬롯 클래스 결정 로직
- 클래스 변경 시 패널티 처리
- 카드 카운팅 UI

**Phase 3 — 족보 및 전투**
- 포커 족보 판정 로직 (`hand_synergy_table.csv` 기반)
- 클래스별 효과 적용 (`class_table.csv` 기반)
- 데미지 계산 (`combat_formula.csv` 기반)
- 족보 완성 시 텍스트 연출
- Flush 스킬 발동 (`flush_skill_table.csv` 기반)

**Phase 4 — 적 시스템 및 턴 루프**
- 적 기물 스폰 (`enemy_wave_table.csv` 기반)
- 적 이동 및 공격 AI
- 턴 진행 순서 구현 (섹션 3.7.3)
- 기물 사망 처리

**Phase 5 — 웨이브 및 게임 흐름**
- 웨이브 클리어 판정
- 카드 팩 지급 (`card_pack_table.csv` 기반)
- 킹 라이프 시스템 및 게임 오버
- 웨이브 간 전환

---

## 9. 구현 원칙 및 제약사항

이 PRD는 Claude Code의 plan 모드에서 전체 문서를 참조하여 구현 계획을 수립하는 용도로 작성되었다. 아래 원칙과 제약사항을 반드시 준수한다.

### 9.1 데이터 분리 원칙 (최우선)

**모든 밸런스 수치는 반드시 `public/data/` 디렉토리의 CSV 파일에서 관리한다.** 게임 로직 코드에 숫자를 직접 하드코딩하지 않는다. 각 매니저/엔진은 ConfigManager를 통해 CSV에서 파싱된 데이터를 참조한다.

이 원칙이 지켜지지 않으면 프로토타이핑 과정에서 밸런스 이터레이션이 불가능해지므로, 코드 리뷰 시 하드코딩된 밸런스 수치가 있으면 반드시 CSV로 이동시킨다.

### 9.2 CSV 포맷 규칙

- 인코딩: UTF-8, 쉼표 구분
- 스프레드시트(구글 시트, 엑셀)에서 편집하고 그대로 저장할 수 있는 표준 형태를 유지한다.
- 섹션 6에 명시된 컬럼명과 데이터 타입을 정확히 따른다.

### 9.3 ConfigManager 구현 지침

- 게임 시작 시 `BootScene`에서 모든 CSV를 fetch로 로드한다.
- PapaParse로 파싱 후 각 테이블을 타입이 지정된 배열/맵으로 변환한다.
- 숫자 컬럼은 파싱 시 `dynamicTyping: true` 옵션으로 자동 형변환한다.
- ConfigManager는 싱글턴으로 구현하여 어디서든 `ConfigManager.get('class_table')` 형태로 접근 가능하게 한다.

### 9.4 구현 시 주의사항

- 섹션 5.3의 프로젝트 구조를 따른다. 모듈 분리 기준(managers, engine, models, scenes, config)을 임의로 변경하지 않는다.
- 섹션 8.3의 Phase 순서를 따른다. 각 Phase는 이전 Phase가 동작하는 상태에서 증분적으로 추가하는 구조다.
- 섹션 5.5의 데이터 모델(인터페이스)을 기본 계약으로 사용한다. 필요 시 확장은 가능하나 기존 필드를 제거하거나 이름을 변경하지 않는다.
- MVP 범위(섹션 8.1)에 명시된 기능만 구현한다. 섹션 8.2에 명시된 항목은 구현하지 않는다.
