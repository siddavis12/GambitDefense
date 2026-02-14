import Phaser from "phaser"
import { ConfigManager } from "@/config/ConfigManager"

/**
 * 부트 씬: CSV 데이터 로드 후 게임 씬으로 전환
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" })
  }

  async create(): Promise<void> {
    // 로딩 텍스트 표시
    const loadingText = this.add.text(
      this.cameras.main.centerX,
      this.cameras.main.centerY,
      "데이터 로딩 중...",
      { fontSize: "24px", color: "#ffffff" }
    ).setOrigin(0.5)

    try {
      // 모든 CSV 데이터 로드
      await ConfigManager.getInstance().loadAll()

      loadingText.setText("로딩 완료!")
      console.log("[BootScene] CSV 로드 완료, GameScene으로 전환")

      // 잠시 후 게임 씬으로 전환
      this.time.delayedCall(500, () => {
        this.scene.start("GameScene")
      })
    } catch (error) {
      console.error("[BootScene] CSV 로드 실패:", error)
      loadingText.setText("데이터 로드 실패!")
      loadingText.setColor("#ff0000")
    }
  }
}
