# Phaser 3 패턴

## Scene 전환
- `this.scene.start("SceneName")` 사용
- Scene 키는 클래스 내 constructor에서 `super({ key: "SceneName" })` 형태

## 좌표 시스템
- 게임 해상도: 1024x768
- 그리드 좌표(Position)와 픽셀 좌표 변환은 GridManager 담당
- `gridToPixel()` / `pixelToGrid()` 메서드 활용

## 이벤트 처리
- Phaser의 `this.input.on("pointerdown", ...)` 등 사용
- 게임 오브젝트는 `setInteractive()` 호출 후 이벤트 등록

## 스케일링
- `Phaser.Scale.FIT` + `CENTER_BOTH`로 반응형 처리
- 부모 컨테이너: `#game-container`

## 디버깅
- `(window as any).__PHASER_GAME__`으로 게임 인스턴스 접근 가능
