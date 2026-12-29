<div id="top">

<div align="center">

# ⚾ BEGA (Baseball Guide) Frontend

*KBO 야구 팬을 위한 올인원 가이드 웹 애플리케이션*

<br>

[React](https://react.dev/) [TypeScript](https://www.typescriptlang.org/) [Vite](https://vitejs.dev/) [Tailwind CSS](https://tailwindcss.com/) [Cloudflare Workers](https://workers.cloudflare.com/)

<br>

[TanStack Query](https://tanstack.com/query) [Zustand](https://zustand-demo.pmnd.rs/) [React Router](https://reactrouter.com/)

</div>

## 📋 목차

* [프로젝트 소개](#-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%EC%86%8C%EA%B0%9C)
* [주요 기능](#-%EC%A3%BC%EC%9A%94-%EA%B8%B0%EB%8A%A5)
* [기술 스택](#-%EA%B8%B0%EC%88%A0-%EC%8A%A4%ED%83%9D)
* [아키텍처](#-%EC%95%84%ED%82%A4%ED%85%8D%EC%B2%98)
* [프로젝트 구조](#-%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8-%EA%B5%AC%EC%A1%B0)
* [시작하기](#-%EC%8B%9C%EC%9E%91%ED%95%98%EA%B8%B0)
* [테스트 및 QA](#-%ED%85%8C%EC%8A%A4%ED%8A%B8-%EB%B0%8F-qa)
* [배포](#-%EB%B0%B0%ED%8F%AC)
* [관련 저장소](#-%EA%B4%80%EB%A0%A8-%EC%A0%80%EC%9E%A5%EC%86%8C)

## 🎯 프로젝트 소개

**BEGA (Baseball Guide)** 는 KBO 야구 팬을 위한 종합 가이드 SPA입니다. 경기 승부예측, 구장별 좌석맵 및 가이드, 직관 다이어리, 동행 매칭(같이가요 / Mate), 응원 커뮤니티, 실시간 채팅·DM, AI 챗봇 및 AI 코치 분석을 하나의 웹 앱에서 제공합니다.

## 🚀 주요 기능

* **직관 다이어리 (`Diary`)**: 관람 기록, 사진 업로드, 감정 태그, 티켓 OCR 연동 및 개인 직관 승률·통계 대시보드
* **같이가요 (`Mate`)**: 경기별 동행 모집·신청·체크인, 결제 연동(Toss Payments SDK), STOMP 기반 실시간 파티 채팅 및 1:1 DM
* **구장 가이드 (`Stadium`)**: KBO 10개 구단 9개 홈구장 인터랙티브 좌석맵, 시야 정보, 먹거리·교통·편의시설 안내
* **승부예측 & 리더보드 (`Prediction` / `Leaderboard`)**: 경기별 승부예측, 실시간 경기 현황, 시즌 순위 예측 공유 및 랭킹
* **응원 커뮤니티 (`Cheer`)**: 게시글·댓글·북마크·실시간 응원 배틀 및 비시즌(Offseason) 이적 현황
* **AI 챗봇 & AI 코치 (`Chatbot` / `Coach`)**: 계약 기반 SSE v2(`X-AI-Event-Version: 2`) 실시간 스트리밍, 음성 질문(STT), 경기·팀 AI 분석

## 🛠️ 기술 스택

### 프론트엔드

| 분류 | 기술 |
| :--- | :--- |
| **UI / 언어** | React `^18.3.1`, TypeScript `^5.9.3` (`strict: true`) |
| **빌드 / 번들러** | Vite `^7.3.6`, `@cloudflare/vite-plugin` |
| **라우팅** | React Router `^7.9.6` |
| **상태 관리** | Zustand `^5.0.10` (클라이언트), TanStack Query `^5.90.7` (서버 상태) |
| **HTTP / 스트리밍** | 네이티브 `fetch` 래퍼 (`src/api/httpClientCore.ts`, `privateClient.ts`, `publicClient.ts`), 커스텀 SSE 파서 (`src/api/sse.ts`) |
| **실시간 통신** | `@stomp/stompjs` `^7.2.1`, `sockjs-client` |
| **스타일링 / UI** | Tailwind CSS `^3.4.19`, `@phosphor-icons/react`, `@tanstack/react-virtual` |
| **계약 / 결제** | `openapi-typescript` `^7.13.0`, `@tosspayments/tosspayments-sdk` `^2.5.0` |
| **테스트** | Node Native Test Runner (`node --import tsx --test`), Cypress `^16.5.1`, Playwright 모바일·리플로우 QA |

### 호스팅 및 배포 인프라

| 분류 | 구성 |
| :--- | :--- |
| **프로덕션 호스팅** | Cloudflare Workers + Static Assets (`worker/index.ts`, `wrangler.jsonc`) |
| **로컬/대체 컨테이너** | Multi-stage Docker (`node:22.23.4-slim` → `nginx:1.25-alpine`, `Dockerfile`, `nginx.conf`) |
| **CI/CD** | GitHub Actions (`.github/workflows/cloudflare-deploy.yml` 외 QA·계약 검증 워크플로우) |

## 🏗️ 아키텍처

프론트엔드는 Cloudflare Workers에서 정적 에셋으로 서빙되며, 모든 REST·AI 스트리밍·WebSocket 트래픽은 `bega_backend` BFF(`VITE_API_BASE_URL`, 쿠키 인증 `credentials: 'include'`)를 통해 처리됩니다.

```text
Browser (React SPA via Cloudflare Workers)
  │
  ├── HTTPS /api/**          ──▶ bega_backend (Spring Boot 4.1 BFF)
  ├── HTTPS /api/ai/** (SSE) ──▶ bega_backend ──▶ bega_AI (FastAPI, X-Internal-Api-Key)
  └── WSS   /ws (STOMP)      ──▶ bega_backend (Outbox + Redis Pub/Sub)
```

* **토큰 보안 브리지 (`worker/index.ts`)**: 비밀번호 재설정(`/password/reset/confirm`) 및 계정 복구(`/account/deletion/recovery`) 링크의 `?token=` 쿼리를 `Referrer-Policy: no-referrer`와 nonce-CSP 스크립트로 `#token=` 프래그먼트로 전환해 리퍼러 유출을 차단합니다.
* **계약 동기화 (`contracts/`)**: `bega_backend`의 OpenAPI 스펙과 `bega_AI`의 `ai-stream-v2.openapi.json`(v2.1.0)을 동기화해 `src/api/generated/` 타입을 생성합니다.

## 📁 프로젝트 구조

```text
.
├── contracts/               # AI SSE v2 OpenAPI 계약 및 비주얼 QA 스냅샷
├── cypress/                 # Cypress E2E 테스트 스펙 및 픽스처
├── scripts/                 # 빌드/번들/SEO/모바일 QA 및 감사 스크립트
├── worker/                  # Cloudflare Worker 진입점 (canonical redirect, 404, 토큰 브리지)
├── src/
│   ├── api/                 # fetch 클라이언트, 도메인 API 모듈, SSE 파서, generated OpenAPI 타입
│   ├── assets/              # 정적 에셋
│   ├── components/          # 도메인·구장·UI 컴포넌트 (점진적 도메인 폴더 정리 대상)
│   ├── constants/           # 앱 상수
│   ├── data/                # 정적/구장 데이터
│   ├── hooks/               # 커스텀 훅 (WebSocket, DM, 알림 등)
│   ├── pages/               # 페이지 엔트리 컴포넌트
│   ├── seo/                 # 메타데이터 및 SEO 유틸
│   ├── shims/               # 선택 의존성 호환 심
│   ├── store/               # Zustand 스토어 (auth, cheer, diary, prediction 등)
│   ├── types/               # 공통 TypeScript 타입 정의
│   └── utils/               # STOMP 클라이언트, 포맷터, 공통 유틸
├── nginx.conf               # Docker 컨테이너 실행 시 Nginx 리버스 프록시 설정
├── vite.config.ts           # Vite 빌드, 개발 프록시(/api, /ws), manualChunks 설정
└── wrangler.jsonc           # Cloudflare Workers 배포 설정
```

## 🚀 시작하기

### 사전 요구사항

* **Node.js** `>=22 <23` (`.nvmrc` 참조)
* **npm** `>=10 <11`
* **Docker** (선택, 컨테이너 기반 로컬 검증 시)

### 설치 및 실행

```bash
# 1. 저장소 클론
git clone https://github.com/rkdansdlf/bega_frontend.git
cd bega_frontend

# 2. 의존성 설치
npm ci

# 3. 환경 변수 설정
cp .env.example .env
# .env 파일에 VITE_API_BASE_URL, VITE_PROXY_TARGET, VITE_KAKAO_MAP_KEY 등을 입력

# 4. 개발 서버 실행 (기본 포트 5176, strictPort: true)
npm run dev
```

로컬 개발 시 `vite.config.ts`가 `/api`와 `/ws` 요청을 `VITE_PROXY_TARGET`(기본값 `http://localhost:8080`)으로 프록시합니다.

### Docker로 실행 (로컬/대체 호스팅 확인용)

```bash
# 프로덕션 빌드 환경 검사는 절대 HTTPS URL의 VITE_SITE_URL, VITE_API_BASE_URL을 요구합니다.
docker build \
  --build-arg VITE_SITE_URL=https://www.example.com \
  --build-arg VITE_API_BASE_URL=https://api.example.com \
  -t bega-frontend .

# nginx.conf가 /api, /api/ai, /ws를 backend:8080으로 프록시합니다.
docker run --rm -p 3000:3000 --add-host backend:host-gateway bega-frontend
```

## 🧪 테스트 및 QA

```bash
# 타입 검사
npx tsc --noEmit

# 단위/컴포넌트 테스트 (Node Native Test Runner)
npm run test:unit

# 문서 드리프트 및 평면 컴포넌트 유입 감사
npm run docs:audit
npm run components:audit:check

# 프로덕션 빌드 및 번들/로그/SEO 사전 검증
npm run build

# OpenAPI / AI Stream v2 계약 타입 재생성
npm run api:types
npm run api:ai-stream:types
```

모바일 회귀·포스트디플로이 스모크는 GitHub Actions 워크플로우를 통해 수동 실행할 수 있습니다.

* 인증·DM·실서버 스모크: [.github/workflows/frontend-postdeploy-smoke.yml](.github/workflows/frontend-postdeploy-smoke.yml)
* 모바일 리플로우·Prediction·Mate QA: [.github/workflows/frontend-mobile-qa.yml](.github/workflows/frontend-mobile-qa.yml)

## 🚢 배포

GitHub Actions의 [.github/workflows/cloudflare-deploy.yml](.github/workflows/cloudflare-deploy.yml)은 기본적으로 dry-run으로 동작하며, `CLOUDFLARE_DEPLOY_ENABLED=true`와 `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` 시크릿 및 `VITE_*` 변수가 설정된 경우 `main` 푸시 시 Cloudflare Workers로 배포됩니다.

* Worker 엔트리: [worker/index.ts](worker/index.ts)
* Wrangler 설정: [wrangler.jsonc](wrangler.jsonc)

수동 검증 순서:

1. `npm run seo:env:check:strict`
2. `npm run seo:gate`
3. 배포 후 스모크: `npm run seo:smoke:prod -- --base-url https://www.begabaseball.xyz --expected-site-url https://www.begabaseball.xyz`

## 🔗 관련 저장소

| 저장소 | 설명 | 핵심 기술 스택 |
| :--- | :--- | :--- |
| [bega_backend](https://github.com/rkdansdlf/bega_backend) | 코어 REST/STOMP API 및 AI BFF 프록시 | Java 21, Spring Boot 4.1, JPA/QueryDSL, PostgreSQL/Oracle, Redis |
| [bega_AI](https://github.com/rkdansdlf/bega_AI) | KBO RAG 챗봇, AI 코치, STT, Vision 서버 | Python 3.14, FastAPI, pgvector/Oracle, OpenRouter/OpenAI/Gemini |

## 📄 라이선스

Copyright © BEGA (BASEBALL GUIDE). All rights reserved.

이 저장소는 비공개(`UNLICENSED`) 프로젝트입니다. 저작권자의 사전 서면 허가 없이 복제, 수정, 배포하거나 상업적으로 이용할 수 없습니다.

<div align="right">

<a href="#top">⬆️ 맨 위로</a>

</div>
