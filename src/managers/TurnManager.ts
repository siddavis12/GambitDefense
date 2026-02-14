import type {
  GameState,
  TurnPhase,
  ActionState,
  ChessPiece,
  Position,
  EnemyWaveTableRow
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"
import { GridManager } from "@/managers/GridManager"
import { CardManager } from "@/managers/CardManager"
import { BindingManager } from "@/managers/BindingManager"
import { WaveManager } from "@/managers/WaveManager"
import { MovementLogic } from "@/engine/MovementLogic"
import { CombatEngine } from "@/engine/CombatEngine"
import { EnemyAI } from "@/engine/EnemyAI"

/**
 * 턴 진행 순서를 관리하는 매니저
 * PRD 3.7.3의 턴 진행 순서를 모든 매니저/엔진으로 조율
 */
export class TurnManager {
  private gridManager: GridManager
  private cardManager: CardManager
  private bindingManager: BindingManager
  private waveManager: WaveManager
  private movementLogic: MovementLogic
  private combatEngine: CombatEngine
  private enemyAI: EnemyAI

  private gameState: GameState
  private currentPhase: TurnPhase = "draw"
  private scene: Phaser.Scene | null = null

  // 턴 내 플레이어 액션 추적
  private movedPieces: Set<string> = new Set()

  // 액션 상태 머신
  private actionState: ActionState = "idle"
  private activePieceId: string | null = null
  private pieceHasMoved: boolean = false

  constructor(
    gridManager: GridManager,
    cardManager: CardManager,
    bindingManager: BindingManager,
    waveManager: WaveManager,
    movementLogic: MovementLogic,
    combatEngine: CombatEngine,
    enemyAI: EnemyAI,
    gameState: GameState
  ) {
    this.gridManager = gridManager
    this.cardManager = cardManager
    this.bindingManager = bindingManager
    this.waveManager = waveManager
    this.movementLogic = movementLogic
    this.combatEngine = combatEngine
    this.enemyAI = enemyAI
    this.gameState = gameState
  }

  setScene(scene: Phaser.Scene): void {
    this.scene = scene
  }

  getGameState(): GameState {
    return this.gameState
  }

  getCurrentPhase(): TurnPhase {
    return this.currentPhase
  }

  getGridManager(): GridManager {
    return this.gridManager
  }

  getCardManager(): CardManager {
    return this.cardManager
  }

  getBindingManager(): BindingManager {
    return this.bindingManager
  }

  getWaveManager(): WaveManager {
    return this.waveManager
  }

  getMovementLogic(): MovementLogic {
    return this.movementLogic
  }

  getCombatEngine(): CombatEngine {
    return this.combatEngine
  }

  getActionState(): ActionState {
    return this.actionState
  }

  getActivePieceId(): string | null {
    return this.activePieceId
  }

  hasPieceMoved(): boolean {
    return this.pieceHasMoved
  }

  isPieceUsed(pieceId: string): boolean {
    return this.movedPieces.has(pieceId)
  }

  /**
   * 게임 시작 - 첫 웨이브 초기화
   */
  startGame(): void {
    this.gameState.wave = 1
    this.gameState.turn = 1
    this.gameState.deck = this.cardManager.createDeck()
    this.gameState.hand = []
    this.gameState.usedCards = []
    this.gameState.playerPieces = this.gridManager.getPlayerPieces()
    this.gameState.enemyPieces = []

    this.waveManager.startWave(1)
    this.spawnCurrentWaveEnemies()
    this.startDrawPhase()
  }

  /**
   * 현재 웨이브 적 스폰
   */
  private spawnCurrentWaveEnemies(): void {
    const config = ConfigManager.getInstance()
    const waveTable = config.get("enemy_wave_table") as EnemyWaveTableRow[]
    const currentWaveData = waveTable.filter(r => r.wave === this.gameState.wave)

    const newEnemies = this.enemyAI.spawnEnemies(
      currentWaveData,
      this.gameState.turn - 1,
      this.gameState.enemyPieces
    )

    for (const enemy of newEnemies) {
      this.gameState.enemyPieces.push(enemy)
      this.gridManager.placePiece(enemy)
    }

    if (newEnemies.length > 0) {
      console.log(`[TurnManager] 적 ${newEnemies.length}마리 스폰`)
    }
  }

  // =====================
  // 1. 드로우 페이즈
  // =====================

  startDrawPhase(): void {
    this.currentPhase = "draw"
    const cardsPerTurn = this.waveManager.getCardsPerTurn(this.gameState.wave)
    this.gameState.hand = []
    const drawn = this.cardManager.drawCards(this.gameState, cardsPerTurn)
    console.log(`[TurnManager] 드로우: ${drawn.length}장`)

    this.emitPhaseChange()

    // 자동으로 바인딩 페이즈로 전환
    this.currentPhase = "binding"
    this.emitPhaseChange()
  }

  // =====================
  // 2. 바인딩 페이즈 (UI에서 카드 바인딩 후 호출)
  // =====================

  /**
   * 카드를 기물에 바인딩
   */
  bindCardToPiece(pieceId: string, cardIndex: number): boolean {
    if (this.currentPhase !== "binding") return false
    if (cardIndex < 0 || cardIndex >= this.gameState.hand.length) return false

    const piece = this.findPiece(pieceId)
    if (!piece || !piece.isPlayer) return false

    const card = this.gameState.hand[cardIndex]

    // 빈 슬롯 찾기
    const maxCards = 5
    const validCards = piece.boundCards.filter(Boolean)
    if (validCards.length >= maxCards) return false

    const slotIndex = validCards.length
    this.bindingManager.bindCard(piece, card, slotIndex)

    // 핸드에서 카드 제거
    this.gameState.hand.splice(cardIndex, 1)
    this.gameState.usedCards.push(card)

    this.emitPhaseChange()
    return true
  }

  /**
   * 바인딩 완료 → 플레이어 액션 페이즈로 전환
   */
  endBindingPhase(): void {
    if (this.currentPhase !== "binding") return
    this.movedPieces.clear()

    // 남은 핸드 카드를 덱 맨 아래로 반환
    while (this.gameState.hand.length > 0) {
      const card = this.gameState.hand.pop()!
      this.gameState.deck.push(card)
    }

    this.currentPhase = "player_action"
    this.emitPhaseChange()
  }

  // =====================
  // 3. 플레이어 액션 페이즈 (JRPG 스타일)
  // =====================

  /**
   * 기물 선택 → 가능한 액션 정보 반환
   */
  selectPiece(pieceId: string): {
    canMove: boolean
    canAttack: boolean
    canSkill: boolean
    canWait: boolean
  } | null {
    if (this.currentPhase !== "player_action") return null

    const piece = this.findPiece(pieceId)
    if (!piece || !piece.isPlayer || piece.hp <= 0) return null
    if (this.movedPieces.has(pieceId)) return null

    this.activePieceId = pieceId
    this.pieceHasMoved = false
    this.actionState = "piece_selected"

    const canMove = this.getMovementPositions(pieceId).length > 0
    const canAttack = this.getAttackTargetPieces(pieceId).length > 0

    const hand = this.cardManager.evaluateHand(piece.boundCards.filter(Boolean))
    const canSkill = hand.handId === "flush" && piece.currentClass !== null

    this.emitPhaseChange()
    return { canMove, canAttack, canSkill, canWait: true }
  }

  /**
   * 이동 가능 위치 반환 (빈 칸만)
   */
  getMovementPositions(pieceId: string): Position[] {
    const piece = this.findPiece(pieceId)
    if (!piece || !piece.isPlayer) return []

    const allPieces = this.getLivePieces()

    const hand = this.cardManager.evaluateHand(piece.boundCards.filter(Boolean))
    if (hand.handId === "straight") {
      return this.movementLogic.getQueenMovementOnly(piece, allPieces)
    }

    return this.movementLogic.getMovementOnlyMoves(piece, allPieces)
  }

  /**
   * 이동 선택 모드 시작
   */
  startChoosingMove(): void {
    if (this.actionState === "piece_selected") {
      this.actionState = "choosing_move"
      this.emitPhaseChange()
    }
  }

  /**
   * 공격 선택 모드 시작
   */
  startChoosingAttack(): void {
    if (this.actionState === "piece_selected" || this.actionState === "moved") {
      this.actionState = "choosing_attack"
      this.emitPhaseChange()
    }
  }

  /**
   * 이동 실행 (공격 없이 순수 이동만)
   */
  executeMove(pieceId: string, to: Position): boolean {
    if (this.actionState !== "choosing_move") return false
    if (pieceId !== this.activePieceId) return false

    const piece = this.findPiece(pieceId)
    if (!piece) return false

    const validMoves = this.getMovementPositions(pieceId)
    if (!validMoves.some(m => m.x === to.x && m.y === to.y)) return false

    // 데이터만 업데이트 (시각 애니메이션은 GameScene에서 처리)
    this.gridManager.movePieceData(pieceId, to)
    this.pieceHasMoved = true
    this.actionState = "moved"

    this.gridManager.clearHighlights()
    this.emitPhaseChange()
    return true
  }

  /**
   * 공격 가능한 적 목록 반환
   */
  getAttackTargetPieces(pieceId: string): ChessPiece[] {
    const piece = this.findPiece(pieceId)
    if (!piece || !piece.isPlayer) return []

    const allPieces = this.getLivePieces()
    return this.combatEngine.getAttackTargets(piece, allPieces)
  }

  /**
   * 공격 실행 (시각 제거는 GameScene에서 애니메이션 후 처리)
   */
  executeAttack(attackerId: string, targetId: string): {
    damage: number
    killed: boolean
    handPopup: string | null
    targetPosition: Position
  } {
    const result = { damage: 0, killed: false, handPopup: null as string | null, targetPosition: { x: 0, y: 0 } }

    if (this.actionState !== "choosing_attack") return result
    if (attackerId !== this.activePieceId) return result

    const attacker = this.findPiece(attackerId)
    const target = this.findPiece(targetId)
    if (!attacker || !target) return result

    // 대상이 범위 내인지 확인
    const targets = this.getAttackTargetPieces(attackerId)
    if (!targets.find(t => t.id === targetId)) return result

    result.targetPosition = { ...target.position }

    const allPieces = this.getLivePieces()
    const attackResult = this.combatEngine.executeAttack(attacker, target, allPieces)
    result.damage = attackResult.damage
    result.killed = attackResult.killed

    // 족보 팝업 체크
    const hand = this.cardManager.evaluateHand(attacker.boundCards.filter(Boolean))
    if (hand.handId !== "high_card") {
      result.handPopup = hand.handName
    }

    // 시각 제거는 GameScene에서 애니메이션 후 removeKilledPiece() 호출
    this.finishPieceAction()
    return result
  }

  /**
   * 처치된 기물 제거 (애니메이션 완료 후 호출)
   */
  removeKilledPiece(pieceId: string): void {
    this.gridManager.removePiece(pieceId)
    this.gameState.enemyPieces = this.gameState.enemyPieces.filter(e => e.id !== pieceId)
    this.gameState.playerPieces = this.gameState.playerPieces.filter(p => p.id !== pieceId)
  }

  /**
   * Flush 스킬 실행 (시각 제거는 GameScene에서 애니메이션 후 처리)
   */
  executeSkill(pieceId: string): { success: boolean; deadEnemyIds: string[] } {
    const result = { success: false, deadEnemyIds: [] as string[] }

    if (pieceId !== this.activePieceId) return result
    if (this.actionState !== "piece_selected" && this.actionState !== "moved") return result

    const piece = this.findPiece(pieceId)
    if (!piece || !piece.isPlayer) return result

    const hand = this.cardManager.evaluateHand(piece.boundCards.filter(Boolean))
    if (hand.handId !== "flush" || !piece.currentClass) return result

    const allPieces = this.getLivePieces()
    this.combatEngine.executeFlushSkill(piece, allPieces)

    // 스킬로 죽은 적 확인 (시각 제거는 GameScene에서)
    const deadEnemies = this.combatEngine.checkDeaths(this.gameState.enemyPieces)
    result.deadEnemyIds = deadEnemies.map(d => d.id)

    this.finishPieceAction()
    result.success = true
    return result
  }

  /**
   * 대기 (아무 행동 없이 턴 종료)
   */
  endPieceAction(pieceId: string): void {
    if (pieceId !== this.activePieceId) return
    this.finishPieceAction()
  }

  /**
   * 현재 선택 취소
   */
  cancelAction(): void {
    this.actionState = "idle"
    this.activePieceId = null
    this.pieceHasMoved = false
    this.gridManager.clearHighlights()
    this.gridManager.clearAttackHighlights()
    this.emitPhaseChange()
  }

  /**
   * 기물 행동 완료 처리
   */
  private finishPieceAction(): void {
    if (this.activePieceId) {
      this.movedPieces.add(this.activePieceId)
    }
    this.actionState = "idle"
    this.activePieceId = null
    this.pieceHasMoved = false
    this.gridManager.clearHighlights()
    this.gridManager.clearAttackHighlights()
    this.emitPhaseChange()
  }

  /**
   * 생존 기물 전체 반환
   */
  private getLivePieces(): ChessPiece[] {
    return [...this.gameState.playerPieces, ...this.gameState.enemyPieces]
      .filter(p => p.hp > 0)
  }

  /**
   * 플레이어 액션 완료 → 이후 페이즈 비동기 자동 진행 (애니메이션 포함)
   */
  async endPlayerActionPhase(): Promise<void> {
    if (this.currentPhase !== "player_action") return
    this.cancelAction()
    await this.executeRemainingPhases()
  }

  // =====================
  // 4~8. 자동 진행 페이즈 (JRPG 애니메이션 포함)
  // =====================

  private async executeRemainingPhases(): Promise<void> {
    // 4. 힐러 회복
    this.currentPhase = "healer_heal"
    this.emitPhaseChange()
    await this.executeHealerPhase()

    // 5. 적 이동
    this.currentPhase = "enemy_move"
    this.emitPhaseChange()
    await this.executeEnemyMovePhase()

    // 6. 적 공격
    this.currentPhase = "enemy_attack"
    this.emitPhaseChange()
    await this.executeEnemyAttackPhase()

    // 7. 사망 판정
    this.currentPhase = "death_check"
    this.emitPhaseChange()
    await this.executeDeathCheckPhase()

    // 보호막 턴 감소
    this.combatEngine.tickShields()

    // 8. 웨이브 클리어 판정
    this.currentPhase = "wave_clear_check"
    this.executeWaveClearCheck()
  }

  private async executeHealerPhase(): Promise<void> {
    const healers = this.gameState.playerPieces.filter(
      p => p.hp > 0 && p.currentClass === "healer"
    )
    const allPieces = [...this.gameState.playerPieces, ...this.gameState.enemyPieces]

    let anyHealed = false
    for (const healer of healers) {
      const result = this.combatEngine.executeHeal(healer, allPieces)
      // 회복 숫자 표시
      for (const heal of result.healed) {
        const piece = this.findPiece(heal.pieceId)
        if (piece) {
          this.gridManager.showHealNumber(piece.position, heal.amount)
          anyHealed = true
        }
      }
      if (result.healed.length > 0) {
        console.log(`[TurnManager] 힐러 ${healer.id}: ${result.healed.length}명 회복`)
      }
    }

    // 회복 숫자가 보일 시간 대기
    if (anyHealed) {
      await this.gridManager.delay(600)
    }
  }

  private async executeEnemyMovePhase(): Promise<void> {
    const allPieces = [...this.gameState.playerPieces, ...this.gameState.enemyPieces]
      .filter(p => p.hp > 0)
    const liveEnemies = this.gameState.enemyPieces.filter(e => e.hp > 0)

    // 이동 전 위치 저장
    const oldPositions = new Map(
      liveEnemies.map(e => [e.id, { x: e.position.x, y: e.position.y }])
    )

    // 데이터 이동 실행
    this.enemyAI.moveEnemies(liveEnemies, allPieces)

    // 애니메이션으로 시각화 업데이트 (모든 적 동시 이동)
    const movePromises: Promise<void>[] = []
    for (const enemy of liveEnemies) {
      const oldPos = oldPositions.get(enemy.id)!
      if (oldPos.x !== enemy.position.x || oldPos.y !== enemy.position.y) {
        this.gridManager.movePieceData(enemy.id, enemy.position)
        movePromises.push(this.gridManager.animatePieceMoveTo(enemy.id, enemy.position))
      }
    }

    if (movePromises.length > 0) {
      await Promise.all(movePromises)
      await this.gridManager.delay(150)
    }
  }

  private async executeEnemyAttackPhase(): Promise<void> {
    const liveEnemies = this.gameState.enemyPieces.filter(e => e.hp > 0)
    const livePlayers = this.gameState.playerPieces.filter(p => p.hp > 0)

    const attacks = this.enemyAI.executeEnemyAttacks(liveEnemies, livePlayers)

    // 각 공격을 순차적으로 JRPG 스타일 애니메이션
    for (const attack of attacks) {
      const attacker = this.findPiece(attack.attackerId)
      const target = this.findPiece(attack.targetId)

      if (attacker && target) {
        // 적 돌진 애니메이션
        await this.gridManager.animateAttack(attacker.id, target.position)
        // 데미지 숫자 표시
        this.gridManager.showDamageNumber(target.position, attack.damage)
        // 피격 흔들림
        await this.gridManager.animateHit(target.id)
        // 공격 간 짧은 간격
        await this.gridManager.delay(100)
      }

      console.log(`[TurnManager] 적 공격: ${attack.targetId}에 ${attack.damage} 데미지`)
    }

    this.emitPhaseChange()
  }

  private async executeDeathCheckPhase(): Promise<void> {
    const deathPromises: Promise<void>[] = []

    // 아군 사망 체크
    const deadPlayers = this.combatEngine.checkDeaths(this.gameState.playerPieces)
    for (const dead of deadPlayers) {
      console.log(`[TurnManager] 아군 사망: ${dead.id}`)
      deathPromises.push(
        this.gridManager.animateDeath(dead.id).then(() => {
          this.gridManager.removePiece(dead.id)
        })
      )
    }
    this.gameState.playerPieces = this.gameState.playerPieces.filter(p => p.hp > 0)

    // 적 사망 체크
    const deadEnemies = this.combatEngine.checkDeaths(this.gameState.enemyPieces)
    for (const dead of deadEnemies) {
      console.log(`[TurnManager] 적 사망: ${dead.id}`)
      deathPromises.push(
        this.gridManager.animateDeath(dead.id).then(() => {
          this.gridManager.removePiece(dead.id)
        })
      )
    }
    this.gameState.enemyPieces = this.gameState.enemyPieces.filter(e => e.hp > 0)

    // 모든 사망 애니메이션 완료 대기
    if (deathPromises.length > 0) {
      await Promise.all(deathPromises)
    }

    // 킹 사망 체크 → 게임 오버
    const king = this.gameState.playerPieces.find(p => p.type === "king")
    if (!king || king.hp <= 0) {
      console.log("[TurnManager] 킹 사망! 게임 오버!")
      await this.gridManager.delay(500)
      this.scene?.events.emit("game-over", {
        wave: this.gameState.wave,
        turn: this.gameState.turn
      })
      return
    }
  }

  private executeWaveClearCheck(): void {
    const liveEnemies = this.gameState.enemyPieces.filter(e => e.hp > 0)

    if (this.waveManager.isWaveCleared(liveEnemies)) {
      console.log(`[TurnManager] 웨이브 ${this.gameState.wave} 클리어!`)

      const maxWave = this.waveManager.getMaxWave()

      if (this.gameState.wave >= maxWave) {
        // 모든 웨이브 클리어 → 승리
        console.log("[TurnManager] 모든 웨이브 클리어! 승리!")
        this.scene?.events.emit("game-over", {
          wave: this.gameState.wave,
          turn: this.gameState.turn,
          victory: true
        })
        return
      }

      // 보상 지급 + 다음 웨이브
      this.waveManager.advanceWave(this.gameState)
      this.waveManager.startWave(this.gameState.wave)
      this.spawnCurrentWaveEnemies()

      this.scene?.events.emit("wave-cleared", { wave: this.gameState.wave - 1 })
    }

    // 다음 턴
    this.gameState.turn += 1
    this.spawnCurrentWaveEnemies() // 지연 스폰 처리
    this.startDrawPhase()
  }

  // =====================
  // 유틸리티
  // =====================

  private findPiece(pieceId: string): ChessPiece | null {
    return this.gameState.playerPieces.find(p => p.id === pieceId) ??
           this.gameState.enemyPieces.find(p => p.id === pieceId) ??
           null
  }

  private emitPhaseChange(): void {
    this.scene?.events.emit("phase-changed", this.currentPhase)
  }
}
