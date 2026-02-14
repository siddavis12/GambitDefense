# CSV 데이터 관리 규칙

## 절대 원칙
- 밸런스 수치를 코드에 하드코딩하지 않는다
- 모든 수치는 CSV에서 로드하여 사용한다
- 새로운 밸런스 파라미터가 필요하면 CSV 파일에 컬럼/행 추가

## ConfigManager 사용법
- `ConfigManager.getInstance()`로 싱글턴 접근
- CSV 로드는 BootScene에서 한 번만 수행
- 다른 모듈에서는 로드 완료된 데이터를 getter로 접근

## CSV 파일 규칙
- 위치: `public/data/` 디렉토리
- PapaParse로 파싱 (header: true, dynamicTyping: true)
- 파일명: snake_case.csv
- 헤더: snake_case
- 대응 타입: `types.ts`에 `~TableRow` 또는 `~Row` 인터페이스 정의

## 새 CSV 추가 시 체크리스트
1. `public/data/`에 CSV 파일 생성
2. `types.ts`에 행 타입 인터페이스 추가
3. `ConfigManager`에 로더/getter 추가
4. `BootScene`에서 로드 호출 추가
