import type {
  IEnemyAI,
  ChessPiece,
  EnemyWaveTableRow,
  EnemyPieceTableRow,
  Position
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"

/**
 * 적 AI - 적 생성/이동/공격 처리
 */
export class EnemyAI implements IEnemyAI {
  // 이미 스폰된 적 추적 (중복 방지)
  private spawnedSet: Set<string> = new Set()

  // 보드 크기
  private readonly BOARD_WIDTH = 8
  private readonly BOARD_HEIGHT = 8

  // ===========================
  // CSV 데이터 조회 헬퍼
  // ===========================

  private getConfig() {
    return ConfigManager.getInstance()
  }

  private getEnemyPieceRow(pieceType: string): EnemyPieceTableRow {
    const rows = this.getConfig().get("enemy_piece_table") as EnemyPieceTableRow[]
    const row = rows.find(r => r.piece_type === pieceType)
    if (!row) throw new Error(`enemy_piece_table에서 타입을 찾을 수 없습니다: ${pieceType}`)
    return row
  }

  // 해당 위치에 기물이 있는지 확인
  private isOccupied(pos: Position, allPieces: ChessPiece[]): boolean {
    return allPieces.some(p => p.hp > 0 && p.position.x === pos.x && p.position.y === pos.y)
  }

  // ===========================
  // 적 생성
  // ===========================

  spawnEnemies(
    waveData: EnemyWaveTableRow[],
    currentTurn: number,
    existingEnemies: ChessPiece[]
  ): ChessPiece[] {
    const newEnemies: ChessPiece[] = []
    // 현재 모든 기물 (기존 적 + 새로 생성되는 적 포함)
    const allCurrentPieces: ChessPiece[] = [...existingEnemies]

    for (let waveIndex = 0; waveIndex < waveData.length; waveIndex++) {
      const entry = waveData[waveIndex]

      // spawn_delay_turns 이하인 턴에서만 스폰
      if (currentTurn < entry.spawn_delay_turns) continue

      // 웨이브 항목별 고유 키
      const spawnKey = `wave${entry.wave}_${waveIndex}`
      if (this.spawnedSet.has(spawnKey)) continue

      // 스폰 처리
      this.spawnedSet.add(spawnKey)

      const pieceData = this.getEnemyPieceRow(entry.enemy_type)

      for (let i = 0; i < entry.count; i++) {
        // spawn_row에 해당하는 y좌표에 빈 칸 찾기
        const availableX: number[] = []
        for (let x = 0; x < this.BOARD_WIDTH; x++) {
          const pos: Position = { x, y: entry.spawn_row }
          if (!this.isOccupied(pos, [...allCurrentPieces, ...newEnemies])) {
            availableX.push(x)
          }
        }

        // 빈 칸이 없으면 스폰 스킵
        if (availableX.length === 0) continue

        // 랜덤 x 선택
        const randomIndex = Math.floor(Math.random() * availableX.length)
        const selectedX = availableX[randomIndex]

        const enemyId = `enemy_${entry.enemy_type}_${waveIndex}_${i}`

        const enemy: ChessPiece = {
          id: enemyId,
          type: entry.enemy_type,
          position: { x: selectedX, y: entry.spawn_row },
          boundCards: [],
          hp: pieceData.base_hp,
          maxHp: pieceData.base_hp,
          attack: pieceData.base_attack,
          isPlayer: false,
          currentClass: null
        }

        newEnemies.push(enemy)
      }
    }

    return newEnemies
  }

  // ===========================
  // 적 이동
  // ===========================

  moveEnemies(enemies: ChessPiece[], allPieces: ChessPiece[]): void {
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue

      const pieceData = this.getEnemyPieceRow(enemy.type)
      const movePattern = pieceData.move_pattern

      let newPos: Position | null = null

      if (movePattern === "forward_1") {
        // y+1 (아래로 1칸)
        newPos = { x: enemy.position.x, y: enemy.position.y + 1 }
      } else if (movePattern === "diagonal_1") {
        // y+1, x+1 또는 x-1 (랜덤)
        const directions = [1, -1]
        // 랜덤 순서로 시도
        const shuffled = Math.random() < 0.5 ? directions : [directions[1], directions[0]]

        for (const dx of shuffled) {
          const candidate: Position = {
            x: enemy.position.x + dx,
            y: enemy.position.y + 1
          }
          // 보드 범위 확인
          if (candidate.x >= 0 && candidate.x < this.BOARD_WIDTH &&
              candidate.y >= 0 && candidate.y < this.BOARD_HEIGHT) {
            // 해당 칸에 다른 기물이 없는지 확인
            if (!this.isOccupied(candidate, allPieces)) {
              newPos = candidate
              break
            }
          }
        }
      }

      // 유효한 이동 위치인지 최종 확인
      if (newPos) {
        // 보드 범위 확인
        if (newPos.x < 0 || newPos.x >= this.BOARD_WIDTH ||
            newPos.y < 0 || newPos.y >= this.BOARD_HEIGHT) {
          continue
        }
        // 다른 기물과 충돌 확인
        if (this.isOccupied(newPos, allPieces)) {
          continue
        }
        // position 직접 수정
        enemy.position.x = newPos.x
        enemy.position.y = newPos.y
      }
    }
  }

  // ===========================
  // 적 공격
  // ===========================

  executeEnemyAttacks(
    enemies: ChessPiece[],
    playerPieces: ChessPiece[]
  ): { attackerId: string; targetId: string; damage: number }[] {
    const results: { attackerId: string; targetId: string; damage: number }[] = []

    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue

      const pieceData = this.getEnemyPieceRow(enemy.type)
      const attackDamage = pieceData.base_attack

      // 인접 8칸(체비셰프 거리 1)에 아군이 있으면 공격
      for (const player of playerPieces) {
        if (player.hp <= 0) continue

        const dx = Math.abs(enemy.position.x - player.position.x)
        const dy = Math.abs(enemy.position.y - player.position.y)

        // 체비셰프 거리 1 이하 (인접 8칸)
        if (dx <= 1 && dy <= 1 && (dx + dy > 0)) {
          player.hp -= attackDamage
          results.push({ attackerId: enemy.id, targetId: player.id, damage: attackDamage })
        }
      }
    }

    return results
  }
}
