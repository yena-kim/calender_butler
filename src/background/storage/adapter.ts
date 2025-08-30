import { Settings } from '@/shared/types';

export class StorageAdapter {
  // 설정 저장/로드 (chrome.storage.sync)
  async getSettings(): Promise<Settings> {
    try {
      const result = await chrome.storage.sync.get('settings');
      const stored = result.settings || {};
      
      // 기본 설정과 병합
      const defaultSettings: Settings = {
        defaultCalendarId: 'primary',
        defaultDurationMin: 60,
        defaultTimezone: 'Asia/Seoul',
        showPostSendOnce: true,
        dedupeWarning: true,
        ignoreWindowHours: 24,
        locale: 'ko-KR'
      };

      return { ...defaultSettings, ...stored };
    } catch (error) {
      console.error('Failed to get settings:', error);
      // 기본 설정 반환
      return {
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

  async saveSettings(settings: Partial<Settings>): Promise<void> {
    try {
      const currentSettings = await this.getSettings();
      const updatedSettings = { ...currentSettings, ...settings };
      await chrome.storage.sync.set({ settings: updatedSettings });
    } catch (error) {
      console.error('Failed to save settings:', error);
      throw error;
    }
  }

  // 로컬 스토리지 (chrome.storage.local) - 상태 정보
  async getLocalData<T>(key: string, defaultValue: T): Promise<T> {
    try {
      const result = await chrome.storage.local.get(key);
      return result[key] || defaultValue;
    } catch (error) {
      console.error(`Failed to get local data for key ${key}:`, error);
      return defaultValue;
    }
  }

  async setLocalData(key: string, value: any): Promise<void> {
    try {
      await chrome.storage.local.set({ [key]: value });
    } catch (error) {
      console.error(`Failed to set local data for key ${key}:`, error);
      throw error;
    }
  }

  async removeLocalData(key: string): Promise<void> {
    try {
      await chrome.storage.local.remove(key);
    } catch (error) {
      console.error(`Failed to remove local data for key ${key}:`, error);
    }
  }

  // 노출 상태 관리
  async getExposureState() {
    return await this.getLocalData('exposureState', {
      handledByMessageId: {},
      handledByDedupeKey: {},
      lastExposureByThread: {}
    });
  }

  async saveExposureState(state: any): Promise<void> {
    await this.setLocalData('exposureState', state);
  }

  // 통계 데이터
  async getStats() {
    return await this.getLocalData('stats', {
      popupsShown: 0,
      eventsCreated: 0,
      eventsSkipped: 0,
      duplicatesDetected: 0,
      lastActivity: ''
    });
  }

  async updateStats(update: Partial<{
    popupsShown: number;
    eventsCreated: number;
    eventsSkipped: number;
    duplicatesDetected: number;
    lastActivity: string;
  }>): Promise<void> {
    const currentStats = await this.getStats();
    const updatedStats = { ...currentStats, ...update };
    await this.setLocalData('stats', updatedStats);
  }

  // 스토리지 사용량 확인
  async getStorageUsage(): Promise<{ sync: number; local: number }> {
    try {
      const syncUsage = await chrome.storage.sync.getBytesInUse();
      const localUsage = await chrome.storage.local.getBytesInUse();
      
      return {
        sync: syncUsage,
        local: localUsage
      };
    } catch (error) {
      console.error('Failed to get storage usage:', error);
      return { sync: 0, local: 0 };
    }
  }

  // 데이터 정리 (개발/테스트용)
  async clearAllData(): Promise<void> {
    try {
      await chrome.storage.local.clear();
      console.log('Local storage cleared');
    } catch (error) {
      console.error('Failed to clear storage:', error);
    }
  }

  // 설정 초기화 (개발/테스트용)
  async resetSettings(): Promise<void> {
    try {
      await chrome.storage.sync.remove('settings');
      console.log('Settings reset to defaults');
    } catch (error) {
      console.error('Failed to reset settings:', error);
    }
  }

  // 백업/복원 (향후 확장 대비)
  async exportData(): Promise<any> {
    try {
      const syncData = await chrome.storage.sync.get();
      const localData = await chrome.storage.local.get();
      
      return {
        sync: syncData,
        local: localData,
        exportedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Failed to export data:', error);
      return null;
    }
  }

  async importData(data: any): Promise<void> {
    try {
      if (data.sync) {
        await chrome.storage.sync.set(data.sync);
      }
      if (data.local) {
        await chrome.storage.local.set(data.local);
      }
      console.log('Data imported successfully');
    } catch (error) {
      console.error('Failed to import data:', error);
      throw error;
    }
  }
} 