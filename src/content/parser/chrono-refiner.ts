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
            if (dayKo) {
              const dayNum = this.koreanDayToNumber(dayKo);
              const thisWeekDate = this.getThisWeekDate(context.reference, dayNum);
              
              result.start.assign('year', thisWeekDate.year);
              result.start.assign('month', thisWeekDate.month);
              result.start.assign('day', thisWeekDate.day);
            }
          }

          // "다음 주 화" 처리
          const nextWeekMatch = text.match(/다음\s?주?\s?(월|화|수|목|금|토|일)/);
          if (nextWeekMatch) {
            const dayKo = nextWeekMatch[1];
            if (dayKo) {
              const dayNum = this.koreanDayToNumber(dayKo);
              const nextWeekDate = this.getNextWeekDate(context.reference, dayNum);
              
              result.start.assign('year', nextWeekDate.year);
              result.start.assign('month', nextWeekDate.month);
              result.start.assign('day', nextWeekDate.day);
            }
          }

          // "3시 반" 처리
          const halfHourMatch = text.match(/(\d{1,2})시\s?반/);
          if (halfHourMatch) {
            const hour = parseInt(halfHourMatch[1] || '0');
            result.start.assign('hour', hour);
            result.start.assign('minute', 30);
          }

          // "오전/오후" 처리
          const ampmMatch = text.match(/(오전|오후)\s?(\d{1,2})/);
          if (ampmMatch) {
            const ampm = ampmMatch[1];
            const hour = parseInt(ampmMatch[2] || '0');
            
            if (ampm === '오후' && hour < 12) {
              result.start.assign('hour', hour + 12);
            } else if (ampm === '오전' && hour === 12) {
              result.start.assign('hour', 0);
            } else {
              result.start.assign('hour', hour);
            }
          }

          return result;
        });
      }
    });
  }

  private koreanDayToNumber(day: string): number {
    const days: Record<string, number> = { 
      '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 
    };
    return days[day] ?? 0;
  }

  private getThisWeekDate(reference: Date | any, dayOfWeek: number): DateTime {
    const refDate = reference instanceof Date ? reference : new Date(reference.instant || reference);
    const ref = DateTime.fromJSDate(refDate).setZone('Asia/Seoul');
    const diff = dayOfWeek - ref.weekday;
    return ref.plus({ days: diff });
  }

  private getNextWeekDate(reference: Date | any, dayOfWeek: number): DateTime {
    const refDate = reference instanceof Date ? reference : new Date(reference.instant || reference);
    const ref = DateTime.fromJSDate(refDate).setZone('Asia/Seoul');
    const diff = dayOfWeek - ref.weekday + 7; // 다음 주
    return ref.plus({ days: diff });
  }

  // 한국어 특화 파싱 메서드
  parseKoreanDateTime(text: string, referenceDate: Date = new Date()): {
    start?: string;
    end?: string;
    confidence: number;
    warnings: string[];
  } {
    const warnings: string[] = [];
    let confidence = 0;
    
    // 신호어 체크
    const signalWords = ['확정', '일정', '미팅', '회의', '약속', '만남'];
    const hasSignal = signalWords.some(word => text.includes(word));
    if (hasSignal) confidence += 0.3;
    
    // chrono-node로 파싱
    const results = this.parse(text, referenceDate);
    
    if (results.length === 0) {
      return { confidence: 0, warnings: ['PARSE_FAILED'] };
    }
    
    const firstResult = results[0];
    if (!firstResult) {
      return { confidence: 0, warnings: ['PARSE_FAILED'] };
    }
    
    confidence += 0.4; // 파싱 성공
    
    // 시작 시간
    const startDate = firstResult.start.date();
    const start = DateTime.fromJSDate(startDate).setZone('Asia/Seoul').toISO();
    
    // 종료 시간 (없으면 시작 + 1시간)
    let end: string;
    if (firstResult.end) {
      const endDate = firstResult.end.date();
      const endISO = DateTime.fromJSDate(endDate).setZone('Asia/Seoul').toISO();
      end = endISO || DateTime.fromJSDate(startDate).setZone('Asia/Seoul').plus({ hours: 1 }).toISO()!;
    } else {
      end = DateTime.fromJSDate(startDate).setZone('Asia/Seoul').plus({ hours: 1 }).toISO()!;
      warnings.push('MISSING_END');
      confidence -= 0.1;
    }
    
    // 모호한 표현 체크
    const ambiguousWords = ['점심', '저녁', '나중에', '이따가'];
    if (ambiguousWords.some(word => text.includes(word))) {
      warnings.push('AMBIGUOUS_TIME');
      confidence -= 0.2;
    }
    
    const startISO = start || DateTime.fromJSDate(startDate).setZone('Asia/Seoul').toISO()!;
    return { start: startISO, end, confidence: Math.max(0, Math.min(1, confidence)), warnings };
  }
} 