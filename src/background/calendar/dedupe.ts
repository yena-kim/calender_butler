import { ExtractedEvent } from '@/shared/types';
import { CalendarClient } from './client';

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
      const startTime = new Date(event.start);
      const timeMin = new Date(startTime.getTime() - 60 * 60 * 1000).toISOString(); // -1시간
      const timeMax = new Date(startTime.getTime() + 60 * 60 * 1000).toISOString(); // +1시간

      const existingEvents = await this.calendarClient.getEventsInRange(
        timeMin,
        timeMax,
        event.title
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
    } catch (error) {
      console.error('Dedupe check failed:', error);
      // 중복 검사 실패 시 false 반환 (생성 허용)
      return { isDuplicate: false };
    }
  }

  private isMatch(newEvent: ExtractedEvent, existingEvent: any): boolean {
    // 1. 제목 유사도 체크
    const titleMatch = this.isSimilarTitle(newEvent.title, existingEvent.summary || '');
    if (!titleMatch) return false;

    // 2. 시간 범위 체크 (±15분)
    const timeMatch = this.isTimeMatch(newEvent.start, existingEvent.start);
    if (!timeMatch) return false;

    // 3. 장소 또는 링크 일치 체크
    const locationMatch = this.isLocationMatch(newEvent, existingEvent);
    
    return locationMatch;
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

  private isTimeMatch(newStart: string, existingStart: any): boolean {
    try {
      const newTime = new Date(newStart);
      const existingTime = new Date(existingStart?.dateTime || existingStart?.date);
      
      // ±15분 범위 체크
      const diffMinutes = Math.abs(newTime.getTime() - existingTime.getTime()) / (1000 * 60);
      return diffMinutes <= 15;
    } catch {
      return false;
    }
  }

  private isLocationMatch(newEvent: ExtractedEvent, existingEvent: any): boolean {
    // 장소 일치 체크
    const locationMatch = newEvent.location && 
      existingEvent.location && 
      this.normalizeLocation(newEvent.location) === this.normalizeLocation(existingEvent.location);

    // 온라인 미팅 링크 일치 체크
    const linkMatch = this.isMeetingLinkMatch(newEvent.meetingLink, existingEvent);

    return locationMatch || linkMatch;
  }

  private isMeetingLinkMatch(newLink: string | null | undefined, existingEvent: any): boolean {
    if (!newLink) return false;

    // Google Meet 링크 체크
    if (newLink.includes('meet.google.com')) {
      return !!(existingEvent.hangoutLink && existingEvent.hangoutLink.includes('meet.google.com'));
    }

    // Zoom 링크 체크
    if (newLink.includes('zoom.us')) {
      const description = existingEvent.description || '';
      const location = existingEvent.location || '';
      return description.includes('zoom.us') || location.includes('zoom.us');
    }

    // Teams 링크 체크
    if (newLink.includes('teams.microsoft.com')) {
      const description = existingEvent.description || '';
      const location = existingEvent.location || '';
      return description.includes('teams.microsoft.com') || location.includes('teams.microsoft.com');
    }

    return false;
  }

  private normalizeLocation(location: string): string {
    return location.toLowerCase().replace(/\s+/g, '').replace(/[층호]/g, '');
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0]![i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j]![0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j]![i] = Math.min(
          matrix[j]![i - 1]! + 1,      // insertion
          matrix[j - 1]![i]! + 1,      // deletion
          matrix[j - 1]![i - 1]! + indicator  // substitution
        );
      }
    }

    return matrix[str2.length]![str1.length]!;
  }

  // 중복 검사 통계 (개발/디버깅용)
  async getDedupeStats(): Promise<{
    totalChecks: number;
    duplicatesFound: number;
    lastCheck: string;
  }> {
    try {
      const stats = await chrome.storage.local.get(['dedupeStats']);
      return stats.dedupeStats || {
        totalChecks: 0,
        duplicatesFound: 0,
        lastCheck: ''
      };
    } catch {
      return {
        totalChecks: 0,
        duplicatesFound: 0,
        lastCheck: ''
      };
    }
  }

  // 중복 검사 통계 업데이트
  async updateDedupeStats(isDuplicate: boolean): Promise<void> {
    try {
      const stats = await this.getDedupeStats();
      const updatedStats = {
        totalChecks: stats.totalChecks + 1,
        duplicatesFound: stats.duplicatesFound + (isDuplicate ? 1 : 0),
        lastCheck: new Date().toISOString()
      };
      
      await chrome.storage.local.set({ dedupeStats: updatedStats });
    } catch (error) {
      console.error('Failed to update dedupe stats:', error);
    }
  }
} 