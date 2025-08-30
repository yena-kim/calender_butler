const text = "바이브 코딩 일정 확정 안내] - 미팅 일시: 2025년 9월 1일 오전 10시 - 미팅 장소: 서울시 마포구 공덕동 퍼스트원 - 미팅 내용: 바이브 코딩으로 나만의 서비스 만들기";

console.log('테스트 텍스트:', text);
console.log('================');

const patterns = [
  // "2025년 9월 1일 오전 10시" (연도 포함) - 최우선
  /(?:\d{4}년\s*)?(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "9월 1일 오전 10시" (연도 없음) - 2순위  
  /(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
];

patterns.forEach((pattern, index) => {
  pattern.lastIndex = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    console.log(`패턴 ${index + 1}:`, pattern.source);
    console.log(`전체 매치:`, match[0]);
    console.log(`그룹 1 (월):`, match[1]);
    console.log(`그룹 2 (일):`, match[2]);
    console.log(`그룹 3 (오전/오후):`, match[3]);
    console.log(`그룹 4 (시):`, match[4]);
    console.log(`그룹 5 (분):`, match[5]);
    console.log(`매치 위치:`, match.index, 'to', match.index + match[0].length);
    console.log('---');
    
    // 무한루프 방지
    if (!pattern.global) break;
  }
});
