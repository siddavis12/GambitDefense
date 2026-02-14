import type {
  IMovementLogic,
  ChessPiece,
  Position
} from "@/models/types"

/**
 * 체스 규칙 기반 이동 로직
 * - 각 기물 타입별 유효 이동 위치 계산
 * - Straight 족보 시 퀸 이동 제공
 */
export class MovementLogic implements IMovementLogic {
  /**
   * 기물 타입에 따른 유효 이동 위치 반환
   */
  getValidMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    switch (piece.type) {
      case "pawn":
        return this.getPawnMoves(piece, allPieces)
      case "knight":
        return this.getKnightMoves(piece, allPieces)
      case "bishop":
        return this.getBishopMoves(piece, allPieces)
      case "rook":
        return this.getRookMoves(piece, allPieces)
      case "queen":
        return this.getQueenMoves(piece, allPieces)
      case "king":
        return this.getKingMoves(piece, allPieces)
      default:
        return []
    }
  }

  /**
   * 이동 전용 유효 위치 반환 (빈 칸만, 적 위치 제외)
   */
  getMovementOnlyMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    switch (piece.type) {
      case "pawn":
        return this.getPawnForwardMoves(piece, allPieces)
      case "knight":
        return this.getKnightMoves(piece, allPieces).filter(
          pos => !this.getPieceAtPos(pos, allPieces)
        )
      case "bishop":
        return this.getSlidingMovementOnly(piece, allPieces, [
          { dx: -1, dy: -1 }, { dx: 1, dy: -1 },
          { dx: -1, dy: 1 }, { dx: 1, dy: 1 }
        ])
      case "rook":
        return this.getSlidingMovementOnly(piece, allPieces, [
          { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
          { dx: -1, dy: 0 }, { dx: 1, dy: 0 }
        ])
      case "queen":
        return this.getQueenMovementOnly(piece, allPieces)
      case "king":
        return this.getKingMoves(piece, allPieces).filter(
          pos => !this.getPieceAtPos(pos, allPieces)
        )
      default:
        return []
    }
  }

  /**
   * Straight 족보 시 퀸 이동 (이동 전용, 빈 칸만)
   */
  getQueenMovementOnly(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const directions = [
      { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
      { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
      { dx: -1, dy: -1 }, { dx: 1, dy: -1 },
      { dx: -1, dy: 1 }, { dx: 1, dy: 1 }
    ]
    return this.getSlidingMovementOnly(piece, allPieces, directions)
  }

  /**
   * Straight 족보 시 퀸처럼 이동 (어떤 기물이든)
   */
  getQueenMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []

    // 직선 (상하좌우) + 대각선 = 8방향 슬라이딩
    const directions = [
      { dx: 0, dy: -1 },  // 위
      { dx: 0, dy: 1 },   // 아래
      { dx: -1, dy: 0 },  // 왼쪽
      { dx: 1, dy: 0 },   // 오른쪽
      { dx: -1, dy: -1 }, // 좌상
      { dx: 1, dy: -1 },  // 우상
      { dx: -1, dy: 1 },  // 좌하
      { dx: 1, dy: 1 }    // 우하
    ]

    for (const dir of directions) {
      this.addSlidingMoves(moves, piece, allPieces, dir.dx, dir.dy)
    }

    return moves
  }

  /**
   * 폰 이동: 전진(y-1), 첫 턴 2칸, 대각선 공격
   */
  private getPawnMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const { x, y } = piece.position
    // 아군은 위로(y-1), 적은 아래로(y+1) 이동
    const direction = piece.isPlayer ? -1 : 1

    // 1칸 전진
    const oneStep: Position = { x, y: y + direction }
    if (this.isInBounds(oneStep) && !this.getPieceAtPos(oneStep, allPieces)) {
      moves.push(oneStep)

      // 첫 턴 2칸 전진 (아군: y=6, 적: y=1)
      const startRow = piece.isPlayer ? 6 : 1
      if (y === startRow) {
        const twoStep: Position = { x, y: y + direction * 2 }
        if (this.isInBounds(twoStep) && !this.getPieceAtPos(twoStep, allPieces)) {
          moves.push(twoStep)
        }
      }
    }

    // 대각선 공격 (적이 있을 때만)
    const attackLeft: Position = { x: x - 1, y: y + direction }
    const attackRight: Position = { x: x + 1, y: y + direction }

    for (const attackPos of [attackLeft, attackRight]) {
      if (this.isInBounds(attackPos)) {
        const target = this.getPieceAtPos(attackPos, allPieces)
        if (target && target.isPlayer !== piece.isPlayer) {
          moves.push(attackPos)
        }
      }
    }

    return moves
  }

  /**
   * 나이트 이동: L자 (±1,±2) 또는 (±2,±1), 뛰어넘기 가능
   */
  private getKnightMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const { x, y } = piece.position

    const offsets = [
      { dx: -2, dy: -1 }, { dx: -2, dy: 1 },
      { dx: -1, dy: -2 }, { dx: -1, dy: 2 },
      { dx: 1, dy: -2 }, { dx: 1, dy: 2 },
      { dx: 2, dy: -1 }, { dx: 2, dy: 1 }
    ]

    for (const offset of offsets) {
      const pos: Position = { x: x + offset.dx, y: y + offset.dy }
      if (this.isInBounds(pos) && !this.isBlockedByAlly(pos, piece, allPieces)) {
        moves.push(pos)
      }
    }

    return moves
  }

  /**
   * 비숍 이동: 대각선 슬라이딩
   */
  private getBishopMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const diagonals = [
      { dx: -1, dy: -1 },
      { dx: 1, dy: -1 },
      { dx: -1, dy: 1 },
      { dx: 1, dy: 1 }
    ]

    for (const dir of diagonals) {
      this.addSlidingMoves(moves, piece, allPieces, dir.dx, dir.dy)
    }

    return moves
  }

  /**
   * 룩 이동: 직선 슬라이딩 (상하좌우)
   */
  private getRookMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const straights = [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 }
    ]

    for (const dir of straights) {
      this.addSlidingMoves(moves, piece, allPieces, dir.dx, dir.dy)
    }

    return moves
  }

  /**
   * 킹 이동: 8방향 1칸
   */
  private getKingMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const { x, y } = piece.position

    const offsets = [
      { dx: -1, dy: -1 }, { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
      { dx: -1, dy: 0 },                      { dx: 1, dy: 0 },
      { dx: -1, dy: 1 },  { dx: 0, dy: 1 },  { dx: 1, dy: 1 }
    ]

    for (const offset of offsets) {
      const pos: Position = { x: x + offset.dx, y: y + offset.dy }
      if (this.isInBounds(pos) && !this.isBlockedByAlly(pos, piece, allPieces)) {
        moves.push(pos)
      }
    }

    return moves
  }

  /**
   * 폰 전진 이동만 (대각선 공격 제외)
   */
  private getPawnForwardMoves(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    const moves: Position[] = []
    const { x, y } = piece.position
    const direction = piece.isPlayer ? -1 : 1

    const oneStep: Position = { x, y: y + direction }
    if (this.isInBounds(oneStep) && !this.getPieceAtPos(oneStep, allPieces)) {
      moves.push(oneStep)

      const startRow = piece.isPlayer ? 6 : 1
      if (y === startRow) {
        const twoStep: Position = { x, y: y + direction * 2 }
        if (this.isInBounds(twoStep) && !this.getPieceAtPos(twoStep, allPieces)) {
          moves.push(twoStep)
        }
      }
    }

    return moves
  }

  /**
   * 슬라이딩 이동 전용 (어떤 기물이든 만나면 정지, 빈 칸만 반환)
   */
  private getSlidingMovementOnly(
    piece: ChessPiece,
    allPieces: ChessPiece[],
    directions: { dx: number; dy: number }[]
  ): Position[] {
    const moves: Position[] = []
    for (const dir of directions) {
      let cx = piece.position.x + dir.dx
      let cy = piece.position.y + dir.dy

      while (this.isInBounds({ x: cx, y: cy })) {
        const pos: Position = { x: cx, y: cy }
        const occupant = this.getPieceAtPos(pos, allPieces)
        if (occupant) break // 어떤 기물이든 만나면 정지
        moves.push(pos)
        cx += dir.dx
        cy += dir.dy
      }
    }
    return moves
  }

  /**
   * 슬라이딩 이동 추가 (방향으로 계속 이동, 차단 시 멈춤)
   */
  private addSlidingMoves(
    moves: Position[],
    piece: ChessPiece,
    allPieces: ChessPiece[],
    dx: number,
    dy: number
  ): void {
    let cx = piece.position.x + dx
    let cy = piece.position.y + dy

    while (this.isInBounds({ x: cx, y: cy })) {
      const pos: Position = { x: cx, y: cy }
      const occupant = this.getPieceAtPos(pos, allPieces)

      if (occupant) {
        // 적이면 그 칸까지 이동 가능 (공격), 아군이면 그 앞까지만
        if (occupant.isPlayer !== piece.isPlayer) {
          moves.push(pos)
        }
        break // 기물 만나면 더 이상 진행 불가
      }

      moves.push(pos)
      cx += dx
      cy += dy
    }
  }

  /**
   * 보드 범위(0~7) 내인지 확인
   */
  private isInBounds(pos: Position): boolean {
    return pos.x >= 0 && pos.x <= 7 && pos.y >= 0 && pos.y <= 7
  }

  /**
   * 해당 위치에 아군이 있는지 확인 (아군이면 이동 불가)
   */
  private isBlockedByAlly(
    pos: Position,
    piece: ChessPiece,
    allPieces: ChessPiece[]
  ): boolean {
    const occupant = this.getPieceAtPos(pos, allPieces)
    return occupant !== null && occupant.isPlayer === piece.isPlayer
  }

  /**
   * 특정 위치에 있는 기물 조회
   */
  private getPieceAtPos(pos: Position, allPieces: ChessPiece[]): ChessPiece | null {
    return allPieces.find(
      p => p.position.x === pos.x && p.position.y === pos.y
    ) ?? null
  }
}
