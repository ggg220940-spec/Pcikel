# 복습 퀴즈실 멀티

친구와 **방 코드**로 만나 같은 문제를 풀고 점수를 겨루는 복습 퀴즈 대결 웹앱입니다.
빌드 도구 없이 `index.html` 하나(와 문제은행 `bank.js`)로 돌아가고, 실시간 공유는 **Supabase**로 합니다.
Supabase를 연결하지 않아도 **혼자 연습 모드**는 바로 쓸 수 있습니다.

- 문제은행: 한국사2 313 + 통합사회 179 = **492문항** (객관식 · 빈칸 · O/X)
- 과목: 혼합 / 한국사2 / 통합사회, 문항 수: 5 · 10 · 15
- 방 정원: 8명, 게임은 각자 자기 속도로 풀고 점수·진행도가 2초마다 갱신됩니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 전체 (화면 + 게임 로직 + Supabase 연동) |
| `bank.js` | 문제은행 `window.BANK` (index.html이 먼저 불러옵니다) |
| `questions.json` | 같은 문제은행의 JSON 원본 (스크립트·다른 앱에서 재사용) |
| `supabase_setup.sql` | Supabase SQL Editor에 한 번 붙여넣는 초기 설정 |
| `build_bank.py` | `questions.json`·`bank.js`를 다시 만드는 개발용 스크립트 |
| `test/` | Playwright 검증 스크립트 (배포에는 필요 없음) |

## 1. Supabase 연결 (실시간 대결 켜기)

1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다(무료 플랜으로 충분).
2. 왼쪽 **SQL Editor**에 `supabase_setup.sql` 내용을 전부 붙여넣고 **RUN**.
   → `quiz_rooms` · `quiz_players` · `quiz_leaderboard` 표와 RLS 정책이 만들어집니다.
3. **Project Settings → API**에서 두 값을 복사합니다.
   - `Project URL` (예: `https://abcdefgh.supabase.co`)
   - `anon public` 키 (`eyJ...`)
4. `index.html` 맨 아래쪽, `<!-- ▼▼▼ Supabase 설정 ... -->` 아래 두 줄을 채웁니다.

```html
<script>
  window.QUIZ_SUPABASE_URL = 'https://abcdefgh.supabase.co';
  window.QUIZ_SUPABASE_ANON_KEY = 'eyJhbGciOi...';
</script>
```

저장하고 다시 열면 상단의 "DB 미연결" 안내가 사라지고 방 만들기·코드 참가·전체 랭킹이 켜집니다.

> `anon` 키는 공개되어도 되는 키입니다. 다만 아래 RLS 정책이 누구나 읽고 쓸 수 있게 열려 있으므로,
> **시험 대비용 장난감 수준의 보안**으로 보고 링크를 아무 데나 뿌리지는 마세요.

## 2. GitHub Pages로 공유

1. `quiz-multi` 폴더를 저장소에 올립니다. (예: `Pcikel/quiz-multi/`)
2. 저장소 **Settings → Pages**에서 브랜치 `main`, 폴더 `/ (root)`를 고르고 저장합니다.
3. 잠시 뒤 `https://<아이디>.github.io/Pcikel/quiz-multi/` 로 열립니다.
4. 이 주소를 친구에게 보내면 됩니다. 방을 만든 뒤 **초대 링크** 버튼을 누르면
   `...quiz-multi/?room=1234` 형태의 링크가 복사되어, 친구는 코드를 입력하지 않아도 바로 참가 화면으로 들어옵니다.

## 3. 게임 규칙

- 방장이 **게임 시작**을 누르면 모두 같은 문제 세트를 각자 속도로 풉니다.
- 정답 10점, 연속 정답이면 콤보 보너스 `+2 × (연속-1)` (최대 +10) → 한 문제 최고 20점.
- 모두 끝나면 순위가 확정되고 1위에게 승수 1이 쌓입니다. 누적 랭킹은 승수 → 최고 점수 → 정답률 순.
- 끝난 뒤에는 틀린 문제의 내 답·정답·해설을 펼쳐 볼 수 있습니다.
- 새로고침해도 하던 방·풀던 문제로 돌아옵니다(같은 브라우저 기준).

## 4. 혼자 연습 모드

Supabase를 연결하지 않아도 홈의 **혼자 연습**은 그대로 동작합니다.
기록은 그 브라우저(localStorage)에만 쌓이고 전체 랭킹에는 들어가지 않습니다.

## 5. 문제은행을 고칠 때

`build_bank.py`는 상위 폴더의 원본 문제 데이터를 읽어 `questions.json`과 `bank.js`를 동시에 만듭니다.
두 파일이 항상 같은 문제를 쓰도록 **한쪽만 손으로 고치지 마세요.**

```bash
python3 build_bank.py     # questions.json + bank.js 재생성
```

## 6. 검증

```bash
python3 test/ui_test.py
```

- 390px · 1280px, 라이트 · 다크에서 가로 넘침 0, 콘솔 에러 0
- 로컬 연습 흐름, Supabase(모의 PostgREST)로 방 만들기 → 참가 → 시작 → 답안 → 결과 → 랭킹
- 닉네임에 HTML을 넣어도 글자로만 보이는지(XSS) 확인
