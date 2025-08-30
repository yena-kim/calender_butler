import React, { useState, useEffect } from 'react';
import { Settings } from '@/shared/types';

// Temporary UI components (simplified versions for now)
const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white rounded-lg border shadow-sm ${className}`}>
    {children}
  </div>
);

const CardHeader = ({ children }: { children: React.ReactNode }) => (
  <div className="p-6 pb-4">
    {children}
  </div>
);

const CardTitle = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-lg font-semibold text-gray-900">
    {children}
  </h3>
);

const CardDescription = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-gray-600 mt-1">
    {children}
  </p>
);

const CardContent = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`p-6 pt-0 ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, variant = 'default', size = 'default', disabled = false }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'outline';
  size?: 'default' | 'sm';
  disabled?: boolean;
}) => {
  const baseClasses = 'font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500';
  const sizeClasses = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2';
  const variantClasses = variant === 'outline' 
    ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50' 
    : 'bg-blue-600 text-white hover:bg-blue-700';
  const disabledClasses = disabled ? 'opacity-50 cursor-not-allowed' : '';

  return (
    <button 
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${disabledClasses}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
};

const Label = ({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">
    {children}
  </label>
);

const Input = ({ id, type = 'text', value, onChange, placeholder }: {
  id: string;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
}) => (
  <input
    id={id}
    type={type}
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
  />
);

const Switch = ({ id, checked, onCheckedChange }: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <label htmlFor={id} className="relative inline-flex items-center cursor-pointer">
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      className="sr-only"
    />
    <div className={`w-11 h-6 rounded-full ${checked ? 'bg-blue-600' : 'bg-gray-200'} relative transition-colors`}>
      <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </div>
  </label>
);

const Select = ({ value, onValueChange, children }: {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
}) => (
  <select 
    value={value} 
    onChange={(e) => onValueChange(e.target.value)}
    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
  >
    {children}
  </select>
);

const SelectItem = ({ value, children }: { value: string; children: React.ReactNode }) => (
  <option value={value}>{children}</option>
);

interface HandledState {
  messageId: string;
  status: 'RECORDED' | 'SKIPPED';
  updatedAt: string;
}

export function OptionsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
      setSettings(response);
    } catch (error) {
      console.error('Failed to load settings:', error);
      // Set default settings if loading fails
      setSettings({
        defaultCalendarId: 'primary',
        defaultDurationMin: 60,
        defaultTimezone: 'Asia/Seoul',
        showPostSendOnce: true,
        dedupeWarning: true,
        ignoreWindowHours: 24,
        locale: 'ko-KR'
      });
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    
    setIsSaving(true);
    try {
      await chrome.runtime.sendMessage({ 
        type: 'SAVE_SETTINGS', 
        payload: settings 
      });
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-600">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-6 space-y-6">
      
      {/* 헤더 */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">캘집사 설정</h1>
        <p className="text-gray-600 mt-2">확장 프로그램 동작을 사용자 정의하세요</p>
      </div>

      {/* 기본 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>기본 설정</CardTitle>
          <CardDescription>
            새 일정 생성 시 기본값으로 사용될 설정입니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="defaultDurationMin">기본 일정 시간 (분)</Label>
            <Input
              id="defaultDurationMin"
              type="number"
              value={settings.defaultDurationMin.toString()}
              onChange={(e) => setSettings(prev => prev ? { 
                ...prev, 
                defaultDurationMin: parseInt(e.target.value) || 60 
              } : null)}
            />
          </div>

          <div>
            <Label htmlFor="defaultCalendarId">기본 캘린더</Label>
            <Select
              value={settings.defaultCalendarId}
              onValueChange={(value) => setSettings(prev => prev ? {
                ...prev,
                defaultCalendarId: value
              } : null)}
            >
              <SelectItem value="primary">기본 캘린더</SelectItem>
              {/* TODO: 실제 캘린더 목록 로드 */}
            </Select>
          </div>

          <div>
            <Label htmlFor="defaultTimezone">시간대</Label>
            <Select
              value={settings.defaultTimezone}
              onValueChange={(value) => setSettings(prev => prev ? {
                ...prev,
                defaultTimezone: value
              } : null)}
            >
              <SelectItem value="Asia/Seoul">Asia/Seoul (한국 표준시)</SelectItem>
              <SelectItem value="UTC">UTC</SelectItem>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* 동작 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>동작 설정</CardTitle>
          <CardDescription>
            확장 프로그램의 기본 동작을 설정합니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="showPostSendOnce">보낸편함에서 한 번만 표시</Label>
              <p className="text-sm text-gray-500">보낸 메일에서 팝업을 한 번만 표시합니다.</p>
            </div>
            <Switch
              id="showPostSendOnce"
              checked={settings.showPostSendOnce}
              onCheckedChange={(checked) => setSettings(prev => prev ? {
                ...prev,
                showPostSendOnce: checked
              } : null)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="dedupeWarning">중복 경고 표시</Label>
              <p className="text-sm text-gray-500">비슷한 일정이 이미 있을 때 경고를 표시합니다.</p>
            </div>
            <Switch
              id="dedupeWarning"
              checked={settings.dedupeWarning}
              onCheckedChange={(checked) => setSettings(prev => prev ? {
                ...prev,
                dedupeWarning: checked
              } : null)}
            />
          </div>

          <div>
            <Label htmlFor="ignoreWindowHours">무시 기간 (시간)</Label>
            <Input
              id="ignoreWindowHours"
              type="number"
              value={settings.ignoreWindowHours.toString()}
              onChange={(e) => setSettings(prev => prev ? {
                ...prev,
                ignoreWindowHours: parseInt(e.target.value) || 24
              } : null)}
            />
            <p className="text-sm text-gray-500 mt-1">처리한 후 이 시간 동안은 같은 메시지에서 팝업을 표시하지 않습니다.</p>
          </div>

          <div>
            <Label htmlFor="locale">언어 설정</Label>
            <Select
              value={settings.locale}
              onValueChange={(value) => setSettings(prev => prev ? {
                ...prev,
                locale: value as 'ko-KR'
              } : null)}
            >
              <SelectItem value="ko-KR">한국어</SelectItem>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* 상태 관리 */}
      <StateManagementCard />

      {/* 저장 버튼 */}
      <div className="flex justify-end space-x-3">
        <Button variant="outline" onClick={loadSettings}>
          초기화
        </Button>
        <Button onClick={saveSettings} disabled={isSaving}>
          {isSaving ? '저장 중...' : '설정 저장'}
        </Button>
      </div>

      {/* 정책 및 문서 */}
      <Card>
        <CardHeader>
          <CardTitle>정책 및 문서</CardTitle>
          <CardDescription>
            개인정보 처리방침 및 이용약관을 확인하세요.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <p>
              <a href="#" className="text-blue-600 hover:underline">개인정보 처리방침</a>
              <span className="mx-2">·</span>
              <a href="#" className="text-blue-600 hover:underline">이용약관</a>
              <span className="mx-2">·</span>
              <a href="#" className="text-blue-600 hover:underline">오픈소스 라이선스</a>
            </p>
            <p className="text-gray-500">
              버전 1.0.0 · 문의: support@example.com
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// StateManagementCard 컴포넌트
function StateManagementCard() {
  const [handledStates, setHandledStates] = useState<HandledState[]>([]);

  useEffect(() => {
    loadHandledStates();
  }, []);

  const loadHandledStates = async () => {
    try {
      // TODO: 실제 상태 로드 구현
      const mockStates: HandledState[] = [
        {
          messageId: 'msg_123456',
          status: 'RECORDED',
          updatedAt: new Date().toLocaleDateString('ko-KR')
        },
        {
          messageId: 'msg_789012',
          status: 'SKIPPED',
          updatedAt: new Date().toLocaleDateString('ko-KR')
        }
      ];
      setHandledStates(mockStates);
    } catch (error) {
      console.error('Failed to load handled states:', error);
      setHandledStates([]);
    }
  };

  const resetState = async (messageId: string) => {
    try {
      // TODO: 실제 상태 해제 구현
      setHandledStates(prev => prev.filter(state => state.messageId !== messageId));
    } catch (error) {
      console.error('Failed to reset state:', error);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>상태 관리</CardTitle>
        <CardDescription>
          기록하거나 넘긴 일정의 상태를 관리합니다. 해제하면 해당 메시지에서 다시 팝업이 표시됩니다.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {handledStates.length === 0 ? (
          <p className="text-gray-500 text-sm">처리된 일정이 없습니다.</p>
        ) : (
          <div className="space-y-2">
            {handledStates.slice(0, 10).map((state, index) => (
              <div key={index} className="flex items-center justify-between p-2 border rounded">
                <div className="text-sm">
                  <span className="font-mono">{state.messageId}</span>
                  <span className="mx-2">·</span>
                  <span className={`px-2 py-1 rounded text-xs ${
                    state.status === 'RECORDED' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {state.status}
                  </span>
                  <span className="mx-2">·</span>
                  <span className="text-gray-500">{state.updatedAt}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => resetState(state.messageId)}
                >
                  해제
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
} 