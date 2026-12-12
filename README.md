# Pcikel

직접 만든 작은 웹앱(미니앱) 일곱 개를 모아 둔 저장소입니다.
아래 표에서 **바로 열기**를 누르면 브라우저에서 바로 실행됩니다. ([런처 대문 열기](https://ggg220940-spec.github.io/Pcikel/))

| 아이콘 | 미니앱 | 바로 열기 | 한 줄 설명 |
|:--:|:--|:--|:--|
| ⚔️ | **복습 퀴즈실 멀티** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/quiz-multi/) | 닉네임 적고 방 코드·초대 링크로 친구들과 실시간 점수·랭킹을 겨루는 한국사2·통합사회 퀴즈 대결방. |
| 🕯️ | **밤 11시의 수칙** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/rule-horror-craft/) | 마인크래프트 HUD로 즐기는 규칙괴담 추리·생존 게임. 심야 열차 「4호칸」과 「3야자실」 두 시나리오, 수칙 수첩, 핫바 소지품, 엔딩 14개 도감, 도전 과제, 직접 만든 칩튠까지. |
| 🏆 | **암기과목정리** (복습 퀴즈실) | [바로 열기](https://ggg220940-spec.github.io/Pcikel/quiz-app/) | 한국사2·통합사회 문제은행으로 오늘의 한 세트를 푸는 복습 퀴즈. 채점·오답 노트·개념 노트·핵심 연표·단원별 숙련도까지 한 화면에서. |
| ⛏️ | **리소스팩 스튜디오** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/mc-pack-studio/) | 마인크래프트 자바 에디션 리소스팩 편집기. 텍스처·사운드·UI를 바꾸고, 원본 `jar`를 불러와 팩으로 다시 묶어 내려받기. 사운드 미리듣기 포함. |
| 🎮 | **브롤 메타랩** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/brawl-app/) | 브롤스타즈 브롤러·모드별 메타 정리. 주캐를 고르면 모드별 픽·상성·추천 조합을 보여 줌. |
| 🌻 | **PvZ2 도감** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/pvz2-guide/) | PvZ2 식물 도감(역할·티어·가격·쿨·운용 팁)과 아레나 추천 덱, 내 덱 메이커. |
| 🎴 | **포토카드 가챠** | [바로 열기](https://ggg220940-spec.github.io/Pcikel/gacha-app/) | 나만의 포토카드를 뽑는 가챠. 등급 연출(카드 뒤집기)과 도감, 내 카드 넣기 지원. |

![밤 11시의 수칙 미리보기](rule-horror-craft/preview.png)

## 바로 열기

**① 그냥 내려받아 열기** — 폴더째 내려받은 뒤 원하는 앱의 `index.html`을 더블클릭하면 바로 뜹니다. (인터넷 없이도 동작)

**② GitHub Pages로 링크로 열기** — 이 저장소는 폴더마다 `index.html`이 있어서, 저장소 설정에서 Pages를 켜면 앱마다 주소가 생깁니다.

> Settings → Pages → **Source: Deploy from a branch** → Branch `main` / 폴더 `/ (root)` → Save

켜고 나면 아래 주소로 열 수 있습니다.

| 미니앱 | 주소 |
|:--|:--|
| ⚔️ 복습 퀴즈실 멀티 | [https://ggg220940-spec.github.io/Pcikel/quiz-multi/](https://ggg220940-spec.github.io/Pcikel/quiz-multi/) |
| 🕯️ 밤 11시의 수칙 | `https://ggg220940-spec.github.io/Pcikel/rule-horror-craft/` |
| 🏆 암기과목정리 | `https://ggg220940-spec.github.io/Pcikel/quiz-app/` |
| ⛏️ 리소스팩 스튜디오 | `https://ggg220940-spec.github.io/Pcikel/mc-pack-studio/` |
| 🎮 브롤 메타랩 | `https://ggg220940-spec.github.io/Pcikel/brawl-app/` |
| 🌻 PvZ2 도감 | `https://ggg220940-spec.github.io/Pcikel/pvz2-guide/` |
| 🎴 포토카드 가챠 | `https://ggg220940-spec.github.io/Pcikel/gacha-app/` |

## 폴더 구조

```
.
├── rule-horror-craft/   # 🕯️ 밤 11시의 수칙
│   ├── index.html       #   배포용 완성본 (이 파일 하나로 실행, 폰트 내장)
│   ├── preview.png      #   미리보기
│   ├── src/             #   빌드 원본: styles.css + art.js + story.js + engine.js + template.html
│   ├── tools/art.py     #   40×20 도트 장면 생성기 → src/art.js
│   └── build.py         #   src/* → index.html (폰트 서브셋 + base64 내장)
├── quiz-app/            # 🏆 복습 퀴즈실
│   ├── index.html       #   배포용 완성본 (이 파일 하나로 실행)
│   ├── parts/           #   빌드 원본: head.html + data.js + app.js + timeline.js + socguide.js
│   ├── curated/q/       #   주제별 문제은행 JSON
│   └── build.py, curate.py
├── mc-pack-studio/      # ⛏️ 리소스팩 스튜디오
│   ├── index.html
│   └── snd-preview/     #   사운드 미리듣기용 mp3
├── brawl-app/           # 🎮 브롤 메타랩
│   ├── index.html
│   └── img/portraits.webp
├── pvz2-guide/          # 🌻 PvZ2 도감
│   ├── index.html · decks.js · plants.js · plants-sprite.webp
└── gacha-app/           # 🎴 포토카드 가챠
    └── index.html
```

### 밤 11시의 수칙 다시 빌드하기

```bash
cd rule-horror-craft
python3 tools/art.py     # 도트 장면 다시 그리기 (src/art.js 갱신)
python3 build.py         # src/* + 폰트 서브셋 → index.html
```

- 대사·수칙·엔딩은 `src/story.js`, 화면·규칙 판정·사운드는 `src/engine.js`, 디자인은 `src/styles.css`에 있습니다.
- 폰트는 [Galmuri11](https://github.com/quiple/galmuri) (SIL Open Font License 1.1)이며, `src/fonts/Galmuri11.woff2`에서 **페이지에 실제로 쓰인 글자만 잘라** `index.html` 안에 base64로 들어갑니다.

### quiz-app 다시 빌드하기

`quiz-app/index.html`은 `parts/`를 합쳐 만든 결과물입니다. 문제를 고칠 때는 `parts/data.js`(또는 `curated/q/*.json`)를 수정하고 다시 빌드하세요.

```bash
cd quiz-app
python3 curate.py    # curated/q/*.json → parts/data.js  (필요할 때만)
python3 build.py     # parts/* → index.html
```

## 참고

- 모든 앱은 브라우저 저장소(localStorage)에 진행 상황을 저장합니다. 기기·브라우저를 바꾸면 기록은 따라가지 않습니다.
- 「밤 11시의 수칙」은 엔딩 도감·도전 과제·레벨만 저장하고, 진행 중인 게임은 새로고침하면 처음부터 시작합니다.
- 개인정보·인증 정보는 들어 있지 않습니다.
