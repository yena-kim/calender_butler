import { GoogleAuthService } from './auth/google-auth';
import { CalendarClient } from './calendar/client';
import { DedupeEngine } from './calendar/dedupe';
import { StorageAdapter } from './storage/adapter';
import { ExtractedEvent, ChromeMessage, Settings } from '@/shared/types';

class ServiceWorkerHandler {
  private authService = new GoogleAuthService();
  private calendarClient = new CalendarClient(this.authService);
  private dedupeEngine = new DedupeEngine(this.calendarClient);
  private storageAdapter = new StorageAdapter();

  constructor() {
    console.log('Calendar Butler Service Worker initializing...');
    this.setupEventHandlers();
    this.disableNavigationPreload();
  }

  private setupEventHandlers(): void {
    // 설치 이벤트
    chrome.runtime.onInstalled.addListener(this.handleInstalled.bind(this));
    
    // 메시지 핸들러
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    
    // 시작 이벤트
    chrome.runtime.onStartup.addListener(() => {
      console.log('Calendar Butler Service Worker started');
    });

    console.log('Service Worker event handlers setup complete');
  }

  private async disableNavigationPreload(): Promise<void> {
    // Chrome Extension Service Worker에서는 navigation preload가 필요하지 않음
    // 단순히 로그만 출력하여 경고 무시
    console.log('ℹ️ Navigation preload not applicable for Chrome Extensions');
  }

  private async handleInstalled(details: chrome.runtime.InstalledDetails): Promise<void> {
    console.log('Extension installed:', details.reason);
    
    if (details.reason === 'install') {
      // 최초 설치 시 기본 설정 저장
      await this.initializeDefaultSettings();
    } else if (details.reason === 'update') {
      // 업데이트 시 마이그레이션 수행
      await this.handleUpdate(details.previousVersion);
    }
  }

  private async initializeDefaultSettings(): Promise<void> {
    try {
      const defaultSettings: Settings = {
        defaultCalendarId: 'primary',
        defaultDurationMin: 60,
        defaultTimezone: 'Asia/Seoul',
        showPostSendOnce: true,
        dedupeWarning: true,
        ignoreWindowHours: 24,
        locale: 'ko-KR'
      };

      await this.storageAdapter.saveSettings(defaultSettings);
      console.log('Default settings initialized');
    } catch (error) {
      console.error('Failed to initialize default settings:', error);
    }
  }

  private async handleUpdate(previousVersion?: string): Promise<void> {
    try {
      console.log(`Extension updated from ${previousVersion} to ${chrome.runtime.getManifest().version}`);
      
      // 여기서 필요한 마이그레이션 로직 수행
      // 현재는 v1이므로 마이그레이션 없음
    } catch (error) {
      console.error('Failed to handle update:', error);
    }
  }

  private handleMessage(message: ChromeMessage, sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void): boolean {
    // 비동기 처리를 위해 Promise로 감싸기
    this.processMessage(message, sender)
      .then(sendResponse)
      .catch(error => {
        console.error('Message processing error:', error);
        sendResponse({ error: error.message || 'UNKNOWN_ERROR' });
      });

    return true; // 비동기 응답을 위해 true 반환
  }

  private async processMessage(message: ChromeMessage, sender: chrome.runtime.MessageSender): Promise<any> {
    try {
      switch (message.type) {
        case 'REQUEST_DEDUPE':
          return await this.handleDedupeRequest(message.payload);
          
        case 'CREATE_EVENT':
          return await this.handleCreateEvent(message.payload);
          
        case 'GET_SETTINGS':
          return await this.handleGetSettings();
          
        case 'SAVE_SETTINGS':
          return await this.handleSaveSettings(message.payload);

        case 'TEST_OAUTH':
          return await this.handleTestOAuth();

        case 'CLEAR_AUTH':
          return await this.handleClearAuth();

        case 'FORCE_CLEAN_TOKENS':
          return await this.handleForceCleanTokens();
          
        default:
          console.warn('Unknown message type:', message.type);
          return { error: 'UNKNOWN_MESSAGE_TYPE' };
      }
    } catch (error) {
      console.error('Error processing message:', error);
      throw error;
    }
  }

  private async handleDedupeRequest(payload: { event: ExtractedEvent }) {
    try {
      const result = await this.dedupeEngine.checkDuplicate(payload.event);
      
      // 통계 업데이트
      await this.dedupeEngine.updateDedupeStats(result.isDuplicate);
      
      return { 
        type: 'DEDUPE_RESULT', 
        payload: result 
      };
    } catch (error) {
      console.error('Dedupe request failed:', error);
      return { 
        type: 'DEDUPE_RESULT', 
        payload: { isDuplicate: false } 
      };
    }
  }

  private async handleCreateEvent(payload: { event: ExtractedEvent; userEdits?: Partial<ExtractedEvent> }) {
    try {
      const settings = await this.storageAdapter.getSettings();
      
      // 사용자 편집 내용 적용
      const finalEvent = payload.userEdits 
        ? { ...payload.event, ...payload.userEdits }
        : payload.event;
      
      const result = await this.calendarClient.createEvent(finalEvent, settings);
      
      // 통계 업데이트
      await this.storageAdapter.updateStats({
        eventsCreated: (await this.storageAdapter.getStats()).eventsCreated + 1,
        lastActivity: new Date().toISOString()
      });
      
      return { 
        type: 'CREATE_RESULT', 
        payload: { 
          success: result.ok,
          eventId: result.ok ? result.htmlLink : null,
          error: result.ok ? null : result.error
        }
      };
    } catch (error) {
      console.error('Create event failed:', error);
      return { 
        type: 'CREATE_RESULT', 
        payload: { 
          success: false,
          eventId: null,
          error: error instanceof Error ? error.message : 'CAL_INSERT_FAILED'
        }
      };
    }
  }

  private async handleGetSettings(): Promise<Settings> {
    try {
      return await this.storageAdapter.getSettings();
    } catch (error) {
      console.error('Failed to get settings:', error);
      throw error;
    }
  }

  private async handleSaveSettings(payload: Partial<Settings>): Promise<void> {
    try {
      await this.storageAdapter.saveSettings(payload);
      console.log('Settings saved:', payload);
    } catch (error) {
      console.error('Failed to save settings:', error);
      throw error;
    }
  }

  // 텔레메트리 처리 (옵트인)
  private async handleTelemetry(type: string, data: any): Promise<void> {
    try {
      // 개인정보 마스킹
      const sanitizedData = this.sanitizeData(data);
      
      // 통계 업데이트
      await this.updateTelemetryStats(type, sanitizedData);
      
      console.log('Telemetry recorded:', type);
    } catch (error) {
      console.error('Telemetry error:', error);
    }
  }

  private sanitizeData(data: any): any {
    const sanitized = { ...data };
    
    // 이메일 주소 마스킹
    if (sanitized.email) {
      sanitized.email = sanitized.email.replace(/\S+@\S+/g, '***@***');
    }
    
    // 제목 등 PII 제거
    if (sanitized.title) {
      delete sanitized.title;
    }
    
    if (sanitized.location) {
      delete sanitized.location;
    }
    
    return sanitized;
  }

  private async updateTelemetryStats(type: string, data: any): Promise<void> {
    try {
      const stats = await this.storageAdapter.getStats();
      
      if (type === 'popup_shown') {
        await this.storageAdapter.updateStats({
          popupsShown: stats.popupsShown + 1,
          lastActivity: new Date().toISOString()
        });
      } else if (type === 'event_skipped') {
        await this.storageAdapter.updateStats({
          eventsSkipped: stats.eventsSkipped + 1,
          lastActivity: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Failed to update telemetry stats:', error);
    }
  }

  // 오류 리포팅
  private async handleErrorReport(payload: { error: string; context?: any }): Promise<void> {
    try {
      console.error('Error reported:', payload);
      
      // 개발 모드에서만 상세 로깅
      if (process.env.NODE_ENV === 'development') {
        console.error('Error context:', payload.context);
      }
    } catch (error) {
      console.error('Failed to handle error report:', error);
    }
  }

  private async handleTestOAuth() {
    try {
      console.log('🧪 === OAUTH TEST REQUESTED ===');
      const token = await this.authService.getAuthToken();
      console.log('✅ OAuth test successful');
      
      // 사용자 정보도 함께 가져오기
      try {
        const userInfo = await this.authService.getUserInfo(token);
        console.log('👤 Current user info:', {
          email: userInfo.email,
          name: userInfo.name,
          verified: userInfo.verified_email
        });
        
        return { 
          success: true, 
          tokenLength: token.length,
          tokenStart: token.substring(0, 10) + '...',
          user: {
            email: userInfo.email,
            name: userInfo.name,
            verified: userInfo.verified_email
          }
        };
      } catch (userError) {
        console.warn('Could not fetch user info:', userError);
        return { 
          success: true, 
          tokenLength: token.length,
          tokenStart: token.substring(0, 10) + '...',
          userError: 'Could not fetch user info'
        };
      }
    } catch (error) {
      console.error('❌ OAuth test failed:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  private async handleClearAuth() {
    try {
      console.log('🧹 === CLEARING AUTH REQUESTED ===');
      await this.authService.removeAuthToken();
      console.log('✅ Auth cleared successfully');
      return { success: true };
    } catch (error) {
      console.error('❌ Clear auth failed:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  private async handleForceCleanTokens() {
    try {
      console.log('🔥 === FORCE CLEAN TOKENS REQUESTED ===');
      await this.authService.forceCleanAllTokens();
      console.log('✅ Force token cleanup completed');
      return { 
        success: true,
        message: 'All tokens cleared. Please re-authorize when prompted.'
      };
    } catch (error) {
      console.error('❌ Failed to force clean tokens:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  // 정리 작업 (필요 시)
  private async cleanup(): Promise<void> {
    try {
      // 오래된 데이터 정리
      const stats = await this.storageAdapter.getStats();
      console.log('Service Worker cleanup completed. Stats:', stats);
    } catch (error) {
      console.error('Cleanup failed:', error);
    }
  }
}

// Service Worker 초기화
const serviceWorker = new ServiceWorkerHandler(); 