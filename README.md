# 캐릭터 관계도 제작기

React + Vite + React Flow 기반의 브라우저 캐릭터 관계도 편집기입니다. GitHub Pages에 배포할 수 있습니다.

## 포함 기능

- 캐릭터 카드: 1:1 두상 이미지(업로드 시 정사각형 320px로 자동 크롭), 이름, 나이, 간단한 특징
- 네트워크형 캔버스: 노드 드래그, 캐릭터 사이 연결
- 관계 유형별 기본 색상 및 사용자 지정 HEX 색상
- A가 B를 부르는 호칭과 B가 A를 부르는 호칭을 각각 관계선 라벨로 표시
- JSON 프로젝트 내보내기 및 불러오기
- 자동 배치(Dagre)
- 실행 취소 / 다시 실행
- 3배 픽셀 비율 PNG 내보내기
- 다크 모드
- 여러 프로젝트 관리
- 브라우저 localStorage 자동 저장

## 요구 사항

- Node.js 20 이상 권장
- npm

## 로컬 실행

```bash
npm install
npm run dev
```

터미널에 표시되는 로컬 주소를 브라우저에서 엽니다.

프로덕션 빌드 확인:

```bash
npm run build
npm run preview
```

## GitHub Pages 배포

1. GitHub에서 새 저장소를 만듭니다. 예: `character-relationship-map`
2. 이 프로젝트 파일 전체를 저장소에 업로드하거나 Git으로 push합니다.
3. 기본 브랜치 이름을 `main`으로 사용합니다.
4. 저장소의 **Settings → Pages**로 이동합니다.
5. **Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
6. `main` 브랜치에 push하거나 **Actions → Deploy to GitHub Pages → Run workflow**를 실행합니다.
7. 배포가 완료되면 Pages 화면에 표시되는 URL로 접속합니다.

이 저장소에는 `.github/workflows/deploy.yml`이 포함되어 있어 push 시 자동으로 빌드 및 배포합니다. Vite의 `base: './'` 설정을 사용하므로 프로젝트 저장소 주소에서도 정적 자산 경로가 동작합니다.

## 데이터 보관 및 주의사항

- 프로젝트 데이터는 현재 브라우저의 `localStorage`에 저장됩니다. 같은 브라우저/기기에서만 자동으로 유지되므로, 기기 변경이나 브라우저 데이터 삭제에 대비해 JSON을 주기적으로 내보내세요.
- JSON에 캐릭터 이미지가 Base64로 포함됩니다. 이미지가 많거나 크면 JSON 파일이 커질 수 있습니다.
- PNG는 현재 캔버스 화면을 3배 픽셀 비율로 출력합니다. 매우 큰 캔버스나 이미지가 많은 프로젝트는 브라우저 메모리 한계로 내보내기에 실패할 수 있습니다.
- 현재 구현은 로그인, 클라우드 동기화, 서버 백업을 제공하지 않습니다.
- 실행 취소/다시 실행은 캐릭터/관계 데이터 편집을 기준으로 동작합니다. 노드 위치 이동은 프로젝트에 즉시 저장되며 히스토리 스택에는 포함하지 않습니다.

## 기술 스택

- React 18
- Vite 6
- React Flow 11
- Dagre
- html-to-image
- lucide-react
