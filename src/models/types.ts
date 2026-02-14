// ===========================
// 핵심 타입 정의
// ===========================

export type Suit = "spades" | "diamonds" | "clubs" | "hearts"
export type PieceType = "pawn" | "knight" | "bishop" | "rook" | "queen" | "king"
export type ClassName = "melee" | "ranged" | "tank" | "healer"
export type HandId =
  | "high_card"
  | "one_pair"
  | "two_pair"
  | "three_of_a_kind"
  | "straight"
  | "flush"
  | "full_house"
  | "four_of_a_kind"
export type TurnPhase =
  | "draw"
  | "binding"
  | "player_action"
  | "healer_heal"
  | "enemy_move"
  | "enemy_attack"
  | "death_check"
  | "wave_clear_check"

// 액션 상태 머신
export type ActionState =
  | "idle"              // 아무것도 선택 안 됨
  | "piece_selected"    // 기물 선택됨, 액션 메뉴 표시
  | "choosing_move"     // 이동 위치 선택 중 (녹색 하이라이트)
  | "choosing_attack"   // 공격 대상 선택 중 (적색 하이라이트)
  | "moved"             // 이동 완료, 후속 액션 메뉴 표시

// ===========================
// 좌표
// ===========================

export interface Position {
  x: number
  y: number
}

// ===========================
// 카드
// ===========================

export interface Card {
  suit: Suit
  rank: number // 1(A) ~ 13(K)
}

// ===========================
// 체스 기물
// ===========================

export interface ChessPiece {
  id: string
  type: PieceType
  position: Position
  boundCards: Card[] // 최대 5장, index 0이 클래스 결정 슬롯
  hp: number
  maxHp: number
  attack: number
  isPlayer: boolean
  currentClass: ClassName | null
}

// ===========================
// 게임 상태
// ===========================

export interface GameState {
  wave: number
  turn: number
  playerPieces: ChessPiece[]
  enemyPieces: ChessPiece[]
  deck: Card[]
  usedCards: Card[]
  hand: Card[]
}

// ===========================
// CSV 데이터 행 타입
// ===========================

export interface DrawTableRow {
  wave: number
  cards_per_turn: number
}

export interface ClassTableRow {
  class_id: ClassName
  suit: Suit
  attack_multiplier: number
  hp_multiplier: number
  attack_range_min: number
  attack_range_max: number
  block_enabled: boolean
  heal_range: number
  heal_amount_base: number
  description: string
}

export interface HandSynergyTableRow {
  hand_id: HandId
  hand_name: string
  multiplier: number
  special: string
}

export interface FlushSkillTableRow {
  class_id: ClassName
  skill_type: string
  range: number
  max_targets: number
  damage_ratio: number
  duration_turns: number
  damage_reduction: number
  heal_ratio: number
  target: string
}

export interface PlayerPieceTableRow {
  piece_type: PieceType
  base_hp: number
  base_attack: number
  max_cards: number
}

export interface StartingFormationRow {
  piece_type: PieceType
  pos_x: number
  pos_y: number
}

export interface KingTableRow {
  key: string
  value: number
}

export interface EnemyPieceTableRow {
  piece_type: PieceType
  base_hp: number
  base_attack: number
  move_pattern: string
}

export interface EnemyWaveTableRow {
  wave: number
  enemy_type: PieceType
  count: number
  spawn_row: number
  spawn_delay_turns: number
}

export interface CardPackTableRow {
  after_wave: number
  card_count: number
  rank_min: number
  rank_max: number
}

export interface CombatFormulaRow {
  key: string
  value: number
}

// ===========================
// 매니저/엔진 인터페이스
// ===========================

export interface IGridManager {
  // 보드 초기화 및 렌더링
  initBoard(scene: Phaser.Scene): void
  // 기물 배치
  placePiece(piece: ChessPiece): void
  // 기물 제거
  removePiece(pieceId: string): void
  // 기물 이동
  movePiece(pieceId: string, to: Position): void
  // 이동 하이라이트 표시 (녹색)
  showHighlights(positions: Position[]): void
  // 공격 하이라이트 표시 (적색)
  showAttackHighlights(positions: Position[]): void
  // 이동 하이라이트 해제
  clearHighlights(): void
  // 공격 하이라이트 해제
  clearAttackHighlights(): void
  // 좌표 변환
  gridToPixel(pos: Position): { x: number; y: number }
  pixelToGrid(x: number, y: number): Position | null
  // 기물 조회
  getPieceAt(pos: Position): ChessPiece | null
  getAllPieces(): ChessPiece[]
  getPlayerPieces(): ChessPiece[]
  getEnemyPieces(): ChessPiece[]
}

export interface IMovementLogic {
  // 유효 이동 위치 반환
  getValidMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[]
  // 이동 전용 (빈 칸만, 적 위치 제외)
  getMovementOnlyMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[]
  // Straight 족보 시 퀸 이동
  getQueenMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[]
  // Straight 족보 시 퀸 이동 (이동 전용)
  getQueenMovementOnly(piece: ChessPiece, allPieces: ChessPiece[]): Position[]
}

export interface ICardManager {
  // 52장 덱 생성 + 셔플
  createDeck(): Card[]
  // 덱에서 N장 드로우
  drawCards(state: GameState, count: number): Card[]
  // 포커 족보 판정
  evaluateHand(cards: Card[]): { handId: HandId; handName: string }
  // 카드 카운팅 정보
  getCardCounts(state: GameState): { bySuit: Record<Suit, number>; byRank: Record<number, number> }
  // 카드 팩 추가
  addCardPack(state: GameState, count: number, rankMin: number, rankMax: number): void
}

export interface IBindingManager {
  // 카드 바인딩
  bindCard(piece: ChessPiece, card: Card, slotIndex: number): void
  // 슬롯 0 교체 시 패널티
  changeClassSlot(piece: ChessPiece, newCard: Card): void
  // 클래스 결정
  determineClass(piece: ChessPiece): ClassName | null
  // 바인딩 스탯 계산
  calculateBoundStats(piece: ChessPiece): {
    attack: number
    hp: number
    className: ClassName | null
    handId: HandId
  }
}

export interface ICombatEngine {
  // 공격 실행
  executeAttack(
    attacker: ChessPiece,
    target: ChessPiece,
    allPieces: ChessPiece[]
  ): { damage: number; killed: boolean }
  // 공격 가능한 적 목록 반환
  getAttackTargets(
    piece: ChessPiece,
    allPieces: ChessPiece[]
  ): ChessPiece[]
  // 힐러 회복
  executeHeal(
    healer: ChessPiece,
    allPieces: ChessPiece[]
  ): { healed: { pieceId: string; amount: number }[] }
  // Flush 스킬 실행
  executeFlushSkill(
    piece: ChessPiece,
    allPieces: ChessPiece[]
  ): void
  // 사망 판정
  checkDeaths(pieces: ChessPiece[]): ChessPiece[]
}

export interface IEnemyAI {
  // 적 생성
  spawnEnemies(
    waveData: EnemyWaveTableRow[],
    currentTurn: number,
    existingEnemies: ChessPiece[]
  ): ChessPiece[]
  // 적 이동
  moveEnemies(enemies: ChessPiece[], allPieces: ChessPiece[]): void
  // 적 공격
  executeEnemyAttacks(
    enemies: ChessPiece[],
    playerPieces: ChessPiece[]
  ): { attackerId: string; targetId: string; damage: number }[]
}

export interface IWaveManager {
  // 웨이브 시작
  startWave(wave: number): void
  // 웨이브 클리어 판정
  isWaveCleared(enemies: ChessPiece[]): boolean
  // 웨이브 보상 지급
  giveWaveReward(state: GameState): void
  // 다음 웨이브 진행
  advanceWave(state: GameState): void
  // 턴당 드로우 수 조회
  getCardsPerTurn(wave: number): number
  // 보상 정보 조회
  getWaveRewardInfo(wave: number): CardPackTableRow | null
  // 최대 웨이브 번호
  getMaxWave(): number
}
