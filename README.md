<div align="center">

<img src="app/icon.svg" width="96" alt="발자취 로고" />

# 발자취

**내 이동 경로 기록**

앱으로 기록한 이동 경로를 지도에서 보고 공유하며, 하루를 한 줄로 회고하는 웹

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Kakao Map](https://img.shields.io/badge/Kakao_Map-FFCD00?logo=kakao&logoColor=black)

</div>

---

## 소개

발자취 웹은 [Baljachwi-app](https://github.com/MyLittleRengar/Baljachwi-app)에서 기록해 Supabase에 올린 이동 기록(트립)을 카카오 지도 위에 경로와 마커로 보여 주는 웹 앱입니다.
앱과 같은 Supabase 프로젝트와 계정을 쓰므로, 웹에서 바꾼 이름·마커·삭제는 앱에도 동기화됩니다. Vercel에 배포해 공개 공유 링크도 제공합니다.
하루 회고와 주간 회고를 쓰고, 그날의 발자취·지출·날씨와 함께 돌아볼 수 있습니다. 지출은 가계부 [chagok-web](https://github.com/MyLittleRengar/chagok-web)의 Supabase 프로젝트에 따로 로그인해 읽어 옵니다.

## 주요 기능

| 화면 | 기능 |
| --- | --- |
| 🔐 **로그인** | Google 로그인(OAuth), 이메일·비밀번호 로그인 |
| 🏠 **홈** (`/home`) | 이번 주 거리와 주간 목표(10 / 20 / 30 / 50 / 100km) 달성률, 최근 30일 유형별 비중, 최근 기록 8개, 최근 26주 활동 달력, 누적 거리·횟수·이동 시간, 가장 멀리 간 기록·가장 오래 걸린 기록 |
| 🗂️ **기록 목록** (`/`) | 기록 이름 검색, 활동 유형(걷기·달리기·자전거·자동차·기타)·기간(최근 7일 / 이번 달 / 올해) 필터, 최신순·오래된순·거리순·시간순 정렬, 달력 보기, 기록별 거리 표시 |
| 🗺️ **지도** | 선택한 기록의 경로(일시정지 구간은 끊어서 표시)와 마커, 거리·시간·이동 시간·평균 속도 요약, 기록 중이면 8초마다 새 위치 표시·따라가기, 이 날의 회고 보기 |
| ▶️ **경로 재생** | 기록을 15·30·60·120초 길이로 재생, 따라가기, 속도 그래프(드래그로 이동), 멈춘 구간은 짧게 건너뜀 |
| 🧭 **전체 지도** (`/explore`) | 기간(이번 달 / 최근 3개월 / 올해 / 전체 / 직접 선택)·활동 유형별로 여러 기록 경로 겹쳐보기(최근 300개, 유형별 색), 자주 지나간 곳 히트맵 |
| ✏️ **편집** | 기록 이름 변경, 지도 클릭으로 마커 추가, 마커 제목·메모 수정·삭제 |
| 🔗 **공유** | 기록별 공개 링크 만들기·복사·중지·새 링크로 교체, 만료(무제한 / 1일 / 7일 / 30일), 프라이버시 구역(시작·끝 주변 숨김), 기록이 끝나면 공유 중지, 조회수·마지막 조회 시각, 로그인 없이 `/s/[token]`에서 경로·마커·요약 보기, 기록 중이면 현재 위치를 실시간으로 표시 |
| 📝 **회고** (`/reflect`) | 하루 한 줄 회고(200자)·기분 5단계·감정 최대 3개, 하루 타임라인, 주간 회고, 지난 오늘, 요약, 기분 히트맵, 검색. 자세한 내용은 [회고](#회고) 참고 |
| 📊 **통계** (`/stats`) | 월간·연간 기록 횟수, 총 거리·시간·이동 시간, 평균 속도, 회당 거리, 일별·월별 거리 그래프, 활동 유형별 표, 가장 멀리 간 기록·가장 오래 걸린 기록 |
| 🗑️ **휴지통** | 삭제한 기록 복원, 개별·전체 영구 삭제, 30일이 지난 기록 자동 영구 삭제 |
| 📤 **내보내기** | 기록을 GPX, KML, CSV 파일로 다운로드 |
| 👤 **계정** (`/account`) | 로그인 방식 확인, 저장 공간 사용량(무료 플랜 500MB 기준), 이동 기록 전체 JSON 백업(회고 제외), 비밀번호 변경, 내 데이터 전체 삭제(이동 기록과 회고), 계정 삭제 |

### 회고

| 항목 | 내용 |
| --- | --- |
| 하루 회고 | 날짜마다 바뀌는 오늘의 질문, 연속 기록 일수(현재·최장·전체), 달력에 회고와 발자취가 있는 날 표시 |
| 하루 타임라인 | 그날의 발자취와 가계부 거래를 시간순으로 표시, 날씨(최저·최고 기온, 강수량), 지도로 이동 |
| 주간 회고 | 일요일~토요일 한 주를 돌아보는 글(400자), 주마다 바뀌는 질문, 기록 일수·평균 기분·가장 많이 느낀 감정 |
| 지난 오늘 | 1개월 전과 1~5년 전 같은 날의 회고·발자취·지출 |
| 요약 | 주간·월간 기분 흐름, 이동, 지출 |
| 기분 히트맵 | 1년 동안의 기분을 날짜별 색으로 표시 |
| 검색 | 전체 기간의 회고를 단어와 기분으로 검색(최신 50건) |
| 회고록 리포트 (`/reflect/report`) | 월간·연간 평균 기분, 이동 거리, 지출, 많이 느낀 감정, 가장 좋았던·힘들었던 하루, 주간 회고(연간은 최근 8주)를 모아 보고 PNG 이미지로 저장 |
| 패턴 인사이트 (`/reflect/insights`) | 최근 30일 / 90일 / 1년의 요일·움직임·지출·날씨·감정별 평균 기분과 자주 나온 말 |
| 내보내기·백업 (`/reflect/backup`) | 전체 / 올해 / 이번 달 회고를 마크다운·CSV·JSON으로 저장, JSON 백업 가져오기(같은 날짜·주는 덮어씀). 주간 회고는 마크다운·JSON에만 포함 |

- 가계부 연결은 선택 사항입니다. 차곡 계정(2단계 인증을 켰다면 6자리 코드 포함)으로 로그인하면 지출이 함께 표시되고, 언제든 연결을 해제할 수 있습니다.
- 날씨는 Open-Meteo에서 가져오며, 발자취의 출발 지점을 약 10km 단위로 뭉뚱그린 좌표와 날짜만 보냅니다. 발자취 기록이 없으면 서울 부근을 기준으로 합니다.

### 그 밖의 특징

- 위치 기록을 1,000개 단위로 나눠 끝까지 불러와 긴 경로도 모두 표시
- 거리 계산에서 GPS 튐(초속 100m 초과)은 제외하고, 2분 넘게 멈춘 구간은 이동 시간에서 제외
- CSV는 엑셀에서 한글이 깨지지 않도록 BOM 포함
- 마커 제목·메모는 텍스트로만 넣어 HTML이 실행되지 않도록 처리
- 공유 링크를 카카오톡·SNS에 붙이면 기록 이름·유형·날짜·거리와 경로 그림이 들어간 미리보기 카드 표시 (카카오톡 봇 포함)
- PWA: 홈 화면에 앱처럼 설치 가능, 설치한 앱은 `/home`에서 시작 (`manifest`, 아이콘 자동 생성)
- 시스템 설정에 따른 라이트·다크 테마, Pretendard 글꼴
- Vercel Cron이 하루 한 번 `/api/keepalive`를 호출해 무료 Supabase 프로젝트가 일시정지되지 않게 유지

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router), React 19 |
| 언어 | TypeScript |
| 스타일 | CSS (`app/globals.css`) |
| 지도 | Kakao Maps JavaScript SDK |
| 날씨 | Open-Meteo API |
| 이미지 저장 | html-to-image |
| 백엔드 / 인증 | Supabase (PostgreSQL, Auth, RPC), 가계부 연동용 차곡 Supabase 별도 연결 |
| 배포 | Vercel (Cron 포함) |

## 프로젝트 구조

```
baljachwi-web/
├── app/
│   ├── page.tsx              # 세션 확인 후 로그인 / 대시보드 전환
│   ├── home/page.tsx         # 홈 (이번 주·활동 달력·최근 기록)
│   ├── reflect/              # 회고, 리포트(report)·인사이트(insights)·백업(backup)
│   ├── stats/page.tsx        # 월간·연간 통계 페이지
│   ├── explore/page.tsx      # 전체 지도 (경로 겹쳐보기·히트맵)
│   ├── account/page.tsx      # 계정·저장 공간·백업
│   ├── s/[token]/            # 로그인 없이 보는 공유 페이지, 미리보기 이미지
│   ├── api/keepalive/        # Supabase 일시정지 방지용 Cron 엔드포인트
│   ├── layout.tsx            # 공통 레이아웃, 메타데이터
│   ├── manifest.ts           # PWA 설정
│   ├── icons/[size]/         # PWA·홈 화면 아이콘 생성
│   ├── icon.svg              # 파비콘
│   └── globals.css
├── components/
│   ├── AuthGate.tsx          # 로그인 확인 후 화면 표시
│   ├── Login.tsx             # Google·이메일 로그인
│   ├── HomeView.tsx          # 홈 화면
│   ├── Dashboard.tsx         # 기록 목록, 지도, 이름 변경, 마커 편집
│   ├── TripMap.tsx           # 카카오 지도에 경로·마커·재생 위치 그리기
│   ├── PlaybackBar.tsx       # 경로 재생 컨트롤·속도 그래프
│   ├── ExploreView.tsx       # 전체 지도 화면
│   ├── OverviewMap.tsx       # 여러 경로·히트맵 지도
│   ├── SharedView.tsx        # 공유 페이지 화면
│   ├── TripFilters.tsx       # 검색·유형·기간·정렬 필터
│   ├── Calendar.tsx          # 달력 보기
│   ├── MarkerPanel.tsx       # 마커 목록·추가·수정
│   ├── SharePanel.tsx        # 공유 링크 관리
│   ├── ExportMenu.tsx        # GPX·KML·CSV 내보내기
│   ├── TrashPanel.tsx        # 휴지통
│   ├── StatsBar.tsx          # 기록 요약 바
│   ├── StatsView.tsx         # 통계 화면
│   ├── AccountView.tsx       # 계정 화면
│   ├── StorageSection.tsx    # 저장 공간·백업
│   ├── ReflectView.tsx       # 회고 화면 (기분·감정·한 줄 회고)
│   ├── DayTimeline.tsx       # 하루 타임라인, 가계부 연결
│   ├── WeeklyReflection.tsx  # 주간 회고
│   ├── OnThisDay.tsx         # 지난 오늘
│   ├── PeriodSummary.tsx     # 주간·월간 요약
│   ├── YearHeatmap.tsx       # 연간 기분 히트맵
│   ├── ReflectSearch.tsx     # 회고 검색
│   ├── ReportView.tsx        # 회고록 리포트
│   ├── InsightsView.tsx      # 패턴 인사이트
│   ├── BackupView.tsx        # 회고 내보내기·백업
│   └── TripReflection.tsx    # 지도에서 이 날의 회고 보기
├── lib/
│   ├── supabase.ts           # Supabase 클라이언트
│   ├── kakao.ts              # 카카오 지도 SDK 로더
│   ├── types.ts              # Trip, Point, Marker 타입
│   ├── activity.ts           # 활동 유형 이름
│   ├── stats.ts              # 거리·시간·속도 계산
│   ├── summary.ts            # 월간·연간 요약 계산
│   ├── filters.ts            # 목록 필터·정렬
│   ├── export.ts             # GPX·KML·CSV 생성
│   ├── playback.ts           # 재생 위치·속도 계산
│   ├── sharePreview.ts       # 공유 미리보기 정보·경로 그림
│   ├── backup.ts             # 이동 기록 전체 JSON 백업
│   ├── home.ts               # 홈 화면 계산
│   ├── reflections.ts        # 하루 회고 읽기·쓰기, 기분·감정·질문 목록
│   ├── weekly.ts             # 주간 회고 읽기·쓰기
│   ├── streak.ts             # 연속 기록
│   ├── onThisDay.ts          # 지난 오늘
│   ├── dayTrips.ts           # 날짜별 발자취
│   ├── dayData.ts            # 하루 발자취·가계부 상태
│   ├── summaryData.ts        # 주간·월간 요약 데이터
│   ├── report.ts             # 회고록 리포트 계산
│   ├── insights.ts           # 패턴 인사이트·자주 나온 말 계산
│   ├── reflectBackup.ts      # 회고 내보내기·가져오기
│   ├── weather.ts            # Open-Meteo 날씨
│   └── chagok.ts             # 차곡 가계부 연결
├── public/                   # 정적 파일
└── vercel.json               # Cron 설정 (매일 03:00 UTC)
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
NEXT_PUBLIC_CHAGOK_URL=https://your-chagok-project.supabase.co   # 선택, 가계부 지출 연동용
NEXT_PUBLIC_CHAGOK_ANON_KEY=your-chagok-anon-key   # 선택, 가계부 지출 연동용
CRON_SECRET=your-cron-secret   # 선택, Vercel Cron 호출 검증용
NEXT_PUBLIC_SITE_URL=https://your-domain   # 선택, 미리보기 이미지 주소 기준 (없으면 Vercel 배포 주소)
```

> 카카오 디벨로퍼스의 앱 설정에서 웹 도메인(예: `http://localhost:3000`, Vercel 주소)을 등록해야 지도가 표시됩니다.
> Google 로그인을 쓰려면 Supabase Auth에서 Google 공급자와 리디렉션 URL을 설정해야 합니다.

### 3. 실행

```bash
npm run dev     # 개발 서버 (http://localhost:3000)
npm run build   # 프로덕션 빌드
npm run start   # 프로덕션 서버
```

## 데이터베이스

웹이 사용하는 Supabase 테이블과 함수는 다음과 같습니다.

| 테이블 | 용도 | 주요 컬럼 |
| --- | --- | --- |
| `trips` | 이동 기록(트립) | `id`, `name`, `started_at`, `ended_at`(기록 중이면 `null`), `activity_type`, `share_token`, `share_expires_at`, `share_privacy_m`, `share_view_count`, `share_last_viewed_at`, `share_stop_on_end`, `deleted_at`(`0`이면 정상, 값이 있으면 휴지통) |
| `track_points` | 경로 위치 점 | `trip_id`, `latitude`, `longitude`, `accuracy`, `recorded_at`, `segment` |
| `place_markers` | 장소 마커 | `id`, `trip_id`, `latitude`, `longitude`, `title`, `memo`, `created_at` |
| `daily_reflections` | 하루 회고 | `id`, `user_id`, `day`, `body`, `mood`(1~5), `emotions`, `updated_at` (`user_id + day` 고유) |
| `weekly_reflections` | 주간 회고 | `id`, `user_id`, `week_start`(일요일), `body`, `updated_at` (`user_id + week_start` 고유) |

| RPC 함수 | 용도 |
| --- | --- |
| `get_trip_stats` | 기록별 거리·이동 거리·이동 시간 |
| `set_share` | 공유 링크 켜기·끄기·새 토큰·만료·프라이버시 구역·종료 시 공유 중지 변경 (`p_trip_id`, `p_enable`, `p_regenerate`, `p_expires_at`, `p_privacy_m`, `p_stop_on_end`) |
| `get_shared_trip` | 공유 토큰으로 기록·경로·마커 조회, 만료 여부·프라이버시 구역 반영, 조회수 증가 (`p_token`) |
| `get_shared_live` | 기록 중인 공유 링크의 새 위치와 종료 여부 (`p_token`, `p_after`, 조회수 미반영) |
| `get_share_preview` | 미리보기 카드용 이름·유형·날짜·거리·경로 (`p_token`, 조회수 미반영) |
| `get_overview_routes` | 전체 지도용 기간·유형별 경로 (`p_from`, `p_to`, `p_type`, `p_per_trip`) |
| `get_recent_routes` | 홈 화면 최근 기록의 경로 그림 (`p_limit`, `p_per_trip`) |
| `get_heat_cells` | 히트맵 구역 (`p_from`, `p_to`, `p_type`) |
| `get_reflection_streaks` | 회고 연속 기록 일수 (`p_today`) |
| `get_storage_stats` | 기록·점·마커 개수와 저장 공간 크기 |
| `delete_my_account` | 계정과 모든 데이터 삭제 |

> 스키마 SQL은 저장소에 포함되어 있지 않습니다. 위 표는 코드에서 사용하는 컬럼과 함수 기준입니다. 이동 기록의 시각 값은 밀리초 타임스탬프이고, 회고의 날짜는 `YYYY-MM-DD` 형식입니다.
> 가계부 지출은 차곡 Supabase 프로젝트의 `transactions`와 `categories`를 읽기만 합니다.
