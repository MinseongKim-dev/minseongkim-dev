# Node — 개인 플래너·챗봇 (v2 진행 중)

내 프로젝트, 학업, 자격증, 커리어를 한곳에서 보고 주간 계획을 세우도록 돕는 개인용 앱입니다.
로그인하지 않으면 공개 포트폴리오 페이지가, 로그인하면 개인 대시보드가 보입니다.

> v1은 7개 생활 도메인(일정·할 일·재정·건강·학습·커리어·관계)을 직접 입력하는 앱이었습니다.
> v2는 범위를 좁혀 GitHub·Vercel·Notion 데이터를 자동으로 모으는 방향으로 다시 설계 중입니다.
> 재정·건강·관계 화면은 `src/shared/features.ts`에서 숨겨 두었고, 코드는 그대로 있습니다.

---

## 실제로 돌아가는 구조 (2026-12 기준)

| 레이어 | 기술 |
|--------|------|
| 프론트엔드 | React 19 + TypeScript + Vite, Zustand, CSS Modules, Recharts + D3.js |
| 호스팅 | Vercel (GitHub 연동 자동 배포, 도메인 minseongkim.me) |
| 인증 | Supabase Auth |
| 데이터베이스 | Supabase Postgres (`records`, `messages` 테이블, RLS로 사용자별 격리) |
| API | Supabase Edge Functions (Deno): `crud`, `ai-chat`, `career-coach`, `proactive` |
| AI | Groq API (`llama-3.3-70b-versatile`) |
| 스케줄 | GitHub Actions cron, 매일 07:00 KST에 `proactive`(아침 브리핑) 호출 |
| CI | GitHub Actions: PR마다 타입 체크, 린트, 빌드 |

```
브라우저 (React SPA, Vercel)
   │  Supabase Auth 토큰
   ▼
Supabase Edge Functions ── Groq API
   │
   ▼
Supabase Postgres (RLS)
   ▲
GitHub Actions cron (07:00 KST) → proactive
```

`infrastructure/`의 AWS SAM 템플릿(Lambda, DynamoDB, Cognito, Bedrock)은 v1 초기 설계입니다.
지금 배포된 앱은 이 템플릿을 쓰지 않습니다. v2 4단계에서 수집기를 AWS로 옮길 때 다시 다룹니다.
결정 이유는 [docs/adr](docs/adr)에 있습니다.

---

## 프로젝트 구조

```
src/
├── App.tsx                 # 로그인 후 앱 셸 (사이드바, 화면 전환)
├── components/Auth/        # 로그인·회원가입, AuthGuard (비로그인 시 포트폴리오)
├── pages/portfolio/        # 공개 포트폴리오 페이지
├── modules/                # 화면별 뷰 (dashboard, schedule, tasks, learning, career, ...)
├── shared/
│   ├── api/client.ts       # Edge Function 호출 (Supabase 토큰 첨부)
│   ├── features.ts         # 숨긴 화면 목록
│   ├── stores/             # Zustand 스토어
│   └── layout/, ui/, components/
supabase/
├── functions/              # Edge Functions 4개
└── migrations/             # DB 스키마
docs/adr/                   # 설계 결정 기록
infrastructure/             # (v1) AWS SAM 템플릿, 현재 미사용
```

---

## 로컬 실행

사전 요구사항: Node.js 20+, Supabase CLI(함수를 로컬에서 돌릴 때)

```bash
npm install
cp .env.example .env.local   # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 입력
npm run dev
```

검사:

```bash
npm run typecheck
npm run lint
npm run build
```

Edge Function 배포(보통은 `main` 푸시 시 GitHub Actions가 실행):

```bash
supabase functions deploy crud --project-ref <PROJECT_REF>
```

---

## GitHub Actions

| 워크플로 | 언제 | 하는 일 |
|----------|------|---------|
| `ci.yml` | `main` 대상 PR | 타입 체크, 린트, 빌드 |
| `deploy.yml` | `main` 푸시 | Edge Functions 배포, 함수 시크릿 설정 |
| `cron.yml` | 매일 22:00 UTC (07:00 KST) | 아침 브리핑 함수 호출 |

필요한 Secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_URL`, `GROQ_API_KEY`, `CRON_SECRET`,
그리고 CI 빌드용 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

---

## v2 로드맵

| 단계 | 내용 |
|------|------|
| 0. 정리 | README를 실제 구조에 맞춤, 안 쓰는 화면 숨김, ADR 작성 (이 PR) |
| 1. 수집 | GitHub·Vercel·Notion 수집기, 용도별 테이블 마이그레이션 |
| 2. 대시보드·플래너 | 프로젝트 카드, 마감 타임라인, 목표 진척, 주간 플랜 초안 |
| 3. 챗봇 | DB 조회 도구(tool calling), 확인 후 쓰기 |
| 4. AWS·공개 포트폴리오 | 수집기 Lambda + EventBridge 이전, IaC, CloudWatch 알람 |
