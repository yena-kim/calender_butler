import { HandledStatus, Settings } from '@/shared/types';

export interface ExposureState {
  handledByMessageId: Record<string, HandledStatus>;
  handledByDedupeKey: Record<string, HandledStatus>;
  lastExposureByThread: Record<string, string>;
}

export class ExposurePolicyEngine {
  constructor(private state: ExposureState, private settings: Settings) {}

  shouldShowPopup(meta: {
    messageId: string;
    threadId: string; 
    isSentView: boolean;
    now: string;
  }): boolean {
    // 보낸편함 억제
    if (meta.isSentView) return false;

    // 이미 처리된 메시지
    if (this.state.handledByMessageId[meta.messageId]) return false;

    // 무시 기간 체크
    const lastExposure = this.state.lastExposureByThread[meta.threadId];
    if (lastExposure) {
      const lastTime = new Date(lastExposure);
      const now = new Date(meta.now);
      const diffHours = (now.getTime() - lastTime.getTime()) / (1000 * 60 * 60);
      
      if (diffHours < this.settings.ignoreWindowHours) {
        return false;
      }
    }

    return true;
  }

  markExposed(threadId: string, timestamp: string): void {
    this.state.lastExposureByThread[threadId] = timestamp;
  }

  markHandled(messageId: string, dedupeKey: string, status: HandledStatus): void {
    this.state.handledByMessageId[messageId] = status;
    this.state.handledByDedupeKey[dedupeKey] = status;
  }

  // 상태 초기화 (설정에서 해제 시 사용)
  resetMessageState(messageId: string): void {
    delete this.state.handledByMessageId[messageId];
  }

  resetDedupeState(dedupeKey: string): void {
    delete this.state.handledByDedupeKey[dedupeKey];
  }

  // 전체 상태 정보 반환 (설정 페이지에서 사용)
  getHandledStates(): Array<{
    messageId: string;
    status: HandledStatus;
    updatedAt?: string;
  }> {
    return Object.entries(this.state.handledByMessageId).map(([messageId, status]) => ({
      messageId,
      status,
      updatedAt: new Date().toISOString() // 실제로는 저장된 시간 사용
    }));
  }
} 