export const KOREAN_PATTERNS = {
  // 날짜 패턴
  DATE_PATTERNS: [
    /(\d{1,2})[./월]\s?(\d{1,2})(?:일)?(?:\s*(?:\()?(?:월|화|수|목|금|토|일)(?:요일)?(?:\))?)?/g,
    /(\d{4})-(\d{2})-(\d{2})/g,
    /(\d{1,2})월\s?(\d{1,2})일(?:\s*(?:\()?(?:월|화|수|목|금|토|일)(?:요일)?(?:\))?)?/g,
    /(\d{1,2})월\s?(\d{1,2})일\s*(월|화|수|목|금|토|일)요일/g,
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
    '확정 일정', '일정 확정', '최종 일정', '미팅 일시', '미팅 일정',
    '회의 시간', '약속', '만남', '면담', '일정', '시간', '날짜',
    '미팅', '회의', '방문', '만나', '뵙겠습니다', '뵐게요',
    '확정 내용', '일정 내용', '스케줄'
  ],

  // 장소/링크
  LOCATION_PATTERNS: [
    /(https?:\/\/\S+)/g,
    /(zoom\.us|meet\.google\.com|teams\.microsoft\.com)/gi,
    /(\d+층|\d+호|회의실|빌딩|역|카페)/g,
    /(서울|부산|대구|인천|광주|대전|울산)(?:시|특별시|광역시)?\s*[가-힣구군동로대]+/g,
    /(미팅장소|방문장소|만날 곳|장소)[\s:：]*([^\n]+)/g,
  ]
} as const;

export function hasScheduleSignals(text: string): boolean {
  return KOREAN_PATTERNS.SCHEDULE_SIGNALS.some(signal => 
    text.includes(signal)
  );
}

export function extractLinks(text: string): string[] {
  const links: string[] = [];
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  let match;
  
  while ((match = urlPattern.exec(text)) !== null) {
    if (match[1]) {
      links.push(match[1]);
    }
  }
  
  return links;
}

export function extractLocation(text: string): string | null {
  console.log('📍 Extracting location from text...');
  
  // 더 정교한 장소 패턴들 (우선순위 순으로 정렬)
  const locationPatterns = [
    // 1. 명시적 장소 표시 - 최우선
    {
      pattern: /(미팅장소|방문장소|만날\s?곳|장소|위치|주소)[\s:：]*([^\n\r]+)/gi,
      type: 'explicit',
      cleaner: (match: string) => match.replace(/(미팅장소|방문장소|만날\s?곳|장소|위치|주소)[\s:：]*/gi, '').trim()
    },
    // 2. 구체적인 주소 형태
    {
      pattern: /(서울|부산|대구|인천|광주|대전|울산)(?:시|특별시|광역시)?\s*[가-힣구군]+\s*[가-힣동로대]+\s*[\d\-\s]*[가-힣A-Z\d]*동?/g,
      type: 'address',
      cleaner: (match: string) => match.trim()
    },
    // 3. 건물/층/호수
    {
      pattern: /(\d+층|\d+호|회의실\s*[A-Z가-힣\d]*|[가-힣]+\s*빌딩|[가-힣]+\s*타워)/g,
      type: 'building',
      cleaner: (match: string) => match.trim()
    }
  ];
  
  for (const { pattern, type, cleaner } of locationPatterns) {
    pattern.lastIndex = 0; // 정규식 초기화
    const matches = text.match(pattern);
    
    if (matches && matches.length > 0) {
      console.log(`🎯 Found ${type} location matches:`, matches);
      
      for (const match of matches) {
        const cleaned = cleaner(match);
        
        // 유효성 검사
        if (cleaned.length > 2 && cleaned.length < 100) {
          // 시간 정보가 섞여있지 않은지 확인
          if (!/(오전|오후|\d{1,2}시|\d{1,2}월|\d{1,2}일)/g.test(cleaned)) {
            console.log(`✅ Selected location (${type}):`, cleaned);
            return cleaned;
          }
        }
      }
    }
  }
  
  console.log('❌ No location found');
  return null;
}

export function extractMeetingLink(text: string): string | null {
  const meetingPatterns = [
    /(https?:\/\/[^\s]*(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com)[^\s]*)/gi,
  ];
  
  for (const pattern of meetingPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[0];
    }
  }
  
  return null;
} 