<div align="center">

<img src="public/icon.svg" width="96" alt="발자취 로고" />

# 발자취

**내 이동 경로 기록**

앱으로 기록한 이동 경로와 장소 마커를 지도에서 다시 보는 웹 뷰어

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Kakao Map](https://img.shields.io/badge/Kakao_Map-FFCD00?logo=kakao&logoColor=black)

</div>

---

## 소개

발자취는 앱에서 기록해 Supabase에 올린 이동 기록(트립)을 불러와, 카카오 지도 위에 경로와 장소 마커로 보여 주는 웹 앱입니다.
로그인 계정은 앱에서 만든 계정을 그대로 사용합니다.

## 주요 기능

| 화면 | 기능 |
| --- | --- |
| 🔐 **로그인** | Google 로그인(OAuth), 이메일·비밀번호 로그인 |
| 🗂️ **기록 목록** | 최신순 트립 목록, 시작 시각과 소요 시간 표시(종료 전이면 "기록 중"), 새로고침, 로그아웃 |
| 🗺️ **지도** | 선택한 트립의 이동 경로를 선으로 표시, 장소 마커 표시, 경로·마커 범위에 맞춰 지도 자동 이동 |
| 📍 **마커 정보** | 마커를 누르면 제목과 메모를 정보창으로 표시 |

### 그 밖의 특징

- 위치 기록을 1,000개 단위로 나눠 끝까지 불러와 긴 경로도 모두 표시
- 처음 접속하면 가장 최근 트립을 자동 선택
- 마커 제목·메모는 텍스트로만 넣어 HTML이 실행되지 않도록 처리
- 카카오 지도 SDK는 한 번만 불러오고, 창 크기가 바뀌면 지도 다시 배치

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router), React 19 |
| 언어 | TypeScript |
| 스타일 | CSS (`app/globals.css`) |
| 지도 | Kakao Maps JavaScript SDK |
| 백엔드 / 인증 | Supabase (PostgreSQL, Auth) |

## 프로젝트 구조

```
baljachwi-web/
├── app/
│   ├── page.tsx          # 세션 확인 후 로그인 / 대시보드 전환
│   ├── layout.tsx        # 공통 레이아웃, 메타데이터
│   └── globals.css
├── components/
│   ├── Login.tsx         # Google·이메일 로그인 화면
│   ├── Dashboard.tsx     # 트립 목록, 경로·마커 데이터 로딩
│   └── TripMap.tsx       # 카카오 지도에 경로·마커 그리기
├── lib/
│   ├── supabase.ts       # Supabase 클라이언트
│   ├── kakao.ts          # 카카오 지도 SDK 로더
│   └── types.ts          # Trip, Point, Marker 타입
└── public/               # 아이콘
```

## 시작하기

### 1. 설치

```bash
git clone https://github.com/MyLittleRengar/baljachwi-web.git
cd baljachwi-web
npm install
```

### 2. 환경 변수

프로젝트 루트에 `.env.local` 파일을 만들고 Supabase와 카카오 정보를 입력합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=your-anon-key
NEXT_PUBLIC_KAKAO_JS_KEY=your-kakao-javascript-key
```

> 카카오 디벨로퍼스의 앱 설정에서 웹 사이트 도메인(예: `http://localhost:3000`)을 등록해야 지도가 표시됩니다.
> Google 로그인을 쓰려면 Supabase Auth에서 Google 공급자와 리디렉션 URL을 설정해야 합니다.

### 3. 실행

```bash
npm run dev     # 개발 서버 (http://localhost:3000)
npm run build   # 프로덕션 빌드
npm run start   # 프로덕션 서버
```

## 데이터베이스

웹이 읽는 Supabase 테이블은 다음과 같습니다.

| 테이블 | 용도 | 주요 컬럼 |
| --- | --- | --- |
| `trips` | 이동 기록(트립) | `id`, `name`, `started_at`, `ended_at` (밀리초 타임스탬프, 기록 중이면 `ended_at`이 `null`) |
| `track_points` | 경로 위치 점 | `trip_id`, `latitude`, `longitude`, `recorded_at` |
| `place_markers` | 장소 마커 | `id`, `trip_id`, `latitude`, `longitude`, `title`, `memo`, `created_at` |

> 스키마 SQL은 저장소에 포함되어 있지 않습니다. 위 표는 코드에서 사용하는 컬럼 기준입니다.
