# navhooe 설정·운영 안내

## 1. 지금 준비된 것과 계정 연결 후 할 일

이 프로젝트에는 그림 그리드, 작품 상세, blog, 소개 페이지와 게시물 관리 양식, 자동 배포 설정이 들어 있습니다. 기존 그림 사이트의 작품 5개·이미지 10장을 가져왔고, 날짜가 없던 작품은 임의의 작성일을 붙이지 않았습니다. blog의 예시 게시물은 실제 작가의 일기로 오해하지 않도록 표시했습니다.

이번 제작 과정에서 기존 `hyewon308/drawing` 저장소나 도메인 설정을 변경한 것은 아닙니다. 별도 미리보기가 제공되더라도, 아래 연결을 마치기 전에는 기존 GitHub 주소에 새 사이트가 올라간 상태가 아닙니다.

실제 배포 대상은 기존 공개 저장소 **`hyewon308/drawing`**입니다. 기본 사이트 주소는 `https://hyewon308.github.io/drawing/`이고, 이번에 연결할 도메인은 **`navhooe.com`**입니다.

실제 운영을 시작하려면 GitHub 인증 후 **코드 반영 → GitHub Pages 설정과 배포 확인 → 도메인 소유 확인·연결 → Pages CMS 저장 확인**을 진행합니다. 아래 절차는 준비 안내이며, GitHub 및 DNS에서 완료 상태를 확인하기 전까지 적용 완료를 의미하지 않습니다.

## 2. 허용할 권한

| 용도 | 필요한 범위 | 사용자가 할 수 있는 일 |
| --- | --- | --- |
| ChatGPT에서 코드 반영 | `hyewon308/drawing` 읽기·쓰기 | 저장소에 코드를 반영할 수 있는 GitHub 인증을 연결합니다. GitHub App 방식이면 이 저장소만 선택합니다. |
| Pages CMS에서 글·그림 저장 | Pages CMS GitHub App이 해당 저장소의 파일을 수정할 권한 | Pages CMS에 GitHub로 로그인하고 설치 범위를 해당 저장소로 제한합니다. |
| GitHub Pages 최초 설정 | 저장소의 Pages 배포 설정 변경 | 저장소 소유자가 Settings에서 한 번 설정하면 됩니다. 계정 전체 관리 권한을 공유할 필요가 없습니다. |
| 개인 도메인 연결 | `navhooe.com`의 실제 DNS 관리 권한 | 현재 네임서버를 관리하는 곳에서 필요한 레코드만 입력합니다. 계정 비밀번호를 채팅에 공유할 필요가 없습니다. |

**ChatGPT의 GitHub 연결과 Pages CMS의 GitHub 연결은 서로 별개입니다.** 하나를 연결했다고 다른 하나까지 허용되는 것은 아닙니다. GitHub 연결을 설치한 뒤에도 실제로 코드 쓰기가 지원되는지 확인해야 합니다. 읽기 전용 연결은 대화에서 허용한다고 쓰기 권한이 생기지 않습니다.

GitHub App 설치 화면에 `Only select repositories`가 나오면 사이트용 저장소만 선택하세요. Pages CMS의 실제 설치 화면에서 요청하는 권한을 확인하되, 모든 저장소를 일괄 허용할 필요는 없습니다. 로그인 비밀번호, 개인 접근 토큰, 복구 코드 등을 채팅에 붙여 넣지 않아도 됩니다.

GitHub CLI를 이용하는 경우에도 설치와 로그인은 별개입니다. 실제 작업 환경에서 인증이 확인되어야 저장소를 수정할 수 있습니다. 인증은 안내된 GitHub 공식 로그인 화면에서 진행하고, 완료 후 저장소 쓰기가 가능한지 확인합니다.

Pages 설정의 공개 방식 변경은 GitHub 문서상 저장소 관리자 또는 유지관리자가 할 수 있습니다. [GitHub 공식 안내](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 3. 사이트 코드를 GitHub에 반영하기

연결 후에는 기존 저장소의 최신 내용을 확인하고, 새 버전을 별도 브랜치에서 검토한 다음 운영 브랜치에 반영하는 방식이 좋습니다. 이 작업을 ChatGPT에서 진행할 경우, 연결 상태와 실제 지원되는 쓰기 기능을 먼저 확인합니다.

수동으로 업로드할 때는 **압축을 푼 프로젝트의 내용물**을 저장소 최상위에 넣어야 합니다. ZIP 파일 하나를 GitHub에 올리기만 하면 자동으로 풀리거나 사이트가 설치되지 않습니다.

다음 항목이 빠지지 않아야 합니다.

- `.pages.yml`
- `.github/workflows/pages.yml`
- `content/`, `data/`, `media/`
- `templates/`, `static/`, `scripts/`
- `requirements.txt`

점으로 시작하는 파일·폴더가 파일 선택 화면에서 누락될 수 있으므로 확인하세요. 가능하면 Git 또는 GitHub Desktop, 쓰기를 지원하는 연결을 이용해 프로젝트 전체를 반영합니다. `.git/`처럼 컴퓨터의 저장소 관리 정보는 다른 프로젝트에 복사하지 않습니다. 별도 미리보기 서비스용 설정이 들어 있다면 GitHub 배포에는 필요하지 않습니다.

## 4. GitHub Pages 자동 배포 켜기

`hyewon308/drawing` 저장소에서 다음 순서로 설정합니다.

1. **Settings → Pages**를 엽니다.
2. **Build and deployment → Source**를 **GitHub Actions**로 선택합니다.
3. 배포 설정 파일을 포함한 코드를 `main`에 반영합니다. **`main`에 push되면 자동 배포가 시작됩니다.**
4. **Actions**에서 배포 실행의 성공 여부를 확인합니다. 필요한 경우 해당 워크플로의 **Run workflow**로 수동 실행할 수 있습니다.
5. 성공 후 **Settings → Pages**에 표시되는 사이트 주소를 엽니다.

이 프로젝트는 Actions가 JSON 게시물과 이미지를 읽어 `dist/`를 만들고 그 결과물을 게시합니다. Pull Request에서는 빌드와 검증만 하고 운영 배포는 하지 않습니다. 운영 브랜치가 `main`이 아니라면 워크플로의 브랜치 조건도 맞춰야 합니다.

배포 워크플로는 `actions/configure-pages`의 **`base_url`**을 읽어 빌드의 `SITE_URL`로 전달합니다. 현재 GitHub Pages 주소와 개인 도메인 중 저장소에 설정된 주소를 자동으로 따르므로, 도메인 전환 전에 `data/site.json`에 `https://navhooe.com`을 고정 입력하지 않습니다. Custom domain 변경 후 다시 배포하면 검색용 주소와 사이트맵도 새 주소로 생성됩니다. [공식 Action의 출력값](https://github.com/actions/configure-pages/blob/main/action.yml)

기본 무료 운영은 **공개 저장소와 표준 GitHub 호스팅 러너**를 전제로 합니다. 유료 대형 러너나 외부 유료 이미지 저장소를 설정할 필요가 없습니다. 공개 저장소에서 만든 배포라도 GitHub의 사용 한도는 적용됩니다. [사이트 생성 안내](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [사용 한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 5. Pages CMS 연결하기

1. [Pages CMS](https://app.pagescms.org/)를 엽니다.
2. GitHub 계정으로 로그인합니다.
3. Pages CMS GitHub App 설치를 진행하고, 사이트용 저장소만 선택합니다.
4. 연결된 저장소를 열고 운영 브랜치를 선택합니다.
5. 그림·blog·소개·사이트 설정 메뉴가 나타나는지 확인합니다.
6. 기존 작품 한 개를 열어 제목·이미지·본문이 올바르게 표시되는지 확인합니다.

`.pages.yml`이 해당 브랜치의 저장소 최상위에 있어야 합니다. 메뉴가 보이지 않으면 저장소와 브랜치를 먼저 확인하세요. 무료 플랜으로 기본 편집과 Git 이미지 저장을 사용할 수 있습니다. 이 구성에는 별도 유료 CMS 플랜이나 데이터베이스가 필요하지 않습니다. [공식 시작 안내](https://pagescms.org/docs/quick-start/) · [요금제](https://pagescms.org/pricing/)

최초 연결 후 작은 수정 한 건을 저장하고, GitHub Actions 성공과 실제 페이지 반영까지 확인해야 계정 연결 검증이 끝납니다. 로컬 빌드 성공만으로 CMS 인증과 실제 배포까지 검증된 것은 아닙니다.

## 6. 평소 그림과 글 올리기

그림과 blog 모두 **대표 이미지** 아래에 **본문 시작 부분에 썸네일 표시**가 있습니다. 새 글에서는 꺼져 있으므로 대표 이미지는 목록 썸네일로만 쓰입니다. 본문 맨 앞에도 자동으로 넣으려면 켜세요. 본문 편집기에서 직접 넣은 같은 이미지는 중복으로 추가하지 않습니다.

### 그림

그림 메뉴에서 새 항목을 만들고 제목, 대표 이미지, 분류를 입력합니다. 추가 이미지는 등록한 순서대로 표시됩니다. 전체 연작에서 한 장을 썸네일로 고를 때는 옵션을 꺼 두세요. 대표 이미지 한 장만 올려 본문에도 보여 주려면 켜세요. 날짜를 모르는 옛 작품에 억지로 날짜를 붙일 필요는 없습니다.

분류의 화면 표시는 `works`와 `drawing`입니다. 드로잉 분류의 내부 저장값은 기존 호환성을 위해 `sketch`를 사용합니다. 본문은 편집 화면에서 서식을 사용해 작성할 수 있고, 내부적으로 JSON의 HTML 문자열로 저장됩니다. 매번 파일 형식이나 HTML을 직접 만질 필요는 없습니다.

### blog — 일기와 메모

blog 메뉴에서 제목과 날짜, 본문을 작성합니다. 대표 이미지와 태그는 필요할 때 추가합니다. 제공된 예시 일기는 사용법 확인용이며 실제 기록이 아닙니다. 본인 글을 올릴 때 예시 글을 사이트에서 숨기거나 삭제할 수 있습니다.

### 소개와 사이트 설정

소개 메뉴에서 자기소개를 수정합니다. 사이트 설정에서는 이름, 설명, 공개할 이메일이나 외부 주소를 관리합니다. 연락처를 입력하면 사이트에 공개될 수 있으므로 공개용 주소를 사용하세요. 첫 버전에는 확인되지 않은 이력, 이메일, 인물 사진을 만들어 넣지 않았습니다.

### 저장과 공개

`draft`가 켜진 항목은 사이트 생성에서 제외됩니다. 공개할 준비가 되면 초안 상태를 해제하고 저장합니다. 코드에서는 `draft: false`인 게시물이 공개 대상입니다.

저장하면 Pages CMS가 GitHub에 변경 사항을 기록하고, 배포가 성공한 뒤 사이트에 반영됩니다. 저장 즉시 방문자 화면이 바뀌는 방식은 아닙니다. 글이 보이지 않으면 선택한 브랜치, 초안 상태, Actions 결과를 순서대로 확인하세요. [저장과 게시의 관계](https://pagescms.org/docs/how-it-works/)

**초안 설정은 비밀글 보관 기능이 아닙니다.** 공개 저장소에 저장된 초안과 이미지는 소스와 수정 기록에서 보일 수 있습니다. 개인적인 비밀 일기는 이 저장소에 올리지 마세요. Pages CMS의 저장 전 브라우저 임시 내용과 저장소에 저장한 초안도 구분해야 합니다.

## 7. 이미지 용량 관리

### 이미지 준비 도구

사이트에서 **관리 → 이미지 준비**를 열면 `image-prep/index.html`의 준비 도구를 사용할 수 있습니다. JPG·PNG·WebP 파일을 한 번에 최대 20장 선택해 브라우저 안에서 크기와 용량을 줄입니다. 선택한 원본 파일은 바뀌지 않습니다.

1. 업로드할 이미지를 선택합니다.
2. 기본값인 **긴 변 2,400px · WebP 품질 92%**로 변환하거나 원하는 설정을 고릅니다.
3. 각 결과 이미지의 저장 버튼으로 컴퓨터에 내려받습니다.
4. Pages CMS의 이미지 선택·업로드 화면에서 저장한 결과 파일을 선택합니다.

이 도구가 Pages CMS에 직접 업로드하거나 게시하는 것은 아닙니다. PNG 출력도 선택할 수 있습니다. PNG는 색과 투명도를 손실 없이 인코딩하지만, 이미지 크기를 줄이는 리사이즈 자체는 픽셀을 다시 계산하므로 원본과 완전히 같은 픽셀을 유지하는 것은 아닙니다. 원본 파일은 별도로 보관하세요.

### 게시할 때의 이미지 처리

세로로 긴 웹툰은 각 장의 가로 폭을 맞춘 원본을 바로 올리세요. 이미지 준비 도구에서 긴 변을 제한하면 길이가 긴 장만 더 좁아질 수 있습니다. 본문에서는 원본 너비를 유지하고 화면의 본문 영역이 더 좁을 때만 비율에 맞춰 줄입니다.

빌드 과정에서 사이트에 사용할 WebP 이미지를 만듭니다. 원본 이미지의 가로·세로 비율을 유지하면서 목록과 상세 화면에 적합한 크기로 줄입니다.

그러나 `media/`의 원본과 Git의 이전 버전은 별도로 남습니다. 사이트에서 쓰는 파일을 줄여도 저장소 전체 용량이 자동으로 같은 비율로 줄어드는 것은 아닙니다. 그림 작업용 대용량 원본은 개인 보관하고, 웹 업로드용 파일을 따로 준비하는 편이 좋습니다.

업로드용 이미지의 긴 변을 대략 2,000~3,000px, 파일당 수 MB 이내로 준비하는 것을 출발점으로 삼으세요. 세밀한 선화의 가독성을 확인한 뒤 크기와 압축률을 조정하면 됩니다. 이는 서비스의 강제 제한이 아니라 운영을 위한 권장 범위입니다.

GitHub Pages의 게시된 사이트 크기는 1GB 이하이고, 월간 대역폭의 소프트 한도는 100GB입니다. 이미지가 많아지면 저장소와 게시 결과물의 용량을 함께 확인하세요. [GitHub 공식 한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 8. navhooe.com 연결하기

### 먼저 실제 DNS 관리 위치 확인

도메인 구입처는 **블루웹**이지만, 연결 준비 과정에서 조회한 현재 지정 네임서버는 **`ns.softcan.net`과 `ns2.softcan.net`**입니다. 도메인을 구입한 곳과 실제 DNS 레코드를 관리하는 곳은 다를 수 있습니다. 이 네임서버와 블루웹 계정의 관리 관계는 아직 확인되지 않았으므로, 블루웹의 DNS 화면에 값을 저장하는 것만으로 실제 도메인에 반영된다고 볼 수 없습니다.

먼저 현재 네임서버의 DNS 관리 계정이나 기존 호스팅 업체를 확인합니다. 블루웹과 현재 DNS 관리 화면의 정확한 메뉴명은 아직 확인되지 않았습니다. 네임서버를 이전해야 한다면 기존 A·AAAA·MX·TXT·CNAME 등을 먼저 기록하고, 메일과 다른 서비스의 레코드를 옮길 계획을 정한 뒤 진행합니다. 이 사이트를 위해 별도의 유료 웹호스팅을 구매할 필요는 없습니다.

2026년 12월 6일 조회에서는 루트와 `www`의 A 레코드가 모두 `121.152.44.209`이고, 메일용 MX는 **우선순위 10의 `dmx-1.naver.com`, 우선순위 20의 `dmx-2.naver.com`**으로 확인되었습니다. 실제 메일 사용 여부와 별개로 이 MX 설정은 유지합니다. 변경 직전에는 현재 값을 다시 확인합니다.

### ① GitHub 계정에서 도메인 소유 확인

GitHub의 **프로필 → Settings → Pages → Add a domain**에서 `navhooe.com`을 추가합니다. 저장소 설정과는 다른 계정 설정 화면입니다. GitHub가 생성한 **TXT 레코드의 이름과 값**을 실제 DNS 관리 화면에 그대로 넣고, GitHub에서 **Verify**로 확인합니다. 값은 계정에서 생성된 것을 사용하며 임의로 만들지 않습니다. 확인이 끝난 TXT 레코드는 계속 유지합니다. [GitHub 도메인 소유 확인 안내](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)

### ② 저장소에 도메인 등록

`hyewon308/drawing`의 **Settings → Pages → Custom domain**에 `navhooe.com`을 저장합니다. **아래의 웹사이트 연결용 A·CNAME 레코드를 바꾸기 전에** 이 등록을 먼저 합니다. GitHub Actions 배포에서는 별도 `CNAME` 파일을 만들어 올리는 것으로 이 설정을 대신하지 않습니다. [GitHub 연결 순서](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

### ③ 웹사이트 DNS 레코드 설정

실제 DNS 관리 화면에서 다음 다섯 개를 설정합니다. 루트 도메인의 입력 방식이 `@`, 빈칸, 전체 도메인 중 무엇인지는 해당 화면에서 확인합니다.

| 이름 | 종류 | 값 |
| --- | --- | --- |
| `navhooe.com` — 루트 | A | `185.199.108.153` |
| `navhooe.com` — 루트 | A | `185.199.109.153` |
| `navhooe.com` — 루트 | A | `185.199.110.153` |
| `navhooe.com` — 루트 | A | `185.199.111.153` |
| `www` | CNAME | `hyewon308.github.io` |

`www`의 대상에는 `https://`나 `/drawing/`을 붙이지 않습니다. [GitHub 공식 DNS 값](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

같은 웹 주소에 연결된 기존 A·AAAA·CNAME이 충돌하는지는 현재 값과 용도를 확인한 뒤 정리합니다. 특히 `www`는 기존 A 레코드를 남긴 채 CNAME을 더하지 않고 새 CNAME으로 교체합니다. **위 두 MX 레코드는 유지합니다.** 다른 메일용 SPF·DKIM·DMARC나 소유 확인용 TXT가 있다면 그것도 유지하며, 그 밖의 무관한 레코드를 바꾸지 않습니다. 기존 DNS 전체를 지우거나 네임서버를 먼저 바꾸는 방식으로 진행하지 않습니다.

### ④ HTTPS와 최종 주소 확인

DNS 반영과 인증서 준비를 기다린 뒤 저장소 Pages의 DNS 확인 상태와 **Enforce HTTPS**를 확인합니다. DNS 전파나 HTTPS 옵션 준비에는 최대 24시간이 걸릴 수 있습니다. 설정 후 `navhooe.com`과 `www.navhooe.com`을 모두 확인하며, 두 주소가 올바르게 연결되면 `www`는 선택한 대표 주소인 `navhooe.com`으로 이동합니다. [도메인·전파 안내](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [HTTPS 안내](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)

Custom domain 설정 후 워크플로를 다시 실행하면 저장소의 실제 주소를 자동으로 읽어 사이트를 재생성합니다. 내부 링크와 이미지 경로는 상대 경로를 사용하므로, `/drawing/`에서 개인 도메인으로 옮길 때 게시물의 이미지 주소를 하나씩 수정할 필요가 없습니다.

## 9. 로컬에서 다시 만들기

아래 작업은 개발·수정용입니다. 정상 연결 이후의 일상적인 글쓰기에는 Python 설치가 필요하지 않습니다.

```bash
python3 -m pip install -r requirements.txt
python3 scripts/build.py
```

완료되면 `dist/index.html`을 엽니다. 생성 결과물을 직접 수정하면 다음 빌드에서 덮어써지므로, 게시물은 CMS 또는 `content/`, 디자인은 `templates/`와 `static/`을 수정합니다.

컴퓨터에 따라 Python 명령이 `python` 또는 `py`로 등록되어 있을 수 있습니다. GitHub에서는 포함된 워크플로가 빌드를 담당합니다.
