import { ExtractedEvent, ChromeMessage, MsgCreateEvent, MsgRequestDedupe } from '@/shared/types';

export class MessagingBridge {
  // Service Worker에 중복 검사 요청
  async requestDuplicateCheck(event: ExtractedEvent): Promise<{ isDuplicate: boolean; matchedEventId?: string; matchedSummary?: string; matchedStart?: string }> {
    const message: MsgRequestDedupe = {
      type: 'REQUEST_DEDUPE',
      payload: { event }
    };

    try {
      const response = await chrome.runtime.sendMessage(message);
      return response.payload || { isDuplicate: false };
    } catch (error) {
      console.error('Failed to check duplicates:', error);
      return { isDuplicate: false };
    }
  }

  // Service Worker에 캘린더 이벤트 생성 요청
  async createCalendarEvent(event: ExtractedEvent, userEdits?: Partial<ExtractedEvent>): Promise<{ ok: boolean; calendarHtmlLink?: string; errorCode?: string; hint?: string }> {
    const message: MsgCreateEvent = {
      type: 'CREATE_EVENT',
      payload: userEdits ? { event, userEdits } : { event }
    };

    try {
      const response = await chrome.runtime.sendMessage(message);
      return response.payload;
    } catch (error) {
      console.error('Failed to create calendar event:', error);
      return { ok: false, errorCode: 'NETWORK_ERROR' };
    }
  }

  // 설정 정보 요청
  async getSettings() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
      return response;
    } catch (error) {
      console.error('Failed to get settings:', error);
      return null;
    }
  }

  // 에러 리포팅 (텔레메트리)
  async reportError(error: string, context?: any) {
    try {
      await chrome.runtime.sendMessage({
        type: 'REPORT_ERROR',
        payload: { error, context, timestamp: new Date().toISOString() }
      });
    } catch (err) {
      console.error('Failed to report error:', err);
    }
  }

  // 팝업 표시 이벤트 리포팅
  async reportPopupShown(event: ExtractedEvent) {
    try {
      await chrome.runtime.sendMessage({
        type: 'REPORT_POPUP_SHOWN',
        payload: { 
          origin: event.handledState.origin,
          confidence: event.confidence,
          hasLocation: !!event.location,
          hasLink: !!event.meetingLink,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Failed to report popup shown:', error);
    }
  }
} 