import type {
  Card,
  ChessPiece,
  ClassName,
  HandId,
  Suit,
  IBindingManager
} from "@/models/types"
import { ConfigManager } from "@/config/ConfigManager"

// 문양 → 클래스 매핑
const SUIT_TO_CLASS: Record<Suit, ClassName> = {
  spades: "melee",
  diamonds: "ranged",
  clubs: "tank",
  hearts: "healer"
}

/**
 * 카드 바인딩 매니저
 * 기물에 카드 장착, 클래스 결정, 스탯 계산 담당
 */
export class BindingManager implements IBindingManager {
  /**
   * 기물의 지정 슬롯에 카드 장착
   * 슬롯 0 교체 시 changeClassSlot 호출
   */
  bindCard(piece: ChessPiece, card: Card, slotIndex: number): void {
    // 슬롯 범위 검증 (0~4)
    if (slotIndex < 0 || slotIndex > 4) return

    // 슬롯 0 교체: 기존에 슬롯 0에 카드가 있고, 새 카드가 다른 경우
    if (slotIndex === 0 && piece.boundCards[0]) {
      this.changeClassSlot(piece, card)
      return
    }

    // boundCards 배열 크기 보장
    while (piece.boundCards.length <= slotIndex) {
      piece.boundCards.push(undefined as unknown as Card)
    }

    piece.boundCards[slotIndex] = card

    // 슬롯 0에 카드 장착 시 클래스 결정
    if (slotIndex === 0) {
      this.determineClass(piece)
    }
  }

  /**
   * 슬롯 0 교체 시 클래스 변경 패널티
   * 나머지 슬롯(1~4)의 카드를 전부 소멸
   */
  changeClassSlot(piece: ChessPiece, newCard: Card): void {
    // 슬롯 0에 새 카드 설정, 나머지 소멸
    piece.boundCards = [newCard]
    // 클래스 재결정
    this.determineClass(piece)
  }

  /**
   * 슬롯 0의 카드 문양으로 클래스 결정
   * 슬롯 0에 카드가 없으면 null 반환
   */
  determineClass(piece: ChessPiece): ClassName | null {
    const slotZero = piece.boundCards[0]
    if (!slotZero) {
      piece.currentClass = null
      return null
    }

    const className = SUIT_TO_CLASS[slotZero.suit]
    piece.currentClass = className
    return className
  }

  /**
   * 바인딩된 카드 기반 최종 스탯 계산
   * 클래스 배율과 족보 배율을 기본 스탯에 적용
   */
  calculateBoundStats(piece: ChessPiece): {
    attack: number
    hp: number
    className: ClassName | null
    handId: HandId
  } {
    const config = ConfigManager.getInstance()
    const classTable = config.get("class_table")
    const handSynergyTable = config.get("hand_synergy_table")
    const playerPieceTable = config.get("player_piece_table")

    // 기본 스탯 조회
    const pieceData = playerPieceTable.find(r => r.piece_type === piece.type)
    const baseAttack = pieceData ? pieceData.base_attack : 0
    const baseHp = pieceData ? pieceData.base_hp : 0

    // 클래스 결정
    const className = this.determineClass(piece)

    // 클래스 배율 조회
    let attackMultiplier = 1.0
    let hpMultiplier = 1.0
    if (className) {
      const classData = classTable.find(r => r.class_id === className)
      if (classData) {
        attackMultiplier = classData.attack_multiplier
        hpMultiplier = classData.hp_multiplier
      }
    }

    // 족보 판정 (바인딩된 카드로)
    const boundCards = piece.boundCards.filter(Boolean)
    const handId = this.evaluateHandId(boundCards)

    // 족보 배율 조회
    let handMultiplier = 1.0
    const handData = handSynergyTable.find(r => r.hand_id === handId)
    if (handData) {
      handMultiplier = handData.multiplier
    }

    // 최종 스탯 계산: 기본 스탯 × 클래스 배율 × 족보 배율
    const attack = Math.floor(baseAttack * attackMultiplier * handMultiplier)
    const hp = Math.floor(baseHp * hpMultiplier * handMultiplier)

    return { attack, hp, className, handId }
  }

  /**
   * 카드 배열에서 족보 ID만 반환하는 내부 헬퍼
   * CardManager의 evaluateHand와 동일한 로직 사용
   */
  private evaluateHandId(cards: Card[]): HandId {
    if (cards.length === 0) return "high_card"

    // 랭크별 카운트
    const rankCounts = new Map<number, number>()
    for (const card of cards) {
      rankCounts.set(card.rank, (rankCounts.get(card.rank) || 0) + 1)
    }
    const counts = Array.from(rankCounts.values()).sort((a, b) => b - a)

    // Four of a Kind
    if (counts[0] >= 4) return "four_of_a_kind"

    // Full House
    if (counts[0] >= 3 && counts[1] >= 2) return "full_house"

    // 5장일 때만 Flush / Straight 판정
    if (cards.length === 5) {
      const isFlush = cards.every(c => c.suit === cards[0].suit)
      const isStraight = this.checkStraight(cards)

      if (isFlush) return "flush"
      if (isStraight) return "straight"
    }

    // Three of a Kind
    if (counts[0] >= 3) return "three_of_a_kind"

    // Two Pair
    if (counts[0] >= 2 && counts[1] >= 2) return "two_pair"

    // One Pair
    if (counts[0] >= 2) return "one_pair"

    return "high_card"
  }

  /**
   * 스트레이트 판정 (A-2-3-4-5 로우, 10-J-Q-K-A 하이 포함)
   */
  private checkStraight(cards: Card[]): boolean {
    const ranks = cards.map(c => c.rank).sort((a, b) => a - b)
    const unique = [...new Set(ranks)]

    if (unique.length !== 5) return false

    // 일반 스트레이트
    if (unique[4] - unique[0] === 4) return true

    // 하이 스트레이트: A(1), 10, 11, 12, 13
    if (unique[0] === 1 && unique[1] === 10 && unique[2] === 11 && unique[3] === 12 && unique[4] === 13) {
      return true
    }

    return false
  }
}
