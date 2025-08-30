# 캘집사 v1 디자인 가이드라인

*shadcn/ui · React 19 · Tailwind · Light Mode — Last updated: 2025-08-30 (UTC+9)*

본 문서는 PRD/TRD/코드 가이드라인을 바탕으로 **라이트 모드 중심**의 시각·상호작용 규칙을 정의합니다. 구현 스택은 **shadcn/ui + Tailwind**를 표준으로 하며, 접근성·성능·일관성을 최우선합니다.

---

## 0) 원칙 (Design Principles)

1. **선명한 위계, 빠른 확인**: “메일→한 번 확인→캘린더 기록” 플로우를 3초 내에 완결 가능하게.
2. **정보 최소화**: 팝업은 “제목/날짜/시간/장소/링크/참석자”만. 보조 정보는 툴팁/세컨더리 텍스트로.
3. **시그널 우선**: 모호/중복/오류는 배지·토스트로 즉시 피드백.
4. **한국어 가독성 최적화**: 한글 본문 대비·자간·행간 규칙.
5. **shadcn 일관성**: 컴포넌트 토큰(색·라운드·간격)을 커스텀해 **디자인-코드 1:1 매핑**.

---

## 1) 색상 시스템 (Light Palette)

> shadcn 표준 토큰(`--background`, `--foreground`, `--primary` 등)을 유지하되, **캘집사 스킴**으로 오버라이드합니다.

### 1.1 핵심 토큰 (CSS Variables, HSL)

```css
:root {
  /* Base */
  --background: 0 0% 100%;              /* #FFFFFF */
  --foreground: 222 47% 11%;            /* slate-900 */
  --muted: 210 40% 96%;                 /* slate-100 */
  --muted-foreground: 215 16% 47%;      /* slate-500 */
  --border: 214 32% 91%;                /* slate-200 */
  --input: 214 32% 91%;
  --ring: 221 83% 53%;                  /* brand outline */

  /* Brand */
  --primary: 221 83% 53%;               /* #2563EB (blue-600) */
  --primary-foreground: 210 40% 98%;    /* near-white */

  /* Accent/Secondary */
  --secondary: 173 80% 40%;             /* #0EA5A4 (teal-500) */
  --secondary-foreground: 210 40% 98%;

  /* Functional */
  --destructive: 0 72% 51%;             /* #EF4444 (red-500) */
  --destructive-foreground: 210 40% 98%;
  --warning: 37 92% 50%;                /* #F59E0B (amber-500) */
  --warning-foreground: 24 10% 10%;
  --success: 142 71% 45%;               /* #22C55E (green-500) */
  --success-foreground: 144 6% 15%;
  --info: 199 89% 48%;                  /* #06B6D4 (cyan-500) */
  --info-foreground: 210 40% 98%;

  /* Elevation (shadow color tint) */
  --shadow-color: 220 40% 2%;
  --radius: 16px; /* 2xl */
}
```

### 1.2 보조 팔레트 (참고 Hex)

* **Primary**: `#2563EB`(600), hover `#1D4ED8`(700), focus ring `#93C5FD`(300)
* **Secondary**(Teal): `#0EA5A4`, hover `#0D9488`
* **Success**: `#22C55E`, **Warning**: `#F59E0B`, **Destructive**: `#EF4444`, **Info**: `#06B6D4`
* **Neutrals**: `#111827`(900), `#6B7280`(500), `#E5E7EB`(200), `#F3F4F6`(100), `#FFFFFF`

### 1.3 상태 색상 매핑

* **모호(AMBIGUOUS)** → `warning`
* **중복(DUPLICATE)** → `info`(고지) 또는 `destructive/outline`(강한 경고) — v1은 **info 배지** 권장
* **오류(ERROR)** → `destructive`
* **성공(SUCCESS)** → `success`

---

## 2) 타이포그래피

* **폰트 패밀리**: `system-ui, -apple-system, BlinkMacSystemFont, 'Noto Sans KR', 'Segoe UI', Roboto, 'Apple SD Gothic Neo', Arial, sans-serif`
* **기본 크기/줄간**

  * Title(Surface 헤더) `text-lg/7` (17–18px, line-height 1.6)
  * Body `text-sm/6` (14–15px, line-height 1.5)
  * Caption/Help `text-xs/5`
* **가중치**: 제목 600, 본문 400, 강조 500
* **자간/문장부호**: 한국어 본문은 **자간 0**, 숫자/시간은 **탭너럴라이트**(mono 아님) 유지

---

## 3) 간격·레이아웃

* **그리드**: 팝업 **최대폭 440px**(모바일 360\~400px 대응). 옵션 페이지는 **12-column/24px gutter** 기준 카드형.
* **여백 스케일**: 4, 8, 12, 16, 20, 24, 32, 40
* **라운드**: `--radius: 16px` (카드/팝업), 입력류 `12px`, 배지 `9999px`
* **섀도 레벨**

  * Elev-1: `0 1px 2px hsl(var(--shadow-color)/0.07)`
  * Elev-2: `0 4px 12px hsl(var(--shadow-color)/0.08)` ← 팝업 기본
  * Elev-3: `0 12px 32px hsl(var(--shadow-color)/0.12)` ← 모달/드롭다운 겹침

---

## 4) 아이콘 & 일러스트

* **아이콘**: `lucide-react` 표준. 크기 16/18/20px. 컬러는 현재 텍스트 색상 상속.
* **매핑**: 모호=`AlertTriangle`, 중복=`CopyCheck` 또는 `Info`, 성공=`CheckCircle2`, 오류=`CircleX`.
* **일러스트**: v1 미사용(성능/주의 분산 방지).

---

## 5) 컴포넌트 가이드 (shadcn/ui 확장)

> shadcn 기본 variant를 유지하되 **semantic variant** 추가(`success|warning|info`).

### 5.1 Button

* **Variants**: `default(primary)`, `secondary`, `outline`, `ghost`, `destructive`
* **Size**: `sm`(28), `md`(36), `lg`(44)
* **규칙**:

  * 메인 CTA는 `default`(primary). 파괴적 행동은 `destructive`.
  * 비동기 액션에 스피너(좌측 16px) + 비활성화.

### 5.2 Badge *(중요)*

* **Variants**: `info`, `warning`, `success`, `destructive`, `secondary`, `outline`
* **용도**:

  * `모호` → `warning`
  * `중복` → `info`
* **콘텐츠**: 아이콘+텍스트(12px), 상·하 패딩 2px, 좌·우 8px, 라운드 pill.

### 5.3 Input / Select / Combobox (Attendee chips)

* 인풋 높이 36px, 내측 좌우 패딩 12px.
* 오류 상태: 테두리 `--destructive`, 도움말 텍스트 `text-destructive`.
* 참석자 칩: 라운드 pill, 배경 `muted`, 삭제 아이콘 `x` 14px.

### 5.4 Dialog/Sheet/Popover (Popup 구현)

* 팝업은 **Gmail 위 오버레이 카드**로 구현(모달 락 금지, ESC 닫기 허용).
* 최대폭 440px, 내부 패딩 16–20px, 헤더/본문/푸터 3영역.

### 5.5 Toast (성공/오류)

* 성공: `success` 색, 아이콘 `CheckCircle2`, 3s 후 자동 사라짐.
* 오류: `destructive` 색, 6s 유지, “재시도” 보조 버튼.

### 5.6 Form Helper & Validation

* 형식 가이드는 플레이스홀더가 아니라 **헬프 텍스트**로 제공.
* 잘못된 입력 시 실시간 에러(aria-live="polite").

---

## 6) 패턴 (PRD/TRD 연계)

### 6.1 팝업 — 초안

* 헤더: 제목, 보조문(캡션). 우측에 배지(모호/중복)가 **있을 때만** 표시.
* 본문: 읽기 전용 필드. 링크는 클릭 가능(새 탭 X, 보안상 복사 버튼 권장).
* 푸터: `일정 수정`(secondary) · `캘린더 기록`(primary) · `닫기`(ghost)

### 6.2 팝업 — 편집

* 필드 2열 레이아웃(날짜/시작·종료) + 나머지 1열.
* “종료 시간이 없으면 시작+1시간으로 채웠어요” 힌트.

### 6.3 성공 토스트

* 문구: **“캘린더에 추가됨”** + `캘린더에서 보기` 링크 버튼.

### 6.4 오류 배너

* 코드별 메시지/가이드. 링크 컬러는 `primary`.

### 6.5 Options 페이지

* 카드형 섹션(5개): 기본값/노출/중복/상태 관리/정책.
* 테이블 스타일 상태 목록: messageId (축약) · updatedAt · \[해제].

---

## 7) 접근성 (WCAG 2.1 AA)

* 대비비율: 텍스트 4.5:1 이상, 아이콘 3:1 이상.
* 포커스 스타일: 2px `--ring` 아웃라인 + 2px 오프셋.
* 키
