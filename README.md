# ART CALENDAR 365+1 

## 브랜드 파일 교체

열린 문 로고를 받으면 투명 SVG 또는 PNG를 `dist/brand/`에 저장합니다. `dist/index.html`의 `#brand-mark`에서 `data-logo-src`에 해당 파일 경로를 지정하면, 같은 파일이 상단 심벌과 파비콘으로 쓰입니다. 원본 파일을 지정하기 전에는 ART CALENDAR 워드마크와 한글 서비스명만 표시합니다.

Pretendard Variable 1.3.9는 `dist/brand/`에서 사이트 자체 파일로 읽으며, 동봉한 OFL이 적용됩니다. 브랜드 색상은 `dist/style.css`의 루트 변수에서 관리합니다.

## 실행 및 배포

`dist/`에 실행 가능한 정적 사이트가 있습니다. 저장소 루트에서
`python3 -m http.server 8000 --directory dist`를 실행한 뒤 `http://localhost:8000/`을 엽니다.
Node.js 테스트는 `node --test`로 실행합니다.

Netlify의 빌드 명령은 비워 두고 게시 디렉터리를 `dist`로 설정합니다.

## Google Sheets 원고 갱신

`scripts/import-sheet-content.mjs`는 작품 기본 정보·팝업 원고·이미지 관리·검수 관리·관련 작품·웹연동_1월 탭의 표시값을 작품 ID와 날짜키로 연결합니다.
원본 내보내기와 미승인 원고는 소유자 전용 환경에 보관합니다. 공개 승인된
원고만 아래 명령으로 사이트의 공개 데이터에 반영합니다. 같은 JSON의
`media`에는 작품 페이지 링크와 별도 이용 승인 조건을 충족한 이미지 정보가 들어갑니다.
원고의 공개 승인 여부는 `works`에만 적용됩니다. 검수용 결과는 `--preview`를
붙여 저장소 밖으로 출력하고, 검수본을 공개용 `dist/`에 넣지 않습니다.

```sh
node scripts/import-sheet-content.mjs /path/to/sheets.json dist/data/approved-sheet-content.json
```

팝업용 WebP와 달력용 썸네일의 출처와 이용 근거는 `dist/data/review-image-licenses.json`에 있습니다.

## 공식 도판 수집과 수동 연결

Met Open Access 어댑터는 `image-source-checks.json`에 사람이 대조한 작품만 처리합니다. 작품명·작가·제작일·소장품 번호·공식 작품 페이지와 특정 원본 이미지 주소가 일치하고 Met API의 `isPublicDomain` 값이 참이어야 원본을 다운로드합니다.

```sh
python scripts/prepare-met-image.py ART-0126 /path/to/private-stage
python scripts/connect-reviewed-image.py /path/to/private-stage --confirm-accession 57.51.23
```

첫 명령은 Pillow를 사용해 공식 JPEG 원본과 600px·1800px WebP 후보 파일을 비공개 작업 폴더에 만듭니다. 웹용 파일은 종횡비와 색상 프로필을 유지합니다. 담당자가 실제 도판과 권리 근거를 확인한 다음 두 번째 명령으로 검토 사이트에 연결합니다. 원본 JPEG와 SHA-256은 저장소의 `image-originals/`에 보존하고 웹 빌드에는 두 WebP만 포함합니다.

다른 기관은 기관이 제공하는 Open Access 상태와 원본 파일을 특정할 수 있는 경우 별도 어댑터를 추가합니다. 권리 또는 실물이 불명확하면 다운로드·배포를 보류합니다. 별도 허락이 필요한 경우 승인 근거 문서를 확인한 뒤 담당자가 웹용 파일을 검토 경로에 연결합니다. 소유자용 정적 레지스트리와 공개 원고 승인 절차는 분리합니다.
