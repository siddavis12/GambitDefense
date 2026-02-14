import Phaser from "phaser"

/**
 * 게임 오버 씬 - 최종 결과 표시 및 재시작
 */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameOverScene" })
  }

  create(data: { wave: number; turn: number; victory?: boolean }): void {
    const centerX = this.cameras.main.centerX
    const centerY = this.cameras.main.centerY

    // 제목
    const title = data.victory ? "VICTORY!" : "GAME OVER"
    const titleColor = data.victory ? "#ffdd00" : "#ff4444"

    this.add.text(centerX, centerY - 100, title, {
      fontSize: "56px",
      color: titleColor,
      fontFamily: "serif",
      fontStyle: "bold",
      stroke: "#000000",
      strokeThickness: 4
    }).setOrigin(0.5)

    // 결과 정보
    this.add.text(centerX, centerY - 20, `도달 웨이브: ${data.wave}`, {
      fontSize: "24px",
      color: "#ffffff",
      fontFamily: "monospace"
    }).setOrigin(0.5)

    this.add.text(centerX, centerY + 20, `총 턴 수: ${data.turn}`, {
      fontSize: "24px",
      color: "#ffffff",
      fontFamily: "monospace"
    }).setOrigin(0.5)

    // 재시작 버튼
    const restartBtn = this.add.text(centerX, centerY + 100, "[ 다시 시작 ]", {
      fontSize: "28px",
      color: "#00ff00",
      fontFamily: "monospace",
      backgroundColor: "#333333",
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5)

    restartBtn.setInteractive({ useHandCursor: true })

    restartBtn.on("pointerover", () => {
      restartBtn.setColor("#88ff88")
    })
    restartBtn.on("pointerout", () => {
      restartBtn.setColor("#00ff00")
    })
    restartBtn.on("pointerdown", () => {
      this.scene.start("GameScene")
    })
  }
}
