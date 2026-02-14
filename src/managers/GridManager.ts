import type {
  IGridManager,
  ChessPiece,
  Position,
  PieceType,
  PlayerPieceTableRow,
  StartingFormationRow,
  KingTableRow
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"

// 유니코드 체스 심볼 매핑
const PLAYER_SYMBOLS: Record<PieceType, string> = {
  pawn: "\u2659",
  knight: "\u2658",
  bishop: "\u2657",
  rook: "\u2656",
  queen: "\u2655",
  king: "\u2654"
}

const ENEMY_SYMBOLS: Record<PieceType, string> = {
  pawn: "\u265F",
  knight: "\u265E",
  bishop: "\u265D",
  rook: "\u265C",
  queen: "\u265B",
  king: "\u265A"
}

// 보드 설정 상수
const BOARD_ORIGIN_X = 100
const BOARD_ORIGIN_Y = 50
const CELL_SIZE = 64
const LIGHT_COLOR = 0xf0d9b5
const DARK_COLOR = 0xb58863
const HIGHLIGHT_COLOR = 0x00ff00
const HIGHLIGHT_ALPHA = 0.4
const ATTACK_HIGHLIGHT_COLOR = 0xff4400
const ATTACK_HIGHLIGHT_ALPHA = 0.45

/**
 * 8x8 체스판을 관리하는 매니저
 * - 보드 렌더링, 기물 배치/이동, 하이라이트, 좌표 변환
 */
export class GridManager implements IGridManager {
  private scene!: Phaser.Scene
  private pieces: Map<string, ChessPiece> = new Map()
  private pieceTexts: Map<string, Phaser.GameObjects.Text> = new Map()
  private highlightGraphics: Phaser.GameObjects.Graphics | null = null
  private attackHighlightGraphics: Phaser.GameObjects.Graphics | null = null
  private boardGraphics: Phaser.GameObjects.Graphics | null = null

  // 기물 타입별 생성 카운터 (고유 id 생성용)
  private playerIndexMap: Map<string, number> = new Map()
  private enemyIndexMap: Map<string, number> = new Map()

  /**
   * 보드 초기화 및 렌더링
   */
  initBoard(scene: Phaser.Scene): void {
    this.scene = scene
    this.pieces.clear()
    this.pieceTexts.clear()

    // 보드 그래픽 그리기
    this.boardGraphics = scene.add.graphics()
    this.drawBoard()

    // 하이라이트용 그래픽 레이어
    this.highlightGraphics = scene.add.graphics()
    this.attackHighlightGraphics = scene.add.graphics()

    // 셀 클릭 이벤트 등록
    scene.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const gridPos = this.pixelToGrid(pointer.x, pointer.y)
      if (gridPos) {
        scene.events.emit("cell-clicked", gridPos)
      }
    })

    // CSV에서 초기 기물 배치
    this.placeInitialPieces()
  }

  /**
   * 8x8 체스판 그리기
   */
  private drawBoard(): void {
    if (!this.boardGraphics) return

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0
        const color = isLight ? LIGHT_COLOR : DARK_COLOR
        const px = BOARD_ORIGIN_X + col * CELL_SIZE
        const py = BOARD_ORIGIN_Y + row * CELL_SIZE

        this.boardGraphics.fillStyle(color, 1)
        this.boardGraphics.fillRect(px, py, CELL_SIZE, CELL_SIZE)
      }
    }
  }

  /**
   * CSV 데이터 기반 초기 기물 배치
   */
  private placeInitialPieces(): void {
    const config = ConfigManager.getInstance()
    const formation = config.get("starting_formation") as StartingFormationRow[]
    const pieceTable = config.get("player_piece_table") as PlayerPieceTableRow[]
    const kingTable = config.get("king_table") as KingTableRow[]

    // 킹 스탯을 key-value에서 추출
    const kingStats: Record<string, number> = {}
    for (const row of kingTable) {
      kingStats[row.key] = row.value
    }

    for (const entry of formation) {
      let hp: number
      let attack: number

      if (entry.piece_type === "king") {
        hp = kingStats["base_hp"] ?? 30
        attack = kingStats["base_attack"] ?? 2
      } else {
        const stat = pieceTable.find(r => r.piece_type === entry.piece_type)
        hp = stat?.base_hp ?? 10
        attack = stat?.base_attack ?? 3
      }

      const piece: ChessPiece = {
        id: this.generateId("player", entry.piece_type),
        type: entry.piece_type,
        position: { x: entry.pos_x, y: entry.pos_y },
        boundCards: [],
        hp,
        maxHp: hp,
        attack,
        isPlayer: true,
        currentClass: null
      }

      this.placePiece(piece)
    }
  }

  /**
   * 고유 기물 ID 생성
   */
  private generateId(side: "player" | "enemy", type: PieceType): string {
    const indexMap = side === "player" ? this.playerIndexMap : this.enemyIndexMap
    const current = indexMap.get(type) ?? 0
    indexMap.set(type, current + 1)
    return `${side}_${type}_${current}`
  }

  /**
   * 기물 배치 (데이터 + 시각화)
   */
  placePiece(piece: ChessPiece): void {
    const key = `${piece.position.x},${piece.position.y}`
    this.pieces.set(key, piece)

    // 기물 텍스트 표시
    const symbol = piece.isPlayer
      ? PLAYER_SYMBOLS[piece.type]
      : ENEMY_SYMBOLS[piece.type]
    const pixel = this.gridToPixel(piece.position)

    const text = this.scene.add.text(
      pixel.x,
      pixel.y,
      symbol,
      {
        fontSize: "40px",
        color: piece.isPlayer ? "#ffffff" : "#000000",
        fontFamily: "serif"
      }
    )
    text.setOrigin(0.5, 0.5)
    text.setData("pieceId", piece.id)

    this.pieceTexts.set(piece.id, text)
  }

  /**
   * 기물 제거
   */
  removePiece(pieceId: string): void {
    // 데이터에서 제거
    for (const [key, piece] of this.pieces.entries()) {
      if (piece.id === pieceId) {
        this.pieces.delete(key)
        break
      }
    }

    // 시각화 제거
    const text = this.pieceTexts.get(pieceId)
    if (text) {
      text.destroy()
      this.pieceTexts.delete(pieceId)
    }
  }

  /**
   * 기물 그리드 데이터만 업데이트 (시각화 변경 없음, 애니메이션용)
   */
  movePieceData(pieceId: string, to: Position): void {
    for (const [key, p] of this.pieces.entries()) {
      if (p.id === pieceId) {
        this.pieces.delete(key)
        p.position = { x: to.x, y: to.y }
        this.pieces.set(`${to.x},${to.y}`, p)
        break
      }
    }
  }

  /**
   * 기물 이동 (데이터 + 즉시 시각화)
   */
  movePiece(pieceId: string, to: Position): void {
    this.movePieceData(pieceId, to)

    const text = this.pieceTexts.get(pieceId)
    if (text) {
      const pixel = this.gridToPixel(to)
      text.setPosition(pixel.x, pixel.y)
    }
  }

  /**
   * 유효 이동 위치 하이라이트 표시
   */
  showHighlights(positions: Position[]): void {
    this.clearHighlights()
    if (!this.highlightGraphics) return

    this.highlightGraphics.fillStyle(HIGHLIGHT_COLOR, HIGHLIGHT_ALPHA)
    for (const pos of positions) {
      const px = BOARD_ORIGIN_X + pos.x * CELL_SIZE
      const py = BOARD_ORIGIN_Y + pos.y * CELL_SIZE
      this.highlightGraphics.fillRect(px, py, CELL_SIZE, CELL_SIZE)
    }
  }

  /**
   * 공격 범위 하이라이트 표시 (적색)
   */
  showAttackHighlights(positions: Position[]): void {
    this.clearAttackHighlights()
    if (!this.attackHighlightGraphics) return

    this.attackHighlightGraphics.fillStyle(ATTACK_HIGHLIGHT_COLOR, ATTACK_HIGHLIGHT_ALPHA)
    for (const pos of positions) {
      const px = BOARD_ORIGIN_X + pos.x * CELL_SIZE
      const py = BOARD_ORIGIN_Y + pos.y * CELL_SIZE
      this.attackHighlightGraphics.fillRect(px, py, CELL_SIZE, CELL_SIZE)
    }
  }

  /**
   * 하이라이트 해제
   */
  clearHighlights(): void {
    if (this.highlightGraphics) {
      this.highlightGraphics.clear()
    }
  }

  /**
   * 공격 하이라이트 해제
   */
  clearAttackHighlights(): void {
    if (this.attackHighlightGraphics) {
      this.attackHighlightGraphics.clear()
    }
  }

  /**
   * 그리드 좌표 → 픽셀 좌표 (셀 중앙)
   */
  gridToPixel(pos: Position): { x: number; y: number } {
    return {
      x: BOARD_ORIGIN_X + pos.x * CELL_SIZE + CELL_SIZE / 2,
      y: BOARD_ORIGIN_Y + pos.y * CELL_SIZE + CELL_SIZE / 2
    }
  }

  /**
   * 픽셀 좌표 → 그리드 좌표 (보드 밖이면 null)
   */
  pixelToGrid(x: number, y: number): Position | null {
    const col = Math.floor((x - BOARD_ORIGIN_X) / CELL_SIZE)
    const row = Math.floor((y - BOARD_ORIGIN_Y) / CELL_SIZE)

    if (col < 0 || col > 7 || row < 0 || row > 7) {
      return null
    }

    return { x: col, y: row }
  }

  /**
   * 특정 위치의 기물 조회
   */
  getPieceAt(pos: Position): ChessPiece | null {
    const key = `${pos.x},${pos.y}`
    return this.pieces.get(key) ?? null
  }

  /**
   * 모든 기물 반환
   */
  getAllPieces(): ChessPiece[] {
    return Array.from(this.pieces.values())
  }

  /**
   * 아군 기물만 반환
   */
  getPlayerPieces(): ChessPiece[] {
    return this.getAllPieces().filter(p => p.isPlayer)
  }

  /**
   * 적 기물만 반환
   */
  getEnemyPieces(): ChessPiece[] {
    return this.getAllPieces().filter(p => !p.isPlayer)
  }

  // =====================
  // 애니메이션 유틸리티
  // =====================

  /** Phaser tween을 Promise로 감싸는 헬퍼 */
  private tweenPromise(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise(resolve => {
      this.scene.tweens.add({
        ...config,
        onComplete: () => resolve()
      })
    })
  }

  /** 딜레이 헬퍼 */
  delay(ms: number): Promise<void> {
    return new Promise(resolve => {
      this.scene.time.delayedCall(ms, resolve)
    })
  }

  // =====================
  // JRPG 전투 애니메이션
  // =====================

  /**
   * JRPG 스타일 공격 돌진: 기물이 대상 쪽으로 날아갔다 복귀
   */
  async animateAttack(pieceId: string, targetPos: Position): Promise<void> {
    const text = this.pieceTexts.get(pieceId)
    if (!text) return

    const origX = text.x
    const origY = text.y
    const target = this.gridToPixel(targetPos)

    // 대상 방향으로 80% 지점까지 돌진
    const rushX = origX + (target.x - origX) * 0.8
    const rushY = origY + (target.y - origY) * 0.8

    // 준비 동작: 살짝 뒤로 빠지기
    const windupX = origX - (target.x - origX) * 0.1
    const windupY = origY - (target.y - origY) * 0.1

    text.setDepth(60)

    await this.tweenPromise({
      targets: text,
      x: windupX,
      y: windupY,
      duration: 80,
      ease: "Sine.easeOut"
    })

    // 돌진 (빠르게)
    await this.tweenPromise({
      targets: text,
      x: rushX,
      y: rushY,
      duration: 120,
      ease: "Power3"
    })

    // 타격 순간 정지
    await this.delay(60)

    // 복귀
    await this.tweenPromise({
      targets: text,
      x: origX,
      y: origY,
      duration: 250,
      ease: "Sine.easeInOut"
    })

    text.setDepth(0)
  }

  /**
   * 피격 흔들림 + 빨간 번쩍
   */
  async animateHit(pieceId: string): Promise<void> {
    const text = this.pieceTexts.get(pieceId)
    if (!text) return

    const origX = text.x
    text.setTint(0xff0000)

    // 좌우 흔들림 3회
    for (let i = 0; i < 3; i++) {
      await this.tweenPromise({
        targets: text,
        x: origX + (i % 2 === 0 ? 8 : -8),
        duration: 40,
        ease: "Sine.inOut"
      })
    }

    // 원위치 복귀
    await this.tweenPromise({
      targets: text,
      x: origX,
      duration: 40,
      ease: "Sine.inOut"
    })

    text.clearTint()
  }

  /**
   * 사망 애니메이션: 빨갛게 번쩍이며 커졌다 사라짐
   */
  async animateDeath(pieceId: string): Promise<void> {
    const text = this.pieceTexts.get(pieceId)
    if (!text) return

    text.setTint(0xff0000)

    await this.tweenPromise({
      targets: text,
      scaleX: 1.5,
      scaleY: 1.5,
      alpha: 0,
      angle: 180,
      duration: 400,
      ease: "Power2"
    })
  }

  /**
   * 부드러운 이동 애니메이션 (시각만 - 데이터는 movePieceData로 별도 업데이트)
   */
  async animatePieceMoveTo(pieceId: string, to: Position): Promise<void> {
    const text = this.pieceTexts.get(pieceId)
    if (!text) return

    const pixel = this.gridToPixel(to)

    await this.tweenPromise({
      targets: text,
      x: pixel.x,
      y: pixel.y,
      duration: 250,
      ease: "Power2"
    })
  }

  /**
   * 데미지 숫자 팝업 (떠오르며 사라짐)
   */
  showDamageNumber(pos: Position, amount: number, color = "#ff4444"): void {
    const pixel = this.gridToPixel(pos)
    const dmgText = this.scene.add.text(
      pixel.x,
      pixel.y - 10,
      `${amount}`,
      {
        fontSize: "28px",
        color,
        fontFamily: "monospace",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4
      }
    ).setOrigin(0.5).setDepth(90)

    // 등장 스케일 효과
    dmgText.setScale(0.5)
    this.scene.tweens.add({
      targets: dmgText,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 150,
      ease: "Back.easeOut",
      onComplete: () => {
        this.scene.tweens.add({
          targets: dmgText,
          y: pixel.y - 60,
          scaleX: 1,
          scaleY: 1,
          alpha: 0,
          duration: 800,
          ease: "Power2",
          onComplete: () => dmgText.destroy()
        })
      }
    })
  }

  /**
   * 회복 숫자 팝업 (녹색, 떠오르며 사라짐)
   */
  showHealNumber(pos: Position, amount: number): void {
    const pixel = this.gridToPixel(pos)
    const healText = this.scene.add.text(
      pixel.x,
      pixel.y - 10,
      `+${amount}`,
      {
        fontSize: "24px",
        color: "#44ff88",
        fontFamily: "monospace",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 3
      }
    ).setOrigin(0.5).setDepth(90)

    healText.setScale(0.5)

    this.scene.tweens.add({
      targets: healText,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 150,
      ease: "Back.easeOut",
      onComplete: () => {
        this.scene.tweens.add({
          targets: healText,
          y: pixel.y - 55,
          scaleX: 1,
          scaleY: 1,
          alpha: 0,
          duration: 800,
          ease: "Power2",
          onComplete: () => healText.destroy()
        })
      }
    })
  }
}
