import type {
  ICombatEngine,
  ChessPiece,
  Card,
  Position,
  HandId,
  ClassName,
  ClassTableRow,
  HandSynergyTableRow,
  FlushSkillTableRow,
  CombatFormulaRow
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"

/**
 * 전투 엔진 - 공격/힐/플러시 스킬/사망 판정 처리
 */
export class CombatEngine implements ICombatEngine {
  // 보호막 맵: pieceId -> { turnsLeft, damageReduction }
  private shieldMap: Map<string, { turnsLeft: number; damageReduction: number }> = new Map()

  // ===========================
  // 자체 족보 판정 (CardManager와 동일 로직)
  // ===========================

  private evaluateHand(cards: Card[]): { handId: HandId; handName: string } {
    if (cards.length === 0) {
      return { handId: "high_card", handName: "High Card" }
    }

    // 랭크별 카운트
    const rankCounts: Record<number, number> = {}
    for (const card of cards) {
      rankCounts[card.rank] = (rankCounts[card.rank] || 0) + 1
    }
    const counts = Object.values(rankCounts).sort((a, b) => b - a)

    // 문양별 카운트
    const suitCounts: Record<string, number> = {}
    for (const card of cards) {
      suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1
    }

    // Four of a Kind: 같은 랭크 4장
    if (counts[0] >= 4) {
      return { handId: "four_of_a_kind", handName: "Four of a Kind" }
    }

    // Full House: 같은 랭크 3장 + 같은 랭크 2장
    if (counts[0] >= 3 && counts[1] >= 2) {
      return { handId: "full_house", handName: "Full House" }
    }

    // Flush: 동일 문양 5장 (카드 5장일 때만)
    if (cards.length === 5) {
      const isFlush = Object.values(suitCounts).some(c => c === 5)
      if (isFlush) {
        return { handId: "flush", handName: "Flush" }
      }
    }

    // Straight: 연속 랭크 5장 (카드 5장일 때만)
    if (cards.length === 5) {
      const uniqueRanks = [...new Set(cards.map(c => c.rank))].sort((a, b) => a - b)
      if (uniqueRanks.length === 5) {
        const isNormalStraight = uniqueRanks[4] - uniqueRanks[0] === 4
        // A-2-3-4-5 (로우 스트레이트)
        const isLowAce = uniqueRanks[0] === 1 && uniqueRanks[1] === 2 &&
          uniqueRanks[2] === 3 && uniqueRanks[3] === 4 && uniqueRanks[4] === 5
        // 10-J-Q-K-A (하이 스트레이트)
        const isHighAce = uniqueRanks[0] === 1 && uniqueRanks[1] === 10 &&
          uniqueRanks[2] === 11 && uniqueRanks[3] === 12 && uniqueRanks[4] === 13
        if (isNormalStraight || isLowAce || isHighAce) {
          return { handId: "straight", handName: "Straight" }
        }
      }
    }

    // Three of a Kind: 같은 랭크 3장
    if (counts[0] >= 3) {
      return { handId: "three_of_a_kind", handName: "Three of a Kind" }
    }

    // Two Pair: 다른 랭크 페어 2조
    if (counts[0] >= 2 && counts[1] >= 2) {
      return { handId: "two_pair", handName: "Two Pair" }
    }

    // One Pair: 같은 랭크 2장
    if (counts[0] >= 2) {
      return { handId: "one_pair", handName: "One Pair" }
    }

    // High Card
    return { handId: "high_card", handName: "High Card" }
  }

  // ===========================
  // CSV 데이터 조회 헬퍼
  // ===========================

  private getConfig() {
    return ConfigManager.getInstance()
  }

  private getCombatFormula(key: string): number {
    const rows = this.getConfig().get("combat_formula") as CombatFormulaRow[]
    const row = rows.find(r => r.key === key)
    if (!row) throw new Error(`combat_formula에서 키를 찾을 수 없습니다: ${key}`)
    return row.value
  }

  private getClassRow(classId: ClassName): ClassTableRow {
    const rows = this.getConfig().get("class_table") as ClassTableRow[]
    const row = rows.find(r => r.class_id === classId)
    if (!row) throw new Error(`class_table에서 클래스를 찾을 수 없습니다: ${classId}`)
    return row
  }

  private getHandSynergyRow(handId: HandId): HandSynergyTableRow {
    const rows = this.getConfig().get("hand_synergy_table") as HandSynergyTableRow[]
    const row = rows.find(r => r.hand_id === handId)
    if (!row) throw new Error(`hand_synergy_table에서 족보를 찾을 수 없습니다: ${handId}`)
    return row
  }

  private getFlushSkillRow(classId: ClassName): FlushSkillTableRow {
    const rows = this.getConfig().get("flush_skill_table") as FlushSkillTableRow[]
    const row = rows.find(r => r.class_id === classId)
    if (!row) throw new Error(`flush_skill_table에서 클래스를 찾을 수 없습니다: ${classId}`)
    return row
  }

  // 카드 랭크 합산
  private getRankSum(cards: Card[]): number {
    return cards.reduce((sum, c) => sum + c.rank, 0)
  }

  // 맨해튼 거리
  private manhattanDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
  }

  // 체비셰프 거리 (8방향 인접 = 거리 1)
  private chebyshevDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
  }

  // ===========================
  // 공격 대상 조회
  // ===========================

  /**
   * 기물의 공격 범위 내 적 목록 반환
   * - Ranged: 맨해튼 거리 기준 (min~max)
   * - 나머지: 체비셰프 거리 기준 (min~max)
   * - 클래스 없음: 기본 체비셰프 거리 1
   */
  getAttackTargets(piece: ChessPiece, allPieces: ChessPiece[]): ChessPiece[] {
    let rangeMin = 1
    let rangeMax = 1

    if (piece.currentClass) {
      const classRow = this.getClassRow(piece.currentClass)
      rangeMin = classRow.attack_range_min
      rangeMax = classRow.attack_range_max
    }

    const enemies = allPieces.filter(p => p.isPlayer !== piece.isPlayer && p.hp > 0)

    return enemies.filter(enemy => {
      if (piece.currentClass === "ranged") {
        // Ranged: 맨해튼 거리 사용
        const dist = this.manhattanDistance(piece.position, enemy.position)
        return dist >= rangeMin && dist <= rangeMax
      }
      // 나머지: 체비셰프 거리 사용
      const dist = this.chebyshevDistance(piece.position, enemy.position)
      return dist >= rangeMin && dist <= rangeMax
    })
  }

  /**
   * 공격 가능한 셀 위치 반환 (하이라이트용)
   */
  getAttackTargetPositions(piece: ChessPiece, allPieces: ChessPiece[]): Position[] {
    return this.getAttackTargets(piece, allPieces).map(e => ({ ...e.position }))
  }

  // ===========================
  // 공격 실행
  // ===========================

  executeAttack(
    attacker: ChessPiece,
    target: ChessPiece,
    allPieces: ChessPiece[]
  ): { damage: number; killed: boolean } {
    const rankBonusPerPoint = this.getCombatFormula("rank_bonus_per_point")
    const minDamage = this.getCombatFormula("min_damage")

    // 기본 공격력
    const baseAttack = attacker.attack

    // 클래스 배율
    let classMult = 1.0
    if (attacker.currentClass) {
      const classRow = this.getClassRow(attacker.currentClass)
      classMult = classRow.attack_multiplier
    }

    // 족보 배율
    const handResult = this.evaluateHand(attacker.boundCards)
    const handRow = this.getHandSynergyRow(handResult.handId)
    const handMult = handRow.multiplier

    // 랭크 합
    const rankSum = this.getRankSum(attacker.boundCards)

    // 데미지 공식: base_attack × class_mult × hand_mult + (rank합 × rank_bonus_per_point)
    let damage = baseAttack * classMult * handMult + (rankSum * rankBonusPerPoint)

    // 최소 데미지 보정
    damage = Math.max(damage, minDamage)

    // 보호막 적용
    const shield = this.shieldMap.get(target.id)
    if (shield) {
      damage = damage * (1 - shield.damageReduction)
    }

    // 데미지 반올림
    damage = Math.round(damage)

    // HP 차감
    target.hp -= damage

    // Flush 스킬은 별도 [스킬] 버튼으로 발동 (자동 발동 제거)

    return { damage, killed: target.hp <= 0 }
  }

  // ===========================
  // 힐러 회복
  // ===========================

  executeHeal(
    healer: ChessPiece,
    allPieces: ChessPiece[]
  ): { healed: { pieceId: string; amount: number }[] } {
    if (!healer.currentClass) {
      return { healed: [] }
    }

    const classRow = this.getClassRow(healer.currentClass)
    const healRange = classRow.heal_range
    const healAmountBase = classRow.heal_amount_base
    const rankBonusPerPoint = this.getCombatFormula("rank_bonus_per_point")

    // 족보 배율
    const handResult = this.evaluateHand(healer.boundCards)
    const handRow = this.getHandSynergyRow(handResult.handId)
    const handMult = handRow.multiplier

    // 랭크 합
    const rankSum = this.getRankSum(healer.boundCards)

    // 회복량: heal_amount_base × hand_multiplier + (rank합 × rank_bonus_per_point)
    const healAmount = healAmountBase * handMult + (rankSum * rankBonusPerPoint)

    const healed: { pieceId: string; amount: number }[] = []

    // 맨해튼 거리 기준으로 heal_range 이내 아군 회복
    const allies = allPieces.filter(p => p.isPlayer && p.hp > 0)
    for (const ally of allies) {
      const dist = this.manhattanDistance(healer.position, ally.position)
      if (dist <= healRange) {
        const actualHeal = Math.min(Math.round(healAmount), ally.maxHp - ally.hp)
        if (actualHeal > 0) {
          ally.hp += actualHeal
          healed.push({ pieceId: ally.id, amount: actualHeal })
        }
      }
    }

    return { healed }
  }

  // ===========================
  // Flush 스킬 실행
  // ===========================

  executeFlushSkill(piece: ChessPiece, allPieces: ChessPiece[]): void {
    if (!piece.currentClass) return

    const skill = this.getFlushSkillRow(piece.currentClass)

    switch (piece.currentClass) {
      case "melee": {
        // 전사(aoe_attack): 맨해튼 거리 range 이내 모든 적에게 데미지
        const enemies = allPieces.filter(p => !p.isPlayer && p.hp > 0)
        const aoeDamage = Math.round(piece.attack * skill.damage_ratio)
        for (const enemy of enemies) {
          const dist = this.manhattanDistance(piece.position, enemy.position)
          if (dist <= skill.range) {
            enemy.hp -= aoeDamage
          }
        }
        break
      }

      case "ranged": {
        // 궁수(pierce): 기물의 상방 일직선(같은 x, y 감소 방향)으로 모든 적에게 데미지
        const pierceDamage = Math.round(piece.attack * skill.damage_ratio)
        const enemies = allPieces.filter(p =>
          !p.isPlayer && p.hp > 0 &&
          p.position.x === piece.position.x &&
          p.position.y < piece.position.y
        )
        for (const enemy of enemies) {
          enemy.hp -= pierceDamage
        }
        break
      }

      case "tank": {
        // 탱커(shield): 보호막 부여
        this.shieldMap.set(piece.id, {
          turnsLeft: skill.duration_turns,
          damageReduction: skill.damage_reduction
        })
        break
      }

      case "healer": {
        // 힐러(team_heal): 모든 아군 hp를 maxHp × heal_ratio만큼 회복
        const allies = allPieces.filter(p => p.isPlayer && p.hp > 0)
        for (const ally of allies) {
          const healAmount = Math.round(ally.maxHp * skill.heal_ratio)
          ally.hp = Math.min(ally.hp + healAmount, ally.maxHp)
        }
        break
      }
    }
  }

  // ===========================
  // 사망 판정
  // ===========================

  checkDeaths(pieces: ChessPiece[]): ChessPiece[] {
    return pieces.filter(p => p.hp <= 0)
  }

  // ===========================
  // 보호막 관리
  // ===========================

  /**
   * 턴마다 호출하여 보호막 턴 수 감소, 0이면 제거
   */
  tickShields(): void {
    for (const [pieceId, shield] of this.shieldMap.entries()) {
      shield.turnsLeft -= 1
      if (shield.turnsLeft <= 0) {
        this.shieldMap.delete(pieceId)
      }
    }
  }
}
