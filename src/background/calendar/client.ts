import { ExtractedEvent, Settings, ErrorCode } from '@/shared/types';
import { GoogleAuthService } from '../auth/google-auth';

export class CalendarClient {
  constructor(private authService: GoogleAuthService) {}

  async createEvent(event: ExtractedEvent, settings: Settings): Promise<{ ok: true; htmlLink: string } | { ok: false; error: ErrorCode }> {
    try {
      console.log('📅 Creating calendar event:', event.title);
      const token = await this.authService.getValidToken();
      
      const requestBody = {
        summary: event.title,
        start: {
          dateTime: event.start,
          timeZone: event.timezone
        },
        end: {
          dateTime: event.end,
          timeZone: event.timezone
        },
        location: event.location || undefined,
        attendees: (event.attendees || []).map(email => ({ email })),
        description: 'Created by Cal Butler',
        conferenceData: this.buildConferenceData(event)
      };

      const calendarId = settings.defaultCalendarId || 'primary';
      console.log('🌐 Making Calendar API request to:', `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`);
      console.log('📝 Request body:', JSON.stringify(requestBody, null, 2));
      console.log('🔍 Request body fields:');
      console.log('   - summary:', requestBody.summary);
      console.log('   - start:', requestBody.start);
      console.log('   - end:', requestBody.end);
      console.log('   - location:', requestBody.location);
      console.log('   - description:', requestBody.description);
      
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        }
      );

      console.log('📡 Calendar API response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json();
              console.error('❌ Calendar API error:', JSON.stringify(errorData, null, 2));
      console.log('🔍 Error details:');
      if (errorData.error) {
        console.log('   - Error code:', errorData.error.code);
        console.log('   - Error message:', errorData.error.message);
        if (errorData.error.errors) {
          console.log('   - Field errors:', errorData.error.errors);
        }
      }
      
      const errorCode = this.mapErrorCode(response.status, errorData);
      
      // OAuth 관련 오류인 경우 토큰 정리
      if (errorCode === 'OAUTH_REVOKED') {
        try {
          console.log('🧹 Clearing invalid OAuth token due to revocation');
          await this.authService.removeAuthToken();
        } catch (cleanupError) {
          console.error('Failed to cleanup revoked token:', cleanupError);
        }
      }
      
      return { ok: false, error: errorCode };
      }

      const eventData = await response.json();
      return { ok: true, htmlLink: eventData.htmlLink };

    } catch (error) {
      console.error('Calendar API error:', error);
      if (error instanceof Error && error.message.includes('AUTH')) {
        return { ok: false, error: error.message as ErrorCode };
      }
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  }

  async listEvents(query: string, timeMin: string, timeMax: string): Promise<any[]> {
    try {
      const token = await this.authService.getValidToken();
      
      const params = new URLSearchParams({
        q: query,
        timeMin,
        timeMax,
        singleEvents: 'true',
        orderBy: 'startTime'
      });

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        throw new Error('CALENDAR_API_ERROR');
      }
      
      const data = await response.json();
      return data.items || [];
    } catch (error) {
      console.error('Failed to list events:', error);
      return [];
    }
  }

  // 특정 날짜 범위의 이벤트 조회 (중복 검사용)
  async getEventsInRange(startDate: string, endDate: string, title?: string): Promise<any[]> {
    try {
      const token = await this.authService.getValidToken();
      
      const params = new URLSearchParams({
        timeMin: startDate,
        timeMax: endDate,
        singleEvents: 'true',
        orderBy: 'startTime'
      });

      if (title) {
        params.append('q', title);
      }

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        console.error('Failed to get events in range:', response.status);
        return [];
      }
      
      const data = await response.json();
      return data.items || [];
    } catch (error) {
      console.error('Error getting events in range:', error);
      return [];
    }
  }

  private buildConferenceData(event: ExtractedEvent) {
    if (event.meetingLink?.includes('meet.google.com')) {
      return {
        createRequest: {
          requestId: event.dedupeKey.slice(0, 16),
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      };
    }
    return undefined;
  }

  private mapErrorCode(status: number, errorData: any): ErrorCode {
    // OAuth 관련 오류 특별 처리
    if (status === 401 || 
        (errorData?.error?.message && 
         (errorData.error.message.includes('OAuth2 not granted') ||
          errorData.error.message.includes('OAuth2') ||
          errorData.error.message.includes('not granted') ||
          errorData.error.message.includes('revoked')))) {
      console.error('🔐 OAuth authorization issue detected');
      console.error('💡 User needs to re-authorize the extension');
      return 'OAUTH_REVOKED';
    }
    
    switch (status) {
      case 401: 
        return 'AUTH_REQUIRED';
      case 403: 
        // 403은 권한 문제이거나 쿼터 초과
        if (errorData?.error?.message?.includes('quota')) {
          return 'QUOTA_EXCEEDED';
        }
        return 'AUTH_DENIED';
      case 409: 
        return 'CAL_DUPLICATE';
      case 400:
        return 'INVALID_INPUT';
      case 404:
        return 'CAL_INSERT_FAILED';
      default: 
        return 'CAL_INSERT_FAILED';
    }
  }

  // 캘린더 목록 조회 (설정 페이지용)
  async getCalendarList(): Promise<Array<{ id: string; summary: string; primary?: boolean }>> {
    try {
      const token = await this.authService.getValidToken();
      
      const response = await fetch(
        'https://www.googleapis.com/calendar/v3/users/me/calendarList',
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        throw new Error('Failed to get calendar list');
      }
      
      const data = await response.json();
      return (data.items || []).map((cal: any) => ({
        id: cal.id,
        summary: cal.summary,
        primary: cal.primary
      }));
    } catch (error) {
      console.error('Error getting calendar list:', error);
      return [{ id: 'primary', summary: '기본 캘린더', primary: true }];
    }
  }

  // 이벤트 삭제 (필요 시)
  async deleteEvent(eventId: string, calendarId: string = 'primary'): Promise<boolean> {
    try {
      const token = await this.authService.getValidToken();
      
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${eventId}`,
        {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      return response.ok;
    } catch (error) {
      console.error('Error deleting event:', error);
      return false;
    }
  }
} 