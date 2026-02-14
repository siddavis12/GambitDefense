import type {
  Card,
  Suit,
  GameState,
  HandId,
  ICardManager
} from "@/models/types"

// 문양 목록
const SUITS: Suit[] = ["spades", "diamonds", "clubs", "hearts"]

// 족보 이름 매핑
const HAND_NAMES: Record<HandId, string> = {
  high_card: "High Card",
  one_pair: "One Pair",
  two_pair: "Two Pair",
  three_of_a_kind: "Three of a Kind",
  straight: "Straight",
  flush: "Flush",
  full_house: "Full House",
  four_of_a_kind: "Four of a Kind"
}

/**
 * Fisher-Yates 셔플 알고리즘
 */
function fisherYatesShuffle(arr: Card[]): Card[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * 카드 관리 매니저
 * 덱 생성, 드로우, 족보 판정, 카드 카운팅 등 카드 관련 로직 담당
 */
export class CardManager implements ICardManager {
  /**
   * 52장 표준 덱 생성 + Fisher-Yates 셔플
   */
  createDeck(): Card[] {
    const deck: Card[] = []
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        deck.push({ suit, rank })
      }
    }
    return fisherYatesShuffle(deck)
  }

  /**
   * 덱에서 count장 드로우하여 핸드에 추가
   * 덱이 부족하면 가능한 만큼만 드로우
   */
  drawCards(state: GameState, count: number): Card[] {
    const drawCount = Math.min(count, state.deck.length)
    const drawn = state.deck.splice(0, drawCount)
    state.hand.push(...drawn)
    return drawn
  }

  /**
   * 포커 족보 판정 (가장 높은 족보 반환)
   * 판정 우선순위: Four of a Kind > Full House > Flush > Straight > Three of a Kind > Two Pair > One Pair > High Card
   */
  evaluateHand(cards: Card[]): { handId: HandId; handName: string } {
    if (cards.length === 0) {
      return { handId: "high_card", handName: HAND_NAMES["high_card"] }
    }

    // 랭크별 카운트 계산
    const rankCounts = new Map<number, number>()
    for (const card of cards) {
      rankCounts.set(card.rank, (rankCounts.get(card.rank) || 0) + 1)
    }
    const counts = Array.from(rankCounts.values()).sort((a, b) => b - a)

    // Four of a Kind: 같은 랭크 4장
    if (counts[0] >= 4) {
      return { handId: "four_of_a_kind", handName: HAND_NAMES["four_of_a_kind"] }
    }

    // Full House: 같은 랭크 3장 + 같은 랭크 2장
    if (counts[0] >= 3 && counts[1] >= 2) {
      return { handId: "full_house", handName: HAND_NAMES["full_house"] }
    }

    // Flush / Straight는 카드 5장일 때만 판정
    if (cards.length === 5) {
      // Flush: 동일 문양 5장
      const isFlush = cards.every(c => c.suit === cards[0].suit)

      // Straight: 연속 랭크 5장
      const isStraight = this.checkStraight(cards)

      // Flush가 Straight보다 우선순위가 높음
      if (isFlush) {
        return { handId: "flush", handName: HAND_NAMES["flush"] }
      }
      if (isStraight) {
        return { handId: "straight", handName: HAND_NAMES["straight"] }
      }
    }

    // Three of a Kind: 같은 랭크 3장
    if (counts[0] >= 3) {
      return { handId: "three_of_a_kind", handName: HAND_NAMES["three_of_a_kind"] }
    }

    // Two Pair: 다른 랭크 페어 2조
    if (counts[0] >= 2 && counts[1] >= 2) {
      return { handId: "two_pair", handName: HAND_NAMES["two_pair"] }
    }

    // One Pair: 같은 랭크 2장
    if (counts[0] >= 2) {
      return { handId: "one_pair", handName: HAND_NAMES["one_pair"] }
    }

    // High Card: 위 어디에도 해당 없음
    return { handId: "high_card", handName: HAND_NAMES["high_card"] }
  }

  /**
   * 스트레이트 판정
   * A-2-3-4-5 (로우), 10-J-Q-K-A (하이) 포함
   */
  private checkStraight(cards: Card[]): boolean {
    const ranks = cards.map(c => c.rank).sort((a, b) => a - b)
    const unique = [...new Set(ranks)]

    // 5장이 모두 다른 랭크여야 함
    if (unique.length !== 5) return false

    // 일반 스트레이트: 최대 - 최소 = 4
    if (unique[4] - unique[0] === 4) return true

    // A-2-3-4-5 (로우 스트레이트): A=1, 2, 3, 4, 5
    // 이미 정렬되어 있으므로 [1, 2, 3, 4, 5]이면 위에서 처리됨

    // 10-J-Q-K-A (하이 스트레이트): 1(A), 10, 11, 12, 13
    if (unique[0] === 1 && unique[1] === 10 && unique[2] === 11 && unique[3] === 12 && unique[4] === 13) {
      return true
    }

    return false
  }

  /**
   * 덱에 남은 카드의 문양별/랭크별 카운트 반환
   */
  getCardCounts(state: GameState): { bySuit: Record<Suit, number>; byRank: Record<number, number> } {
    const bySuit: Record<Suit, number> = {
      spades: 0,
      diamonds: 0,
      clubs: 0,
      hearts: 0
    }
    const byRank: Record<number, number> = {}
    for (let r = 1; r <= 13; r++) {
      byRank[r] = 0
    }

    for (const card of state.deck) {
      bySuit[card.suit]++
      byRank[card.rank]++
    }

    return { bySuit, byRank }
  }

  /**
   * 카드 팩 추가: 랜덤 문양, 지정 랭크 범위의 카드를 덱에 추가 후 셔플
   */
  addCardPack(state: GameState, count: number, rankMin: number, rankMax: number): void {
    for (let i = 0; i < count; i++) {
      const suit = SUITS[Math.floor(Math.random() * SUITS.length)]
      const rank = Math.floor(Math.random() * (rankMax - rankMin + 1)) + rankMin
      state.deck.push({ suit, rank })
    }
    fisherYatesShuffle(state.deck)
  }
}
