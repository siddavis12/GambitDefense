import type {
  IWaveManager,
  GameState,
  ChessPiece,
  Card,
  Suit,
  CardPackTableRow,
  DrawTableRow,
  EnemyWaveTableRow
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"

// 문양 배열
const SUITS: Suit[] = ["spades", "diamonds", "clubs", "hearts"]

/**
 * 웨이브 진행, 보상 지급, 드로우 수 관리
 */
export class WaveManager implements IWaveManager {
  private currentWave = 0
  private currentTurn = 0

  // 웨이브 시작
  startWave(wave: number): void {
    this.currentWave = wave
    this.currentTurn = 0
    console.log(`[WaveManager] 웨이브 ${wave} 시작`)
  }

  // 웨이브 클리어 판정 - 적 전멸 시 true
  isWaveCleared(enemies: ChessPiece[]): boolean {
    return enemies.length === 0
  }

  // 웨이브 보상 지급
  giveWaveReward(state: GameState): void {
    const rewardInfo = this.getWaveRewardInfo(state.wave)
    if (!rewardInfo) {
      console.log(`[WaveManager] 웨이브 ${state.wave} 보상 없음`)
      return
    }

    const { card_count, rank_min, rank_max } = rewardInfo
    const newCards: Card[] = []

    for (let i = 0; i < card_count; i++) {
      // 랜덤 문양
      const suit = SUITS[Math.floor(Math.random() * SUITS.length)]
      // rankMin ~ rankMax 범위의 랜덤 랭크
      const rank = rank_min + Math.floor(Math.random() * (rank_max - rank_min + 1))
      newCards.push({ suit, rank })
    }

    // 덱에 추가
    state.deck.push(...newCards)

    // Fisher-Yates 셔플
    for (let i = state.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.deck[i], state.deck[j]] = [state.deck[j], state.deck[i]]
    }

    console.log(`[WaveManager] 웨이브 ${state.wave} 보상: ${card_count}장 카드 지급 (랭크 ${rank_min}~${rank_max})`)
  }

  // 다음 웨이브 진행
  advanceWave(state: GameState): void {
    state.wave += 1
    state.turn = 1
    this.giveWaveReward(state)
  }

  // 턴당 드로우 수 조회
  getCardsPerTurn(wave: number): number {
    const config = ConfigManager.getInstance()
    const drawTable = config.get("draw_table") as DrawTableRow[]

    // 해당 웨이브 행 검색
    const row = drawTable.find((r) => r.wave === wave)
    if (row) {
      return row.cards_per_turn
    }

    // 해당 웨이브가 없으면 마지막 행의 값 사용 (fallback)
    if (drawTable.length > 0) {
      return drawTable[drawTable.length - 1].cards_per_turn
    }

    return 3 // 테이블 자체가 비어있을 경우 기본값
  }

  // 보상 정보 조회
  getWaveRewardInfo(wave: number): CardPackTableRow | null {
    const config = ConfigManager.getInstance()
    const packTable = config.get("card_pack_table") as CardPackTableRow[]

    const row = packTable.find((r) => r.after_wave === wave)
    return row ?? null
  }

  // 최대 웨이브 번호
  getMaxWave(): number {
    const config = ConfigManager.getInstance()
    const waveTable = config.get("enemy_wave_table") as EnemyWaveTableRow[]

    let maxWave = 0
    for (const row of waveTable) {
      if (row.wave > maxWave) {
        maxWave = row.wave
      }
    }
    return maxWave
  }
}
