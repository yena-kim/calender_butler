# 캘집사 v1 IA (Information Architecture) 문서

*기반 문서: 제공된 PRD, TRD, 코드 가이드라인 — Last updated: 2025-08-30 (UTC+9)*

---

## 0) 문서 목적 & 독자

* **목적**: PRD·TRD·코드 가이드라인을 바탕으로 **제품 표면(surface)**, **정보 객체 모델**, **화면/상태 구성**, **라벨링/카피 체계**, **상호작용 규칙**을 정리하여 디자인/개발/QA가 공통 참조할 **단일 IA 아티팩트** 제공.
* **대상**: PM/기획, 디자인, 프론트엔드/백엔드, QA, 보안·개인정보·법무.
* **범위(v1)**: Gmail 웹에서의 감지/팝업/캘린더 생성, 옵션 페이지, 온보딩 & 권한 플로우, 억제/중복/오류 상태.

---

## 1) 제품 표면(Information Surfaces) & 내비게이션 프레임

### 1.1 주요 표면 목록

A. **Gmail Surface** (Content Script Overlay)

* 본문 감지 → 팝업(오버레이) 노출
* 상태: 초안, 편집, 성공 토스트, 오류 배너, 경고 배지(모호/중복)

B. **Popup UI** (React)

* 필드: 제목, 날짜, 시작/종료, 장소, 회의 링크, 참석자
* CTA: `[일정 수정]`, `[캘린더 기록]`, `[닫기]`

C. **Options Page** (설정)

* 섹션: 기본값, 노출 정책, 중복, 상태 관리, 정책/문서
* RECORDED/SKIPPED 해제 관리 목록

D. **Onboarding / First Run**

* 설치 후 최초 실행 투어 + Google 로그인(OAuth) + 기본값 확인

E. **권한/인증 플로우**

* `chrome.identity` 기반 OAuth 동의 화면 → 실패/거부 처리

F. **알림/토스트**

* 성공/실패/가이드 토스트 (Gmail 내 팝업 영역)

### 1.2 IA 내비게이션 개념도

```
Gmail Thread (수신 메시지 최초 오픈)
  └─ [감지됨] → Popup: 초안
       ├─ [일정 수정] → 편집 모드
       ├─ [캘린더 기록] → 생성 진행 → 성공 토스트 + [캘린더에서 보기]
       └─ [닫기] → SKIPPED (재노출 억제)

브라우저 확장 메뉴 → Options Page
  ├─ 기본값
  ├─ 노출 정책
  ├─ 중복 경고
  ├─ 상태 관리(RECORDED/SKIPPED 해제)
  └─ 정책/문서 링크

설치/최초 실행 → Onboarding (투어 → 로그인 → 기본값 확인)
```

---

## 2) 콘텐츠 모델(Information Objects)

### 2.1 핵심 객체 & 속성 (표기 규칙: **UI 표기명** / \[데이터 키] : 타입 — 출처/검증/노출 위치)

* **이벤트 초안(ExtractedEvent)**

  * **제목** / \[`title`] : string — 규칙/문맥 추출, 필수, Popup 표시·수정 가능
  * **시작** / \[`start`] : ISO8601(+09:00) — 파싱/상대일 보정, 필수, Popup 표시·수정
  * **종료** / \[`end`] : ISO8601(+09:00) — 미기재 시 시작+60분(기본), Popup 표시·수정
  * **시간대** / \[`timezone`] : 'Asia/Seoul' 기본 — 본문 TZ 명시 시 변환, 비편집(정보)
  * **장소** / \[`location`] : string|null — 장소 키워드/주소 패턴, Popup 표시·수정
  * **온라인 회의 링크** / \[`meetingLink`] : url|null — Zoom/Meet/Teams 패턴, Popup 표시·수정
  * **참석자** / \[`attendees`] : string\[] — 헤더/본문 이메일 파싱(옵션), Popup 표시·수정
  * **신뢰도** / \[`confidence`] : number(0..1) — 경고 배지 임계 `<0.6`
  * **중복키** / \[`dedupeKey`] : string — `hash(title+date+location/link)`
  * **처리 상태** / \[`handledState`] : {status, updatedAt, origin} — 억제 정책 근거
  * **경고 목록** / \[`warnings`] : ('AMBIGUOUS\_TIME' | 'MISSING\_END' …)\[]

* **중복 검사 결과(DedupeResult)**

  * **중복 여부** / \[`isDuplicate`] : boolean — 배지 노출
  * **매칭 정보** / \[`matchedEventId|Summary|Start`] : string — 경고 문구에 사용

* **설정(Settings)**

  * **기본 캘린더** / \[`defaultCalendarId`]
  * **기본 종료시간(분)** / \[`defaultDurationMin`] (기본 60)
  * **기본 시간대** / \[`defaultTimezone`] ('Asia/Seoul')
  * **전송 직후 팝업 노출** / \[`showPostSendOnce`] (기본 ON)
  * **중복 경고** / \[`dedupeWarning`] (기본 ON)
  * **동일 스레드 무시 기간(시간)** / \[`ignoreWindowHours`] (기본 24h)
  * **언어** / \[`locale`] ('ko-KR')

* **로컬 상태(LocalState)**

  * **메시지 처리 상태** / \[`handledByMessageId`] : {messageId→HandledStatus}
  * **디듀프키 처리 상태** / \[`handledByDedupeKey`]
  * **스레드 마지막 노출 시각** / \[`lastExposureByThread`]

### 2.2 객체 ↔ 화면 매핑

* **Popup**: ExtractedEvent + DedupeResult + ErrorCode → 필드·배지·배너/토스트
* **Options**: Settings + LocalState → 폼/UI + 상태 해제 목록
* **Onboarding**: Settings(초기값) + OAuth 상태

---

## 3) 사이트맵 / 화면 인벤토리(Information Inventory)

### 3.1 Gmail Popup (Overlay)

* **P0: 초안 뷰**

  * 헤더: 아이콘 + "메일에서 일정 정보를 발견했어요" 서브텍스트
  * 본문 필드(읽기 전용 기본): 제목, 날짜, 시작/종료, 장소, 회의 링크, 참석자칩
  * 배지: `모호`(confidence<0.6), `중복`(isDuplicate=true)
  * 푸터 버튼: `[일정 수정]` `[캘린더 기록]` `[닫기]`
* **P0: 편집 뷰**

  * 각 필드 **인풋** 전환 + 인라인 검증(YYYY-MM-DD, HH\:mm, URL/Email)
  * 입력 힌트: "종료 시간이 없으면 시작+1시간으로 채웠어요. 수정 가능해요."
* **P0: 성공 토스트**

  * "캘린더에 추가됨" + `[캘린더에서 보기]`(새 탭)
* **P0: 오류 배너**

  * AUTH\_REQUIRED / NETWORK\_ERROR / PARSE\_FAILED 등 코드별 가이드 링크/재시도

### 3.2 Options Page

* **섹션 A. 기본값**

  * 기본 캘린더, 기본 종료시간(분), 시간대(Asia/Seoul 고정 기본), 언어
* **섹션 B. 노출 정책**

  * 전송 직후 팝업 노출 ON/OFF, 동일 스레드 무시기간(시간)
* **섹션 C. 중복 경고**

  * 중복 경고 ON/OFF, 경고 기준 설명(±15분 & 제목 & 장소/링크)
* **섹션 D. 상태 관리**

  * RECORDED/SKIPPED 목록(메시지ID·처리시각 표시) → 개별 **해제** 버튼
* **섹션 E. 정책/문서**

  * 개인정보처리방침, 데이터 보관 정책, 보안 체크리스트 링크

### 3.3 Onboarding

* Step 1: 기능 소개(1\~2장) + 데이터 처리 원칙 안내
* Step 2: Google 로그인(OAuth) → 권한 설명
* Step 3: 기본값 확인(캘린더/지속시간/시간대) → 완료

---

## 4) 상호작용 규칙(Interaction Rules) & 노출 정책

* **수신 메시지 최초 오픈 1회 노출** (FR-11): `handledByMessageId` 없을 때만 팝업.
* **보낸편함 열람 시 항상 억제** (FR-12): Sent 라벨/URL 패턴 감지 → 팝업 미노출.
* **발신 직후 1회(옵션)** (FR-13): 전송 토스트/스레드 업데이트 감지 시 1회 노출.
* **기록/닫기 후 영구 억제**: 해당 메시지ID/디듀프키 상태 저장.
* **동일 스레드 무시 기간**: `lastExposureByThread` 기준 기본 24h.
* **종료시간 기본 규칙** (FR-03): 미기재 → 시작+60분.
* **중복 경고** (FR-07): ±15분 윈도우 & 제목 유사(= 또는 편집거리≤2) & (장소 **또는** 링크) 일치.
* **모호성 경고** (FR-02): confidence<0.6 또는 상대/모호 표현 → 배지/가이드 노출.

---

## 5) 라벨링 & 카피(ko-KR) — i18n 키 사전

> 모든 문자열은 `src/shared/i18n/ko.json`으로 분리. 아래는 **권장 원문**과 **i18n 키** 초안.

| 키                         | 기본 텍스트                            |
| ------------------------- | --------------------------------- |
| popup.title               | 메일에서 일정 정보를 발견했어요                 |
| popup.subtitle            | 확인 후 ‘캘린더 기록’을 눌러주세요.             |
| popup.field.title         | 제목                                |
| popup.field.date          | 날짜                                |
| popup.field.start         | 시작                                |
| popup.field.end           | 종료                                |
| popup.field.location      | 장소                                |
| popup.field.meetingLink   | 온라인 회의 링크                         |
| popup.field.attendees     | 참석자                               |
| popup.badge.ambiguous     | 모호                                |
| popup.badge.duplicate     | 중복                                |
| popup.cta.edit            | 일정 수정                             |
| popup.cta.create          | 캘린더 기록                            |
| popup.cta.close           | 닫기                                |
| popup.hint.defaultEnd     | 종료 시간이 없어 시작+1시간으로 채웠어요. 수정 가능해요. |
| toast.created             | 캘린더에 추가됨                          |
| link.viewInCalendar       | 캘린더에서 보기                          |
| error.AUTH\_REQUIRED      | Google 로그인 필요                     |
| error.AUTH\_DENIED        | 권한이 거부되었어요                        |
| error.NETWORK\_ERROR      | 네트워크 오류가 발생했어요                    |
| error.QUOTA\_EXCEEDED     | 캘린더 쿼터를 초과했어요                     |
| error.PARSE\_FAILED       | 일정 정보를 찾지 못했어요                    |
| error.CAL\_DUPLICATE      | 유사 일정이 이미 있어요                     |
| error.CAL\_INSERT\_FAILED | 이벤트 생성에 실패했어요                     |
| error.INVALID\_INPUT      | 입력 형식이 올바르지 않아요                   |
| options.section.defaults  | 기본값                               |
| options.section.exposure  | 노출 정책                             |
| options.section.duplicate | 중복 경고                             |
| options.section.states    | 상태 관리                             |
| options.section.policies  | 정책 및 문서                           |
| options.action.resetState | 해제                                |

---

## 6) 검증/형식 규칙(Validation IA)

* **날짜**: YYYY-MM-DD, 필수 / 잘못된 형식 시 인라인 에러.
* **시간**: HH\:mm(24h), 시작<종료 필요(동일 시 +기본분 자동 보정 안내).
* **링크**: `https://` 필수, 도메인 화이트리스트(zoom.us|meet.google.com|teams.microsoft.com).
* **이메일**: RFC 5322 간이 패턴 허용, 다중 칩 추가/제거.
* **시간대**: 표시 전용(편집 불가), 본문 표기 시 변환 정보 툴팁.

---

## 7) 상태/오류 IA (UX 매핑)

* **경고 배지**:

  * *모호*: 상대일/모호 표현/신뢰도<0.6
  * *중복*: dedupe 결과 `true`
* **오류 배너**: 코드별 메시지 + 조치(로그인/재시도/가이드 링크)
* **빈 상태**: 파싱 실패 시 "일정 정보를 찾지 못했어요" + 편집 모드로 유도

---

## 8) 접근성(A11y) IA

* **포커스 순서**: 헤더 → 필드 → 버튼(편집/기록/닫기)
* **키보드**: `Tab` 순환, `Enter` 제출, `Esc` 닫기
* **ARIA**: 배지(role="status"), 에러(role="alert"), 토스트(aria-live="polite")
* **대비/크기**: WCAG AA 이상, 폼 라벨 명시

---

## 9) 계측/이벤트(Telementry) IA — i18n/PII 배제

| 이벤트               | 트리거        | 속성(비식별)                             |
| ----------------- | ---------- | ----------------------------------- |
| popup\_shown      | 팝업 최초 표시   | origin, confidence\_bucket          |
| parse\_success    | 파싱 성공      | has\_time, has\_link, has\_location |
| parse\_ambiguous  | 신뢰도<0.6    | reason(타입)                          |
| duplicate\_found  | 중복 결과 true | window\_minutes                     |
| create\_click     | 기록 버튼 클릭   | —                                   |
| create\_success   | insert OK  | latency\_bucket                     |
| create\_fail      | insert 실패  | error\_code                         |
| suppressed        | 노출 억제됨     | reason(sent/same-thread/handled)    |
| settings\_changed | 옵션 저장      | field\_keys                         |

---

## 10) 화면별 와이어 IA (텍스트)

### 10.1 Popup — 초안

```
[아이콘]  메일에서 일정 정보를 발견했어요
          확인 후 ‘캘린더 기록’을 눌러주세요.      [모호][중복]

제목: [A사 미팅]
날짜: [2025-09-03]
시작: [15:00]
종료: [16:00]
장소: [강남역 위워크 2층]
온라인 회의 링크: [https://meet.google.com/xxxx]
참석자: [a@ex.com] [b@ex.com]

[일정 수정]   [캘린더 기록]   [닫기]
```

### 10.2 Popup — 편집

```
제목: (input)  ⓘ 필수
날짜: (date)   ⓘ YYYY-MM-DD
시작: (time)   ⓘ HH:mm
종료: (time)   ⓘ 미기재 시 시작+1h 권장
장소: (text)
온라인 회의 링크: (url)
참석자: (chips + input)
[저장 후 기록] [취소]
```

### 10.3 Options

```
기본값
 ├─ 기본 캘린더: (select)
 ├─ 기본 종료시간(분): (number)
 ├─ 시간대: Asia/Seoul (readonly)
 └─ 언어: ko-KR
노출 정책
 ├─ 전송 직후 팝업 노출: (toggle)
 └─ 동일 스레드 무시기간(시간): (number)
중복 경고
 └─ 중복 경고: (toggle)  설명: ±15분 & 제목 & 장소/링크
상태 관리
 └─ RECORDED/SKIPPED 목록 [messageId][updatedAt] (해제 버튼)
정책/문서
 └─ 개인정보처리방침 | 데이터 보관 정책 | 보안 체크리스트
```

---

## 11) 라우팅/앵커 & test-id 가이드 (QA/테스트용)

* Popup 루트: `[data-testid="cal-butler-popup"]`
* 버튼: `[data-testid="btn-edit|btn-create|btn-close"]`
* 배지: `[data-testid="badge-ambiguous|badge-duplicate"]`
* 에러 배너: `[data-testid="error-banner"]`
* 토스트: `[data-testid="toast-created"]`
* Options 섹션: `#defaults`, `#exposure`, `#duplicate`, `#states`, `#policies`

---

## 12) 보안/개인정보 표면 IA

* Onboarding & Options 하단에 고정 **정책 링크** 노출
* Popup에는 원문/PII 미노출(추출 결과만). 로그/텔레메트리에는 비식별 값만.
* OAuth 요구 스코프 단일 표기(`calendar.events`) 및 목적 고지

---

## 13) 수용 기준(AC) 체크리스트 — 화면/상태 매핑

* **수신 처음 열람 → ≤1s 팝업** / 재오픈 미노출 (Gmail Surface)
* **보낸편함 미노출** (Sent 뷰 감지)
* **전송 직후 최대 1회 노출** (옵션)
* **종료 미기재 → +1h** (Popup 편집 힌트/자동 보정)
* **중복 조건 일치 시 경고 배지** (Popup)
* **권한 없을 때 가이드** (Onboarding/에러 배너)
* **handledState 저장 → 재시작에도 일관** (Options 상태 관리에서 확인 가능)

---

## 14) 용어(Glossary)

* **노출 억제**: 동일 메시지/스레드 재방문 시 팝업 미노출 규칙
* **상대표현**: "이번 주 금", "다음 화" 등 상대적 날짜/시간 표현
* **디듀프**: 캘린더 중복 이벤트 방지 로직

---

## 15) 후속 확장 슬롯(v1.1+)

* 반복/하루종일 필드 노출 슬롯(편집 뷰 하단 비활성 섹션)
* 다국어 전환 드롭다운(Options)
* 자동 생성(Undo 지원) 토글(옵트인)

---

### 부록 A) 객체-필드 ↔ 요구사항 매핑(요약)

| 요구사항          | IA 요소                             | 비고              |
| ------------- | --------------------------------- | --------------- |
| FR-01 감지      | Gmail Surface → Parser → Popup 초안 | 신호어·패턴          |
| FR-02 한국어 파싱  | Popup 경고 배지(모호)                   | 상대일/half-hour   |
| FR-03 종료 +1h  | Popup 편집 힌트/자동 보정                 | 기본 60분          |
| FR-04 팝업 UI   | Popup 초안/편집/CTA                   | 접근성 포함          |
| FR-05 캘린더 생성  | `[캘린더 기록]` → 성공 토스트               | 링크 새 탭          |
| FR-06 발신/수신   | 노출 정책                             | 옵션 제어           |
| FR-07 중복 체크   | 중복 배지/경고 문구                       | ±15분, 제목, 장소/링크 |
| FR-08 참석자 추출  | 참석자 칩                             | 옵션              |
| FR-09 오류/예외   | 오류 배너/가이드                         | 코드별 메시지         |
| FR-10 설정 화면   | Options 섹션                        |                 |
| FR-11 최초 1회   | LocalState 설계                     | messageId 기준    |
| FR-12 보낸편함 억제 | Sent 뷰 억제                         |                 |
| FR-13 발신 직후   | 옵션 + 노출 정책                        | 1회              |
| FR-14 상태 영속화  | Options 상태 관리                     | 해제 기능           |

---

> 본 IA 문서는 PRD/TRD/코드 가이드라인의 요구사항을 **화면·객체·라벨·상호작용** 단위로 연결했습니다. 변경 발생 시 본 문서를 싱글 소스로 업데이트하고, 디자인 산출물(와이어/컴포넌트)을 이 구조에 매핑해 주세요.
