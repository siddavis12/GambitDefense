import Phaser from "phaser"
import type {
  GameState,
  ChessPiece,
  Card,
  Position,
  TurnPhase,
  ActionState,
  Suit,
  HandId
} from "@/models/types"
import { GridManager } from "@/managers/GridManager"
import { CardManager } from "@/managers/CardManager"
import { BindingManager } from "@/managers/BindingManager"
import { WaveManager } from "@/managers/WaveManager"
import { TurnManager } from "@/managers/TurnManager"
import { MovementLogic } from "@/engine/MovementLogic"
import { CombatEngine } from "@/engine/CombatEngine"
import { EnemyAI } from "@/engine/EnemyAI"

// 문양 기호
const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: "\u2660",
  diamonds: "\u2666",
  clubs: "\u2663",
  hearts: "\u2665"
}

// 문양 색상
const SUIT_COLORS: Record<Suit, string> = {
  spades: "#ffffff",
  diamonds: "#ff4444",
  clubs: "#ffffff",
  hearts: "#ff4444"
}

// 랭크 표시
const RANK_DISPLAY: Record<number, string> = {
  1: "A", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7",
  8: "8", 9: "9", 10: "10", 11: "J", 12: "Q", 13: "K"
}

// 문양별 클래스 효과 정보
const SUIT_EFFECT_INFO: Record<Suit, {
  className: string
  color: string
  lines: string[]
}> = {
  spades: {
    className: "Melee (근접)",
    color: "#ff8844",
    lines: [
      "\u2660 스페이드 \u2192 Melee (근접)",
      "ATK \u00d71.5  HP \u00d71.0",
      "Flush 스킬: 주변 2칸 적 전체 공격",
    ]
  },
  diamonds: {
    className: "Ranged (원거리)",
    color: "#44bbff",
    lines: [
      "\u2666 다이아 \u2192 Ranged (원거리)",
      "ATK \u00d71.0  HP \u00d70.8",
      "Flush 스킬: 같은 열 위쪽 관통 공격",
    ]
  },
  clubs: {
    className: "Tank (방어)",
    color: "#44ff88",
    lines: [
      "\u2663 클로버 \u2192 Tank (방어)",
      "ATK \u00d70.7  HP \u00d72.0",
      "Flush 스킬: 보호막 (3턴, 50% 감소)",
    ]
  },
  hearts: {
    className: "Healer (회복)",
    color: "#ff66aa",
    lines: [
      "\u2665 하트 \u2192 Healer (회복)",
      "ATK \u00d70.5  HP \u00d71.0  회복: 주변 1칸",
      "Flush 스킬: 모든 아군 HP 전체 회복",
    ]
  }
}

/**
 * 메인 게임 씬 - 전체 게임 UI 및 턴 진행 관리
 */
export class GameScene extends Phaser.Scene {
  private turnManager!: TurnManager
  private gridManager!: GridManager

  // UI 요소
  private handCardObjects: Phaser.GameObjects.Container[] = []
  private slotObjects: Phaser.GameObjects.Container[] = []
  private selectedPiece: ChessPiece | null = null
  private selectedCardIndex: number = -1

  // 액션 메뉴
  private actionMenu!: Phaser.GameObjects.Container
  private actionBtnMove!: Phaser.GameObjects.Text
  private actionBtnAttack!: Phaser.GameObjects.Text
  private actionBtnSkill!: Phaser.GameObjects.Text
  private actionBtnWait!: Phaser.GameObjects.Text

  // 정보 텍스트
  private waveText!: Phaser.GameObjects.Text
  private turnText!: Phaser.GameObjects.Text
  private phaseText!: Phaser.GameObjects.Text
  private kingHpText!: Phaser.GameObjects.Text
  private pieceInfoText!: Phaser.GameObjects.Text
  private handLabel!: Phaser.GameObjects.Text
  private countingText!: Phaser.GameObjects.Text

  // 버튼
  private endBindingBtn!: Phaser.GameObjects.Text
  private endActionBtn!: Phaser.GameObjects.Text

  // 팝업 연출
  private popupText!: Phaser.GameObjects.Text

  // 카드 선택 툴팁
  private suitTooltip!: Phaser.GameObjects.Container

  // 액션 메뉴 클릭 가드 (버튼 클릭이 보드 셀 클릭과 동시 발생 방지)
  private actionMenuClicked = false

  // 애니메이션 진행 중 입력 차단
  private isAnimating = false

  // 룰 오버레이
  private rulesOverlay!: Phaser.GameObjects.Container
  private rulesPageIndex: number = 0
  private rulesPageText!: Phaser.GameObjects.Text
  private rulesPageIndicator!: Phaser.GameObjects.Text
  private rulesPrevBtn!: Phaser.GameObjects.Text
  private rulesNextBtn!: Phaser.GameObjects.Text

  constructor() {
    super({ key: "GameScene" })
  }

  create(): void {
    // 매니저/엔진 인스턴스 생성
    this.gridManager = new GridManager()
    const cardManager = new CardManager()
    const bindingManager = new BindingManager()
    const waveManager = new WaveManager()
    const movementLogic = new MovementLogic()
    const combatEngine = new CombatEngine()
    const enemyAI = new EnemyAI()

    // 게임 상태 초기화
    const gameState: GameState = {
      wave: 1,
      turn: 1,
      playerPieces: [],
      enemyPieces: [],
      deck: [],
      usedCards: [],
      hand: []
    }

    // 턴 매니저 생성
    this.turnManager = new TurnManager(
      this.gridManager,
      cardManager,
      bindingManager,
      waveManager,
      movementLogic,
      combatEngine,
      enemyAI,
      gameState
    )
    this.turnManager.setScene(this)

    // 보드 초기화
    this.gridManager.initBoard(this)

    // UI 생성
    this.createInfoPanel()
    this.createHandUI()
    this.createSlotUI()
    this.createButtons()
    this.createPopup()
    this.createCountingPanel()

    // 액션 메뉴 생성
    this.createActionMenu()

    // 룰 오버레이 생성
    this.createRulesOverlay()
    this.createRulesButton()

    // 이벤트 등록
    this.registerEvents()

    // 게임 시작
    this.turnManager.startGame()
    this.updateUI()

    // 첫 시작 시 룰 자동 표시
    this.showRules()
  }

  // =====================
  // UI 생성
  // =====================

  private createInfoPanel(): void {
    const x = 640
    const y = 60

    this.waveText = this.add.text(x, y, "", {
      fontSize: "18px", color: "#ffcc00", fontFamily: "monospace"
    })

    this.turnText = this.add.text(x, y + 25, "", {
      fontSize: "18px", color: "#ffffff", fontFamily: "monospace"
    })

    this.phaseText = this.add.text(x, y + 50, "", {
      fontSize: "16px", color: "#88ccff", fontFamily: "monospace"
    })

    this.kingHpText = this.add.text(x, y + 80, "", {
      fontSize: "18px", color: "#ff6666", fontFamily: "monospace"
    })

    this.pieceInfoText = this.add.text(x, y + 130, "", {
      fontSize: "14px", color: "#cccccc", fontFamily: "monospace",
      wordWrap: { width: 350 }
    })
  }

  private createHandUI(): void {
    this.handLabel = this.add.text(100, 580, "핸드:", {
      fontSize: "16px", color: "#ffcc00", fontFamily: "monospace"
    })

    // 카드 선택 시 문양 효과 툴팁
    this.suitTooltip = this.add.container(0, 0)
    this.suitTooltip.setDepth(90)
    this.suitTooltip.setVisible(false)
  }

  private createSlotUI(): void {
    // 슬롯은 기물 선택 시 동적으로 업데이트
  }

  private createButtons(): void {
    this.endBindingBtn = this.add.text(640, 600, "[ 바인딩 완료 ]", {
      fontSize: "16px", color: "#00ff00", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 10, y: 5 }
    })
    this.endBindingBtn.setInteractive({ useHandCursor: true })
    this.endBindingBtn.on("pointerdown", () => {
      if (this.isAnimating) return
      this.turnManager.endBindingPhase()
      this.selectedCardIndex = -1
      this.updateUI()
    })
    this.endBindingBtn.setVisible(false)

    this.endActionBtn = this.add.text(640, 640, "[ 턴 종료 ]", {
      fontSize: "16px", color: "#ffaa00", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 10, y: 5 }
    })
    this.endActionBtn.setInteractive({ useHandCursor: true })
    this.endActionBtn.on("pointerdown", () => {
      if (this.isAnimating) return
      this.handleEndTurn()
    })
    this.endActionBtn.setVisible(false)
  }

  private createActionMenu(): void {
    this.actionMenu = this.add.container(0, 0)
    this.actionMenu.setDepth(50)
    this.actionMenu.setVisible(false)

    // 배경
    const bg = this.add.graphics()
    bg.fillStyle(0x1a1a2e, 0.95)
    bg.fillRoundedRect(0, 0, 100, 148, 8)
    bg.lineStyle(2, 0xffcc00, 1)
    bg.strokeRoundedRect(0, 0, 100, 148, 8)
    this.actionMenu.add(bg)

    const btnW = 84
    const btnH = 26
    const startX = 8
    const startY = 8
    const gap = 6

    // [이동] 버튼
    this.actionBtnMove = this.add.text(startX, startY, "  이동  ", {
      fontSize: "14px", color: "#00ff00", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 6, y: 4 }
    })
    this.actionBtnMove.setInteractive({ useHandCursor: true })
    this.actionBtnMove.on("pointerdown", () => this.onActionMove())
    this.actionMenu.add(this.actionBtnMove)

    // [공격] 버튼
    this.actionBtnAttack = this.add.text(startX, startY + (btnH + gap), "  공격  ", {
      fontSize: "14px", color: "#ff4444", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 6, y: 4 }
    })
    this.actionBtnAttack.setInteractive({ useHandCursor: true })
    this.actionBtnAttack.on("pointerdown", () => this.onActionAttack())
    this.actionMenu.add(this.actionBtnAttack)

    // [스킬] 버튼
    this.actionBtnSkill = this.add.text(startX, startY + (btnH + gap) * 2, "  스킬  ", {
      fontSize: "14px", color: "#ff88ff", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 6, y: 4 }
    })
    this.actionBtnSkill.setInteractive({ useHandCursor: true })
    this.actionBtnSkill.on("pointerdown", () => this.onActionSkill())
    this.actionMenu.add(this.actionBtnSkill)

    // [대기] 버튼
    this.actionBtnWait = this.add.text(startX, startY + (btnH + gap) * 3, "  대기  ", {
      fontSize: "14px", color: "#888888", fontFamily: "monospace",
      backgroundColor: "#333333", padding: { x: 6, y: 4 }
    })
    this.actionBtnWait.setInteractive({ useHandCursor: true })
    this.actionBtnWait.on("pointerdown", () => this.onActionWait())
    this.actionMenu.add(this.actionBtnWait)
  }

  private showActionMenu(piece: ChessPiece, options: {
    canMove: boolean
    canAttack: boolean
    canSkill: boolean
    canWait: boolean
  }): void {
    const pixel = this.gridManager.gridToPixel(piece.position)

    // 메뉴 위치: 기물 오른쪽에 표시, 화면 밖으로 나가면 왼쪽에
    let menuX = pixel.x + 40
    let menuY = pixel.y - 60
    if (menuX + 100 > 612) menuX = pixel.x - 140
    if (menuY < 50) menuY = 50
    if (menuY + 148 > 560) menuY = 560 - 148

    this.actionMenu.setPosition(menuX, menuY)

    // 버튼 활성/비활성 상태
    this.setActionBtnEnabled(this.actionBtnMove, options.canMove)
    this.setActionBtnEnabled(this.actionBtnAttack, options.canAttack)
    this.setActionBtnEnabled(this.actionBtnSkill, options.canSkill)
    this.setActionBtnEnabled(this.actionBtnWait, options.canWait)

    this.actionMenu.setVisible(true)
  }

  private hideActionMenu(): void {
    this.actionMenu.setVisible(false)
  }

  private setActionBtnEnabled(btn: Phaser.GameObjects.Text, enabled: boolean): void {
    btn.setAlpha(enabled ? 1.0 : 0.3)
    if (enabled) {
      btn.setInteractive({ useHandCursor: true })
    } else {
      btn.disableInteractive()
    }
  }

  // 액션 메뉴 핸들러
  private onActionMove(): void {
    if (this.isAnimating) return
    this.actionMenuClicked = true
    const activePieceId = this.turnManager.getActivePieceId()
    if (!activePieceId) return

    this.turnManager.startChoosingMove()
    this.hideActionMenu()

    // 이동 가능 위치 녹색 하이라이트
    const positions = this.turnManager.getMovementPositions(activePieceId)
    this.gridManager.showHighlights(positions)
  }

  private onActionAttack(): void {
    if (this.isAnimating) return
    this.actionMenuClicked = true
    const activePieceId = this.turnManager.getActivePieceId()
    if (!activePieceId) return

    this.turnManager.startChoosingAttack()
    this.hideActionMenu()

    // 공격 가능 대상 적색 하이라이트
    const targets = this.turnManager.getAttackTargetPieces(activePieceId)
    const positions = targets.map(t => ({ ...t.position }))
    this.gridManager.showAttackHighlights(positions)
  }

  private async onActionSkill(): Promise<void> {
    if (this.isAnimating) return
    this.actionMenuClicked = true
    const activePieceId = this.turnManager.getActivePieceId()
    if (!activePieceId) return

    const result = this.turnManager.executeSkill(activePieceId)
    if (result.success) {
      this.isAnimating = true
      this.showPopup("Flush Skill!")
      this.hideActionMenu()

      // 사망 애니메이션
      for (const enemyId of result.deadEnemyIds) {
        await this.gridManager.animateDeath(enemyId)
        this.turnManager.removeKilledPiece(enemyId)
      }

      this.selectedPiece = null
      this.isAnimating = false
      this.updateUI()
    }
  }

  private onActionWait(): void {
    if (this.isAnimating) return
    this.actionMenuClicked = true
    const activePieceId = this.turnManager.getActivePieceId()
    if (!activePieceId) return

    this.turnManager.endPieceAction(activePieceId)
    this.hideActionMenu()
    this.selectedPiece = null
    this.updateUI()
  }

  /**
   * 턴 종료 → 적 페이즈 비동기 실행 (JRPG 애니메이션 포함)
   */
  private async handleEndTurn(): Promise<void> {
    this.isAnimating = true
    this.hideActionMenu()
    this.endActionBtn.setVisible(false)

    await this.turnManager.endPlayerActionPhase()

    this.selectedPiece = null
    this.gridManager.clearHighlights()
    this.isAnimating = false
    this.updateUI()
  }

  private createPopup(): void {
    this.popupText = this.add.text(
      this.cameras.main.centerX,
      this.cameras.main.centerY - 50,
      "",
      {
        fontSize: "48px",
        color: "#ffdd00",
        fontFamily: "serif",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4
      }
    ).setOrigin(0.5).setAlpha(0).setDepth(100)
  }

  private createCountingPanel(): void {
    this.countingText = this.add.text(640, 350, "", {
      fontSize: "12px", color: "#aaaaaa", fontFamily: "monospace",
      wordWrap: { width: 350 }
    })
  }

  // =====================
  // 이벤트 등록
  // =====================

  private registerEvents(): void {
    // 셀 클릭
    this.events.on("cell-clicked", (pos: Position) => {
      this.handleCellClick(pos)
    })

    // 페이즈 변경
    this.events.on("phase-changed", () => {
      this.updateUI()
    })

    // 게임 오버
    this.events.on("game-over", (data: { wave: number; turn: number; victory?: boolean }) => {
      this.scene.start("GameOverScene", data)
    })

    // 웨이브 클리어
    this.events.on("wave-cleared", (data: { wave: number }) => {
      this.showPopup(`WAVE ${data.wave} CLEAR!`)
    })
  }

  // =====================
  // 셀 클릭 핸들러
  // =====================

  private async handleCellClick(pos: Position): Promise<void> {
    // 애니메이션 중 입력 차단
    if (this.isAnimating) return

    // 액션 메뉴 버튼 클릭 시 보드 셀 클릭 무시
    if (this.actionMenuClicked) {
      this.actionMenuClicked = false
      return
    }

    const state = this.turnManager.getGameState()
    const phase = this.turnManager.getCurrentPhase()

    if (phase === "binding") {
      this.handleBindingClick(pos, state)
    } else if (phase === "player_action") {
      await this.handleActionClick(pos, state)
    }
  }

  private handleBindingClick(pos: Position, state: GameState): void {
    // 아군 기물 선택
    const piece = this.gridManager.getPieceAt(pos)
    if (piece && piece.isPlayer) {
      this.selectedPiece = piece

      // 선택된 카드가 있으면 바인딩 시도
      if (this.selectedCardIndex >= 0 && this.selectedCardIndex < state.hand.length) {
        const success = this.turnManager.bindCardToPiece(piece.id, this.selectedCardIndex)
        if (success) {
          this.selectedCardIndex = -1
        }
      }

      this.updateUI()
    }
  }

  private async handleActionClick(pos: Position, _state: GameState): Promise<void> {
    const actionState = this.turnManager.getActionState()
    const pieceAtPos = this.gridManager.getPieceAt(pos)

    switch (actionState) {
      case "idle": {
        // 아군 기물 선택 → 액션 메뉴 표시
        if (pieceAtPos && pieceAtPos.isPlayer && pieceAtPos.hp > 0) {
          const result = this.turnManager.selectPiece(pieceAtPos.id)
          if (result) {
            this.selectedPiece = pieceAtPos
            this.showActionMenu(pieceAtPos, result)
          }
        }
        break
      }

      case "piece_selected": {
        // 다른 아군 기물 클릭 → 선택 전환
        if (pieceAtPos && pieceAtPos.isPlayer && pieceAtPos.hp > 0 &&
            pieceAtPos.id !== this.turnManager.getActivePieceId()) {
          this.turnManager.cancelAction()
          this.hideActionMenu()
          const result = this.turnManager.selectPiece(pieceAtPos.id)
          if (result) {
            this.selectedPiece = pieceAtPos
            this.showActionMenu(pieceAtPos, result)
          }
        } else {
          // 빈 곳 클릭 → 선택 취소
          this.turnManager.cancelAction()
          this.hideActionMenu()
          this.selectedPiece = null
        }
        break
      }

      case "choosing_move": {
        const activePieceId = this.turnManager.getActivePieceId()!
        const validMoves = this.turnManager.getMovementPositions(activePieceId)
        const isValidMove = validMoves.some(m => m.x === pos.x && m.y === pos.y)

        if (isValidMove) {
          // 이동 실행 → 부드러운 애니메이션
          this.isAnimating = true
          this.hideActionMenu()
          this.turnManager.executeMove(activePieceId, pos)
          await this.gridManager.animatePieceMoveTo(activePieceId, pos)
          this.isAnimating = false

          // 후속 액션 메뉴 표시
          const piece = this.findActivePiece()
          if (piece) {
            this.selectedPiece = piece
            const targets = this.turnManager.getAttackTargetPieces(activePieceId)
            const hand = this.turnManager.getCardManager().evaluateHand(
              piece.boundCards.filter(Boolean)
            )
            const canSkill = hand.handId === "flush" && piece.currentClass !== null
            this.showActionMenu(piece, {
              canMove: false,
              canAttack: targets.length > 0,
              canSkill,
              canWait: true
            })
          }
        } else {
          // 유효하지 않은 위치 → 선택 취소
          this.turnManager.cancelAction()
          this.hideActionMenu()
          this.selectedPiece = null
        }
        break
      }

      case "choosing_attack": {
        const activePieceId = this.turnManager.getActivePieceId()!

        if (pieceAtPos && !pieceAtPos.isPlayer && pieceAtPos.hp > 0) {
          // 적 클릭 → JRPG 공격 애니메이션
          const targets = this.turnManager.getAttackTargetPieces(activePieceId)
          if (targets.find(t => t.id === pieceAtPos.id)) {
            this.hideActionMenu()
            this.gridManager.clearAttackHighlights()
            this.isAnimating = true

            const result = this.turnManager.executeAttack(activePieceId, pieceAtPos.id)

            // 공격 돌진 애니메이션
            await this.gridManager.animateAttack(activePieceId, result.targetPosition)
            // 데미지 숫자 표시
            this.gridManager.showDamageNumber(result.targetPosition, result.damage)
            // 피격 흔들림
            await this.gridManager.animateHit(pieceAtPos.id)

            // 족보 팝업
            if (result.handPopup) {
              this.showPopup(result.handPopup + "!")
            }

            // 처치 시 사망 애니메이션
            if (result.killed) {
              await this.gridManager.animateDeath(pieceAtPos.id)
              this.turnManager.removeKilledPiece(pieceAtPos.id)
            }

            console.log(`[GameScene] 공격! ${result.damage} 데미지${result.killed ? " (처치)" : ""}`)
            this.selectedPiece = null
            this.isAnimating = false
          }
        } else {
          // 적이 아닌 곳 클릭 → 선택 취소
          this.turnManager.cancelAction()
          this.hideActionMenu()
          this.selectedPiece = null
        }
        break
      }

      case "moved": {
        // 이동 후 상태에서 빈 곳 클릭 → 대기 처리
        const activePieceId = this.turnManager.getActivePieceId()
        if (activePieceId) {
          this.turnManager.endPieceAction(activePieceId)
        }
        this.hideActionMenu()
        this.selectedPiece = null
        break
      }
    }

    this.updateUI()
  }

  /**
   * 현재 활성 기물 조회
   */
  private findActivePiece(): ChessPiece | null {
    const activePieceId = this.turnManager.getActivePieceId()
    if (!activePieceId) return null
    const state = this.turnManager.getGameState()
    return state.playerPieces.find(p => p.id === activePieceId) ?? null
  }

  // =====================
  // UI 업데이트
  // =====================

  private updateUI(): void {
    const state = this.turnManager.getGameState()
    const phase = this.turnManager.getCurrentPhase()

    // 정보 패널
    this.waveText.setText(`웨이브: ${state.wave}`)
    this.turnText.setText(`턴: ${state.turn}`)
    this.phaseText.setText(`페이즈: ${this.getPhaseDisplayName(phase)}`)

    // 킹 HP
    const king = state.playerPieces.find(p => p.type === "king")
    if (king) {
      this.kingHpText.setText(`♔ 킹 HP: ${king.hp} / ${king.maxHp}`)
    }

    // 선택된 기물 정보
    this.updatePieceInfo()

    // 핸드 카드 표시
    this.updateHandCards(state)

    // 카드 선택 툴팁 업데이트
    this.updateSuitTooltip(state)

    // 슬롯 표시
    this.updateSlotDisplay()

    // 버튼 표시
    this.endBindingBtn.setVisible(phase === "binding")
    this.endActionBtn.setVisible(phase === "player_action")

    // 액션 메뉴: player_action이 아니면 숨김
    if (phase !== "player_action") {
      this.hideActionMenu()
    }

    // 카드 카운팅 패널
    this.updateCountingPanel(state)
  }

  private updatePieceInfo(): void {
    if (!this.selectedPiece) {
      this.pieceInfoText.setText("")
      return
    }

    const p = this.selectedPiece
    const cardManager = this.turnManager.getCardManager()
    const validCards = p.boundCards.filter(Boolean)
    const hand = cardManager.evaluateHand(validCards)

    let info = `[${p.id}]\n`
    info += `타입: ${p.type} | 클래스: ${p.currentClass ?? "없음"}\n`
    info += `HP: ${p.hp}/${p.maxHp} | ATK: ${p.attack}\n`
    info += `족보: ${hand.handName}\n`
    info += `카드(${validCards.length}/5): `

    for (const card of validCards) {
      info += `${SUIT_SYMBOLS[card.suit]}${RANK_DISPLAY[card.rank]} `
    }

    this.pieceInfoText.setText(info)
  }

  private updateHandCards(state: GameState): void {
    // 기존 핸드 카드 제거
    for (const obj of this.handCardObjects) {
      obj.destroy()
    }
    this.handCardObjects = []

    const startX = 100
    const y = 610
    const cardWidth = 50
    const cardSpacing = 8

    for (let i = 0; i < state.hand.length; i++) {
      const card = state.hand[i]
      const x = startX + i * (cardWidth + cardSpacing)

      const container = this.add.container(x, y)

      // 카드 배경
      const bg = this.add.graphics()
      const isSelected = i === this.selectedCardIndex
      bg.fillStyle(isSelected ? 0x4444ff : 0x333333, 1)
      bg.fillRoundedRect(0, 0, cardWidth, 70, 4)
      bg.lineStyle(2, isSelected ? 0x8888ff : 0x666666)
      bg.strokeRoundedRect(0, 0, cardWidth, 70, 4)
      container.add(bg)

      // 문양
      const suitText = this.add.text(cardWidth / 2, 20, SUIT_SYMBOLS[card.suit], {
        fontSize: "20px",
        color: SUIT_COLORS[card.suit],
        fontFamily: "serif"
      }).setOrigin(0.5)
      container.add(suitText)

      // 랭크
      const rankText = this.add.text(cardWidth / 2, 48, RANK_DISPLAY[card.rank], {
        fontSize: "16px",
        color: "#ffffff",
        fontFamily: "monospace"
      }).setOrigin(0.5)
      container.add(rankText)

      // 클릭 이벤트
      const hitArea = this.add.rectangle(cardWidth / 2, 35, cardWidth, 70)
        .setInteractive({ useHandCursor: true })
      hitArea.on("pointerdown", () => {
        this.selectedCardIndex = i
        this.updateUI()
      })
      container.add(hitArea)

      this.handCardObjects.push(container)
    }

    this.handLabel.setText(`핸드 (${state.hand.length}장):`)
  }

  private updateSuitTooltip(state: GameState): void {
    // 기존 내용 제거
    this.suitTooltip.removeAll(true)

    // 선택된 카드가 없으면 숨김
    if (this.selectedCardIndex < 0 || this.selectedCardIndex >= state.hand.length) {
      this.suitTooltip.setVisible(false)
      return
    }

    const card = state.hand[this.selectedCardIndex]
    const info = SUIT_EFFECT_INFO[card.suit]

    // 툴팁 위치 계산 (선택된 카드 위에 표시)
    const cardWidth = 50
    const cardSpacing = 8
    const cardCenterX = 100 + this.selectedCardIndex * (cardWidth + cardSpacing) + cardWidth / 2
    const tooltipW = 310
    const tooltipH = 72
    // 화면 밖으로 나가지 않도록 clamp
    let tooltipX = cardCenterX - tooltipW / 2
    if (tooltipX < 8) tooltipX = 8
    if (tooltipX + tooltipW > 1016) tooltipX = 1016 - tooltipW
    const tooltipY = 600 - tooltipH - 4

    this.suitTooltip.setPosition(tooltipX, tooltipY)

    // 배경
    const bg = this.add.graphics()
    bg.fillStyle(0x111122, 0.95)
    bg.fillRoundedRect(0, 0, tooltipW, tooltipH, 6)
    bg.lineStyle(2, Phaser.Display.Color.HexStringToColor(info.color).color, 1)
    bg.strokeRoundedRect(0, 0, tooltipW, tooltipH, 6)
    this.suitTooltip.add(bg)

    // 삼각형 화살표 (아래쪽을 가리킴)
    const arrowX = cardCenterX - tooltipX
    const arrow = this.add.graphics()
    arrow.fillStyle(0x111122, 0.95)
    arrow.fillTriangle(arrowX - 6, tooltipH, arrowX + 6, tooltipH, arrowX, tooltipH + 8)
    this.suitTooltip.add(arrow)

    // 텍스트 줄별 렌더링
    const lineHeight = 18
    const padX = 12
    const padY = 8

    for (let i = 0; i < info.lines.length; i++) {
      const color = i === 0 ? info.color : "#cccccc"
      const fontSize = i === 0 ? "14px" : "12px"
      const txt = this.add.text(padX, padY + i * lineHeight, info.lines[i], {
        fontSize, color, fontFamily: "monospace"
      })
      this.suitTooltip.add(txt)
    }

    this.suitTooltip.setVisible(true)
  }

  private updateSlotDisplay(): void {
    // 기존 슬롯 제거
    for (const obj of this.slotObjects) {
      obj.destroy()
    }
    this.slotObjects = []

    if (!this.selectedPiece) return

    const startX = 640
    const y = 530
    const slotWidth = 50
    const slotSpacing = 8

    const validCards = this.selectedPiece.boundCards

    this.add.text(startX, y - 25, "카드 슬롯:", {
      fontSize: "14px", color: "#ffcc00", fontFamily: "monospace"
    })

    for (let i = 0; i < 5; i++) {
      const x = startX + i * (slotWidth + slotSpacing)
      const container = this.add.container(x, y)

      // 슬롯 배경 (슬롯 0은 특별 표시)
      const bg = this.add.graphics()
      const isClassSlot = i === 0
      bg.fillStyle(isClassSlot ? 0x553300 : 0x222222, 1)
      bg.fillRoundedRect(0, 0, slotWidth, 60, 4)
      bg.lineStyle(2, isClassSlot ? 0xffaa00 : 0x555555)
      bg.strokeRoundedRect(0, 0, slotWidth, 60, 4)
      container.add(bg)

      // 슬롯 0 라벨
      if (isClassSlot) {
        const classLabel = this.add.text(slotWidth / 2, -10, "CLASS", {
          fontSize: "10px", color: "#ffaa00", fontFamily: "monospace"
        }).setOrigin(0.5)
        container.add(classLabel)
      }

      // 카드 내용
      const card = validCards[i]
      if (card) {
        const suitText = this.add.text(slotWidth / 2, 18, SUIT_SYMBOLS[card.suit], {
          fontSize: "18px",
          color: SUIT_COLORS[card.suit],
          fontFamily: "serif"
        }).setOrigin(0.5)
        container.add(suitText)

        const rankText = this.add.text(slotWidth / 2, 42, RANK_DISPLAY[card.rank], {
          fontSize: "14px", color: "#ffffff", fontFamily: "monospace"
        }).setOrigin(0.5)
        container.add(rankText)
      } else {
        const emptyText = this.add.text(slotWidth / 2, 30, "-", {
          fontSize: "20px", color: "#555555", fontFamily: "monospace"
        }).setOrigin(0.5)
        container.add(emptyText)
      }

      this.slotObjects.push(container)
    }
  }

  private updateCountingPanel(state: GameState): void {
    const cardManager = this.turnManager.getCardManager()
    const counts = cardManager.getCardCounts(state)

    let text = `--- 카드 카운팅 ---\n`
    text += `덱 잔여: ${state.deck.length}장\n\n`
    text += `[문양별]\n`
    text += `${SUIT_SYMBOLS.spades} ${counts.bySuit.spades}  `
    text += `${SUIT_SYMBOLS.diamonds} ${counts.bySuit.diamonds}  `
    text += `${SUIT_SYMBOLS.clubs} ${counts.bySuit.clubs}  `
    text += `${SUIT_SYMBOLS.hearts} ${counts.bySuit.hearts}\n\n`
    text += `[랭크별]\n`

    for (let r = 1; r <= 13; r++) {
      text += `${RANK_DISPLAY[r]}:${counts.byRank[r]} `
      if (r === 7) text += "\n"
    }

    this.countingText.setText(text)
  }

  // =====================
  // 팝업 연출
  // =====================

  private showPopup(message: string): void {
    this.popupText.setText(message)
    this.popupText.setAlpha(1)
    this.popupText.setScale(0.5)

    this.tweens.add({
      targets: this.popupText,
      scaleX: 1.2,
      scaleY: 1.2,
      alpha: 0,
      duration: 1500,
      ease: "Power2"
    })
  }

  // =====================
  // 유틸리티
  // =====================

  private getPhaseDisplayName(phase: TurnPhase): string {
    const names: Record<TurnPhase, string> = {
      draw: "카드 드로우",
      binding: "카드 바인딩",
      player_action: "플레이어 행동",
      healer_heal: "힐러 회복",
      enemy_move: "적 이동",
      enemy_attack: "적 공격",
      death_check: "사망 판정",
      wave_clear_check: "웨이브 클리어 판정"
    }
    return names[phase] ?? phase
  }

  // =====================
  // 룰 오버레이
  // =====================

  private getRulesPages(): string[] {
    return [
      // 페이지 1: 게임 개요
      [
        "━━━━━━ GAMBIT DEFENSE 게임 설명서 ━━━━━━",
        "",
        "  \u265a 체스 + \u2660 포커 = 전략 라인 디펜스!",
        "",
        "[ 게임 목표 ]",
        "  킹(\u265a)을 지키며 모든 웨이브의 적을 처치하세요.",
        "  킹이 죽으면 게임 오버!",
        "",
        "[ 보드 ]",
        "  8\u00d78 체스판. 아군은 아래쪽, 적은 위에서 내려옵니다.",
        "",
        "[ 아군 기물 ]",
        "  Rook(룩) \u00d72, Knight(나이트) \u00d72,",
        "  Bishop(비숍) \u00d72, King(킹) \u00d71",
        "  \u2192 체스 규칙대로 이동합니다.",
        "",
        "[ 적 기물 ]",
        "  매 웨이브마다 위쪽에서 적이 출현합니다.",
        "  적은 자동으로 아래로 내려오며 공격합니다.",
        "",
        "",
        "       \u25b6 다음 페이지: 턴 진행 방법",
      ].join("\n"),

      // 페이지 2: 턴 진행
      [
        "━━━━━━━━ 턴 진행 순서 ━━━━━━━━",
        "",
        "  매 턴은 다음 순서로 진행됩니다:",
        "",
        "  \u2460 카드 드로우     - 자동으로 카드를 뽑습니다",
        "  \u2461 카드 바인딩     - 카드를 기물에 장착 (\u2605중요!)",
        "  \u2462 플레이어 행동   - 기물별 이동/공격/스킬/대기",
        "  \u2463 힐러 회복       - 힐러 클래스 자동 회복",
        "  \u2464 적 이동         - 적이 자동으로 이동",
        "  \u2465 적 공격         - 인접한 아군을 자동 공격",
        "  \u2466 사망 판정       - HP 0 이하 제거",
        "  \u2467 웨이브 판정     - 적 전멸 시 다음 웨이브",
        "",
        "[ 조작 방법 ]",
        "  바인딩 페이즈:",
        "    1. 하단 핸드에서 카드 클릭 (선택)",
        "    2. 보드 위 아군 기물 클릭 (장착)",
        "    3. [바인딩 완료] 버튼으로 다음 진행",
        "",
        "  행동 페이즈:",
        "    1. 아군 기물 클릭 \u2192 액션 메뉴 표시",
        "    2. [이동] 녹색 범위 / [공격] 적색 범위",
        "    3. [스킬] Flush 전용 / [대기] 행동 종료",
        "    4. 이동 후 공격 or 스킬 선택 가능",
        "    5. [턴 종료] 버튼으로 다음 진행",
      ].join("\n"),

      // 페이지 3: 카드 바인딩 & 클래스
      [
        "━━━━━━ 카드 바인딩 & 클래스 ━━━━━━",
        "",
        "  각 기물에 카드를 최대 5장 장착할 수 있습니다.",
        "",
        "[ 슬롯 구조 ]",
        "  슬롯 0 (CLASS) : 첫 번째 카드의 문양으로",
        "                    기물의 클래스가 결정됩니다!",
        "  슬롯 1~4       : 추가 카드 장착",
        "",
        "  \u26a0 슬롯 0 교체 시 나머지 카드가 모두 소멸!",
        "",
        "[ 문양 \u2192 클래스 ]",
        "  \u2660 스페이드 \u2192 Melee (근접)",
        "    공격력 1.5배! AOE 스킬",
        "",
        "  \u2666 다이아 \u2192 Ranged (원거리)",
        "    공격력 1.0배, 관통 스킬",
        "",
        "  \u2663 클로버 \u2192 Tank (방어)",
        "    공격력 0.7배, HP 2.0배! 보호막 스킬",
        "",
        "  \u2665 하트 \u2192 Healer (회복)",
        "    공격력 0.5배, 매턴 주변 아군 회복",
      ].join("\n"),

      // 페이지 4: 포커 족보
      [
        "━━━━━━━ 포커 족보 시스템 ━━━━━━━",
        "",
        "  장착된 5장의 카드로 포커 족보가 판정됩니다.",
        "  족보에 따라 공격력/회복력에 배율이 적용!",
        "",
        "[ 족보 목록 (높은 순) ]",
        "  Four of a Kind  \u00d73.5  (같은 랭크 4장)",
        "  Full House       \u00d73.0  (3장+2장)",
        "  Flush            \u00d72.0  (같은 문양 5장) + 스킬!",
        "  Straight         \u00d71.8  (연속 5숫자) + 퀸이동!",
        "  Three of a Kind  \u00d72.0  (같은 랭크 3장)",
        "  Two Pair         \u00d71.5  (페어 2쌍)",
        "  One Pair         \u00d71.2  (같은 랭크 2장)",
        "  High Card        \u00d71.0  (기본)",
        "",
        "[ 특수 효과 ]",
        "  Flush  \u2192 [스킬] 버튼으로 클래스별 스킬 발동!",
        "  Straight \u2192 퀸처럼 8방향 자유 이동 가능!",
        "",
        "[ 데미지 공식 ]",
        "  기본공격 \u00d7 클래스배율 \u00d7 족보배율",
        "  + (카드 랭크 합계 \u00d7 0.5)",
      ].join("\n"),

      // 페이지 5: Flush 스킬 & 전략 팁
      [
        "━━━━━━━ Flush 스킬 상세 ━━━━━━━",
        "",
        "  같은 문양 5장(Flush)일 때 [스킬] 버튼으로 발동!",
        "",
        "  \u2660 Melee  \u2192 AOE 공격",
        "    주변 2칸 내 모든 적에게 80% 데미지",
        "",
        "  \u2666 Ranged \u2192 관통 공격",
        "    같은 열 위쪽 모든 적에게 100% 데미지",
        "",
        "  \u2663 Tank   \u2192 보호막",
        "    3턴간 받는 데미지 50% 감소",
        "",
        "  \u2665 Healer \u2192 전체 회복",
        "    모든 아군 HP를 최대치로 회복!",
        "",
        "━━━━━━━━ 전략 팁 ━━━━━━━━",
        "",
        "  \u2605 킹은 최후방에 배치하세요",
        "  \u2605 같은 문양으로 Flush를 노리면 강력!",
        "  \u2605 Tank로 전방을 막고 Ranged로 공격",
        "  \u2605 Healer 1명은 꼭 유지하세요",
        "  \u2605 카드 카운팅으로 남은 카드를 추적!",
      ].join("\n"),
    ]
  }

  private createRulesButton(): void {
    const btn = this.add.text(10, 10, "  ?  룰  ", {
      fontSize: "16px",
      color: "#ffdd00",
      fontFamily: "monospace",
      backgroundColor: "#444444",
      padding: { x: 8, y: 6 }
    })
    btn.setInteractive({ useHandCursor: true })
    btn.setDepth(50)
    btn.on("pointerover", () => btn.setStyle({ backgroundColor: "#666666" }))
    btn.on("pointerout", () => btn.setStyle({ backgroundColor: "#444444" }))
    btn.on("pointerdown", () => this.showRules())
  }

  private createRulesOverlay(): void {
    this.rulesOverlay = this.add.container(0, 0)
    this.rulesOverlay.setDepth(200)
    this.rulesOverlay.setVisible(false)

    // 반투명 배경 (클릭 차단)
    const dimBg = this.add.graphics()
    dimBg.fillStyle(0x000000, 0.85)
    dimBg.fillRect(0, 0, 1024, 768)
    dimBg.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 1024, 768),
      Phaser.Geom.Rectangle.Contains
    )
    this.rulesOverlay.add(dimBg)

    // 패널 배경
    const panelX = 62
    const panelY = 34
    const panelW = 900
    const panelH = 700
    const panel = this.add.graphics()
    panel.fillStyle(0x1a1a2e, 1)
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, 12)
    panel.lineStyle(3, 0xffcc00, 1)
    panel.strokeRoundedRect(panelX, panelY, panelW, panelH, 12)
    this.rulesOverlay.add(panel)

    // 룰 텍스트
    this.rulesPageText = this.add.text(panelX + 40, panelY + 30, "", {
      fontSize: "15px",
      color: "#e0e0e0",
      fontFamily: "monospace",
      lineSpacing: 6,
      wordWrap: { width: panelW - 80 }
    })
    this.rulesOverlay.add(this.rulesPageText)

    // 하단 네비게이션 영역
    const navY = panelY + panelH - 50

    // 이전 버튼
    this.rulesPrevBtn = this.add.text(panelX + 40, navY, "\u25c0 이전", {
      fontSize: "16px",
      color: "#88ccff",
      fontFamily: "monospace",
      backgroundColor: "#333333",
      padding: { x: 12, y: 6 }
    })
    this.rulesPrevBtn.setInteractive({ useHandCursor: true })
    this.rulesPrevBtn.on("pointerdown", () => this.rulesChangePage(-1))
    this.rulesPrevBtn.on("pointerover", () => this.rulesPrevBtn.setStyle({ color: "#ffffff" }))
    this.rulesPrevBtn.on("pointerout", () => this.rulesPrevBtn.setStyle({ color: "#88ccff" }))
    this.rulesOverlay.add(this.rulesPrevBtn)

    // 페이지 표시
    this.rulesPageIndicator = this.add.text(panelX + panelW / 2, navY + 4, "", {
      fontSize: "14px",
      color: "#888888",
      fontFamily: "monospace"
    }).setOrigin(0.5, 0)
    this.rulesOverlay.add(this.rulesPageIndicator)

    // 다음 버튼
    this.rulesNextBtn = this.add.text(panelX + panelW - 140, navY, "다음 \u25b6", {
      fontSize: "16px",
      color: "#88ccff",
      fontFamily: "monospace",
      backgroundColor: "#333333",
      padding: { x: 12, y: 6 }
    })
    this.rulesNextBtn.setInteractive({ useHandCursor: true })
    this.rulesNextBtn.on("pointerdown", () => this.rulesChangePage(1))
    this.rulesNextBtn.on("pointerover", () => this.rulesNextBtn.setStyle({ color: "#ffffff" }))
    this.rulesNextBtn.on("pointerout", () => this.rulesNextBtn.setStyle({ color: "#88ccff" }))
    this.rulesOverlay.add(this.rulesNextBtn)

    // 닫기 버튼
    const closeBtn = this.add.text(panelX + panelW - 50, panelY + 10, " \u2716 ", {
      fontSize: "20px",
      color: "#ff6666",
      fontFamily: "monospace",
      backgroundColor: "#333333",
      padding: { x: 6, y: 2 }
    })
    closeBtn.setInteractive({ useHandCursor: true })
    closeBtn.on("pointerdown", () => this.hideRules())
    closeBtn.on("pointerover", () => closeBtn.setStyle({ color: "#ff0000" }))
    closeBtn.on("pointerout", () => closeBtn.setStyle({ color: "#ff6666" }))
    this.rulesOverlay.add(closeBtn)

    // 게임 시작 버튼 (닫기 옆에 크게)
    const startBtn = this.add.text(panelX + panelW / 2, navY, "[ 게임 시작! ]", {
      fontSize: "18px",
      color: "#00ff00",
      fontFamily: "monospace",
      backgroundColor: "#333333",
      padding: { x: 16, y: 6 }
    }).setOrigin(0.5, 0)
    startBtn.setInteractive({ useHandCursor: true })
    startBtn.on("pointerdown", () => this.hideRules())
    startBtn.on("pointerover", () => startBtn.setStyle({ color: "#88ff88", backgroundColor: "#555555" }))
    startBtn.on("pointerout", () => startBtn.setStyle({ color: "#00ff00", backgroundColor: "#333333" }))
    startBtn.setVisible(false)
    this.rulesOverlay.add(startBtn)
    // 마지막 페이지에서만 보이게 저장
    ;(this as any)._rulesStartBtn = startBtn
  }

  private showRules(): void {
    this.rulesPageIndex = 0
    this.updateRulesPage()
    this.rulesOverlay.setVisible(true)
  }

  private hideRules(): void {
    this.rulesOverlay.setVisible(false)
  }

  private rulesChangePage(delta: number): void {
    const pages = this.getRulesPages()
    const newIdx = this.rulesPageIndex + delta
    if (newIdx >= 0 && newIdx < pages.length) {
      this.rulesPageIndex = newIdx
      this.updateRulesPage()
    }
  }

  private updateRulesPage(): void {
    const pages = this.getRulesPages()
    const total = pages.length
    const idx = this.rulesPageIndex

    this.rulesPageText.setText(pages[idx])
    this.rulesPageIndicator.setText(`${idx + 1} / ${total}`)

    this.rulesPrevBtn.setVisible(idx > 0)
    this.rulesNextBtn.setVisible(idx < total - 1)

    // 마지막 페이지에서 "게임 시작!" 버튼 표시
    const startBtn = (this as any)._rulesStartBtn as Phaser.GameObjects.Text
    if (startBtn) {
      startBtn.setVisible(idx === total - 1)
    }
  }
}
