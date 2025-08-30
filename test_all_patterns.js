const text = "바이브 코딩 일정 확정 안내] - 미팅 일시: 2025년 9월 1일 오전 10시 - 미팅 장소: 서울시 마포구 공덕동 퍼스트원 - 미팅 내용: 바이브 코딩으로 나만의 서비스 만들기";

console.log('테스트 텍스트:', text);
console.log('================');

// 모든 패턴 (실제 코드와 동일)
const patterns = [
  // "2025년 9월 1일 오전 10시" (연도 포함) - 최우선
  /(?:\d{4}년\s*)?(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "9월 1일 오전 10시" (연도 없음) - 2순위  
  /(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "6월 13일 오후 3시" (오전/오후 선택사항) - 3순위
  /(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)?\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "6/13 오후 3시" - 4순위
  /(\d{1,2})[./](\d{1,2})\s*(오전|오후)?\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "오후 3시"만 있는 경우 - 최후순위
  /(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
];

const allMatches = [];

// 모든 패턴에서 모든 매치를 수집
patterns.forEach((pattern, patternIndex) => {
  pattern.lastIndex = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    console.log(`패턴 ${patternIndex + 1}:`, pattern.source.substring(0, 50) + '...');
    console.log(`전체 매치:`, match[0]);
    console.log(`그룹들:`, match.slice(1));
    console.log(`매치 위치:`, match.index, 'to', match.index + match[0].length);
    
    // 신뢰도 계산 (실제 코드와 유사하게)
    let confidence = 0.5;
    if (match[1] && match[2] && (match[3] || match[4])) {
      confidence = 0.9; // 날짜와 시간이 모두 있으면 높은 신뢰도
    } else if (match[1] && match[2] && !match[3]) {
      confidence = 0.6; // 날짜가 추정이므로 중간 신뢰도
    }
    
    allMatches.push({ 
      patternIndex, 
      match, 
      confidence,
      text: match[0]
    });
    
    console.log(`신뢰도:`, confidence);
    console.log('---');
    
    // 무한루프 방지
    if (!pattern.global) break;
  }
});

console.log('\n📊 전체 매치 요약:');
allMatches.forEach((item, index) => {
  console.log(`${index + 1}. 패턴 ${item.patternIndex + 1}, 신뢰도: ${item.confidence}, 텍스트: "${item.text}"`);
});

// 최고 신뢰도 선택
let bestMatch = null;
let bestConfidence = 0;
for (const item of allMatches) {
  if (item.confidence > bestConfidence) {
    bestMatch = item;
    bestConfidence = item.confidence;
  }
}

console.log('\n✅ 최종 선택된 매치:');
console.log('패턴:', bestMatch?.patternIndex + 1);
console.log('텍스트:', bestMatch?.text);
console.log('그룹들:', bestMatch?.match.slice(1));
console.log('신뢰도:', bestMatch?.confidence);
