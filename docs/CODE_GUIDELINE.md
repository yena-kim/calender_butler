# 캘집사 v1 코드 가이드라인 (Chrome MV3 · React · TypeScript)

*Last updated: 2025-08-30 (UTC+9)*

본 문서는 제공된 **PRD/TRD**를 바탕으로, 개발팀이 일관된 품질로 빠르게 구현·테스트·출시할 수 있도록 하는 **코드 작성 표준**입니다. 모든 규칙은 v1 스코프를 전제로 하며, 보안·성능·개인정보 원칙을 최우선으로 합니다.

---

## 1) 기본 원칙 (Principles)

1. **정확성 > 마법**: 규칙 기반 + 선택적 LLM 보강(옵트인) 구조를 유지. 파싱이 모호하면 사용자 확인 유도.
2. **온디바이스 우선**: 본문/PII를 외부 전송하지 않음. 저장소에는 messageId/threadId/dedupeKey 등 **비PII**만.
3. **성능 예산 준수**: 팝업 초안 표시 ≤ **800ms**, 생성 클릭 후 UI 응답 ≤ **2s**. DOM 접근 최소화.
4. **억제 정책 일관성**: 수신 **첫 오픈 1회** 노출, 보낸편함 미노출, 기록/닫기 후 재노출 금지.
5. **보안 기본값**: 최소 권한, 강한 CSP, 토큰 메모리 보관 금지, XSS 방지.
6. **한국어·KST 최적화**: 파싱 기준일과 TZ는 메일 수신일 및 `Asia/Seoul(UTC+9)`을 기본으로.

---

## 2) 리포지토리 구조 (Monorepo 단일 패키지 예)

```
/ (repo root)
├─ src/
│  ├─ content/                 # Content script (Detector/Parser/UI trigger)
│  │  ├─ dom/                  # DOM 탐지/셀렉터/관찰 유틸
│  │  ├─ parser/               # 정규식·chrono 리파이너·스코어러
│  │  ├─ exposure/             # 노출 정책 state machine
│  │  └─ bridge/               # popup <-> service worker 메시징
│  ├─ popup/                   # React UI (popup)
│  ├─ options/                 # React UI (options)
│  ├─ background/              # MV3 service worker (OAuth/Calendar/Dedupe)
│  ├─ shared/                  # 공통 타입/유틸(Luxon, email utils 등)
│  ├─ telemetry/               # Sentry 래퍼(PII 마스킹)
│  └─ styles/                  # Tailwind config & 전역 스타일
├─ test/
│  ├─ unit/                    # Vitest 단위 테스트
│  ├─ e2e/                     # Playwright 시나리오
│  └─ fixtures/                # 샘플 메일/DOM
├─ public/                     # 아이콘/정적 자산/manifest.json 템플릿
├─ scripts/                    # CI/CD 스크립트
└─ package.json
```

---

## 3) TypeScript 규칙

* **`"strict": true`**, `noImplicitAny`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` 활성화.
* **도메인 타입은 공통화**: `src/shared/types.ts`에 PRD/TRD의 `ExtractedEvent`, `HandledStatus`, `ErrorCode` 등 정의.
* **시간·TZ는 문자열 ISO8601**로 왕복(`2025-09-03T15:00:00+09:00`), Luxon `DateTime`은 \*\*경계(입출력)\*\*에서만 사용.
* **함수 시그니처 안정성**: 모든 비동기 함수 `Promise<Result<T, E>>` 패턴 권장(명시적 오류 모델).
* **절대 경로 import**: `@/shared`, `@/content/parser` 등 `tsconfig.paths`로 설정.

**샘플 타입 (요약):**

```ts
export type HandledStatus = 'PENDING' | 'RECORDED' | 'SKIPPED';
export interface SourceMeta { type: 'gmail'; threadId: string; messageId: string; }
export interface ExtractedEvent { /* PRD/TRD 스키마 그대로 */ }
export type ErrorCode = 'AUTH_REQUIRED'|'AUTH_DENIED'|'NETWORK_ERROR'|'QUOTA_EXCEEDED'|'PARSE_FAILED'|'CAL_DUPLICATE'|'CAL_INSERT_FAILED'|'INVALID_INPUT';
```

---

## 4) 코드 스타일 & 린팅

* **ESLint**: `@typescript-eslint/recommended-type-checked`, `plugin:react/recommended`, `plugin:security/recommended`, `jsx-a11y`.
* **Prettier**: 100 cols, 2 spaces, trailing comma: all.
* **커밋 규칙**: Conventional Commits (`feat:`, `fix:`, `perf:`, `test:`, `chore:` …).
* **PR 템플릿**에 AC/리스크/테스트 증거(스크린샷/영상) 필수.

---

## 5) React(UI) 가이드 (Popup/Options)

* **React 19+**: 서버 컴파일러/Concurrent 호환. 단, MV3 환경상 **동적 import**는 Vite 번들 규칙 준수.
* **상태관리**: 폼/뷰 상태는 로컬, 확장 전역 상태는 **Zustand**. 전역 이벤트는 명시적 메시징 사용.
* **Tailwind**: 컴포넌트 단위 유틸 조합. class 중복 방지를 위해 `clsx` 도입.
* **접근성**: 키보드 트랩, 포커스 링, aria-\* 라벨, ESC 닫기, Enter 제출. 색 대비 WCAG AA 이상.
* **폼 검증**: `zod` 스키마로 입력(날짜/시간/url/email) 검증 → invalid 시 즉시 인라인 에러.
* **UI 응답**: \[캘린더 기록] 클릭 즉시 스피너/비활성화, 결과 토스트.

**금지/주의**

* `dangerouslySetInnerHTML` 금지(필요 시 DOMPurify).
* popup에서 API 직접 호출 금지 → 반드시 **Service Worker를 통해** 수행.

---

## 6) Content Script 가이드 (Gmail 전용)

* **DOM Watcher**: `MutationObserver`로 스레드/메시지 전환 감지. 최신 메시지 본문 우선 처리.
* **성능**: 관찰 범위를 최소화(`#\:3` 등 Gmail 고유 셀렉터는 중복화), batch 업데이트 디바운스(≥50ms).
* **노출 정책**: `handledByMessageId`, `handledByDedupeKey`, `lastExposureByThread` 3중 체크.
* **본문 정규화**: 서명/인용 제거, URL 보존, 공백 축약. HTML→text는 트리 탐색 기반(정규식으로만 처리 금지).
* **메시징**: Parse 결과는 `PARSE_RESULT`, 중복 조회는 `REQUEST_DEDUPE`, 생성은 `CREATE_EVENT` 메시지로 송신.

**DO**

* Gmail DOM 변경 대비: **여러 후보 셀렉터** + 실패 시 폴백.
* 상대일 기준일을 **메일 수신일**로 설정.

**DON'T**

* 무거운 파싱(>20ms)을 메인 스레드 루프에 직접 수행 금지 → 청크 처리/마이크로태스크 분할.

---

## 7) Parser & Timezone 가이드

* **1차 규칙**: PRD 부록 정규식 + 링크/장소/신호어 사전.
* **2차 리파인**: `chrono-node` 커스텀 Refiner로 한국어 상대일/시간표현(`3시 반`, `점심 이후`).
* **기본 종료시간**: 종료 미기재 → `start + 60분` (옵션 페이지 기본값으로 재정의 가능).
* **TZ 처리**: 본문 내 TZ 표기가 있으면 변환, 없으면 `Asia/Seoul`. Luxon으로 **입출력만** 처리.
* **Confidence 스코어**: 신호어/날짜/시간/장소·링크 가중치, 다중 후보·충돌 시 감점. `<0.6`은 **AMBIGUOUS** 배지.

**샘플 유틸**

```ts
export function withDefaultEnd(startIso: string, minutes = 60): { start: string; end: string } { /* ... */ }
export function normalizeKoreanHalfHour(text: string): string { /* '3시 반' → '03:30' 보조 */ }
```

---

## 8) Service Worker 가이드 (OAuth/Calendar/Dedupe)

* **Stateless 지향**: 장기 상태는 `chrome.storage.*`에 저장, SW는 이벤트 중심.
* **OAuth**: `chrome.identity.getAuthToken()`으로 매 호출 시 토큰 확보. 디스크 저장 금지.
* **Calendar Client**: `events.insert`/`events.list` 래퍼는 **단일 진입점**으로 캡슐화.
* **Idempotency**: 동일 `dedupeKey`로 생성 재시도 시 **중복 경고** 후 사용자가 강행할 수 있게.
* **오류 표준화**: `ErrorCode`로 매핑하여 UI 메시지 일관화.

**중복 검사 규칙**

1. `start` 기준 -60\~+60분 조회
2. 제목 완전일치 또는 편집거리≤2
3. 장소 **또는** meetingLink 일치 → 중복 판단

---

## 9) 저장소 & 데이터 (PII 금지)

* **sync**: 설정(`defaultCalendarId`, `defaultDurationMin`, `defaultTimezone`, `showPostSendOnce`, `dedupeWarning`, `ignoreWindowHours`, `locale`).
* **local**: `handledByMessageId`, `handledByDedupeKey`, `lastExposureByThread`.
* 제목/본문/참석자 등 **PII는 저장 금지**.

**마이그레이션**: 구조 변경 시 `storage.version` 키로 점진적 마이그레이션 수행.

---

## 10) 에러 처리 & UX 매핑

| ErrorCode           | 사용자 메시지(ko)     | UI 액션                |
| ------------------- | --------------- | -------------------- |
| AUTH\_REQUIRED      | Google 로그인 필요   | 로그인 버튼/가이드 링크        |
| AUTH\_DENIED        | 권한이 거부됨         | 권한 요청 재시도 안내         |
| NETWORK\_ERROR      | 네트워크 오류         | 재시도 버튼 + 백오프         |
| QUOTA\_EXCEEDED     | 캘린더 쿼터 초과       | 나중에 시도 안내            |
| PARSE\_FAILED       | 일정 정보를 찾지 못했어요  | 편집모드 전환              |
| CAL\_DUPLICATE      | 유사 일정이 이미 있어요   | 경고 배지 + 강행 옵션        |
| CAL\_INSERT\_FAILED | 이벤트 생성 실패       | 상세 로그ID와 재시도 제공      |
| INVALID\_INPUT      | 입력 형식이 올바르지 않아요 | 인풋 가이드(YYYY-MM-DD 등) |

---

## 11) 보안 & 개인정보 (필수)

* **최소 권한**: `identity`, `storage`, `scripting`; `host_permissions: https://mail.google.com/*`.
* **CSP**: `script-src 'self'`; `connect-src`는 Google API만. inline script 금지.
* **XSS 방지**: React 기본 escape + DOMPurify(필요 시). URL·이메일은 정규식 화이트리스트 검증.
* **토큰 관리**: 토큰 디스크 저장 금지, 로그에 토큰/이메일 출력 금지.
* **텔레메트리(옵트인)**: 에러 스택만, 이메일 `***@***` 마스킹. 이벤트는 집계형/비식별만.

---

## 12) 테스트 전략 (필수 커버리지)

### 단위 (Vitest)

* 파싱: 절대/상대일, `3시 반`, 시간 없음(경고), TZ 변환.
* 종료 +60분 규칙, confidence 임계치 동작.
* dedupeKey 안정성, 제목 유사도 계산.

### E2E (Playwright)

* 수신 첫 오픈 1초 내 팝업 → 재오픈 미노출.
* 보낸편함 억제, 전송 직후 1회 노출.
* \[캘린더 기록] 성공/실패 플로우, 오프라인 복구.

### 접근성/보안

* axe-core 자동 검사 통과, 색 대비, 포커스 이동.
* CSP 위반·XSS 시나리오 스캔.

**커버리지 목표**: 핵심 모듈(파서/노출/캘린더 클라이언트) **라인 80%+**.

---

## 13) 성능 가이드

* DOM 조회 최소화: `querySelectorAll` 캐시 + 범위 제한.
* 파싱 비용 기준: 200자당 <5ms 목표. 긴 본문은 **윈도우링** 처리.
* 메시징 페이로드 경량화(필드 최소화). JSON 직렬화 비용 고려.
* 팝업 최초 페인트 ≤ 200ms (코드 스플리팅, 폰트 지연 로딩).

---

## 14) i18n / 현지화

* 기본 `ko-KR`. 문자열은 `src/shared/i18n/ko.json`으로 분리.
* 날짜/시간 표기는 `Intl.DateTimeFormat('ko-KR', { ... })` 사용.
* 다국어 확장 대비 키 기반 렌더링.

---

## 15) CI/CD & 품질 게이트

* GitHub Actions: build(Prod), lint, test, e2e 일부 스모크.
* 릴리스: 버전 태깅 + CHANGELOG 자동 생성(semantic-release 권장).
* 크롬 웹스토어 업로드 자동화(비공개/테스트 트랙 → GA).
* 머지 전 체크: ESLint 0 error, unit 100% 통과, 핵심 E2E 스모크 통과.

---

## 16) 코드 리뷰 체크리스트

* [ ] PII 저장/로그 여부 0
* [ ] 억제 정책 준수(최초 1회/보낸편함 억제/무시기간)
* [ ] 시간대/상대일 처리 정확성(Asia/Seoul 기본)
* [ ] 에러코드 매핑 및 사용자 메시지 적절성
* [ ] CSP/XSS 안전성, `dangerouslySetInnerHTML` 미사용
* [ ] 성능 예산 준수(핵심 경로)
* [ ] 테스트 케이스/스냅샷 포함

---

## 17) 예시 코드 스니펫

### 17.1 메시징 계약

```ts
chrome.runtime.sendMessage<MsgRequestDedupe>({
  type: 'REQUEST_DEDUPE',
  payload: { event }
});
```

### 17.2 Calendar insert 래퍼

```ts
export async function createCalendarEvent(e: ExtractedEvent, settings: Settings): Promise<Result<string, ErrorCode>> {
  try {
    const token = await getAuthToken();
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${settings.defaultCalendarId ?? 'primary'}/events?conferenceDataVersion=1`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(/* TRD 9.1 requestBody */)
    });
    if (!res.ok) return err('CAL_INSERT_FAILED');
    const json = await res.json();
    return ok(json.htmlLink as string);
  } catch {
    return err('NETWORK_ERROR');
  }
}
```

### 17.3 노출 정책 체크

```ts
function shouldShowPopup(meta: { messageId: string; threadId: string; isSentView: boolean; now: string }, state: LocalState, settings: Settings): boolean {
  if (meta.isSentView) return false; // 보낸편함 억제
  if (state.handledByMessageId[meta.messageId]) return false; // 최초 1회
  const last = state.lastExposureByThread[meta.threadId];
  if (last && DateTime.fromISO(meta.now).diff(DateTime.fromISO(last), 'hours').hours < settings.ignoreWindowHours) return false; // 무시기간
  return true;
}
```

---

## 18) Definition of Done (v1)

* AC(수용 기준) 전부 자동화 테스트로 검증 가능.
* PII 저장·전송 없음, CSP/권한/정책 준수 확인.
* 성능 예산 측정 결과 문서화.
* 오류/경고 메시지 한국어 검수, 접근성 검사 통과.
* 옵션 페이지에 개인정보·정책 링크 노출.

---

## 19) 변경 관리

* `feat:`/`fix:` 기준 SemVer 적용. 파서 규칙 추가는 **minor**, 메시지 계약 변경은 **major**.
* 마이그레이션 스크립트 동반(PR에 테스트 포함).

---

## 20) 부록 — 설정 기본값 (권장)

```json
{
  "defaultCalendarId": "primary",
  "defaultDurationMin": 60,
  "defaultTimezone": "Asia/Seoul",
  "showPostSendOnce": true,
  "dedupeWarning": true,
  "ignoreWindowHours": 24,
  "locale": "ko-KR"
}
```

> 본 가이드라인은 v1 범위에 최적화되어 있으며, v1.1 이후(반복/하루종일/다국어)에는 파서/UI/테스트 규칙 확장이 필요합니다.
