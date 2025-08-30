import { isGmailPage } from './dom/selectors';
import { GmailObserver } from './dom/observer';
import { extractMessageMeta } from './dom/extractor';
import { ScheduleParser } from './parser';
import { ExposurePolicyEngine, ExposureState } from './exposure/state-machine';
import { MessagingBridge } from './bridge/messaging';
import { ExtractedEvent, Settings } from '@/shared/types';

class ContentScriptController {
  private observer: GmailObserver;
  private parser: ScheduleParser;
  private messagingBridge: MessagingBridge;
  private exposureEngine: ExposurePolicyEngine | null = null;
  private settings: Settings | null = null;
  private currentEvent: ExtractedEvent | null = null;

  constructor() {
    console.log('🚀 Calendar Butler Content Script initializing...');
    console.log('🌐 Current URL:', window.location.href);
    console.log('📄 Document ready state:', document.readyState);
    
    this.observer = new GmailObserver();
    this.parser = new ScheduleParser();
    this.messagingBridge = new MessagingBridge();
    
    this.initialize();
  }

  private async initialize() {
    if (!isGmailPage()) {
      console.log('Not on Gmail page, skipping initialization');
      return;
    }

    try {
      // 설정 로드
      await this.loadSettings();
      
      // 노출 정책 엔진 초기화
      await this.initializeExposureEngine();
      
      // 메시지 관찰 시작
      this.observer.onMessageOpen((element) => {
        this.handleMessageOpen(element);
      });
      
      this.observer.start();
      
      // 메시지 리스너 설정
      this.setupMessageListener();
      
      // 테스트용 - 개발자 콘솔에서 테스트 가능
      (window as any).calButlerTest = {
        testParser: (text: string) => {
          console.log('🧪 Testing parser with text:', text);
          const mockMeta = {
            messageId: 'test',
            threadId: 'test',
            timestamp: new Date().toISOString(),
            bodyText: text,
            isSent: false
          };
          return this.parser.parseScheduleFromMessage(mockMeta);
        },
        getCurrentEvent: () => {
          console.log('📋 Current detected event:', this.currentEvent);
          return this.currentEvent;
        },
        forceRefresh: () => {
          console.log('🔄 Force refreshing Content Script...');
          this.currentEvent = null;
          // 현재 페이지의 모든 메시지 요소를 다시 처리
          const messageElements = document.querySelectorAll(this.observer.getMessageSelector());
          console.log('📊 Found message elements:', messageElements.length);
          messageElements.forEach(element => {
            console.log('🔍 Processing message element:', element);
            this.handleMessageOpen(element);
          });
        }
      };
      
      console.log('Calendar Butler Content Script initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Content Script:', error);
      await this.messagingBridge.reportError('INIT_FAILED', { error: String(error) });
    }
  }

  private async loadSettings() {
    this.settings = await this.messagingBridge.getSettings();
    
    if (!this.settings) {
      // 기본 설정 사용
      this.settings = {
        defaultCalendarId: 'primary',
        defaultDurationMin: 60,
        defaultTimezone: 'Asia/Seoul',
        showPostSendOnce: true,
        dedupeWarning: true,
        ignoreWindowHours: 24,
        locale: 'ko-KR'
      };
    }
  }

  private setupMessageListener() {
    console.log('📬 Setting up message listener for Content Script');
    
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log('📨 Content Script received message:', message);
      
      if (message.type === 'GET_CURRENT_EVENT') {
        console.log('📤 Sending current event to popup:', this.currentEvent);
        sendResponse({
          event: this.currentEvent
        });
        return true;
      }
      
      console.log('❓ Unknown message type:', message.type);
      return false;
    });
  }

  private async initializeExposureEngine() {
    if (!this.settings) return;

    try {
      // Chrome storage에서 상태 로드
      const result = await chrome.storage.local.get(['exposureState']);
      const exposureState: ExposureState = result.exposureState || {
        handledByMessageId: {},
        handledByDedupeKey: {},
        lastExposureByThread: {}
      };

      this.exposureEngine = new ExposurePolicyEngine(exposureState, this.settings);
    } catch (error) {
      console.error('Failed to initialize exposure engine:', error);
    }
  }

  private async handleMessageOpen(element: Element) {
    try {
      // 메시지 메타데이터 추출
      const messageMeta = extractMessageMeta(element);
      if (!messageMeta) {
        return;
      }

      console.log('Message opened:', messageMeta);

      // 노출 정책 체크
      if (!this.exposureEngine) {
        return;
      }

      const shouldShow = this.exposureEngine.shouldShowPopup({
        messageId: messageMeta.messageId,
        threadId: messageMeta.threadId,
        isSentView: messageMeta.isSent,
        now: new Date().toISOString()
      });

      if (!shouldShow) {
        console.log('Popup suppressed by exposure policy - TEMPORARILY OVERRIDING FOR TESTING');
        // return; // 테스트를 위해 일시적으로 비활성화
      }

      // 일정 파싱 (디버깅 로그 추가)
      console.log('🔍 Parsing message body:', messageMeta.bodyText);
      const extractedEvent = this.parser.parseScheduleFromMessage(messageMeta);
      if (!extractedEvent) {
        console.log('❌ No schedule detected in message');
        return;
      }

      console.log('✅ Schedule detected:', extractedEvent);

      // 현재 이벤트 저장 (팝업에서 사용)
      this.currentEvent = extractedEvent;

      // 노출 기록
      this.exposureEngine.markExposed(messageMeta.threadId, new Date().toISOString());
      await this.saveExposureState();

      // 팝업 표시 (Chrome 확장 프로그램 팝업 사용)
      console.log('✅ Event detected and ready for Chrome extension popup');

    } catch (error) {
      console.error('Error handling message open:', error);
      await this.messagingBridge.reportError('MESSAGE_HANDLE_FAILED', { error: String(error) });
    }
  }

  private async showPopup(event: ExtractedEvent) {
    try {
      // 중복 검사 (옵션)
      if (this.settings?.dedupeWarning) {
        const dupeResult = await this.messagingBridge.requestDuplicateCheck(event);
        if (dupeResult.isDuplicate) {
          console.log('Duplicate event detected:', dupeResult);
          // 중복 정보를 팝업에 전달
        }
      }

      // 팝업 표시 (DOM에 팝업 엘리먼트 추가)
      this.renderPopup(event);

      // 텔레메트리
      await this.messagingBridge.reportPopupShown(event);

    } catch (error) {
      console.error('Error showing popup:', error);
    }
  }

  private renderPopup(event: ExtractedEvent) {
    // 기존 팝업 제거
    const existingPopup = document.querySelector('#cal-butler-popup');
    if (existingPopup) {
      existingPopup.remove();
    }

    // 새 팝업 생성
    const popup = document.createElement('div');
    popup.id = 'cal-butler-popup';
    popup.style.cssText = `
      position: fixed;
      top: 100px;
      right: 20px;
      width: 440px;
      background: white;
      border-radius: 16px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 10000;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      border: 1px solid #e5e7eb;
    `;

    // 팝업 내용
    popup.innerHTML = `
      <div style="margin-bottom: 16px;">
        <h3 style="margin: 0 0 4px 0; font-size: 18px; font-weight: 600; color: #111827;">
          메일에서 일정 정보를 발견했어요
        </h3>
        <p style="margin: 0; font-size: 14px; color: #6b7280;">
          확인 후 '캘린더 기록'을 눌러주세요.
        </p>
      </div>
      
      <div style="margin-bottom: 20px;">
        <div style="margin-bottom: 12px;">
          <label style="display: block; font-size: 14px; font-weight: 500; color: #374151; margin-bottom: 4px;">제목</label>
          <div style="padding: 8px 12px; background: #f9fafb; border-radius: 8px; font-size: 14px;">${event.title}</div>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display: block; font-size: 14px; font-weight: 500; color: #374151; margin-bottom: 4px;">시작</label>
            <div style="padding: 8px 12px; background: #f9fafb; border-radius: 8px; font-size: 14px;">
              ${this.formatDateTime(event.start)}
            </div>
          </div>
          <div>
            <label style="display: block; font-size: 14px; font-weight: 500; color: #374151; margin-bottom: 4px;">종료</label>
            <div style="padding: 8px 12px; background: #f9fafb; border-radius: 8px; font-size: 14px;">
              ${this.formatDateTime(event.end)}
            </div>
          </div>
        </div>
        
        ${event.location ? `
          <div style="margin-bottom: 12px;">
            <label style="display: block; font-size: 14px; font-weight: 500; color: #374151; margin-bottom: 4px;">장소</label>
            <div style="padding: 8px 12px; background: #f9fafb; border-radius: 8px; font-size: 14px;">${event.location}</div>
          </div>
        ` : ''}
        
        ${event.meetingLink ? `
          <div style="margin-bottom: 12px;">
            <label style="display: block; font-size: 14px; font-weight: 500; color: #374151; margin-bottom: 4px;">온라인 회의 링크</label>
            <div style="padding: 8px 12px; background: #f9fafb; border-radius: 8px; font-size: 14px;">
              <a href="${event.meetingLink}" target="_blank" style="color: #2563eb; text-decoration: none;">${event.meetingLink}</a>
            </div>
          </div>
        ` : ''}
      </div>
      
      <div style="display: flex; gap: 12px;">
        <button id="cal-butler-edit" style="
          padding: 8px 16px;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 8px;
          font-size: 14px;
          cursor: pointer;
        ">일정 수정</button>
        
        <button id="cal-butler-create" style="
          flex: 1;
          padding: 8px 16px;
          background: #2563eb;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          cursor: pointer;
        ">캘린더 기록</button>
        
        <button id="cal-butler-close" style="
          padding: 8px 16px;
          border: none;
          background: transparent;
          color: #6b7280;
          border-radius: 8px;
          font-size: 14px;
          cursor: pointer;
        ">닫기</button>
      </div>
    `;

    // 이벤트 리스너 추가
    popup.querySelector('#cal-butler-create')?.addEventListener('click', () => {
      this.handleCreateEvent(event, popup);
    });

    popup.querySelector('#cal-butler-close')?.addEventListener('click', () => {
      this.handleClosePopup(event, popup);
    });

    popup.querySelector('#cal-butler-edit')?.addEventListener('click', () => {
      this.handleEditEvent(event, popup);
    });

    // DOM에 추가
    document.body.appendChild(popup);
  }

  private formatDateTime(isoString: string): string {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Seoul'
      }).format(date);
    } catch {
      return isoString;
    }
  }

  private async handleCreateEvent(event: ExtractedEvent, popup: Element) {
    try {
      const createButton = popup.querySelector('#cal-butler-create') as HTMLButtonElement;
      if (createButton) {
        createButton.textContent = '생성 중...';
        createButton.disabled = true;
      }

      const result = await this.messagingBridge.createCalendarEvent(event);
      
      if (result.ok && result.calendarHtmlLink) {
        // 성공
        this.showSuccessToast(result.calendarHtmlLink);
        
        // 상태 업데이트
        if (this.exposureEngine) {
          this.exposureEngine.markHandled(event.source.messageId, event.dedupeKey, 'RECORDED');
          await this.saveExposureState();
        }
        
        popup.remove();
      } else {
        // 실패
        this.showErrorMessage(popup, result.errorCode || 'UNKNOWN_ERROR');
        
        if (createButton) {
          createButton.textContent = '캘린더 기록';
          createButton.disabled = false;
        }
      }
    } catch (error) {
      console.error('Failed to create event:', error);
      this.showErrorMessage(popup, 'NETWORK_ERROR');
    }
  }

  private async handleClosePopup(event: ExtractedEvent, popup: Element) {
    // 상태 업데이트
    if (this.exposureEngine) {
      this.exposureEngine.markHandled(event.source.messageId, event.dedupeKey, 'SKIPPED');
      await this.saveExposureState();
    }
    
    popup.remove();
  }

  private handleEditEvent(event: ExtractedEvent, popup: Element) {
    // 편집은 Chrome 확장 프로그램 팝업에서 처리
    console.log('🎯 Edit event requested - handled by extension popup');
    popup.remove();
  }

  private showSuccessToast(calendarLink: string) {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      z-index: 10001;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    toast.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <span>캘린더에 추가됨</span>
        <a href="${calendarLink}" target="_blank" style="color: white; text-decoration: underline;">캘린더에서 보기</a>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  private showErrorMessage(popup: Element, errorCode: string) {
    const errorMessages = {
      'AUTH_REQUIRED': 'Google 로그인이 필요합니다',
      'AUTH_DENIED': '권한이 거부되었습니다',
      'NETWORK_ERROR': '네트워크 오류가 발생했습니다',
      'QUOTA_EXCEEDED': '캘린더 할당량을 초과했습니다',
      'CAL_INSERT_FAILED': '이벤트 생성에 실패했습니다',
      'UNKNOWN_ERROR': '알 수 없는 오류가 발생했습니다'
    };
    
    const message = errorMessages[errorCode as keyof typeof errorMessages] || errorMessages.UNKNOWN_ERROR;
    
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      margin-top: 12px;
      padding: 8px 12px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      color: #dc2626;
      font-size: 14px;
    `;
    errorDiv.textContent = message;
    
    const existingError = popup.querySelector('.error-message');
    if (existingError) {
      existingError.remove();
    }
    
    errorDiv.className = 'error-message';
    popup.appendChild(errorDiv);
  }

  private async saveExposureState() {
    if (this.exposureEngine) {
      try {
        await chrome.storage.local.set({ 
          exposureState: (this.exposureEngine as any).state 
        });
      } catch (error) {
        console.error('Failed to save exposure state:', error);
      }
    }
  }
}

// Content Script 초기화
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new ContentScriptController();
  });
} else {
  new ContentScriptController();
} 