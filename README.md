# 각할모 · 무언의 몰입방 (gakhalmo)

> 말은 빼고, 각자 할 일만. 링크 하나로 모이는 **무언의 몰입방**.

설치 없는 모바일 웹(PWA)입니다. 방 링크를 받은 사람은 앱을 깔지 않고 브라우저에서 바로 들어와,
**채팅 없이** 각자 할 일과 몰입 상태만 조용히 공유합니다.

- 서비스 이름: **각할모** (= 각자 할 일 모임)
- 슬로건: *결과보다 과정을 남기는 중 — 현재진행력*
- v0.2: **Supabase Realtime(Presence)** 로 같은 방 코드의 사람들이 실시간으로 서로의 상태를 봄 (기록은 여전히 기기 localStorage)
- v0.3: **몰입 사운드**(빗소리·모닥불·카페) · **감성 테마 4종** · **오늘의 공용 로비** · 카톡/스레드 미리보기(OG)·검색 최적화
- v0.3.1: 몰입 사운드를 **실제 녹음(퍼블릭 도메인) 앰비언스 루프**로 교체 — 34초 무이음매 루프 3종
- v0.3.2: 빗소리·모닥불을 **잔비(잎 위 빗방울)·장작 타닥 소리**로 교체 (카페는 그대로) — 귀 피드백 반영
- v0.4.0: **완료 인증 카드 PNG 저장**(1080×1350) · **무언의 응원(👏🔥☕)** · **방 안에서 할 일 바로 수정** · **5분 휴식 모드** · 기록 화면 **7일 주간 그래프 · 전체 누적 시간** · Supabase 자동 일시정지 방지 워크플로우
- v0.4.1: **모닥불 사운드를 새 장작 타는 녹음으로 전면 교체** — v0.3.2 캠프파이어 대신 CC0 *Close Up Burning Fire*(R09-66)에 65Hz 하이패스 · 220Hz 몸통 · 1.9kHz 타닥임 EQ (−22.9 LUFS)
- 라이브: <https://jaehyeon-maker.github.io/Gakhalmo/> · 방 링크는 `?room=XXXXX` 로 공유

---

## v0.1에 들어 있는 것

**1. 입장 / 내 자리 세팅**
- 닉네임, 오늘 할 일 한 줄
- 목표 시간 25분 / 50분 / 자유
- 실물 질감 어글리 큐트 캐릭터 6종 중 아바타 선택
- 방 코드 직접 입력 또는 새로 생성, `?room=XXXXX` 링크로 바로 입장

**2. 무언의 몰입방**
- 방 링크 복사 버튼 (친구에게 링크만 보내면 끝)
- 내 몰입 타이머: 시작 / 일시정지 / 이어서 / +5분 / 완료
- 내 책상 카드: 아바타 · 할 일 · 상태(준비됨 / 몰입 중 / 잠깐 멈춤 / 완료)
- 함께 몰입 중인 메이트 카드 그리드
  - 실제 접속자는 **`실시간` 배지**와 함께 맨 앞에 표시
  - 아무도 없을 때는 `데모` 배지의 예시 메이트 3명 (숨기기/보기 토글)
- 상단 방 상태 바: `🟢 실시간 연결됨 · N명 몰입 중` / 연결 중 / 데모

**3. 완료와 현재진행력 기록**
- 타이머가 끝나면 **오늘의 몰입 인증 카드** 표시 (공유 문구 복사)
- 기기에 누적되는 몰입 기록: 오늘 누적 분, 연속 몰입일, 누적 세션, 날짜별 리스트

**그 외**
- 모바일 세로 화면 우선
- PWA: 홈 화면에 추가, 오프라인에서도 열림 (`manifest.json` + `sw.js`)
- 한국어 UI, 설치·로그인·결제 없음

---

## v0.3에서 더해진 것

**1. 🎧 몰입 사운드 (실제 녹음 앰비언스)**
- 방 화면의 사운드 바: `끄기` / `🌧️ 빗소리` / `🔥 모닥불` / `☕ 카페` + 볼륨 슬라이더
- 퍼블릭 도메인(CC0/PD) 필드 레코딩을 34초 **무이음매 루프**로 잘라 `assets/sounds/*.mp3`(128kbps, 각 ~530KB)에 넣고 그대로 재생
- Web Audio `AudioBufferSourceNode.loop` 로 틈 없이 반복하고, `GainNode` 로 1.2초 페이드 인 · 0.6초 페이드 아웃 · 볼륨 슬라이더를 매끄럽게 연결
- 첫 재생 뒤 나머지 사운드는 조용히 미리 받아 두어 전환이 즉시 (서비스워커가 오프라인 캐시)
- iOS Safari 규칙에 맞춰 `AudioContext`는 **사용자 클릭 안에서** 생성·`resume()` (버튼마다 잠금 해제)
- 00:00 도달 또는 완료 버튼에서 **부드러운 차임벨**(E5·B5 두 번 + 낮은 몸통음, 짧은 리버브) 완료음

**2. 🎨 감성 배경 테마 4종**
- `☀️ 코지 페이퍼` · `🌙 미드나잇`(기본) · `🌲 새벽 숲` · `🔥 모닥불`
- 상단 무드 바에서 원터치 전환, `localStorage`에 저장 (v0.2의 dark/light 값도 자동 이전)
- CSS 변수 + `html[data-theme="..."]` 로 배경·카드·강조색·상태바 색까지 함께 바뀜

**3. 🚪 오늘의 공용 로비**
- 입장 화면에서 `🚪 오늘의 공용 로비`(기본, 고정 코드 `LOBBY`)와 `🔒 친구랑 비밀방`(랜덤/커스텀 코드) 중 선택
- `방에 들어가기` 한 번으로 로비 합류 · `?room=...` 링크로 들어오면 그 방 우선

**4. 🔍 미리보기 & 검색 최적화**
- Open Graph / Twitter 카드(`og:title`, `og:description`, `og:image`, `og:url`), canonical, JSON-LD
- `robots.txt`, `sitemap.xml` 추가 · 서비스워커 캐시 `gakhalmo-v0.3.0`

---

## v0.4에서 더해진 것

**1. 🖼 완료 인증 카드 이미지 저장**
- 인증 시트의 `🖼 이미지 저장` 버튼 → HTML5 Canvas 로 **1080×1350 PNG** 를 그려 `gakhalmo-YYYYMMDD.png` 로 다운로드
- 지금 선택된 테마(코지 페이퍼·미드나잇·새벽 숲·모닥불)의 색감·글로우·미세 입자 질감 위에 실물 질감 아바타(원본 PNG)·몰입 시간(분)·오늘 할 일·날짜·방 이름·`각할모` 워터마크를 올린다

**2. 👏 무언의 응원 (조용한 1-tap 리액션)**
- 메이트 카드의 `👏` `🔥` `☕` 버튼 → 같은 Realtime 채널의 `broadcast`(`event: 'cheer'`)로 상대에게만 전달
- 받은 사람은 "OO님이 조용히 응원을 보냈어요" 토스트와 책상의 `응원 받았어요!` 배지를 잠깐 본다 (대상별 2.5초 쿨다운)
- 데모 메이트는 기기 안에서만 로컬 피드백(토스트 + 카드 위로 이모지가 떠오름)

**3. ✏️ 방 안에서 할 일 바로 수정**
- 내 책상의 할 일 옆 연필 버튼 → 인라인 입력으로 바로 고치고 Enter/blur 로 저장 (Esc 취소, 최대 40자)
- 바꾸면 `localStorage` 와 함께 Presence state 도 즉시 다시 전송해서 같은 방 사람에게 바로 반영

**4. ☕ 5분 휴식 모드**
- 책상과 완료 인증 시트의 `☕ 5분 쉬기` 버튼 → 5분 휴식 타이머 (호박색 링, 기록에는 남기지 않음)
- 휴식 중에는 방 사람에게 `5분 쉼` 으로 보이고, 5분이 끝나면 부드러운 차임과 함께 원래 목표 시간으로 돌아간다

**5. 📊 기록 화면 7일 주간 그래프**
- 최근 7일(오늘 포함) 일별 몰입 시간을 순수 CSS 막대로 보여주고, 7일 합계·하루 평균·**전체 누적 시간**(60분 이상은 "N시간 M분")을 표시

**6. ⏰ Supabase 자동 일시정지 방지 (`.github/workflows/keep-supabase-alive.yml`)**
- GitHub Actions 스케줄 `0 3 */3 * *`(3일마다 UTC 03:00 = KST 12:00) + `workflow_dispatch`
- `https://qdwjxfgpoflrmsijkrdm.supabase.co/rest/v1/` 에 공개 `apikey` 헤더로 `curl` 요청을 보내 Free 플랜의 7일 무활동 일시정지를 막는다
- 이미 일시정지된 프로젝트는 DNS 가 사라져(NXDOMAIN) 이 요청으로 깨어나지 않으므로, 그땐 대시보드에서 **Resume project** 를 한 번 눌러야 한다
- 참고: GitHub Actions 스케줄은 저장소에 60일간 커밋이 없으면 자동 비활성화되므로, 오래 쉬었다면 Actions 탭에서 한 번 확인한다

---

## 바로 열어 보기

빌드 과정이 없습니다. 정적 파일 그대로입니다.

```bash
# 로컬 확인 (PWA·서비스워커는 http로도 localhost에서 동작)
python3 -m http.server 8080
# → http://localhost:8080
```

## 실시간 동기화 (Supabase Presence)

테이블 없이 채널 하나(`gakhalmo:room:CODE`)의 Presence 로만 동작합니다.
방에 들어오면 `track({ id, name, goal, avatar, status, startedAt, targetSec, elapsedSec })`
으로 내 상태를 올리고, 시작·일시정지·+5분·완료마다 다시 올립니다. 남은 시간은
`startedAt` 으로 각자 계산해서 표시합니다. 공개 키는 `supabase-config.js` 의
`url` / `anonKey` 에 들어 있고, 그 키만으로는 다른 데이터에 접근할 수 없습니다.

## 배포 (GitHub Pages)

1. `main` 브랜치에 푸시하면 GitHub Actions(`pages-build-deployment`)가 자동 배포합니다.
2. 주소: <https://jaehyeon-maker.github.io/Gakhalmo/>
3. `gh run list -R jaehyeon-maker/Gakhalmo --limit 1` 로 배포 상태 확인

> GitHub Pages는 정적 파일을 10분간 캐시합니다. `index.html`은 바로 갱신되지만
> `app.js` · `styles.css`는 그전 버전이 남을 수 있어서, `index.html`과 `sw.js`의
> `?v=` 값을 배포할 때마다 함께 올립니다. (`sw.js`의 `CACHE` 이름도 같이)
>
> 사운드 파일도 같은 이유로 `?v=0.4.1&b=4` 처럼 **b 값을 따로** 붙입니다. 서비스워커가
> 같은 주소를 캐시 우선으로 돌려주기 때문에, `assets/sounds/`를 다시 만들면 `app.js` ·
> `sw.js` 양쪽의 b 값을 함께 올려야 기기에 새 음원이 내려갑니다.

> 정적 파일이라 별도 빌드 설정이 필요 없습니다. (Vercel에 올려도 그대로 동작합니다)

---

## 파일 구조

```
gakhalmo/
├── index.html              # 3개 화면(세팅 · 몰입방 · 기록) + 인증 카드 시트
├── styles.css              # 디자인 토큰, 다크/라이트, 모바일 레이아웃
├── app.js                  # 타이머, 방 코드, localStorage 기록, Presence 실시간 방
├── supabase-config.js      # Supabase URL·공개 키, 클라이언트 팩토리
├── manifest.json           # PWA 매니페스트
├── sw.js                   # 오프라인 캐시
├── robots.txt              # 검색엔진 수집 허용
├── sitemap.xml             # 사이트맵
├── .github/workflows/keep-supabase-alive.yml  # 3일마다 Supabase 깨우기
├── supabase/schema.sql     # 참고용 (지금 Presence 만 쓰므로 테이블은 필요 없음)
└── assets/
    ├── avatars/            # real-*.png 원본(1254px)
    │   └── sm/             # real-*.webp 420px (앱이 실제로 불러오는 경량본)
    ├── sounds/             # 몰입 사운드 34초 루프 3종 (rain·fire·cafe, mp3 128k)
    └── icons/              # PWA 아이콘 192/512/maskable/apple-touch/favicon
```

## v0.4.1에서 바뀐 사운드

| 파일 | v0.3.2 | v0.4.1 |
| --- | --- | --- |
| `fire.mp3` | *Campfire at dusk* 캠프파이어 (400–1200Hz 중심 + 8kHz 위 히스) | **완전히 다른 원본** *Close Up Burning Fire* (USC Cinema / Sunset Editorial, CC0). 65Hz 아래 웅웅거림을 덜고 220Hz 장작 몸통과 1.9kHz 타닥임을 살짝 올려 따뜻하고 또렷하게. 8kHz 위 히스 거의 없음 |
| `rain.mp3` · `cafe.mp3` | 그대로 | 그대로 (변경 없음) |

새 `fire.mp3` 밴드 분포: 120–400Hz 41% · 1.2–4kHz 37% · 8kHz 이상 0.1%. 라우드니스는 빗소리·카페와 나란히 −22.9 LUFS(피크 −8.0 dBFS)로 맞췄습니다.

## v0.3.2에서 바뀐 사운드

| 파일 | v0.3.1 | v0.3.2 |
| --- | --- | --- |
| `rain.mp3` | 폭우 + 홈통 물소리 → 고음이 지글거려 "고기 굽는 소리"처럼 들림 | 잎 위에 떨어지는 잔비. 3.2kHz 부스트 제거·3kHz 완만한 딥·5.5kHz 위 롤오프로 치찰음만 덜어냄 |
| `fire.mp3` | 불꽃/바람 웅웅거림 위주 | 장작이 타닥거리는 캠프파이어. 타닥 과도음은 1.8kHz 를 살짝 올려 또렷하게, 250Hz 탁함과 9kHz 위 히스만 정리 |
| `cafe.mp3` | 그대로 | 그대로 (변경 없음) |

라우드니스는 **정적 게인**으로 맞추고 넘치는 피크만 짧은 리미터로 잡습니다. 컴프레서로 짓누르지 않아
타닥거림·빗방울의 다이내믹이 남아 있습니다. (v0.4.1 기준: 빗소리 −21.9 · 모닥불 −22.9 · 카페 −22.8 LUFS, 피크 −0.6/−8.0/−3.2 dBFS)

다시 만들 때: `assets/sounds/` 루프는 `tools/build_sounds.py` 로 재생성합니다.
```bash
cd tools && python3 build_sounds.py rain fire   # cafe 는 --all 로만 다시 만든다
```
사운드를 갈아 끼운 뒤에는 `app.js` · `sw.js` 의 `?v=…&b=` 값을 함께 올려야 기기 캐시가 갱신됩니다.

## 사운드 출처 (퍼블릭 도메인)

세 루프 모두 **CC0 / 퍼블릭 도메인** 녹음만 사용했습니다. 저작권 표시 의무는 없지만 출처를 남깁니다.

| 파일 | 원본 | 기록자 | 라이선스 |
| --- | --- | --- | --- |
| `rain.mp3` | *Rain in the valley full of fallen leaves* — Sirutėnai, Lithuania (radio aporee : maps) | alas23/sala | PD mark 1.0 |
| `fire.mp3` (v0.4.1~) | *Close Up Burning Fire* (R09-66) — USC Cinema / Sunset Editorial Collection, *Red Library: Fire* (Internet Archive) | USC Cinema / Sunset Editorial (archive.org 업로더 Jason Scott) | CC0 1.0 |
| `cafe.mp3` | *Inside the coffee shop* — Altstadt, Munich (radio aporee : maps) | radio aporee 기여자 | PD mark 1.0 |

- 원본 링크: <https://archive.org/details/aporee_66409_76780> · <https://archive.org/details/Red_Library_Fire> · <https://archive.org/details/aporee_23295_27057>
- v0.4.1 이전 fire 원본(*Campfire at dusk*): <https://archive.org/details/aporee_51228_58465>
- v0.3.1 에서 쓰던 원본(폭우·숲속 벽난로): <https://archive.org/details/aporee_71056_82869> · <https://archive.org/details/aporee_54707_62564>
- 가공: 곡 구간 34초 발췌 → 하이패스/이퀄라이저 → 정적 게인(피크 리미터) → 4초 이퀄파워 크로스페이드 루프 → 48kHz 스테레오 mp3 128kbps
- 완료 차임은 파일 없이 Web Audio 로 합성합니다.

## 다음 단계 (v0.5)

- 방에 들어온 사람 수·함께한 시간을 방 단위로 집계
- 주간 현재진행력 리포트
- 모바일 공유 시트로 인증 카드 이미지 바로 보내기 (Web Share API files)

## 캐릭터

`assets/avatars/`의 6종(뚱냥 · 몽키 · 꽥꽥 · 깡총 · 시바 · 민트)은
봉제 인형 질감으로 제작한 자체 캐릭터입니다. 앱·홍보물에 함께 사용합니다.

---

## 라이선스

개인 프로젝트 · 코드와 캐릭터의 권리는 제작자에게 있습니다.
