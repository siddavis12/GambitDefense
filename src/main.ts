import Phaser from "phaser"
import { BootScene } from "@/scenes/BootScene"
import { GameScene } from "@/scenes/GameScene"
import { GameOverScene } from "@/scenes/GameOverScene"

// Phaser 게임 설정
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: 1024,
  height: 768,
  backgroundColor: "#1a1a2e",
  scene: [BootScene, GameScene, GameOverScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
}

// 게임 인스턴스 생성
const game = new Phaser.Game(config)

// 디버깅용 전역 참조
;(window as any).__PHASER_GAME__ = game
