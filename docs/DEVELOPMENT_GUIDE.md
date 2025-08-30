# 캘집사 v1 개발 가이드 & 태스크 문서

*기반 문서: PRD, TRD, CODE_GUIDELINE, DESIGN_GUIDE, IA — Last updated: 2025-08-30 (UTC+9)*

---

## 📋 목차

1. [프로젝트 개요](#1-프로젝트-개요)
2. [개발 환경 설정](#2-개발-환경-설정)
3. [프로젝트 구조](#3-프로젝트-구조)
4. [단계별 개발 태스크](#4-단계별-개발-태스크)
5. [품질 관리](#5-품질-관리)
6. [트러블슈팅](#6-트러블슈팅)
7. [배포 가이드](#7-배포-가이드)

---

## 1. 프로젝트 개요

### 1.1 목표 및 범위

**캘집사**는 Gmail에서 일정 정보를 자동 감지하여 Google Calendar로 생성하는 Chrome Extension입니다.

**핵심 기능 (v1)**
- Gmail 본문 일정 감지 및 팝업 표시
- 한국어 날짜/시간 파싱 (상대일 포함)
- Google Calendar 연동
- 노출 정책 관리 (수신 첫 오픈 1회, 보낸편함 억제)
- 중복 감지 및 경고

### 1.2 기술 스택

- **플랫폼**: Chrome Extension Manifest V3
- **언어**: TypeScript 5.9+
- **프레임워크**: React 19+, Tailwind CSS v3, shadcn/ui
- **빌드**: Vite 7.0+
- **날짜/시간**: Luxon 3.x, chrono-node 4.x
- **테스트**: Vitest, Playwright, @testing-library/react
- **저장소**: chrome.storage (sync/local)

### 1.3 성능 목표

- 팝업 초안 표시: ≤ 800ms
- 캘린더 기록 클릭 후 UI 응답: ≤ 2s
- 파싱 성능: 200자당 < 5ms

---

## 2. 개발 환경 설정

### 2.1 필수 도구 설치

```bash
# Node.js 20.x LTS 설치 확인
node --version  # v20.x.x

# 패키지 매니저 설치 (권장: pnpm)
npm install -g pnpm

# Chrome 개발자 모드 활성화
# chrome://extensions/ → 개발자 모드 ON
```

### 2.2 프로젝트 초기화

#### 2.2.1 저장소 생성 및 기본 설정

```bash
# 프로젝트 디렉토리 생성
mkdir calendar_butler
cd calendar_butler

# Git 초기화
git init
echo "node_modules/\ndist/\n*.log\n.env\n.DS_Store" > .gitignore

# Package.json 초기화
pnpm init
```

#### 2.2.2 의존성 설치

```bash
# 프로덕션 의존성
pnpm add react@19 react-dom@19
pnpm add @types/react @types/react-dom
pnpm add lucide-react clsx tailwind-merge
pnpm add luxon chrono-node
pnpm add @types/luxon @types/chrono-node
pnpm add zustand zod

# 개발 의존성
pnpm add -D typescript@5.9 vite@7
pnpm add -D @vitejs/plugin-react
pnpm add -D tailwindcss@3 autoprefixer postcss
pnpm add -D eslint@8 @typescript-eslint/eslint-plugin
pnpm add -D prettier eslint-config-prettier
pnpm add -D vitest @testing-library/react @testing-library/jest-dom
pnpm add -D playwright @playwright/test
pnpm add -D @types/chrome

# shadcn/ui 설정
pnpm dlx shadcn-ui@latest init
```

#### 2.2.3 기본 설정 파일 생성

**tsconfig.json**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": false,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "noImplicitAny": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/shared/*": ["./src/shared/*"],
      "@/content/*": ["./src/content/*"],
      "@/background/*": ["./src/background/*"],
      "@/popup/*": ["./src/popup/*"],
      "@/options/*": ["./src/options/*"]
    }
  },
  "include": ["src", "test"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

**vite.config.ts**
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
        options: resolve(__dirname, 'options.html'),
        'content-script': resolve(__dirname, 'src/content/index.ts'),
        'service-worker': resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
  },
});
```

### 2.3 개발 환경 검증

**체크리스트:**
- [ ] Node.js 20.x 설치 완료
- [ ] 의존성 설치 오류 없음 (`pnpm install`)
- [ ] TypeScript 컴파일 오류 없음 (`pnpm tsc --noEmit`)
- [ ] Vite 빌드 성공 (`pnpm build`)
- [ ] Chrome Extensions 개발자 모드 활성화

---

## 3. 프로젝트 구조

### 3.1 디렉토리 구조

```
src/
├── content/                 # Content Script
│   ├── dom/                 # DOM 탐지 및 관찰
│   │   ├── selectors.ts     # Gmail 셀렉터 정의
│   │   ├── observer.ts      # MutationObserver 래퍼
│   │   └── extractor.ts     # 메시지 메타데이터 추출
│   ├── parser/              # 텍스트 파싱
│   │   ├── normalizer.ts    # 텍스트 정규화
│   │   ├── rules.ts         # 정규식 규칙
│   │   ├── chrono-refiner.ts # chrono-node 커스텀
│   │   └── scorer.ts        # 신뢰도 계산
│   ├── exposure/            # 노출 정책
│   │   ├── state-machine.ts # 상태 관리
│   │   └── policies.ts      # 노출 규칙
│   ├── bridge/              # 메시징
│   │   └── messaging.ts     # SW 통신
│   └── index.ts             # 진입점
├── background/              # Service Worker
│   ├── auth/                # OAuth 인증
│   │   └── google-auth.ts
│   ├── calendar/            # Calendar API
│   │   ├── client.ts        # API 클라이언트
│   │   └── dedupe.ts        # 중복 검사
│   ├── storage/             # 저장소 관리
│   │   └── adapter.ts
│   └── index.ts             # 진입점
├── popup/                   # Popup UI
│   ├── components/          # React 컴포넌트
│   ├── hooks/               # 커스텀 훅
│   ├── store/               # Zustand 스토어
│   └── index.tsx            # 진입점
├── options/                 # Options 페이지
│   ├── components/
│   └── index.tsx
├── shared/                  # 공통 모듈
│   ├── types/               # 타입 정의
│   ├── utils/               # 유틸리티
│   ├── constants/           # 상수
│   └── i18n/                # 다국어
└── styles/                  # 전역 스타일
    └── globals.css
```

### 3.2 핵심 타입 정의

**src/shared/types/index.ts**
```typescript
export type HandledStatus = 'PENDING' | 'RECORDED' | 'SKIPPED';

export interface SourceMeta {
  type: 'gmail';
  threadId: string;
  messageId: string;
}

export interface ExtractedEvent {
  source: SourceMeta;
  title: string;
  start: string;  // ISO8601 with offset
  end: string;
  timezone: string;
  location?: string | null;
  meetingLink?: string | null;
  attendees?: string[];
  confidence: number;
  dedupeKey: string;
  handledState: {
    status: HandledStatus;
    updatedAt: string;
    origin: 'received-open' | 'sent-postsend';
  };
  warnings?: Array<'AMBIGUOUS_TIME'|'AMBIGUOUS_DATE'|'MISSING_END'|'MULTIPLE_CANDIDATES'>;
}

export type ErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_DENIED' 
  | 'NETWORK_ERROR'
  | 'QUOTA_EXCEEDED'
  | 'PARSE_FAILED'
  | 'CAL_DUPLICATE'
  | 'CAL_INSERT_FAILED'
  | 'INVALID_INPUT';

export interface Settings {
  defaultCalendarId: string | 'primary';
  defaultDurationMin: number;
  defaultTimezone: string;
  showPostSendOnce: boolean;
  dedupeWarning: boolean;
  ignoreWindowHours: number;
  locale: 'ko-KR';
}
```

---

## 4. 단계별 개발 태스크

### Phase 1: 기본 설정 및 Manifest

#### 4.1.1 Manifest V3 생성

**public/manifest.json**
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
  "oauth2": {
    "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "scopes": ["https://www.googleapis.com/auth/calendar.events"]
  }
}
```

#### 4.1.2 HTML 파일 생성

**popup.html**
```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>캘집사</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/popup/index.tsx"></script>
</body>
</html>
```

**options.html**
```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>캘집사 설정</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/options/index.tsx"></script>
</body>
</html>
```

**체크리스트 (Phase 1):**
- [ ] manifest.json 작성 완료
- [ ] 기본 HTML 파일 생성
- [ ] 아이콘 파일 준비
- [ ] Chrome에서 확장 프로그램 로드 성공
- [ ] 기본 빌드 테스트 통과

---

### Phase 2: Content Script 개발

#### 4.2.1 Gmail DOM 선택자 및 관찰자

**src/content/dom/selectors.ts**
```typescript
export const GMAIL_SELECTORS = {
  // 메시지 컨테이너
  MESSAGE_CONTAINER: '[data-message-id]',
  THREAD_VIEW: '[role="main"] [data-thread-id]',
  
  // 메시지 내용
  MESSAGE_BODY: '.ii.gt .a3s.aiL',
  MESSAGE_HEADERS: '.go .gD',
  
  // 메타데이터
  MESSAGE_ID_ATTR: 'data-message-id',
  THREAD_ID_ATTR: 'data-thread-id',
  
  // 보낸편함 감지
  SENT_LABEL: '[data-thread-id][aria-label*="Sent"]',
  
  // 전송 토스트
  SEND_TOAST: '[role="alert"][aria-live="assertive"]',
} as const;

export function isGmailPage(): boolean {
  return window.location.hostname === 'mail.google.com';
}

export function isSentView(): boolean {
  return window.location.hash.includes('#sent') || 
         document.querySelector(GMAIL_SELECTORS.SENT_LABEL) !== null;
}
```

**src/content/dom/observer.ts**
```typescript
export class GmailObserver {
  private observer: MutationObserver;
  private callbacks: Array<(element: Element) => void> = [];

  constructor() {
    this.observer = new MutationObserver(this.handleMutations.bind(this));
  }

  start(): void {
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-message-id', 'data-thread-id']
    });
  }

  stop(): void {
    this.observer.disconnect();
  }

  onMessageOpen(callback: (element: Element) => void): void {
    this.callbacks.push(callback);
  }

  private handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            const messageContainer = element.querySelector(GMAIL_SELECTORS.MESSAGE_CONTAINER);
            if (messageContainer) {
              this.callbacks.forEach(callback => callback(messageContainer));
            }
          }
        }
      }
    }
  }
}
```

#### 4.2.2 메시지 메타데이터 추출

**src/content/dom/extractor.ts**
```typescript
import { GMAIL_SELECTORS } from './selectors';
import { SourceMeta } from '@/shared/types';

export interface MessageMeta {
  messageId: string;
  threadId: string;
  timestamp: string;
  isSent: boolean;
  bodyText: string;
}

export function extractMessageMeta(element: Element): MessageMeta | null {
  const messageId = element.getAttribute(GMAIL_SELECTORS.MESSAGE_ID_ATTR);
  const threadContainer = element.closest(`[${GMAIL_SELECTORS.THREAD_ID_ATTR}]`);
  const threadId = threadContainer?.getAttribute(GMAIL_SELECTORS.THREAD_ID_ATTR);

  if (!messageId || !threadId) {
    return null;
  }

  const bodyElement = element.querySelector(GMAIL_SELECTORS.MESSAGE_BODY);
  const bodyText = normalizeText(bodyElement?.textContent || '');

  return {
    messageId,
    threadId,
    timestamp: new Date().toISOString(),
    isSent: isSentView(),
    bodyText
  };
}

function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/--\s*$.*$/gm, '') // 서명 제거
    .replace(/^>.*$/gm, '') // 인용 제거
    .trim();
}
```

#### 4.2.3 파싱 엔진 구현

**src/content/parser/rules.ts**
```typescript
export const KOREAN_PATTERNS = {
  // 날짜 패턴
  DATE_PATTERNS: [
    /(\d{1,2})[./월]\s?(\d{1,2})(?:일)?(?:\((?:월|화|수|목|금|토|일)\))?/g,
    /(\d{4})-(\d{2})-(\d{2})/g,
    /(\d{1,2})월\s?(\d{1,2})일(?:\((?:월|화|수|목|금|토|일)\))?/g,
  ],

  // 시간 패턴
  TIME_PATTERNS: [
    /(오전|오후)?\s?(\d{1,2})(?:[:시]\s?(\d{2})?)?(?:분)?/g,
    /(\d{1,2}):(\d{2})/g,
  ],

  // 상대일 패턴
  RELATIVE_DATE: [
    /이번\s?주\s?(월|화|수|목|금|토|일)/g,
    /다음\s?주?\s?(월|화|수|목|금|토|일)/g,
    /(오늘|내일|모레)/g,
  ],

  // 신호어
  SCHEDULE_SIGNALS: [
    '확정 일정', '일정 확정', '최종 일정', '미팅 일시', 
    '회의 시간', '약속', '만남', '면담'
  ],

  // 장소/링크
  LOCATION_PATTERNS: [
    /(https?:\/\/\S+)/g,
    /(zoom\.us|meet\.google\.com|teams\.microsoft\.com)/gi,
    /(\d+층|\d+호|회의실|빌딩|역|카페)/g,
  ]
} as const;

export function hasScheduleSignals(text: string): boolean {
  return KOREAN_PATTERNS.SCHEDULE_SIGNALS.some(signal => 
    text.includes(signal)
  );
}
```

**src/content/parser/chrono-refiner.ts**
```typescript
import { Chrono, ParsedResult } from 'chrono-node';
import { DateTime } from 'luxon';

export class KoreanRefiner {
  private chrono: Chrono;

  constructor() {
    this.chrono = new Chrono();
    this.setupKoreanRefiners();
  }

  parse(text: string, referenceDate: Date): ParsedResult[] {
    return this.chrono.parse(text, referenceDate);
  }

  private setupKoreanRefiners(): void {
    // 한국어 상대일 처리
    this.chrono.refiners.push({
      refine: (context, results) => {
        return results.map(result => {
          const text = context.text.substring(result.index, result.index + result.text.length);
          
          // "이번 주 금" 처리
          const thisWeekMatch = text.match(/이번\s?주\s?(월|화|수|목|금|토|일)/);
          if (thisWeekMatch) {
            const dayKo = thisWeekMatch[1];
            const dayNum = this.koreanDayToNumber(dayKo);
            const thisWeekDate = this.getThisWeekDate(context.reference, dayNum);
            
            result.start.assign('year', thisWeekDate.year);
            result.start.assign('month', thisWeekDate.month);
            result.start.assign('day', thisWeekDate.day);
          }

          // "3시 반" 처리
          const halfHourMatch = text.match(/(\d{1,2})시\s?반/);
          if (halfHourMatch) {
            const hour = parseInt(halfHourMatch[1]);
            result.start.assign('hour', hour);
            result.start.assign('minute', 30);
          }

          return result;
        });
      }
    });
  }

  private koreanDayToNumber(day: string): number {
    const days = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
    return days[day] ?? 0;
  }

  private getThisWeekDate(reference: Date, dayOfWeek: number): DateTime {
    const ref = DateTime.fromJSDate(reference).setZone('Asia/Seoul');
    const diff = dayOfWeek - ref.weekday;
    return ref.plus({ days: diff });
  }
}
```

#### 4.2.4 노출 정책 구현

**src/content/exposure/state-machine.ts**
```typescript
import { HandledStatus } from '@/shared/types';

export interface ExposureState {
  handledByMessageId: Record<string, HandledStatus>;
  handledByDedupeKey: Record<string, HandledStatus>;
  lastExposureByThread: Record<string, string>;
}

export class ExposurePolicyEngine {
  constructor(private state: ExposureState, private settings: Settings) {}

  shouldShowPopup(meta: {
    messageId: string;
    threadId: string; 
    isSentView: boolean;
    now: string;
  }): boolean {
    // 보낸편함 억제
    if (meta.isSentView) return false;

    // 이미 처리된 메시지
    if (this.state.handledByMessageId[meta.messageId]) return false;

    // 무시 기간 체크
    const lastExposure = this.state.lastExposureByThread[meta.threadId];
    if (lastExposure) {
      const lastTime = DateTime.fromISO(lastExposure);
      const now = DateTime.fromISO(meta.now);
      const diffHours = now.diff(lastTime, 'hours').hours;
      
      if (diffHours < this.settings.ignoreWindowHours) {
        return false;
      }
    }

    return true;
  }

  markExposed(threadId: string, timestamp: string): void {
    this.state.lastExposureByThread[threadId] = timestamp;
  }

  markHandled(messageId: string, dedupeKey: string, status: HandledStatus): void {
    this.state.handledByMessageId[messageId] = status;
    this.state.handledByDedupeKey[dedupeKey] = status;
  }
}
```

**체크리스트 (Phase 2):**
- [ ] Gmail DOM 선택자 정의 완료
- [ ] MutationObserver 구현 및 테스트
- [ ] 메시지 메타데이터 추출 로직 완료
- [ ] 한국어 파싱 규칙 구현
- [ ] chrono-node 커스텀 Refiner 완료
- [ ] 노출 정책 엔진 구현
- [ ] Content Script 통합 테스트 통과

---

### Phase 3: Service Worker 개발

#### 4.3.1 Google OAuth 인증

**src/background/auth/google-auth.ts**
```typescript
export class GoogleAuthService {
  private readonly CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

  async getAuthToken(): Promise<string> {
    try {
      const token = await chrome.identity.getAuthToken({
        interactive: true,
        scopes: [this.CALENDAR_SCOPE]
      });
      
      if (!token) {
        throw new Error('AUTH_REQUIRED');
      }
      
      return token;
    } catch (error) {
      if (error instanceof Error && error.message.includes('denied')) {
        throw new Error('AUTH_DENIED');
      }
      throw new Error('AUTH_REQUIRED');
    }
  }

  async removeAuthToken(): Promise<void> {
    const token = await chrome.identity.getAuthToken({ interactive: false });
    if (token) {
      await chrome.identity.removeCachedAuthToken({ token });
    }
  }

  async validateToken(token: string): Promise<boolean> {
    try {
      const response = await fetch(
        `https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${token}`
      );
      return response.ok;
    } catch {
      return false;
    }
  }
}
```

#### 4.3.2 Calendar API 클라이언트

**src/background/calendar/client.ts**
```typescript
import { ExtractedEvent, Settings } from '@/shared/types';

export class CalendarClient {
  constructor(private authService: GoogleAuthService) {}

  async createEvent(event: ExtractedEvent, settings: Settings): Promise<{ ok: true; htmlLink: string } | { ok: false; error: string }> {
    try {
      const token = await this.authService.getAuthToken();
      
      const requestBody = {
        summary: event.title,
        start: {
          dateTime: event.start,
          timeZone: event.timezone
        },
        end: {
          dateTime: event.end,
          timeZone: event.timezone
        },
        location: event.location || undefined,
        attendees: (event.attendees || []).map(email => ({ email })),
        description: 'Created by Cal Butler',
        conferenceData: this.buildConferenceData(event)
      };

      const calendarId = settings.defaultCalendarId || 'primary';
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        return { ok: false, error: this.mapErrorCode(response.status, errorData) };
      }

      const eventData = await response.json();
      return { ok: true, htmlLink: eventData.htmlLink };

    } catch (error) {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  }

  async listEvents(query: string, timeMin: string, timeMax: string): Promise<any[]> {
    const token = await this.authService.getAuthToken();
    
    const params = new URLSearchParams({
      q: query,
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime'
    });

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
      {
        headers: { 'Authorization': `Bearer ${token}` }
      }
    );

    if (!response.ok) throw new Error('CALENDAR_API_ERROR');
    
    const data = await response.json();
    return data.items || [];
  }

  private buildConferenceData(event: ExtractedEvent) {
    if (event.meetingLink?.includes('meet.google.com')) {
      return {
        createRequest: {
          requestId: event.dedupeKey.slice(0, 16),
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      };
    }
    return undefined;
  }

  private mapErrorCode(status: number, errorData: any): string {
    switch (status) {
      case 401: return 'AUTH_REQUIRED';
      case 403: return 'QUOTA_EXCEEDED';
      case 409: return 'CAL_DUPLICATE';
      default: return 'CAL_INSERT_FAILED';
    }
  }
}
```

#### 4.3.3 중복 검사 엔진

**src/background/calendar/dedupe.ts**
```typescript
import { ExtractedEvent } from '@/shared/types';
import { DateTime } from 'luxon';

export interface DedupeResult {
  isDuplicate: boolean;
  matchedEventId?: string;
  matchedSummary?: string;
  matchedStart?: string;
}

export class DedupeEngine {
  constructor(private calendarClient: CalendarClient) {}

  async checkDuplicate(event: ExtractedEvent): Promise<DedupeResult> {
    try {
      const startTime = DateTime.fromISO(event.start);
      const timeMin = startTime.minus({ minutes: 60 }).toISO();
      const timeMax = startTime.plus({ minutes: 60 }).toISO();

      const existingEvents = await this.calendarClient.listEvents(
        event.title,
        timeMin,
        timeMax
      );

      for (const existing of existingEvents) {
        if (this.isMatch(event, existing)) {
          return {
            isDuplicate: true,
            matchedEventId: existing.id,
            matchedSummary: existing.summary,
            matchedStart: existing.start?.dateTime || existing.start?.date
          };
        }
      }

      return { isDuplicate: false };
    } catch {
      // 중복 검사 실패 시 false 반환 (생성 허용)
      return { isDuplicate: false };
    }
  }

  private isMatch(newEvent: ExtractedEvent, existingEvent: any): boolean {
    // 제목 유사도 체크
    const titleMatch = this.isSimilarTitle(newEvent.title, existingEvent.summary || '');
    if (!titleMatch) return false;

    // 장소 또는 링크 일치 체크
    const locationMatch = newEvent.location && 
      existingEvent.location && 
      newEvent.location === existingEvent.location;

    const linkMatch = newEvent.meetingLink &&
      existingEvent.hangoutLink &&
      newEvent.meetingLink.includes(existingEvent.hangoutLink);

    return locationMatch || linkMatch;
  }

  private isSimilarTitle(title1: string, title2: string): boolean {
    const normalize = (str: string) => str.toLowerCase().replace(/\s+/g, ' ').trim();
    const norm1 = normalize(title1);
    const norm2 = normalize(title2);

    // 완전 일치
    if (norm1 === norm2) return true;

    // 편집 거리 ≤ 2
    return this.levenshteinDistance(norm1, norm2) <= 2;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    return matrix[str2.length][str1.length];
  }
}
```

#### 4.3.4 메시징 핸들러

**src/background/index.ts**
```typescript
import { GoogleAuthService } from './auth/google-auth';
import { CalendarClient } from './calendar/client';
import { DedupeEngine } from './calendar/dedupe';

class ServiceWorkerHandler {
  private authService = new GoogleAuthService();
  private calendarClient = new CalendarClient(this.authService);
  private dedupeEngine = new DedupeEngine(this.calendarClient);

  constructor() {
    this.setupMessageHandlers();
  }

  private setupMessageHandlers(): void {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message).then(sendResponse);
      return true; // 비동기 응답
    });
  }

  private async handleMessage(message: any): Promise<any> {
    try {
      switch (message.type) {
        case 'REQUEST_DEDUPE':
          return await this.handleDedupeRequest(message.payload);
        case 'CREATE_EVENT':
          return await this.handleCreateEvent(message.payload);
        case 'GET_SETTINGS':
          return await this.getSettings();
        case 'SAVE_SETTINGS':
          return await this.saveSettings(message.payload);
        default:
          throw new Error('UNKNOWN_MESSAGE_TYPE');
      }
    } catch (error) {
      return { error: error.message };
    }
  }

  private async handleDedupeRequest(payload: { event: ExtractedEvent }) {
    const result = await this.dedupeEngine.checkDuplicate(payload.event);
    return { type: 'DEDUPE_RESULT', payload: result };
  }

  private async handleCreateEvent(payload: { event: ExtractedEvent; userEdits?: Partial<ExtractedEvent> }) {
    const settings = await this.getSettings();
    const finalEvent = { ...payload.event, ...payload.userEdits };
    
    const result = await this.calendarClient.createEvent(finalEvent, settings);
    return { type: 'CREATE_RESULT', payload: result };
  }

  private async getSettings(): Promise<Settings> {
    const stored = await chrome.storage.sync.get('settings');
    return {
      defaultCalendarId: 'primary',
      defaultDurationMin: 60,
      defaultTimezone: 'Asia/Seoul',
      showPostSendOnce: true,
      dedupeWarning: true,
      ignoreWindowHours: 24,
      locale: 'ko-KR',
      ...stored.settings
    };
  }

  private async saveSettings(settings: Partial<Settings>): Promise<void> {
    await chrome.storage.sync.set({ settings });
  }
}

new ServiceWorkerHandler();
```

**체크리스트 (Phase 3):**
- [ ] Google OAuth 인증 구현 완료
- [ ] Calendar API 클라이언트 구현
- [ ] 중복 검사 엔진 구현
- [ ] 메시징 시스템 구현
- [ ] 설정 저장/로드 기능 완료
- [ ] Service Worker 통합 테스트 통과

---

### Phase 4: Popup UI 개발

#### 4.4.1 기본 컴포넌트 설정

**src/popup/components/ui/** (shadcn/ui 컴포넌트들)
```bash
# shadcn/ui 컴포넌트 설치
pnpm dlx shadcn-ui@latest add button badge input label textarea
pnpm dlx shadcn-ui@latest add dialog toast form select
```

#### 4.4.2 메인 팝업 컴포넌트

**src/popup/components/EventPopup.tsx**
```typescript
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExtractedEvent } from '@/shared/types';
import { EventForm } from './EventForm';
import { AlertTriangle, CopyCheck } from 'lucide-react';

interface EventPopupProps {
  event: ExtractedEvent | null;
  onEdit: () => void;
  onCreate: (event: ExtractedEvent) => void;
  onClose: () => void;
}

export function EventPopup({ event, onEdit, onCreate, onClose }: EventPopupProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  if (!event) return null;

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      await onCreate(event);
    } finally {
      setIsCreating(false);
    }
  };

  const showAmbiguousWarning = event.confidence < 0.6 || 
    event.warnings?.includes('AMBIGUOUS_TIME');

  return (
    <div className="w-[440px] max-w-full bg-white rounded-2xl shadow-xl p-6" data-testid="cal-butler-popup">
      {/* 헤더 */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">
            메일에서 일정 정보를 발견했어요
          </h2>
          <p className="text-sm text-gray-600">
            확인 후 '캘린더 기록'을 눌러주세요.
          </p>
        </div>
        
        {/* 경고 배지 */}
        <div className="flex gap-2 ml-4">
          {showAmbiguousWarning && (
            <Badge variant="warning" className="flex items-center gap-1" data-testid="badge-ambiguous">
              <AlertTriangle className="w-3 h-3" />
              모호
            </Badge>
          )}
          {/* TODO: 중복 배지 */}
        </div>
      </div>

      {/* 본문 */}
      {isEditing ? (
        <EventForm 
          event={event}
          onSave={(updatedEvent) => {
            setIsEditing(false);
            onCreate(updatedEvent);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <EventPreview event={event} />
      )}

      {/* 푸터 버튼 */}
      {!isEditing && (
        <div className="flex gap-3 mt-6">
          <Button
            variant="secondary"
            onClick={() => setIsEditing(true)}
            data-testid="btn-edit"
          >
            일정 수정
          </Button>
          <Button
            onClick={handleCreate}
            disabled={isCreating}
            data-testid="btn-create"
            className="flex-1"
          >
            {isCreating ? '생성 중...' : '캘린더 기록'}
          </Button>
          <Button
            variant="ghost"
            onClick={onClose}
            data-testid="btn-close"
          >
            닫기
          </Button>
        </div>
      )}
    </div>
  );
}

function EventPreview({ event }: { event: ExtractedEvent }) {
  const formatDateTime = (isoString: string) => {
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Seoul'
    }).format(new Date(isoString));
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium text-gray-700">제목</label>
        <div className="mt-1 p-3 bg-gray-50 rounded-lg">{event.title}</div>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-gray-700">시작</label>
          <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm">
            {formatDateTime(event.start)}
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700">종료</label>
          <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm">
            {formatDateTime(event.end)}
          </div>
        </div>
      </div>

      {event.location && (
        <div>
          <label className="text-sm font-medium text-gray-700">장소</label>
          <div className="mt-1 p-3 bg-gray-50 rounded-lg">{event.location}</div>
        </div>
      )}

      {event.meetingLink && (
        <div>
          <label className="text-sm font-medium text-gray-700">온라인 회의 링크</label>
          <div className="mt-1 p-3 bg-gray-50 rounded-lg">
            <a href={event.meetingLink} target="_blank" rel="noopener noreferrer" 
               className="text-blue-600 hover:underline break-all">
              {event.meetingLink}
            </a>
          </div>
        </div>
      )}

      {event.attendees && event.attendees.length > 0 && (
        <div>
          <label className="text-sm font-medium text-gray-700">참석자</label>
          <div className="mt-1 flex flex-wrap gap-2">
            {event.attendees.map((email, index) => (
              <Badge key={index} variant="secondary">{email}</Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

#### 4.4.3 이벤트 폼 컴포넌트

**src/popup/components/EventForm.tsx**
```typescript
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ExtractedEvent } from '@/shared/types';
import { DateTime } from 'luxon';

interface EventFormProps {
  event: ExtractedEvent;
  onSave: (event: ExtractedEvent) => void;
  onCancel: () => void;
}

export function EventForm({ event, onSave, onCancel }: EventFormProps) {
  const [formData, setFormData] = useState(() => {
    const start = DateTime.fromISO(event.start).setZone('Asia/Seoul');
    const end = DateTime.fromISO(event.end).setZone('Asia/Seoul');
    
    return {
      title: event.title,
      date: start.toFormat('yyyy-MM-dd'),
      startTime: start.toFormat('HH:mm'),
      endTime: end.toFormat('HH:mm'),
      location: event.location || '',
      meetingLink: event.meetingLink || '',
      attendees: event.attendees?.join(', ') || ''
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = '제목은 필수입니다';
    }

    if (!formData.date) {
      newErrors.date = '날짜는 필수입니다';
    }

    if (!formData.startTime) {
      newErrors.startTime = '시작 시간은 필수입니다';
    }

    if (formData.meetingLink && !isValidURL(formData.meetingLink)) {
      newErrors.meetingLink = '올바른 URL 형식이 아닙니다';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validateForm()) return;

    const baseDateTime = DateTime.fromFormat(`${formData.date} ${formData.startTime}`, 'yyyy-MM-dd HH:mm', {
      zone: 'Asia/Seoul'
    });

    const endDateTime = DateTime.fromFormat(`${formData.date} ${formData.endTime}`, 'yyyy-MM-dd HH:mm', {
      zone: 'Asia/Seoul'
    });

    const updatedEvent: ExtractedEvent = {
      ...event,
      title: formData.title.trim(),
      start: baseDateTime.toISO(),
      end: endDateTime.toISO(),
      location: formData.location.trim() || null,
      meetingLink: formData.meetingLink.trim() || null,
      attendees: formData.attendees 
        ? formData.attendees.split(',').map(email => email.trim()).filter(Boolean)
        : []
    };

    onSave(updatedEvent);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="title">제목 *</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          className={errors.title ? 'border-red-500' : ''}
        />
        {errors.title && <p className="text-sm text-red-600 mt-1">{errors.title}</p>}
      </div>

      <div>
        <Label htmlFor="date">날짜 *</Label>
        <Input
          id="date"
          type="date"
          value={formData.date}
          onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
          className={errors.date ? 'border-red-500' : ''}
        />
        {errors.date && <p className="text-sm text-red-600 mt-1">{errors.date}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="startTime">시작 시간 *</Label>
          <Input
            id="startTime"
            type="time"
            value={formData.startTime}
            onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
            className={errors.startTime ? 'border-red-500' : ''}
          />
          {errors.startTime && <p className="text-sm text-red-600 mt-1">{errors.startTime}</p>}
        </div>
        <div>
          <Label htmlFor="endTime">종료 시간</Label>
          <Input
            id="endTime"
            type="time"
            value={formData.endTime}
            onChange={(e) => setFormData(prev => ({ ...prev, endTime: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="location">장소</Label>
        <Input
          id="location"
          value={formData.location}
          onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
          placeholder="예: 강남역 위워크 2층"
        />
      </div>

      <div>
        <Label htmlFor="meetingLink">온라인 회의 링크</Label>
        <Input
          id="meetingLink"
          type="url"
          value={formData.meetingLink}
          onChange={(e) => setFormData(prev => ({ ...prev, meetingLink: e.target.value }))}
          placeholder="https://meet.google.com/..."
          className={errors.meetingLink ? 'border-red-500' : ''}
        />
        {errors.meetingLink && <p className="text-sm text-red-600 mt-1">{errors.meetingLink}</p>}
      </div>

      <div>
        <Label htmlFor="attendees">참석자</Label>
        <Input
          id="attendees"
          value={formData.attendees}
          onChange={(e) => setFormData(prev => ({ ...prev, attendees: e.target.value }))}
          placeholder="이메일을 쉼표로 구분: user1@example.com, user2@example.com"
        />
      </div>

      <div className="flex gap-3 pt-4">
        <Button onClick={handleSave} className="flex-1">
          저장 후 기록
        </Button>
        <Button variant="outline" onClick={onCancel}>
          취소
        </Button>
      </div>
    </div>
  );
}

function isValidURL(string: string): boolean {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
}
```

**체크리스트 (Phase 4):**
- [ ] shadcn/ui 컴포넌트 설정 완료
- [ ] 메인 팝업 컴포넌트 구현
- [ ] 이벤트 폼 컴포넌트 구현
- [ ] 경고 배지 시스템 구현
- [ ] 폼 검증 로직 구현
- [ ] 접근성 속성 적용
- [ ] UI 컴포넌트 테스트 통과

---

### Phase 5: Options 페이지 개발

#### 4.5.1 옵션 페이지 메인 컴포넌트

**src/options/components/OptionsPage.tsx**
```typescript
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings } from '@/shared/types';

export function OptionsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
    setSettings(response);
  };

  const saveSettings = async () => {
    if (!settings) return;
    
    setIsSaving(true);
    try {
      await chrome.runtime.sendMessage({ 
        type: 'SAVE_SETTINGS', 
        payload: settings 
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!settings) return <div>로딩 중...</div>;

  return (
    <div className="container mx-auto max-w-4xl p-6 space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">캘집사 설정</h1>
        <p className="text-gray-600 mt-2">Gmail 일정 감지 및 캘린더 생성 설정을 관리합니다.</p>
      </div>

      {/* 기본값 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>기본값</CardTitle>
          <CardDescription>새로운 일정에 적용될 기본 설정입니다.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="defaultDuration">기본 종료시간 (분)</Label>
            <Input
              id="defaultDuration"
              type="number"
              min="15"
              max="480"
              value={settings.defaultDurationMin}
              onChange={(e) => setSettings(prev => prev ? {
                ...prev,
                defaultDurationMin: parseInt(e.target.value) || 60
              } : null)}
            />
            <p className="text-sm text-gray-500 mt-1">
              종료시간이 명시되지 않은 경우 시작시간에서 더할 시간입니다.
            </p>
          </div>

          <div>
            <Label>기본 시간대</Label>
            <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm">
              Asia/Seoul (UTC+9) - 고정
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 노출 정책 */}
      <Card>
        <CardHeader>
          <CardTitle>노출 정책</CardTitle>
          <CardDescription>팝업이 언제 표시될지 설정합니다.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>전송 직후 팝업 노출</Label>
              <p className="text-sm text-gray-500">
                메일 전송 직후 일정이 감지되면 팝업을 표시합니다.
              </p>
            </div>
            <Switch
              checked={settings.showPostSendOnce}
              onCheckedChange={(checked) => setSettings(prev => prev ? {
                ...prev,
                showPostSendOnce: checked
              } : null)}
            />
          </div>

          <div>
            <Label htmlFor="ignoreWindow">동일 스레드 무시 기간 (시간)</Label>
            <Input
              id="ignoreWindow"
              type="number"
              min="1"
              max="168"
              value={settings.ignoreWindowHours}
              onChange={(e) => setSettings(prev => prev ? {
                ...prev,
                ignoreWindowHours: parseInt(e.target.value) || 24
              } : null)}
            />
            <p className="text-sm text-gray-500 mt-1">
              같은 스레드에서 팝업을 다시 표시하지 않을 시간입니다.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 중복 경고 */}
      <Card>
        <CardHeader>
          <CardTitle>중복 경고</CardTitle>
          <CardDescription>이미 존재하는 일정과의 중복을 감지합니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>중복 경고 활성화</Label>
              <p className="text-sm text-gray-500">
                비슷한 제목, 시간(±15분), 장소/링크가 일치하는 일정이 있으면 경고합니다.
              </p>
            </div>
            <Switch
              checked={settings.dedupeWarning}
              onCheckedChange={(checked) => setSettings(prev => prev ? {
                ...prev,
                dedupeWarning: checked
              } : null)}
            />
          </div>
        </CardContent>
      </Card>

      {/* 상태 관리 */}
      <StateManagementCard />

      {/* 정책 및 문서 */}
      <Card>
        <CardHeader>
          <CardTitle>정책 및 문서</CardTitle>
          <CardDescription>개인정보 처리 및 보안 정책을 확인하세요.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button variant="outline" asChild>
              <a href="#" target="_blank">개인정보처리방침</a>
            </Button>
            <Button variant="outline" asChild>
              <a href="#" target="_blank">데이터 보관 정책</a>
            </Button>
            <Button variant="outline" asChild>
              <a href="#" target="_blank">보안 체크리스트</a>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 저장 버튼 */}
      <div className="flex justify-end">
        <Button onClick={saveSettings} disabled={isSaving}>
          {isSaving ? '저장 중...' : '설정 저장'}
        </Button>
      </div>
    </div>
  );
}

function StateManagementCard() {
  const [handledStates, setHandledStates] = useState<Array<{
    messageId: string;
    status: string;
    updatedAt: string;
  }>>([]);

  useEffect(() => {
    loadHandledStates();
  }, []);

  const loadHandledStates = async () => {
    // chrome.storage.local에서 처리된 상태 목록 로드
    const data = await chrome.storage.local.get(['handledByMessageId']);
    const states = data.handledByMessageId || {};
    
    const stateList = Object.entries(states).map(([messageId, status]) => ({
      messageId: messageId.slice(0, 8) + '...',
      status: status as string,
      updatedAt: new Date().toLocaleString('ko-KR') // 실제로는 저장된 시간 사용
    }));

    setHandledStates(stateList);
  };

  const resetState = async (messageId: string) => {
    // 상태 해제 로직
    // TODO: 실제 구현
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>상태 관리</CardTitle>
        <CardDescription>
          기록하거나 넘긴 일정의 상태를 관리합니다. 해제하면 해당 메시지에서 다시 팝업이 표시됩니다.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {handledStates.length === 0 ? (
          <p className="text-gray-500 text-sm">처리된 일정이 없습니다.</p>
        ) : (
          <div className="space-y-2">
            {handledStates.slice(0, 10).map((state, index) => (
              <div key={index} className="flex items-center justify-between p-2 border rounded">
                <div className="text-sm">
                  <span className="font-mono">{state.messageId}</span>
                  <span className="mx-2">·</span>
                  <span className={`px-2 py-1 rounded text-xs ${
                    state.status === 'RECORDED' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {state.status}
                  </span>
                  <span className="mx-2">·</span>
                  <span className="text-gray-500">{state.updatedAt}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => resetState(state.messageId)}
                >
                  해제
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

**체크리스트 (Phase 5):**
- [ ] 옵션 페이지 메인 레이아웃 구현
- [ ] 설정 저장/로드 기능 구현
- [ ] 상태 관리 섹션 구현
- [ ] 정책 문서 링크 추가
- [ ] 폼 검증 및 에러 처리
- [ ] 반응형 디자인 적용

---

### Phase 6: 테스트 및 최적화

#### 4.6.1 단위 테스트 설정

**vitest.config.ts**
```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    globals: true,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
});
```

**test/setup.ts**
```typescript
import '@testing-library/jest-dom';

// Chrome APIs 모킹
global.chrome = {
  runtime: {
    sendMessage: vi.fn(),
    onMessage: {
      addListener: vi.fn(),
    },
  },
  storage: {
    sync: {
      get: vi.fn(),
      set: vi.fn(),
    },
    local: {
      get: vi.fn(),
      set: vi.fn(),
    },
  },
  identity: {
    getAuthToken: vi.fn(),
  },
} as any;
```

#### 4.6.2 파서 테스트

**test/unit/parser.test.ts**
```typescript
import { describe, it, expect } from 'vitest';
import { parseScheduleText } from '@/content/parser';

describe('Korean Schedule Parsing', () => {
  it('parses absolute dates correctly', () => {
    const result = parseScheduleText(
      '일정 확정: 9/3(수) 15:00, 장소: 강남역',
      new Date('2025-09-01')
    );
    
    expect(result.start).toBe('2025-09-03T15:00:00+09:00');
    expect(result.end).toBe('2025-09-03T16:00:00+09:00');
    expect(result.location).toBe('강남역');
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('handles relative dates', () => {
    const result = parseScheduleText(
      '다음 화 2시 줌 미팅',
      new Date('2025-09-01') // 월요일
    );
    
    expect(result.start).toBe('2025-09-02T14:00:00+09:00');
    expect(result.meetingLink).toContain('zoom');
  });

  it('handles half-hour expressions', () => {
    const result = parseScheduleText(
      '3시 반 회의',
      new Date('2025-09-01')
    );
    
    expect(result.start).toContain('T15:30:00+09:00');
  });

  it('detects ambiguous time expressions', () => {
    const result = parseScheduleText(
      '점심 이후에 만나요',
      new Date('2025-09-01')
    );
    
    expect(result.confidence).toBeLessThan(0.6);
    expect(result.warnings).toContain('AMBIGUOUS_TIME');
  });
});
```

#### 4.6.3 E2E 테스트

**test/e2e/gmail-integration.spec.ts**
```typescript
import { test, expect } from '@playwright/test';

test.describe('Gmail Integration', () => {
  test.beforeEach(async ({ page, context }) => {
    // 확장 프로그램 로드
    const extensionPath = './dist';
    const userDataDir = './test-profile';
    
    await context.grantPermissions(['identity']);
  });

  test('shows popup on first email open', async ({ page }) => {
    // Gmail 페이지로 이동
    await page.goto('https://mail.google.com');
    
    // 테스트용 이메일 열기 (실제로는 Gmail API로 테스트 이메일 생성)
    await page.click('[data-thread-id="test-thread"]');
    
    // 팝업이 800ms 내에 나타나는지 확인
    await expect(page.locator('[data-testid="cal-butler-popup"]')).toBeVisible({ timeout: 800 });
    
    // 자동 추출된 내용 확인
    await expect(page.locator('text=일정 확정')).toBeVisible();
  });

  test('does not show popup on sent mail view', async ({ page }) => {
    await page.goto('https://mail.google.com/#sent');
    
    await page.click('[data-thread-id="test-sent-thread"]');
    
    // 팝업이 나타나지 않아야 함
    await expect(page.locator('[data-testid="cal-butler-popup"]')).not.toBeVisible({ timeout: 2000 });
  });

  test('creates calendar event successfully', async ({ page }) => {
    await page.goto('https://mail.google.com');
    await page.click('[data-thread-id="test-thread"]');
    
    await expect(page.locator('[data-testid="cal-butler-popup"]')).toBeVisible();
    
    // 캘린더 기록 버튼 클릭
    await page.click('[data-testid="btn-create"]');
    
    // 성공 토스트 확인
    await expect(page.locator('[data-testid="toast-created"]')).toBeVisible();
    
    // 새 탭에서 캘린더 링크 열림 확인
    const [newPage] = await Promise.all([
      page.waitForEvent('popup'),
      page.click('text=캘린더에서 보기')
    ]);
    
    expect(newPage.url()).toContain('calendar.google.com');
  });
});
```

#### 4.6.4 성능 최적화

**성능 체크리스트:**
- [ ] Content Script 번들 크기 < 100KB
- [ ] Popup 초기 로딩 < 200ms
- [ ] DOM 쿼리 최적화 (캐싱 적용)
- [ ] 메모리 누수 검사 (이벤트 리스너 해제)
- [ ] 파싱 성능 벤치마크 (200자/5ms 기준)

**번들 최적화 설정:**
```typescript
// vite.config.ts 추가 설정
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          chrono: ['chrono-node'],
          luxon: ['luxon']
        }
      }
    },
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    }
  }
});
```

**체크리스트 (Phase 6):**
- [ ] 단위 테스트 작성 및 통과 (커버리지 80%+)
- [ ] E2E 테스트 시나리오 작성 및 통과
- [ ] 성능 벤치마크 통과
- [ ] 접근성 테스트 통과 (axe-core)
- [ ] 번들 크기 최적화 완료
- [ ] 메모리 누수 검사 완료

---

### Phase 7: 배포 준비

#### 4.7.1 빌드 최적화

**package.json 스크립트**
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "build:prod": "cross-env NODE_ENV=production vite build",
    "test": "vitest",
    "test:e2e": "playwright test",
    "lint": "eslint src --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "preview": "vite preview",
    "package": "pnpm build:prod && node scripts/package.js"
  }
}
```

**scripts/package.js**
```javascript
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

async function packageExtension() {
  const output = fs.createWriteStream('calendar-butler-v1.0.0.zip');
  const archive = archiver('zip', { zlib: { level: 9 } });

  archive.pipe(output);
  
  // dist 폴더 전체를 압축
  archive.directory('dist/', false);
  
  await archive.finalize();
  console.log('✅ Extension packaged successfully!');
}

packageExtension().catch(console.error);
```

#### 4.7.2 Chrome Web Store 준비

**체크리스트:**
- [ ] Google Developer Console 계정 설정
- [ ] OAuth 클라이언트 ID 생성 및 도메인 설정
- [ ] 확장 프로그램 아이콘 세트 준비 (16, 48, 128px)
- [ ] 스크린샷 및 프로모션 이미지 준비
- [ ] 개인정보처리방침 페이지 작성 및 호스팅
- [ ] 상점 설명 작성 (한국어/영어)

**매니페스트 최종 검토:**
```json
{
  "name": "캘집사 - Gmail 일정 자동 생성",
  "short_name": "캘집사",
  "description": "Gmail에서 일정 정보를 자동으로 감지하여 Google Calendar에 쉽게 추가할 수 있는 확장 프로그램입니다.",
  "version": "1.0.0",
  "oauth2": {
    "client_id": "PRODUCTION_CLIENT_ID.apps.googleusercontent.com",
    "scopes": ["https://www.googleapis.com/auth/calendar.events"]
  }
}
```

#### 4.7.3 최종 테스트

**릴리스 전 체크리스트:**
- [ ] 모든 단위 테스트 통과
- [ ] E2E 테스트 시나리오 통과
- [ ] 수동 테스트 시나리오 완료
- [ ] 성능 기준 충족
- [ ] 보안 취약점 스캔 완료
- [ ] 접근성 기준 충족
- [ ] 다양한 Gmail 테마에서 정상 동작 확인
- [ ] Chrome 최신 2버전에서 동작 확인

**문서화 완료:**
- [ ] 사용자 가이드 작성
- [ ] 개인정보처리방침 게시
- [ ] 지원 및 문의 페이지 준비
- [ ] 변경 로그 작성

---

## 5. 품질 관리

### 5.1 코드 리뷰 체크리스트

**보안 및 개인정보:**
- [ ] PII 데이터 로컬 저장 금지 확인
- [ ] 토큰 메모리 보관 검증
- [ ] XSS 방지 코드 적용
- [ ] CSP 정책 준수
- [ ] 권한 최소화 원칙 적용

**성능:**
- [ ] DOM 쿼리 최적화
- [ ] 메모리 누수 방지
- [ ] 번들 크기 최적화
- [ ] 비동기 처리 적절성

**코드 품질:**
- [ ] TypeScript strict 모드 통과
- [ ] ESLint 오류 0개
- [ ] 단위 테스트 커버리지 80%+
- [ ] 에러 처리 적절성

### 5.2 테스트 전략

**테스트 피라미드:**
1. **단위 테스트 (70%)**: 파서, 유틸리티, 비즈니스 로직
2. **통합 테스트 (20%)**: 컴포넌트 간 상호작용
3. **E2E 테스트 (10%)**: 핵심 사용자 시나리오

**테스트 환경:**
- 로컬: Vitest + @testing-library
- CI: GitHub Actions
- E2E: Playwright + Chrome

### 5.3 성능 기준

**응답시간:**
- 팝업 초안 표시: ≤ 800ms
- 캘린더 기록 UI 응답: ≤ 2s
- 파싱 처리: 200자당 < 5ms

**리소스 사용:**
- Content Script 번들: < 100KB
- 메모리 사용: < 50MB
- CPU 사용률: 백그라운드 < 1%

---

## 6. 트러블슈팅

### 6.1 일반적인 문제들

**Gmail DOM 변경 대응:**
```typescript
// 다중 셀렉터 전략
const MESSAGE_SELECTORS = [
  '[data-message-id]', // 기본 
  '.h7', // 폴백 1
  '[role="listitem"]' // 폴백 2
];

function findMessageElement(): Element | null {
  for (const selector of MESSAGE_SELECTORS) {
    const element = document.querySelector(selector);
    if (element) return element;
  }
  return null;
}
```

**OAuth 인증 문제:**
```typescript
// 토큰 갱신 로직
async function getValidToken(): Promise<string> {
  let token = await chrome.identity.getAuthToken({ interactive: false });
  
  if (token && await validateToken(token)) {
    return token;
  }
  
  // 토큰 갱신
  await chrome.identity.removeCachedAuthToken({ token });
  return await chrome.identity.getAuthToken({ interactive: true });
}
```

**파싱 정확도 이슈:**
- 신호어 사전 확장
- 컨텍스트 윈도우 조정
- 신뢰도 임계치 조정
- 사용자 피드백 수집

### 6.2 디버깅 도구

**Content Script 디버깅:**
```typescript
// 개발 모드 로깅
function debugLog(message: string, data?: any) {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[Cal Butler] ${message}`, data);
  }
}
```

**Chrome DevTools 활용:**
- Extensions 탭에서 백그라운드 페이지 검사
- Network 탭에서 API 호출 모니터링
- Performance 탭에서 성능 분석

---

## 7. 배포 가이드

### 7.1 CI/CD 파이프라인

**GitHub Actions 워크플로:**
```yaml
name: Build and Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm test
      - run: pnpm build
      
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install
      - run: pnpm playwright install
      - run: pnpm test:e2e
```

### 7.2 배포 절차

1. **버전 업데이트**
   ```bash
   # package.json과 manifest.json 버전 동기화
   npm version patch  # 1.0.1
   npm version minor  # 1.1.0
   npm version major  # 2.0.0
   ```

2. **빌드 및 패키징**
   ```bash
   pnpm build:prod
   pnpm package
   ```

3. **Chrome Web Store 업로드**
   - Developer Dashboard에서 새 버전 업로드
   - 스크린샷 및 설명 업데이트
   - 검토 제출

4. **문서 업데이트**
   - CHANGELOG.md 업데이트
   - README.md 업데이트
   - API 문서 업데이트

### 7.3 모니터링 및 유지보수

**에러 추적:**
- Sentry를 통한 실시간 에러 모니터링
- 사용자 피드백 수집
- 성능 메트릭 추적

**업데이트 전략:**
- 정기 보안 업데이트
- Gmail API 변경 대응
- 사용자 요청 기능 추가

---

## 🎯 완료 시점 정의

**각 Phase별 완료 조건:**

**Phase 1 완료:**
- [ ] Chrome에서 확장 프로그램 로드 성공
- [ ] 기본 빌드 시스템 동작

**Phase 2 완료:**
- [ ] Gmail에서 메시지 감지 성공
- [ ] 한국어 파싱 테스트 케이스 통과
- [ ] 노출 정책 동작 검증

**Phase 3 완료:**
- [ ] OAuth 인증 성공
- [ ] Calendar API 이벤트 생성 성공
- [ ] 중복 검사 동작 검증

**Phase 4 완료:**
- [ ] 팝업 UI 기본 동작 완료
- [ ] 폼 검증 및 제출 성공
- [ ] 접근성 기준 충족

**Phase 5 완료:**
- [ ] 옵션 페이지 설정 저장/로드 성공
- [ ] 모든 설정 항목 동작 검증

**Phase 6 완료:**
- [ ] 단위 테스트 80% 커버리지 달성
- [ ] E2E 핵심 시나리오 통과
- [ ] 성능 기준 충족

**Phase 7 완료:**
- [ ] Chrome Web Store 배포 성공
- [ ] 프로덕션 환경 안정성 확인

---

## 📚 참고 자료

- [Chrome Extension MV3 개발 가이드](https://developer.chrome.com/docs/extensions/mv3/)
- [Google Calendar API 문서](https://developers.google.com/calendar/api)
- [React 19 문서](https://react.dev/)
- [Tailwind CSS 문서](https://tailwindcss.com/)
- [shadcn/ui 컴포넌트](https://ui.shadcn.com/)
- [chrono-node 문서](https://github.com/wanasit/chrono)
- [Luxon 문서](https://moment.github.io/luxon/)

---

> 본 문서는 캘집사 v1 개발의 단일 소스 가이드입니다. 각 단계별로 체크리스트를 완료하며 진행하고, 문제 발생 시 트러블슈팅 섹션을 참고하세요. 궁금한 점이 있으면 기반 문서(PRD, TRD, CODE_GUIDELINE 등)를 추가로 참조해 주세요. 