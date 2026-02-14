# 게임 아키텍처 규칙

## Scene 구조
- `BootScene`: CSV 데이터 로드만 담당, 완료 후 GameScene으로 전환
- `GameScene`: 메인 게임 루프, 모든 매니저/엔진 초기화 및 조율
- `GameOverScene`: 게임 종료 화면

## 매니저/엔진 역할 분리
- `GridManager`: 보드 렌더링, 기물 배치/이동, 좌표 변환, 하이라이트
- `CardManager`: 덱 생성, 드로우, 포커 족보 판정, 카드 카운팅
- `BindingManager`: 카드-기물 바인딩, 클래스 결정, 스탯 계산
- `WaveManager`: 웨이브 진행, 클리어 판정, 보상 지급
- `TurnManager`: 턴 페이즈 진행, 상태 머신 관리
- `MovementLogic`: 체스 규칙 기반 이동 경로 계산
- `CombatEngine`: 공격/힐 실행, 플러시 스킬, 사망 판정
- `EnemyAI`: 적 생성, 이동 패턴, 공격 로직

## 액션 상태 머신
idle -> piece_selected -> choosing_move/choosing_attack -> moved -> idle

## 타입 안전성
- 새 기능 추가 시 반드시 `types.ts`에 타입/인터페이스 먼저 정의
- 매니저/엔진 인터페이스(I접두사)를 계약으로 사용
