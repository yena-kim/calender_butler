// 현재 파서의 정규식 패턴들을 테스트해보기
const text = "9월 1일 오전 10시";

const patterns = [
  /(?:\d{4}년\s*)?(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  /(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  /(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)?\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  /(\d{1,2})[./](\d{1,2})\s*(오전|오후)?\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  /(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
];

console.log('테스트 텍스트:', text);
console.log('================');

patterns.forEach((pattern, index) => {
  pattern.lastIndex = 0;
  const match = pattern.exec(text);
  console.log(`패턴 ${index + 1}:`, pattern);
  console.log(`매치 결과:`, match);
  if (match) {
    console.log(`추출된 그룹:`, match.slice(1));
  }
  console.log('---');
});
