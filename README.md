# navhooe

그림 포트폴리오, 드로잉, 일기, 소개를 한곳에 모으는 개인 사이트입니다. 기존 그림 사이트의 연한 회색 배경과 검은 글씨, 그림 비율을 살린 그리드를 이어갑니다.

**운영 구성:** Pages CMS에서 작성 → GitHub에 저장 → GitHub Actions가 사이트 생성 → GitHub Pages에 게시.

## 포함된 내용

- 기존 `hyewon308/drawing`에서 가져온 작품 5개와 이미지 10장
- 그림 목록·상세 페이지, 일기 목록·본문, 소개 페이지
- Pages CMS용 그림·일기·소개·사이트 설정 편집 양식
- 웹용 이미지 생성과 GitHub Pages 배포 설정
- 사용법을 보여 주기 위해 명확하게 표시한 예시 일기

기존 공개 사이트를 읽어 새 프로젝트에 옮긴 상태입니다. 이 파일 자체는 기존 GitHub 저장소 수정이나 배포 완료를 의미하지 않습니다. GitHub 연결, CMS 로그인·저장, 실제 GitHub Actions 배포는 해당 계정에서 별도로 확인해야 합니다. 기존 블로그의 글은 이번 버전에 자동 이관하지 않았습니다.

## 시작하기

일상적인 그림 업로드와 글쓰기는 [Pages CMS](https://app.pagescms.org/)를 사용합니다. 최초 연결 및 필요한 권한은 [설정·운영 안내](docs/setup-ko.md)에 정리했습니다.

실제 배포 대상은 기존 공개 저장소 `hyewon308/drawing`이며, 연결할 개인 도메인은 `navhooe.com`입니다. `main`에 반영하면 GitHub Actions가 배포합니다. 도메인 구입처는 블루웹이지만 현재 확인된 네임서버는 `ns.softcan.net`, `ns2.softcan.net`이므로, 실제 DNS 관리 위치를 확인한 후 연결해야 합니다. 필요한 인증과 정확한 DNS 값은 위 안내에 있습니다. 별도 유료 웹호스팅은 필요하지 않습니다.

사이트의 **관리 → 이미지 준비**에서 업로드할 이미지를 먼저 줄일 수 있습니다. 이 도구는 브라우저 안에서 처리하며, 결과를 컴퓨터에 저장한 다음 Pages CMS에서 선택하는 방식입니다.

개발자가 컴퓨터에서 사이트를 만들 때는 프로젝트 폴더에서 실행합니다.

```bash
python3 -m pip install -r requirements.txt
python3 scripts/build.py
```

생성 결과는 `dist/index.html`입니다. 생성된 페이지는 상대 경로를 사용하므로 파일로 열어 확인하거나 GitHub의 `/drawing/` 경로 또는 개인 도메인에 배포할 수 있습니다. 수정할 대상은 원본 파일이며, `dist/`는 빌드할 때 다시 만들어집니다.

운영 배포에서는 GitHub Pages에 설정된 주소를 자동으로 읽어 `SITE_URL`에 전달합니다. 도메인 전환 전에 주소를 코드에 고정할 필요가 없습니다.

## 파일 구성

| 위치 | 역할 |
| --- | --- |
| `content/drawings/` | 그림 게시물 JSON |
| `content/journal/` | 일기 게시물 JSON |
| `content/about.json` | 소개 내용 |
| `data/site.json` | 사이트 이름·설명·공개 연락처 |
| `media/` | 업로드한 원본 이미지 |
| `.pages.yml` | Pages CMS 편집 화면 설정 |
| `templates/`, `static/` | 페이지 틀·스타일·화면 동작 |
| `scripts/build.py` | 정적 페이지와 웹용 이미지 생성 |
| `.github/workflows/pages.yml` | GitHub Pages 자동 배포 |

## 비용과 공개 범위

개인 도메인 외 정기 비용을 들이지 않는 **공개 GitHub 저장소 + GitHub Pages + Pages CMS Free** 구성을 기준으로 만들었습니다. 무료 한도와 정책은 각 서비스가 정하며 변경될 수 있습니다.

`draft: true`는 생성되는 사이트에서만 숨깁니다. 공개 저장소에 저장한 글과 이미지, 이전 수정 기록은 열람될 수 있으므로 개인 비밀 일기를 보관하는 용도가 아닙니다. 웹용 이미지를 압축해도 저장소의 원본과 Git 기록은 별도로 남습니다.

## 공식 안내

- [Pages CMS 시작하기](https://pagescms.org/docs/quick-start/)
- [Pages CMS 저장과 게시의 차이](https://pagescms.org/docs/how-it-works/)
- [Pages CMS 요금제](https://pagescms.org/pricing/)
- [GitHub Pages 공개 방식 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [GitHub Pages 이용 한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

사이트 프로그램을 사용하는 권한과 작품 저작권은 별개입니다. 가져온 그림·작품 설명의 권리는 원저작자에게 있습니다.
