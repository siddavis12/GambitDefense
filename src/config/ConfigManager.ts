import Papa from "papaparse"
import type {
  DrawTableRow,
  ClassTableRow,
  HandSynergyTableRow,
  FlushSkillTableRow,
  PlayerPieceTableRow,
  StartingFormationRow,
  KingTableRow,
  EnemyPieceTableRow,
  EnemyWaveTableRow,
  CardPackTableRow,
  CombatFormulaRow
} from "@/models/types"

// CSV 테이블 이름 → 타입 매핑
export interface TableMap {
  draw_table: DrawTableRow[]
  class_table: ClassTableRow[]
  hand_synergy_table: HandSynergyTableRow[]
  flush_skill_table: FlushSkillTableRow[]
  player_piece_table: PlayerPieceTableRow[]
  starting_formation: StartingFormationRow[]
  king_table: KingTableRow[]
  enemy_piece_table: EnemyPieceTableRow[]
  enemy_wave_table: EnemyWaveTableRow[]
  card_pack_table: CardPackTableRow[]
  combat_formula: CombatFormulaRow[]
}

export type TableName = keyof TableMap

// 로드할 CSV 파일 목록
const TABLE_NAMES: TableName[] = [
  "draw_table",
  "class_table",
  "hand_synergy_table",
  "flush_skill_table",
  "player_piece_table",
  "starting_formation",
  "king_table",
  "enemy_piece_table",
  "enemy_wave_table",
  "card_pack_table",
  "combat_formula"
]

/**
 * CSV 데이터를 로드하고 관리하는 싱글턴 매니저
 */
export class ConfigManager {
  private static instance: ConfigManager
  private tables: Map<string, unknown[]> = new Map()
  private loaded = false

  private constructor() {}

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager()
    }
    return ConfigManager.instance
  }

  /**
   * 모든 CSV 파일을 로드
   */
  async loadAll(): Promise<void> {
    if (this.loaded) return

    const promises = TABLE_NAMES.map(async (name) => {
      const url = `/data/${name}.csv`
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`CSV 로드 실패: ${url} (${response.status})`)
      }
      const csvText = await response.text()
      const result = Papa.parse(csvText, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true
      })

      if (result.errors.length > 0) {
        console.warn(`CSV 파싱 경고 [${name}]:`, result.errors)
      }

      this.tables.set(name, result.data as unknown[])
      console.log(`[ConfigManager] ${name} 로드 완료 (${(result.data as unknown[]).length}행)`)
    })

    await Promise.all(promises)
    this.loaded = true
    console.log("[ConfigManager] 모든 CSV 로드 완료")
  }

  /**
   * 테이블 데이터 조회
   */
  get<K extends TableName>(tableName: K): TableMap[K] {
    const data = this.tables.get(tableName)
    if (!data) {
      throw new Error(`테이블을 찾을 수 없습니다: ${tableName}`)
    }
    return data as TableMap[K]
  }

  /**
   * 로드 완료 여부
   */
  isLoaded(): boolean {
    return this.loaded
  }
}
