# 캘집사 (Cal Butler) - Chrome Extension

> Gmail에서 일정 정보를 자동으로 감지하여 Google Calendar에 생성하는 스마트한 Chrome Extension

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/username/calendar-butler)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18+-61DAFB.svg)](https://reactjs.org/)

## 🎯 주요 기능

### ✨ 스마트 일정 감지
- **한국어 자연어 처리**: "내일 오후 2시", "다음 주 금요일" 등 자연스러운 표현 인식
- **다양한 시간 형식**: 12시간/24시간 형식, 상대일, 절대일 모두 지원
- **장소 및 링크 추출**: 회의실, 온라인 미팅 링크 자동 인식

### 🔄 원클릭 캘린더 연동
- **Google Calendar 직접 연동**: OAuth 2.0 보안 인증
- **실시간 중복 검사**: 기존 일정과 충돌 방지
- **편집 가능한 팝업**: 저장 전 정보 수정 및 보완

### 🛡️ 스마트 노출 정책
- **적응형 표시**: 수신 메일 첫 오픈 시에만 자동 표시
- **중복 방지**: 이미 처리된 메일에서 재표시 억제
- **사용자 제어**: 언제든 설정에서 동작 방식 조정 가능

## 🚀 빠른 시작

### 설치 방법

#### Chrome Web Store (권장)
```
1. Chrome Web Store에서 "캘집사" 검색
2. "Chrome에 추가" 클릭
3. 권한 승인 후 설치 완료
```

#### 개발자 모드
```bash
# 1. 저장소 클론 및 빌드
git clone https://github.com/username/calendar-butler.git
cd calendar-butler
npm install
npm run build

# 2. Chrome에서 로드
# chrome://extensions/ → 개발자 모드 → "압축해제된 확장 프로그램 로드" → dist 폴더 선택
```

### 기본 사용법

1. **Gmail 접속** 후 일정이 포함된 이메일 열기
2. **팝업 확인** - 자동으로 일정 정보가 감지되어 표시됩니다
3. **캘린더 추가** - "캘린더 기록" 버튼으로 즉시 추가 또는 "일정 수정"으로 편집 후 추가

## 🛠 기술 스택

### Core Technologies
- **플랫폼**: Chrome Extension Manifest V3
- **언어**: TypeScript 5.9+ (strict mode)
- **프레임워크**: React 18+, Tailwind CSS v3
- **빌드 도구**: Vite 7.0+ (HMR, optimized bundling)

### Libraries & APIs
- **날짜/시간 처리**: Luxon 3.x, chrono-node 4.x
- **UI 컴포넌트**: Custom components (Tailwind 기반)
- **상태 관리**: Chrome Storage API (sync/local)
- **외부 API**: Google Calendar REST API, Google OAuth 2.0

### Development & Testing
- **테스팅**: Vitest (unit), Playwright (E2E), @testing-library/react
- **린팅**: ESLint + Prettier (TypeScript strict rules)
- **번들링**: Terser (production minification)

## 📁 프로젝트 구조

```
src/
├── background/          # Service Worker (OAuth, Calendar API)
│   ├── auth/           # Google 인증 관리
│   ├── calendar/       # Calendar API 클라이언트 & 중복 검사
│   └── storage/        # 데이터 저장소 관리
├── content/            # Content Script (Gmail 통합)
│   ├── dom/            # Gmail DOM 조작
│   ├── parser/         # 일정 파싱 엔진
│   ├── exposure/       # 노출 정책 관리
│   └── bridge/         # 메시징 브리지
├── popup/              # Popup UI (React)
│   └── components/     # React 컴포넌트들
├── options/            # Options 페이지
│   └── components/     # 설정 관리 UI
└── shared/             # 공통 타입 & 유틸리티
    └── types/          # TypeScript 타입 정의
```

## 🔧 개발 환경

### 요구사항
- **Node.js**: 18+ (ES modules, top-level await)
- **Chrome**: 88+ (Manifest V3 지원)
- **npm**: 8+ 또는 yarn 1.22+

### 개발 명령어

```bash
# 개발 서버 (HMR 지원)
npm run dev

# 프로덕션 빌드
npm run build
npm run build:prod

# 테스트 실행
npm test              # 단위 테스트
npm run test:e2e      # E2E 테스트

# 코드 품질
npm run lint          # ESLint 검사

# 배포 패키지 생성
npm run package       # calendar-butler-v1.0.0.zip 생성
```

### 성능 목표

- **팝업 초안 표시**: ≤ 800ms
- **캘린더 기록 응답**: ≤ 2s  
- **파싱 성능**: 200자당 < 5ms
- **번들 크기**: < 100KB (gzipped)

## 📚 문서

### 사용자 가이드
- **[사용 가이드](USER_GUIDE.md)** - 사용자를 위한 완전한 가이드

### 개발 문서
- **[개발 가이드](docs/DEVELOPMENT_GUIDE.md)** - 단계별 개발 지침
- **[기술 요구사항](docs/TRD.md)** - 기술적 세부사항
- **[코드 가이드라인](docs/CODE_GUIDELINE.md)** - 코딩 표준

### 설계 문서  
- **[제품 요구사항](docs/PRD.md)** - 기능 명세 및 사용자 시나리오
- **[정보 구조](docs/IA.md)** - UI/UX 정보 구조
- **[디자인 가이드](docs/DESIGN_GUIDE.md)** - 시각적 디자인 시스템

## 🧪 테스트

### 단위 테스트
```bash
npm test                    # 전체 테스트 실행
npm test -- --coverage     # 커버리지 리포트
```

### E2E 테스트
```bash
npm run test:e2e           # 브라우저 자동화 테스트
```

### 수동 테스트
1. `npm run build` 후 Chrome에서 확장 프로그램 로드
2. Gmail에서 다양한 일정 포맷 테스트
3. 설정 페이지에서 옵션 변경 테스트

## 🤝 기여하기

### 개발 워크플로우

1. **Fork & Clone**
   ```bash
   git clone https://github.com/your-username/calendar-butler.git
   cd calendar-butler
   npm install
   ```

2. **Feature Branch 생성**
   ```bash
   git checkout -b feature/amazing-feature
   ```

3. **개발 & 테스트**
   ```bash
   npm run dev          # 개발 환경 실행
   npm test             # 테스트 통과 확인
   npm run lint         # 린트 검사
   ```

4. **커밋 & PR**
   ```bash
   git commit -m 'feat: Add amazing feature'
   git push origin feature/amazing-feature
   # GitHub에서 Pull Request 생성
   ```

### 코딩 가이드라인

- **TypeScript**: strict mode, 모든 타입 명시
- **React**: Function components, hooks 사용
- **커밋**: Conventional Commits 형식 준수
- **테스트**: 새 기능에 대한 테스트 필수

## 🐛 버그 신고

[GitHub Issues](https://github.com/username/calendar-butler/issues)에서 다음 정보와 함께 신고해주세요:

- Chrome 버전
- 확장 프로그램 버전  
- 재현 단계
- 예상 동작 vs 실제 동작
- 스크린샷 (가능한 경우)

## 📄 라이선스

이 프로젝트는 [MIT License](LICENSE) 하에 배포됩니다.

## 📞 지원 & 커뮤니티

- **이메일**: support@calbutler.com
- **GitHub**: [Issues](https://github.com/username/calendar-butler/issues) & [Discussions](https://github.com/username/calendar-butler/discussions)
- **문서**: [사용 가이드](USER_GUIDE.md) 참조

---

**⭐ 이 프로젝트가 도움이 되었다면 Star를 눌러주세요!**

*일정 관리가 이렇게 쉬워도 되나요?* 📅✨ 