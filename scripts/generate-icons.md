# 아이콘 생성 가이드

Chrome Extension에 필요한 PNG 아이콘들을 `icon-base.svg`에서 생성하는 방법입니다.

## 🎯 필요한 아이콘

- `16.png`: 16×16px (툴바 아이콘)
- `48.png`: 48×48px (확장 프로그램 관리 페이지)
- `128.png`: 128×128px (Chrome Web Store)

## 방법 1: 온라인 변환기 사용 (권장)

### 1. SVG to PNG 변환 사이트 접속
다음 사이트 중 하나를 사용하세요:
- https://convertio.co/svg-png/
- https://cloudconvert.com/svg-to-png
- https://svgtopng.com/

### 2. 변환 과정
1. `public/icons/icon-base.svg` 파일 업로드
2. 각 크기별로 변환:
   - **16.png**: 16×16px로 설정하여 변환
   - **48.png**: 48×48px로 설정하여 변환  
   - **128.png**: 128×128px로 설정하여 변환
3. 변환된 파일들을 `public/icons/` 폴더에 저장

## 방법 2: ImageMagick 사용 (macOS/Linux)

```bash
# ImageMagick 설치 (macOS)
brew install imagemagick

# 또는 Ubuntu/Debian
sudo apt-get install imagemagick

# PNG 파일 생성
convert public/icons/icon-base.svg -resize 16x16 public/icons/16.png
convert public/icons/icon-base.svg -resize 48x48 public/icons/48.png
convert public/icons/icon-base.svg -resize 128x128 public/icons/128.png
```

## 방법 3: Inkscape 사용

```bash
# Inkscape 설치 (macOS)
brew install --cask inkscape

# PNG 파일 생성
inkscape --export-png=public/icons/16.png -w 16 -h 16 public/icons/icon-base.svg
inkscape --export-png=public/icons/48.png -w 48 -h 48 public/icons/icon-base.svg
inkscape --export-png=public/icons/128.png -w 128 -h 128 public/icons/icon-base.svg
```

## 방법 4: 수동 생성 (Figma/Sketch/Photoshop)

1. 그래픽 디자인 툴에서 `icon-base.svg` 열기
2. 각 크기로 아트보드/캔버스 설정
3. PNG로 내보내기

## 📋 확인사항

변환 완료 후 다음을 확인하세요:

1. **파일 존재**: `public/icons/` 폴더에 3개 파일 모두 있는지
2. **파일 크기**: 각각 정확한 크기인지 (16×16, 48×48, 128×128)
3. **투명 배경**: PNG 파일이 투명 배경을 가지는지
4. **빌드 테스트**: `npm run build` 실행하여 아이콘이 제대로 포함되는지

## 🚀 완료 후 테스트

```bash
# 빌드하여 아이콘 포함 확인
npm run build

# Chrome에서 확장 프로그램 다시 로드
# chrome://extensions/ → 캘집사 → 새로고침 버튼
```

아이콘이 제대로 적용되면 Chrome 툴바에서 캘집사 아이콘을 볼 수 있습니다! 