const testTexts = [
  "미팅 일시: 9/10 오전 10시",
  "미팅 일시: 2025/9/10 오전 10시", 
  "9/10 10시에 만나요",
  "9.10 오전 10시"
];

const patterns = [
  // "2025/9/10 오전 10시" (연도/월/일 + 시간) - 4순위
  /(\d{4})[/.](\d{1,2})[/.](\d{1,2})\s+(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "9/10 오전 10시" (월/일 + 시간) - 5순위  
  /(\d{1,2})[/.](\d{1,2})\s+(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
  // "9/10 10시" (월/일 + 시간, 오전/오후 없음) - 6순위
  /(\d{1,2})[/.](\d{1,2})\s+(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
];

testTexts.forEach((text, index) => {
  console.log(`\n테스트 ${index + 1}: "${text}"`);
  console.log('================');
  
  patterns.forEach((pattern, patternIndex) => {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    
    if (match) {
      console.log(`패턴 ${patternIndex + 1} 매치:`, match[0]);
      console.log(`그룹들:`, match.slice(1));
    }
  });
});
