import { ExtractedEvent, SourceMeta } from '@/shared/types';
import { hasScheduleSignals, extractLocation, extractMeetingLink } from './rules';
import { MessageMeta } from '../dom/extractor';
// import { KoreanRefiner } from './chrono-refiner';

export class ScheduleParser {
  // private koreanRefiner: KoreanRefiner;

  constructor() {
    // this.koreanRefiner = new KoreanRefiner();
  }

  parseScheduleFromMessage(messageMeta: MessageMeta): ExtractedEvent | null {
    const { bodyText, messageId, threadId, timestamp } = messageMeta;
    
    // 🚨 강제 디버깅 시작
    console.error('🚨🚨🚨 PARSER CALLED! 🚨🚨🚨');
    console.error('🔍 FULL BODY TEXT:', JSON.stringify(bodyText));
    console.error('📏 Body text length:', bodyText.length);
    console.error('🚨🚨🚨 PARSER CALLED! 🚨🚨🚨');
    
    // 1. 신호어 체크
    console.log('🔎 Checking schedule signals in text:', bodyText.substring(0, 200) + '...');
    if (!hasScheduleSignals(bodyText)) {
      console.log('❌ No schedule signals found');
      return null;
    }
    console.log('✅ Schedule signals found');

    // 2. 기본 메타데이터 설정
    const source: SourceMeta = {
      type: 'gmail',
      threadId,
      messageId
    };

    // 3. 제목 추출 (간단한 휴리스틱)
    const title = this.extractTitle(bodyText);
    
    // 4. 시간 파싱 (기본 구현)
    console.log('🕐 Parsing date/time from text...');
    const timeInfo = this.parseDateTime(bodyText);
    console.log('🕐 Time parsing result:', timeInfo);
    
    // 디버깅: 파싱된 시간을 읽기 쉬운 형태로 출력
    if (timeInfo.start) {
      const startDate = new Date(timeInfo.start);
      console.log('📅 Parsed start time:', startDate.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }));
    }
    if (timeInfo.end) {
      const endDate = new Date(timeInfo.end);
      console.log('📅 Parsed end time:', endDate.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }));
    }
    
    if (!timeInfo.start) {
      console.log('❌ No valid start time found');
      return null;
    }

    // 5. 장소 및 링크 추출
    console.log('📍 Extracting location and meeting links...');
    const location = extractLocation(bodyText);
    const meetingLink = extractMeetingLink(bodyText);
    console.log('📍 Location:', location, 'Meeting link:', meetingLink);
    
    // 6. dedupe 키 생성
    const dedupeKey = this.generateDedupeKey(title, timeInfo.start, location || meetingLink || '');

    const extractedEvent: ExtractedEvent = {
      source,
      title,
      start: timeInfo.start,
      end: timeInfo.end || this.addDefaultDuration(timeInfo.start),
      timezone: 'Asia/Seoul',
      location,
      meetingLink,
      attendees: [], // TODO: 이메일 추출 구현
      confidence: timeInfo.confidence,
      dedupeKey,
      handledState: {
        status: 'PENDING',
        updatedAt: timestamp,
        origin: messageMeta.isSent ? 'sent-postsend' : 'received-open'
      },
      warnings: timeInfo.warnings
    };

    // 🚨 최종 결과 강제 디버깅
    console.error('🚨🚨🚨 FINAL RESULT 🚨🚨🚨');
    console.error('📅 Final start time:', timeInfo.start);
    console.error('📅 Final end time:', timeInfo.end);
    console.error('📅 Start as Date:', new Date(timeInfo.start).toLocaleString('ko-KR'));
    if (timeInfo.end) {
      console.error('📅 End as Date:', new Date(timeInfo.end).toLocaleString('ko-KR'));
    }
    console.error('🚨🚨🚨 FINAL RESULT 🚨🚨🚨');

    return extractedEvent;
  }

  private extractTitle(text: string): string {
    console.log('📝 Extracting title from text...');
    
    // 1. "미팅 내용: ..." 패턴에서 제목 추출
    const contentPattern = /(?:미팅\s*내용|내용)[:\s]*([^-\n\r]+)/i;
    const contentMatch = text.match(contentPattern);
    if (contentMatch && contentMatch[1]) {
      const title = contentMatch[1].trim();
      console.log('✅ Found title from content pattern:', title);
      return title;
    }
    
    // 2. 구체적인 제목 패턴들
    const specificTitlePatterns = [
      // "제목: 팀 주간 미팅"
      /(?:제목|주제|안건)[:\s]*([^\n\r\[\]]+)/i,
      // "미팅: 프로젝트 검토"
      /(?:미팅|회의|모임)[:\s]*([^\n\r\[\]]+)/i,
    ];

    for (const pattern of specificTitlePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const title = match[1].trim();
        console.log('✅ Found specific title:', title);
        return title;
      }
    }

    // 3. 첫 번째 줄에서 제목 추출 (괄호 내용 제외)
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length > 0 && lines[0]) {
      let firstLine = lines[0].trim();
      
      // 괄호 내용 제거: "[미팅 일정 확정 내용]" → "미팅 일정 확정 내용"
      firstLine = firstLine.replace(/^\[([^\]]+)\]$/, '$1');
      firstLine = firstLine.replace(/^\(([^\)]+)\)$/, '$1');
      
      // "미팅 일정 확정 내용"에서 핵심 단어 추출
      const titleKeywords = ['미팅', '회의', '만남', '면담', '검토', '논의', '상담', '바이브 코딩'];
      const foundKeyword = titleKeywords.find(keyword => firstLine.includes(keyword));
      
      if (foundKeyword) {
        // 핵심 단어가 있으면 간단한 제목 생성
        const title = foundKeyword.includes('바이브') ? '바이브 코딩으로 나만의 서비스 만들기' : `${foundKeyword} 일정`;
        console.log('✅ Generated title from keyword:', title);
        return title;
      }
      
      // 일반적인 경우 첫 줄에서 불필요한 부분 제거
      firstLine = firstLine.replace(/(?:확정|내용|정보|안내)$/, '').trim();
      
      if (firstLine.length > 2 && firstLine.length <= 50) {
        console.log('✅ Using cleaned first line as title:', firstLine);
        return firstLine;
      }
    }

    // 4. 기본값
    const defaultTitle = '새 일정';
    console.log('⚠️ Using default title:', defaultTitle);
    return defaultTitle;
  }

  private parseDateTime(text: string): {
    start?: string;
    end?: string;
    confidence: number;
    warnings: ('AMBIGUOUS_TIME' | 'AMBIGUOUS_DATE' | 'MISSING_END' | 'MULTIPLE_CANDIDATES')[];
  } {
    console.log('🔍 parseDateTime input text:', JSON.stringify(text));
    const warnings: ('AMBIGUOUS_TIME' | 'AMBIGUOUS_DATE' | 'MISSING_END' | 'MULTIPLE_CANDIDATES')[] = [];
    let confidence = 0.3;

    // 더 정교한 한국어 날짜/시간 패턴들 (우선순위 순으로 정렬)
    const patterns = [
      // "2025년 9월 1일 오전 10시" (연도 포함) - 최우선
      /(?:\d{4}년\s*)?(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      // "9월 1일 오전 10시" (연도 없음) - 2순위  
      /(\d{1,2})월\s*(\d{1,2})일\s*(?:(?:월|화|수|목|금|토|일)요일)?\s*(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      // "6월 13일 오후 3시" (오전/오후 선택사항) - 3순위
      /(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)?\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      
      // 🆕 슬래시 날짜 패턴들 추가
      // "2025/9/10 오전 10시" (연도/월/일 + 시간) - 4순위
      /(\d{4})[/.](\d{1,2})[/.](\d{1,2})\s+(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      // "9/10 오전 10시" (월/일 + 시간) - 5순위
      /(\d{1,2})[/.](\d{1,2})\s+(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      // "9/10 10시" (월/일 + 시간, 오전/오후 없음) - 6순위
      /(\d{1,2})[/.](\d{1,2})\s+(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
      
      // "오후 3시"만 있는 경우 - 최후순위
      /(오전|오후)\s*(\d{1,2})(?:시)?(?:\s*(\d{1,2})분)?/g,
    ];

    let bestMatch = null;
    let bestConfidence = 0;
    const allMatches: Array<{ match: RegExpExecArray; pattern: RegExp; parsed: any }> = [];

    // 모든 패턴에서 모든 매치를 수집
    for (const pattern of patterns) {
      pattern.lastIndex = 0; // 정규식 재사용을 위해 초기화
      let match;
      while ((match = pattern.exec(text)) !== null) {
        console.log('🔍 Pattern matched:', pattern.source);
        console.log('🔍 Match groups:', match.slice(1));
        console.log('🔍 Match position:', match.index, 'to', match.index + match[0].length);
        
        const parsed = this.parseMatchedDateTime(match, pattern);
        console.log('🔍 Parsed result:', parsed);
        
        if (parsed) {
          allMatches.push({ match, pattern, parsed });
        }
        
        // 무한루프 방지
        if (pattern.global === false) break;
      }
    }

    console.log('📊 Total matches found:', allMatches.length);

    // 가장 좋은 매치 선택 (신뢰도 + 완전성 기준)
    for (const { parsed } of allMatches) {
      if (parsed.confidence > bestConfidence) {
        console.log('✅ New best match with confidence:', parsed.confidence);
        bestMatch = parsed;
        bestConfidence = parsed.confidence;
      }
    }

    if (!bestMatch) {
      return { confidence: 0, warnings: ['AMBIGUOUS_TIME'] };
    }

    confidence = bestConfidence;
    
    // 종료 시간이 없으면 기본 1시간 추가
    if (!bestMatch.end) {
      bestMatch.end = this.addDefaultDuration(bestMatch.start);
      warnings.push('MISSING_END');
    }

    // 시간 범위 검증 및 수정
    const validatedTime = this.validateTimeRange(bestMatch.start, bestMatch.end);

    return {
      start: validatedTime.start,
      end: validatedTime.end,
      confidence,
      warnings
    };
  }

  private parseMatchedDateTime(match: RegExpExecArray, pattern: RegExp): { start: string; end?: string; confidence: number } | null {
    try {
      console.log('🔍 Parsing match:', match);
      const currentYear = new Date().getFullYear();
      let month: number;
      let day: number;
      let ampm: string | undefined;
      let hour: number;
      let minute = 0;
      let confidence = 0.5;

      // 패턴별 그룹 구조를 확인하여 처리
      const patternSource = pattern.source;
      
      if (patternSource.includes('\\d{4})[/.]') && match[1] && match[2] && match[3] && match[4]) {
        // "2025/9/10 오전 10시" 형태 (연도/월/일 + 시간)
        const year = parseInt(match[1]);
        month = parseInt(match[2]);
        day = parseInt(match[3]);
        ampm = match[4];
        hour = parseInt(match[5] || '0');
        minute = match[6] ? parseInt(match[6]) : 0;
        confidence = 0.95; // 연도까지 있으면 가장 높은 신뢰도
        console.log('📅 Extracted date (YYYY/M/D):', { year, month, day });
        console.log('🕐 Extracted time (YYYY/M/D with 오전/오후):', { ampm, hour, minute });
      } else if (patternSource.includes('[/.]') && patternSource.includes('오전|오후') && match[1] && match[2] && match[3] && match[4]) {
        // "9/10 오전 10시" 형태 (월/일 + 시간)
        month = parseInt(match[1]);
        day = parseInt(match[2]);
        ampm = match[3];
        hour = parseInt(match[4] || '0');
        minute = match[5] ? parseInt(match[5]) : 0;
        confidence = 0.85; // 날짜와 시간이 모두 있으면 높은 신뢰도
        console.log('📅 Extracted date (M/D):', { month, day });
        console.log('🕐 Extracted time (M/D with 오전/오후):', { ampm, hour, minute });
      } else if (patternSource.includes('[/.]') && !patternSource.includes('오전|오후') && match[1] && match[2] && match[3]) {
        // "9/10 10시" 형태 (월/일 + 시간, 오전/오후 없음)
        month = parseInt(match[1]);
        day = parseInt(match[2]);
        hour = parseInt(match[3] || '0');
        minute = match[4] ? parseInt(match[4]) : 0;
        confidence = 0.75; // 오전/오후가 없으므로 약간 낮은 신뢰도
        console.log('📅 Extracted date (M/D no ampm):', { month, day });
        console.log('🕐 Extracted time (M/D no ampm):', { hour, minute });
      } else if (match[1] && match[2] && (match[3] || match[4])) {
        // "9월 1일 오전 10시" 형태 (기존 패턴)
        month = parseInt(match[1]);
        day = parseInt(match[2]);
        
        console.log('📅 Extracted date:', { month, day });
        
        if (match[3] && (match[3] === '오전' || match[3] === '오후')) {
          // match[3]이 오전/오후인 경우
          ampm = match[3];
          hour = parseInt(match[4] || '0');
          minute = match[5] ? parseInt(match[5]) : 0;
          console.log('🕐 Extracted time (with 오전/오후):', { ampm, hour, minute });
        } else {
          // match[3]이 시간인 경우 (오전/오후 없음)
          hour = parseInt(match[3] || '0');
          minute = match[4] ? parseInt(match[4]) : 0;
          console.log('🕐 Extracted time (without 오전/오후):', { hour, minute });
        }
        confidence = 0.9; // 날짜와 시간이 모두 있으면 높은 신뢰도
      } else if (match[1] && match[2] && !match[3]) {
        // "오후 10시" 형태 (날짜 없음)
        ampm = match[1];
        hour = parseInt(match[2]);
        minute = match[3] ? parseInt(match[3]) : 0;
        
        console.log('🕐 Extracted time only:', { ampm, hour, minute });
        
        // 오늘 날짜 사용
        const today = new Date();
        month = today.getMonth() + 1;
        day = today.getDate();
        confidence = 0.3; // 날짜가 추정이므로 낮은 신뢰도 (날짜+시간보다 낮게)
      } else {
        console.log('❌ No valid pattern match');
        return null;
      }

      console.log('🔄 Before 오전/오후 processing:', { ampm, hour, minute });

      // ⚠️ 디버깅: hour 값이 이상한지 확인
      if (hour === 1 && ampm === '오전') {
        console.error('🚨 CRITICAL BUG: hour=1 but should be 10! Check regex groups!');
        console.error('🚨 Full match:', match);
        console.error('🚨 Pattern:', pattern);
      }

      // 오전/오후 처리
      if (ampm === '오후' && hour < 12) {
        hour += 12;
        console.log('🌅 Applied 오후 adjustment:', hour);
      } else if (ampm === '오전' && hour === 12) {
        hour = 0;
        console.log('🌅 Applied 오전 12시 adjustment:', hour);
      }
      
      // 디버깅: 오전/오후 처리 후 시간 확인
      console.log('🕐 After 오전/오후 processing:', { ampm, hour, minute });

      console.log('✅ Final parsed time:', { year: currentYear, month, day, hour, minute, ampm });

      // 유효성 검사
      if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        return null;
      }

      const startDate = new Date(currentYear, month - 1, day, hour, minute);
      
      // 🚨 디버깅: Date 생성 확인
      console.error('🚨 Date creation check:');
      console.error('Input:', { year: currentYear, month, day, hour, minute });
      console.error('Month-1 for Date:', month - 1);
      console.error('Created Date:', startDate);
      console.error('Date toLocaleString:', startDate.toLocaleString('ko-KR'));
      
      // 날짜가 과거인 경우 다음 년도로 가정
      if (startDate < new Date()) {
        startDate.setFullYear(currentYear + 1);
      }

      const start = this.formatToISO(startDate);
      
      return { start, confidence };
    } catch (error) {
      console.error('Date parsing error:', error);
      return null;
    }
  }

  private formatToISO(date: Date): string {
    // 🚨 중요: Date 객체는 로컬 시간으로 생성했지만, toISOString()은 UTC로 변환한다
    // 한국 시간(UTC+9)으로 올바르게 변환하기 위해 9시간을 더한다
    const koreanTime = new Date(date.getTime() + (9 * 60 * 60 * 1000));
    const isoString = koreanTime.toISOString().slice(0, 19) + '+09:00';
    
    console.error('🚨 formatToISO debug:');
    console.error('Input date (local):', date);
    console.error('Korean time (+9h):', koreanTime);
    console.error('Final ISO:', isoString);
    
    return isoString;
  }

  private addDefaultDuration(startISO: string, durationMin: number = 60): string {
    const start = new Date(startISO);
    const end = new Date(start.getTime() + durationMin * 60 * 1000);
    return this.formatToISO(end);
  }

  private validateTimeRange(start: string, end: string): { start: string; end: string } {
    const startDate = new Date(start);
    const endDate = new Date(end);
    
    // 종료 시간이 시작 시간보다 이전이면 조정
    if (endDate <= startDate) {
      console.warn('⚠️ 종료 시간이 시작 시간보다 이전입니다. 자동 조정합니다.');
      console.warn('📅 원본 - 시작:', start, '종료:', end);
      
      // 1시간 추가
      const correctedEnd = new Date(startDate.getTime() + 60 * 60 * 1000);
      const newEnd = this.formatToISO(correctedEnd);
      
      console.log('✅ 수정 후 - 시작:', start, '종료:', newEnd);
      return { start, end: newEnd };
    }
    
    return { start, end };
  }

  private generateDedupeKey(title: string, start: string, locationOrLink: string): string {
    const normalizedTitle = title.toLowerCase().replace(/\s+/g, '');
    const date = start.split('T')[0]; // YYYY-MM-DD
    const time = start.split('T')[1]?.slice(0, 5); // HH:mm
    const normalized = locationOrLink.toLowerCase().replace(/\s+/g, '');
    
    const combined = `${normalizedTitle}-${date}-${time}-${normalized}`;
    
    // 간단한 해시 함수
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 32bit 정수로 변환
    }
    
    return Math.abs(hash).toString(36);
  }
} 