# 캘집사(TRD) v1.0 — Gmail 기반 일정 자동 생성 크롬 확장 프로그램

*Last updated: 2025-08-30 (UTC+9, Asia/Seoul)*

> 본 TRD는 제공된 PRD를 개발자가 바로 구현 가능한 수준으로 구체화합니다. MV3 크롬 확장(React+TypeScript) 기준이며 v1 범위를 엄격히 준수합니다.

---

## 0) 문서 목적

* PRD 목표/정책을 **기술 설계, 인터페이스, 데이터 모델, 테스트 기준**으로 구체화
* 구현·테스트·릴리스까지의 **단일 소스** 역할

## 1) 시스템 아키텍처 개요

```
[User]
  └─ Gmail(웹)
       └─ Content Script (Detector/Parser/UI Trigger)
             ├─ Parser(규칙+chrono)  ──┐
             ├─ DOM Watcher            ├─> Popup(React)
             └─ Exposure Policy        │
                                      │
[Service Worker(MV3)] <───────────────┘
  ├─ Google Identity(OAuth)
  ├─ Calendar Client(events.list/insert)
  ├─ Dedupe Engine
  ├─ Storage Adapter(chrome.storage.*)
  └─ Telemetry(옵트인, 비식별)

[Options Page] ─ Settings 관리(기본 캘린더/타임존/지속시간/전송직후 노출/중복경고 임계/무시기간)
```

### 주요 런타임 경로

1. **수신 메일 최초 오픈** → Content Script가 본문 파싱 → Popup에 초안 전달 → 사용자 확인 → Service Worker가 OAuth→Calendar `events.insert` 호출 → 확인 링크 새 탭 오픈 → 상태 RECORDED 저장.
2. **발신 직후(옵션)** → DOM 토스트/쓰레드 업데이트 감지 → 동일 플로우. (기본 ON)

### 성능 예산

* 팝업 초안 표출 ≤ **800ms** (DOM 접근+파싱 포함)
* \[캘린더 기록] 클릭 후 UI 응답(**스피너/토스트**) ≤ **2s**(네트워크 제외)

---

## 2) 컴포넌트 설계

### 2.1 Content Script (Gmail 전용)

* 역할: Gmail DOM 감시, 메시지/스레드 메타 추출, 본문 텍스트 정규화, **일정 파싱**, 노출 정책 집행, Popup 트리거.
* 핵심 모듈

  * **DOM Watcher**: `MutationObserver`+URL 감지로 스레드/메시지 전환 추적. 최신 메시지 본문 우선.
  * **Message Meta Extractor**: `messageId`, `threadId`, 수신/발신 구분, 수신 시각(헤더 텍스트/시간 요소) 파싱.
  * **Parser**: 규칙(정규식/토큰화) 1차 → `chrono-node` 커스텀 Refiner 2차 → Luxon으로 TZ 보정.
  * **Exposure Policy**: 수신-최초 1회, 보낸편함 미노출, 무시기간(기본 24h), 전송직후 1회(옵션) 구현.
  * **Popup Bridge**: 초안/경고/중복 후보 전달, 사용자 입력 수신.

### 2.2 Service Worker (MV3 background)

* 역할: OAuth/Calendar API, 중복검사, 상태 영속화, 텔레메트리, 리트라이.
* 핵심 모듈

  * **Google Identity**: `chrome.identity`로 토큰 발급/갱신.
  * **Calendar Client**: `events.list`, `events.insert` 래퍼. 실패시 에러코드 표준화.
  * **Dedupe Engine**: ±15분/제목/장소|링크 매칭.
  * **Storage Adapter**: `chrome.storage.sync`(설정)/`local`(상태/캐시) 스키마 관리.
  * **Retry Queue(선택)**: 네트워크 실패 시 지수 백오프(최대 3회, v1는 클릭 기반 재시도 우선).

### 2.3 UI (React + Tailwind)

* **Popup**: 필드 편집(제목/날짜/시작/종료/장소/링크/참석자), 모호/중복 경고 배지, 3버튼 `[일정 수정][캘린더 기록][닫기]`.
* **Options**: 기본 캘린더/지속시간/타임존/중복경고 on/off/전송직후 노출/무시기간/상태관리 해제.
* 접근성: 키보드 트랩, 포커스 순서, ARIA 라벨, 대비.

---

## 3) 인터페이스/메시지 계약(Types)

### 3.1 공통 타입 (TypeScript)

```ts
type HandledStatus = 'PENDING' | 'RECORDED' | 'SKIPPED';

interface SourceMeta {
  type: 'gmail';
  threadId: string; // Gmail thread id
  messageId: string; // Gmail message id
}

interface ExtractedEvent {
  source: SourceMeta;
  title: string;
  start: string; // ISO8601 with offset, e.g., 2025-09-03T15:00:00+09:00
  end: string;   // default start+1h if missing
  timezone: 'Asia/Seoul' | string;
  location?: string | null;
  meetingLink?: string | null;
  attendees?: string[]; // emails
  confidence: number;   // 0..1
  dedupeKey: string;    // hash(title+date+location/link)
  handledState: {
    status: HandledStatus;
    updatedAt: string;  // ISO string
    origin: 'received-open' | 'sent-postsend';
  };
  warnings?: Array<'AMBIGUOUS_TIME'|'AMBIGUOUS_DATE'|'MISSING_END'|'MULTIPLE_CANDIDATES'>;
}
```

### 3.2 CS ⇄ SW 메시지

```ts
// Content Script → Service Worker
interface MsgParseResult {
  type: 'PARSE_RESULT';
  payload: ExtractedEvent;
}

interface MsgRequestDedupe {
  type: 'REQUEST_DEDUPE';
  payload: { event: ExtractedEvent };
}

interface MsgCreateEvent {
  type: 'CREATE_EVENT';
  payload: { event: ExtractedEvent; userEdits?: Partial<ExtractedEvent> };
}

// Service Worker → Content Script/Popup
interface MsgDedupeResult {
  type: 'DEDUPE_RESULT';
  payload: { isDuplicate: boolean; matchedEventId?: string; matchedSummary?: string; matchedStart?: string };
}

interface MsgCreateResult {
  type: 'CREATE_RESULT';
  payload: { ok: true; calendarHtmlLink: string } | { ok: false; errorCode: ErrorCode; hint?: string };
}
```

### 3.3 에러 코드

```ts
type ErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_DENIED'
  | 'NETWORK_ERROR'
  | 'QUOTA_EXCEEDED'
  | 'PARSE_FAILED'
  | 'CAL_DUPLICATE'
  | 'CAL_INSERT_FAILED'
  | 'INVALID_INPUT';
```

---

## 4) Manifest & 권한

### 4.1 MV3 Manifest 스켈레톤 (2025 최신 사양)

```json
{
  "manifest_version": 3,
  "name": "캘집사",
  "version": "1.0.0",
  "description": "Gmail에서 일정을 자동으로 감지하고 Google Calendar로 생성하는 확장 프로그램",
  "action": { 
    "default_title": "Cal Butler",
    "default_popup": "popup.html"
  },
  "icons": { 
    "16": "icons/16.png", 
    "48": "icons/48.png", 
    "128": "icons/128.png" 
  },
  "permissions": [
    "storage", 
    "scripting", 
    "identity"
  ],
  "host_permissions": [
    "https://mail.google.com/*"
  ],
  "content_scripts": [
    {
      "matches": ["https://mail.google.com/*"],
      "js": ["content-script.js"],
      "run_at": "document_idle",
      "world": "ISOLATED"
    }
  ],
  "background": { 
    "service_worker": "service-worker.js",
    "type": "module"
  },
  "options_ui": { 
    "page": "options.html", 
    "open_in_tab": true 
  },
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'; connect-src 'self' https://www.googleapis.com https://accounts.google.com;"
  },
  "key": "생략 (Chrome Web Store 배포용)",
  "oauth2": {
    "client_id": "생략.apps.googleusercontent.com",
    "scopes": ["https://www.googleapis.com/auth/calendar.events"]
  }
}
```

### 4.2 OAuth 스코프 & 보안 강화

* **최소 권한 원칙**: `https://www.googleapis.com/auth/calendar.events` (read/write 이벤트만)
* **토큰 관리**: 
  * `chrome.identity.getAuthToken()` 사용 (저장소 비사용)
  * 토큰 갱신 자동화
  * 사용자 로그아웃 시 토큰 즉시 제거
* **CSP 강화**: 
  * `script-src 'self'` (inline script 금지)
  * `connect-src` 화이트리스트 (Google API만 허용)
  * `object-src 'self'` (플러그인 차단)
* **MV3 보안 개선사항**:
  * Service Worker 격리
  * Content Script world: ISOLATED
  * 동적 코드 실행 금지

---

## 5) 저장소 설계

### 5.1 `chrome.storage.sync` (설정)

```ts
interface Settings {
  defaultCalendarId: string | 'primary';
  defaultDurationMin: number;   // 기본 종료시간(분), v1 기본 60
  defaultTimezone: string;      // 'Asia/Seoul'
  showPostSendOnce: boolean;    // 발신 직후 노출 ON/OFF (기본 ON)
  dedupeWarning: boolean;       // 중복 경고 on/off
  ignoreWindowHours: number;    // 동일 스레드 무시기간(기본 24h)
  locale: 'ko-KR';
}
```

### 5.2 `chrome.storage.local` (비PII 상태)

```ts
interface LocalState {
  handledByMessageId: Record<string, HandledStatus>; // messageId -> status
  handledByDedupeKey: Record<string, HandledStatus>; // 안정성 보강
  lastExposureByThread: Record<string, string>;      // threadId -> ISO(노출시각)
}
```

* **PII 비저장**: 제목/본문/참석자 등 원문 저장 금지. messageId/threadId/dedupeKey만.

---

## 6) 노출 정책(State Machine)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Detecting : 메시지 오픈/전송직후
    Detecting --> Suppressed : 보낸편함/재오픈/무시기간/이미 처리됨
    Detecting --> Parsed : 파싱 성공(conf >= 0.6?)
    Detecting --> Ambiguous : 파싱 낮은 신뢰도(conf < 0.6)
    Parsed --> PopupOpen
    Ambiguous --> PopupOpen : 경고 배지 포함
    PopupOpen --> Recorded : 캘린더 기록
    PopupOpen --> Skipped : 닫기(넘김)
    Recorded --> [*]
    Skipped --> [*]
```

* **최초 1회**: `handledByMessageId[messageId]`가 존재하면 팝업 미노출.
* **보낸편함 억제**: 메시지가 Sent 폴더 UI에서 열렸음이 탐지되면 무조건 `Suppressed`.
* **전송직후**: compose 전송 후 DOM 토스트 등장 시 1회만 진입.

---

## 7) 파싱/정규화 설계

### 7.1 텍스트 정규화

* HTML→text 추출, 공백/개행 축약, 인용구/서명 블록 제외(Heuristics: `--`, `보낸 사람:` 등), URL 토큰 보존.

### 7.2 규칙(1차)

```regex
# 날짜
(\d{1,2})[./월]\s?(\d{1,2})(?:일)?(?:\((?:월|화|수|목|금|토|일)\))?
| (\d{4})-(\d{2})-(\d{2})
| (\d{1,2})월\s?(\d{1,2})일(?:\((?:월|화|수|목|금|토|일)\))?

# 시간
(오전|오후)?\s?(\d{1,2})(?:[:시]\s?(\d{2})?)

# 상대일
이번\s?주\s?(월|화|수|목|금|토|일)
| 다음\s?(월|화|수|목|금|토|일)

# 장소/링크 힌트
(https?:\/\/\S+)
(층|호|회의실|빌딩|역)
(zoom\.us|meet\.google\.com|teams\.microsoft\.com)
```

### 7.3 `chrono-node` 커스텀 Refiner(2차)

* 한국어 상대일(`이번 주 금`, `다음 화`), `3시 반`(→ `15:30`), `점심 이후/퇴근 전`은 **AMBIGUOUS** 플래그.
* 기준일: **메일 수신일**(헤더에서 파싱) 또는 스레드 최신 메시지 시각.
* TZ 처리: 메일 내 `KST`, `UTC+9`, `GMT+0900` 등 표기 → Luxon 변환. 미표기 시 `Asia/Seoul`.

### 7.4 종료시간 기본 규칙

* 종료 미기재: `start + defaultDurationMin(60)`.

### 7.5 Confidence 스코어(0..1)

* 특징 가중치: 신호어(+0.25), 날짜(+0.3), 시간(+0.3), 링크/장소(+0.1), 충돌/다중후보(-0.2)
* 임계: `<0.6` → 모호 경고 배지 표출.

---

## 8) 중복 감지 알고리즘

1. `events.list` 질의 범위: `start` 기준 **-1h \~ +1h** (±60분 윈도우)
2. 필터링 규칙

   * 제목 유사도(정규화 후 `title` 완전 일치 또는 Levenshtein ≤ 2)
   * **AND** (장소 **또는** meetingLink) 일치
3. 매치 시 `DEDUPE_RESULT{isDuplicate:true, matched...}` 반환 → Popup에 **중복 경고** 배지.
4. 설정으로 경고 비활성화 가능(생성은 계속 허용).

---

## 9) 캘린더 연동

### 9.1 생성(events.insert)

```ts
const req = {
  calendarId: settings.defaultCalendarId ?? 'primary',
  requestBody: {
    summary: event.title,
    start: { dateTime: event.start, timeZone: event.timezone },
    end:   { dateTime: event.end,   timeZone: event.timezone },
    location: event.location ?? undefined,
    attendees: (event.attendees ?? []).map(e => ({ email: e })),
    conferenceData: event.meetingLink?.includes('meet.google.com')
      ? { createRequest: { requestId: event.dedupeKey.slice(0,16), conferenceSolutionKey: { type: 'hangoutsMeet' } } }
      : undefined,
    description: 'Created by Cal Butler',
  },
  conferenceDataVersion: 1
};
```

### 9.2 조회(events.list) — 중복검사용

```ts
const q = event.title; // text search
const timeMin = minusMinutes(event.start, 60).toISO();
const timeMax = plusMinutes(event.end ?? event.start, 60).toISO();
```

---

## 10) UI 사양(팝업/옵션)

### 10.1 팝업

* 필드: 제목(input), 날짜(date), 시작/종료(time), 장소(text), 회의링크(url), 참석자(chips)
* 배지: **모호 경고**, **중복 경고**
* 버튼: `[일정 수정]`(편집모드 전환), `[캘린더 기록]`(submit), `[닫기]`(SKIPPED)
* 상호작용

  * 기록 성공 → 토스트("캘린더에 추가됨") + `[캘린더에서 보기]` 링크 새 탭
  * 실패 → 에러 배너(사유별 코드+가이드)
* 접근성: ESC 닫기, Enter 제출, Tab 순환, 스크린리더 라벨

### 10.2 구체 스택 (최신 버전 기준 - 2025)

* **플랫폼**: Chrome Extension Manifest V3
* **언어/빌드**: 
  * TypeScript 5.9+ (const type parameters, template literal types, improved inference)
  * Vite 7.0+ (Enhanced HMR, ESM-only distribution, improved bundling)
  * ESLint/Prettier (최신 규칙셋)
* **프레임워크**: 
  * React 19+ (concurrent features, compiler optimizations, new hooks)
  * Tailwind CSS v3.0+ (새로운 엔진, 향상된 성능, modern CSS features 지원)
* **상태/메시징**: 
  * Zustand (React 19 concurrent features 호환)
  * chrome.runtime 메시징 (MV3 service worker)
* **날짜/시간**: 
  * Luxon 3.x (Temporal API 대비, Intl 지원 강화)
  * 한국 표준시(KST) 견고 처리
* **자연어 파싱**: 
  * 정규식+토큰화(1차 필터링)
  * chrono-node 4.x+ (TypeScript 네이티브 지원, 향상된 한국어 인식)
  * 커스텀 리파이너(한국어 특화 패턴)
* **보강(옵션)**: 
  * Cloudflare Workers/Vercel Edge Functions
  * OpenAI/Claude API (옵트인, 개인정보 보호 강화)
* **캘린더 연동**: 
  * Google Identity Services (OAuth 2.0 최신 스펙)
  * Calendar REST API v3 (batch operations 지원)
* **저장소**: 
  * chrome.storage.sync (설정, 8KB 제한)
  * chrome.storage.local (비PII 캐시 & 상태, 5MB 제한)
* **테스트**: 
  * Vitest (Vite 네이티브 통합, Jest 호환)
  * Playwright E2E (Gmail DOM 시뮬레이션)
  * @testing-library/react (React 19 테스트 지원)
* **품질**: 
  * Sentry (React 19 에러 바운더리 통합)
  * PII 마스킹 강화 (GDPR/CCPA 준수)
* **CI/CD**: 
  * GitHub Actions (Node.js 20.x LTS)
  * Chrome Web Store 자동 배포
  * TypeScript strict mode + ESLint strict 규칙

**선택 이유**: 
- **TypeScript 5.9+**: const type parameters, improved template literal types로 더 강력한 타입 안전성
- **React 19**: 새로운 컴파일러 최적화, 동시성 기능으로 성능 향상
- **Vite 7**: ESM-only 배포, 향상된 번들링으로 빌드 속도 개선
- **Tailwind CSS v3**: 새로운 엔진으로 성능 향상, 최신 CSS 기능 지원
- **chrono-node 4.x**: TypeScript 네이티브 지원으로 개발 경험 개선
- **Luxon**: Temporal API 준비, 국제화 지원 강화로 타임존 안정성 확보

### 10.3 옵션 페이지

* 섹션: 기본값/노출/중복/상태관리/정책 링크
* **RECORDED/SKIPPED 목록**: 개별 해제(다시 노출 가능)

---

## 11) 노출 정책 구현 세부

* **수신 메일**: `handledByMessageId[messageId]` 없고, `Inbox/All Mail` 뷰에서 최초 진입 시 1회.
* **보낸편함**: URL/헤더로 라벨 `Sent` 감지 → 항상 억제.
* **발신 직후**: 전송 토스트(`aria-live`) 또는 스레드에 본인 발신 메시지 추가 이벤트 감지 → 1회만.
* **무시기간**: 동일 스레드 재방문 시 `lastExposureByThread`가 `now - ignoreWindowHours` 이내면 억제.

---

## 12) 보안/개인정보/컴플라이언스

* **온디바이스 우선 처리**: 원문/PII 비전송 원칙 (GDPR Art. 25 준수)
* **Google API Services User Data Policy** 최신 버전 준수
* **Chrome Web Store 개발자 정책** (2025 업데이트) 준수
* **토큰 보안**: 
  * `chrome.identity` 전용 (메모리/디스크 저장 금지)
  * 토큰 만료 시 자동 갱신
  * 사용자 로그아웃 시 즉시 폐기
* **텔레메트리 (옵트인)**:
  * **Sentry**: 에러만 수집, 스택트레이스 sanitization
  * **개인정보 마스킹**: 이메일 주소 (`\S+@\S+` → `***@***`)
  * **익명화**: IP 주소, 사용자 식별자 제거
  * **데이터 최소화**: 기능 개선 필수 데이터만 수집
* **CSP (Content Security Policy)**:
  ```
  script-src 'self'; 
  object-src 'self'; 
  connect-src 'self' https://www.googleapis.com https://accounts.google.com;
  img-src 'self' data: https:;
  style-src 'self' 'unsafe-inline';
  ```
* **추가 보안 조치**:
  * **Subresource Integrity (SRI)**: 외부 리소스 무결성 검증
  * **HTTPS Everywhere**: 모든 통신 암호화
  * **Same-Origin Policy** 강화
  * **XSS 방지**: React 기본 escape + DOMPurify 추가
* **컴플라이언스 대응**:
  * **GDPR (EU)**: 데이터 처리 최소화, 명시적 동의, 삭제권
  * **CCPA (California)**: 개인정보 판매 금지, 투명성 보고
  * **PIPL (China)**: 중국 사용자 데이터 현지화 (필요시)
  * **개인정보보호법 (한국)**: 개인정보 수집/이용 동의 절차
* **정기 보안 감사**:
  * **의존성 취약점 스캔**: npm audit, Snyk
  * **코드 정적 분석**: ESLint Security, Semgrep
  * **동적 보안 테스트**: OWASP ZAP
  * **침투 테스트**: 연 1회 외부 보안 업체

---

## 13) 에러 처리 & 복구 전략

| 코드                  | 사용자 메시지        | 개발자 힌트/복구     |
| ------------------- | -------------- | ------------- |
| AUTH\_REQUIRED      | Google 로그인 필요  | OAuth 플로우로 이동 |
| AUTH\_DENIED        | 권한이 거부됨        | 권한 안내 링크 제공   |
| NETWORK\_ERROR      | 네트워크 오류        | 재시도 버튼/백오프    |
| QUOTA\_EXCEEDED     | 캘린더 쿼터 초과      | 나중에 다시 시도 안내  |
| PARSE\_FAILED       | 일정 정보를 찾지 못함   | 편집모드로 유도      |
| CAL\_DUPLICATE      | 유사 일정이 존재      | 확인 후 강행 옵션    |
| CAL\_INSERT\_FAILED | 이벤트 생성 실패      | 원인 로그 + 재시도   |
| INVALID\_INPUT      | 필드 형식이 올바르지 않음 | 인풋 가이드 강조     |

---

## 14) 텔레메트리 (옵트인, 개인정보 보호 우선)

* **이벤트 수집 (최소화)**:
  * `popup_shown`, `parse_success`, `parse_ambiguous`, `duplicate_found`
  * `create_click`, `create_success`, `create_fail`, `suppressed`
  * `settings_changed`, `extension_installed`, `extension_uninstalled`
* **수집 데이터 (완전 익명화)**:
  * 타임스탬프 (UTC, 정확한 시간 제거 - 시간대별 집계)
  * 경로 (`received-open`, `sent-postsend`)
  * 신뢰도 구간 (0.0-0.2, 0.2-0.4, 0.4-0.6, 0.6-0.8, 0.8-1.0)
  * 처리시간 구간 (<100ms, 100-500ms, 500ms-1s, 1s-3s, >3s)
  * 에러코드 (상세 메시지 제외)
  * 언어/지역 (브라우저 설정 기반)
* **개인정보 보호 조치**:
  * **식별자 완전 제거**: 사용자 ID, 세션 ID, IP 주소
  * **데이터 집계화**: 개별 이벤트가 아닌 통계만 전송
  * **로컬 버퍼링**: 24시간 단위 배치 전송
  * **사용자 제어**: 언제든 opt-out 가능, 데이터 삭제 요청 지원
* **전송 정책**:
  * **배치 최소화**: 주 1회 또는 100 이벤트 누적 시
  * **실패 처리**: 전송 실패 시 즉시 드롭 (재시도 없음)
  * **암호화**: TLS 1.3 + certificate pinning
  * **데이터 보존**: 최대 90일 후 자동 삭제
* **투명성 보장**:
  * 수집 데이터 전체 공개 (개인정보 처리방침)
  * 실시간 옵트아웃 상태 표시
  * 데이터 수집 목적 명시 (버그 수정, 성능 개선)
  * 제3자 공유 금지 원칙
* **GDPR 준수**:
  * 명시적 동의 (초기 설정 시 별도 확인)
  * 처리 목적 제한 (기능 개선 목적만)
  * 데이터 최소화 원칙
  * 삭제권 보장 (요청 시 30일 내 삭제)

---

## 15) 테스트 전략

### 15.1 단위 테스트 (Vitest + @testing-library)

* **Vitest 장점**: Vite 네이티브 통합, Jest 호환 API, ESM 네이티브 지원
* **파싱 케이스**:
  * "일정 확정: 9/3(수) 15:00" → `15:00~16:00`(KST)
  * "다음 화 2시 줌"(기준 2025-09-01 월) → `2025-09-02T14:00`
  * "3시 반" → `15:30`
  * 시간 없음 → 경고 + 편집모드 유도
* **React 19 컴포넌트 테스트**:
  * `@testing-library/react` (concurrent features 지원)
  * React 컴파일러 최적화 호환성 검증
  * 새로운 `use` 훅 테스트 패턴
* **중복 검사**: 제목/장소/링크 조합별 매칭 정확성
* **dedupeKey 안정성**: 동일 입력 재현, 공백/대소문자 영향 없음
* **TypeScript 타입 테스트**: `@testing-library/jest-dom` + vitest 타입 체크

```typescript
// 최신 테스트 패턴 예시
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { parseScheduleText } from './parser'

describe('Korean schedule parsing', () => {
  it('handles relative dates correctly', () => {
    const result = parseScheduleText(
      "다음 화 2시 줌 미팅", 
      new Date('2025-09-01')
    )
    expect(result.start).toBe('2025-09-02T14:00:00+09:00')
    expect(result.confidence).toBeGreaterThan(0.8)
  })
})
```

### 15.2 E2E 테스트 (Playwright)

* **Gmail DOM 시뮬레이션**: 실제 Gmail 인터페이스 모방
* **확장 프로그램 테스트**: `playwright-chromium` + extension loading
* **핵심 시나리오**:
  * 수신 첫 오픈 1초 내 팝업, 재오픈 미노출
  * 보낸편함 억제, 전송직후 1회 노출
  * [캘린더 기록] 후 새 탭 링크 오픈
  * 오프라인 모드 → 실패 배너/재시도
* **Cross-browser 테스트**: Chrome, Edge (MV3 지원 브라우저)
* **성능 테스트**: 팝업 로딩 시간, 메모리 사용량 모니터링

```typescript
// Playwright 확장 프로그램 테스트 예시
import { test, expect } from '@playwright/test'

test('Gmail extension popup appears on first email open', async ({ page, context }) => {
  // Load extension
  await context.grantPermissions(['identity'])
  
  // Navigate to Gmail
  await page.goto('https://mail.google.com')
  
  // Open email with schedule content
  await page.click('[data-thread-id="mock-thread"]')
  
  // Check popup appears within 800ms
  await expect(page.locator('[data-testid="cal-butler-popup"]')).toBeVisible({ timeout: 800 })
})
```

### 15.3 QA 시나리오 (자동화/수동 병행)

* **PRD 19번 항목 시나리오 전부 체크리스트화**
* **크로스 플랫폼 테스트**: Windows, macOS, Linux
* **접근성 테스트**: 
  * WAVE, axe-core 자동 검사
  * 스크린 리더 (NVDA, JAWS) 수동 테스트
  * 키보드 네비게이션 검증
* **보안 테스트**:
  * CSP 위반 검사
  * XSS 취약점 스캔
  * OAuth 플로우 보안 검증

---

## 16) 수용 기준(AC) 매핑 테이블

| AC(요약)                        | 검증 방법              |
| ----------------------------- | ------------------ |
| 수신 메시지 처음 열면 1초 내 팝업, 재오픈 미노출 | E2E 타이밍 어서션        |
| 보낸편함 미노출                      | URL 라벨 감지 테스트      |
| 전송 직후 최대 1회 노출                | DOM 토스트 감시 테스트     |
| 종료 미기재→+1h                    | 파싱 단위 테스트          |
| 중복 조건 일치 경고                   | events.list 스텁 매칭  |
| 권한 없을 때 가이드                   | AUTH\_REQUIRED 플로우 |
| 정책 문서 링크 노출                   | Options UI 스냅샷     |
| h                             |                    |
