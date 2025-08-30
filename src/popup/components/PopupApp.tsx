import React, { useState, useEffect } from 'react';
import { ExtractedEvent } from '@/shared/types';
import { EventForm } from './EventForm';
import { EventPreview } from './EventPreview';

// 오류 경계 컴포넌트
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('🚨 React Error Boundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-[440px] bg-white rounded-2xl shadow-xl p-6">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-red-600 mb-2">오류가 발생했습니다</h3>
            <p className="text-sm text-gray-600 mb-4">
              확장 프로그램을 다시 로드해주세요.
            </p>
            <pre className="text-xs text-gray-500 bg-gray-100 p-2 rounded">
              {this.state.error?.message}
            </pre>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Temporary UI components
const Button = ({ children, onClick, variant = 'default', disabled = false, className = '' }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'outline' | 'ghost';
  disabled?: boolean;
  className?: string;
}) => {
  const baseClasses = 'px-4 py-2 font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500';
  let variantClasses = 'bg-blue-600 text-white hover:bg-blue-700';
  
  if (variant === 'outline') {
    variantClasses = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50';
  } else if (variant === 'ghost') {
    variantClasses = 'text-gray-600 hover:bg-gray-100';
  }
  
  const disabledClasses = disabled ? 'opacity-50 cursor-not-allowed' : '';

  return (
    <button 
      className={`${baseClasses} ${variantClasses} ${disabledClasses} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
};

const Badge = ({ children, variant = 'default' }: {
  children: React.ReactNode;
  variant?: 'default' | 'warning';
}) => {
  const baseClasses = 'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium';
  const variantClasses = variant === 'warning' 
    ? 'bg-amber-100 text-amber-800' 
    : 'bg-gray-100 text-gray-800';

  return (
    <span className={`${baseClasses} ${variantClasses}`}>
      {children}
    </span>
  );
};

function PopupAppInner() {
  const [isLoading, setIsLoading] = useState(true);
  const [eventData, setEventData] = useState<ExtractedEvent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEventData();
    
    // 브라우저 경고 무시 및 실제 기능 테스트
    console.log('🚀 Cal Butler Popup loaded successfully');
    
    // 팝업에서 직접 테스트 가능한 함수들
    (window as any).calButlerPopupTest = {
      testServiceWorker: async () => {
        console.log('🧪 Testing Service Worker communication...');
        try {
          const response = await chrome.runtime.sendMessage({
            type: 'GET_SETTINGS'
          });
          console.log('✅ Service Worker response:', response);
          return response;
        } catch (error) {
          console.error('❌ Service Worker test failed:', error);
          return null;
        }
      },
      testCreateEvent: async () => {
        console.log('🧪 Testing calendar event creation...');
        const testEvent = {
          source: { type: 'gmail', threadId: 'test', messageId: 'test' },
          title: "테스트 이벤트",
          start: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          end: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString(),
          timezone: "Asia/Seoul",
          location: "테스트 장소",
          confidence: 0.9,
          dedupeKey: "test-" + Date.now(),
          handledState: { status: 'PENDING', updatedAt: new Date().toISOString(), origin: 'manual' },
          warnings: []
        };
        
        try {
          const response = await chrome.runtime.sendMessage({
            type: 'CREATE_EVENT',
            payload: { event: testEvent, userEdits: {} }
          });
          console.log('✅ Create event response:', response);
          return response;
        } catch (error) {
          console.error('❌ Create event test failed:', error);
          return null;
        }
      },
      forceEdit: () => {
        console.log('🧪 Forcing edit mode...');
        setIsEditing(true);
      },
      getCurrentEventData: () => {
        console.log('📋 Current event data:', eventData);
        return eventData;
      },
                          quickTest: () => {
                      console.log('🔥 === QUICK DIAGNOSTIC TEST ===');
                      console.log('1. Popup loaded:', !!eventData);
                      console.log('2. Edit mode:', isEditing);
                      console.log('3. Creating:', isCreating);
                      console.log('4. Error:', error);
                      console.log('5. Event data:', eventData);
                      console.log('================================');
                      
                      // 수정 모드 테스트
                      console.log('🧪 Testing edit mode...');
                      setIsEditing(true);
                      setTimeout(() => {
                        console.log('✅ Edit mode test completed');
                        setIsEditing(false);
                      }, 2000);
                      
                      return {
                        hasData: !!eventData,
                        isEditing,
                        isCreating,
                        error,
                        eventTitle: eventData?.title || 'No title'
                      };
                    },
                    testOAuth: async () => {
                      console.log('🔐 === OAUTH DIAGNOSTIC TEST ===');
                      try {
                        console.log('📤 Requesting OAuth token test...');
                        const response = await chrome.runtime.sendMessage({
                          type: 'TEST_OAUTH'
                        });
                        console.log('📥 OAuth test response:', response);
                        return response;
                      } catch (error) {
                        console.error('❌ OAuth test failed:', error);
                        return { error: error instanceof Error ? error.message : String(error) };
                      }
                    },
                    clearAllAuth: async () => {
                      console.log('🧹 === CLEARING ALL AUTH DATA ===');
                      try {
                        const response = await chrome.runtime.sendMessage({
                          type: 'CLEAR_AUTH'
                        });
                        console.log('✅ Auth cleared:', response);
                        return response;
                      } catch (error) {
                        console.error('❌ Clear auth failed:', error);
                        return { error: error instanceof Error ? error.message : String(error) };
                      }
                    },
                    forceCleanTokens: async () => {
                      console.log('🔥 === FORCE CLEANING ALL TOKENS ===');
                      console.log('💡 This will clear all OAuth tokens and require re-authorization');
                      try {
                        const response = await chrome.runtime.sendMessage({
                          type: 'FORCE_CLEAN_TOKENS'
                        });
                        console.log('✅ Force clean response:', response);
                        
                        if (response.success) {
                          console.log('🎉 All tokens cleared successfully!');
                          console.log('💬 Next: Click "캘린더 기록" to re-authorize with new scopes');
                        }
                        
                        return response;
                      } catch (error) {
                        console.error('❌ Force clean failed:', error);
                        return { error: error instanceof Error ? error.message : String(error) };
                      }
                    },
       forceMockData: () => {
         console.log('🧪 Loading mock event data...');
         const mockEvent: ExtractedEvent = {
           source: {
             type: 'gmail',
             threadId: 'mock_thread',
             messageId: 'mock_msg'
           },
           title: "강제 테스트 미팅",
           start: "2025-06-13T15:00:00+09:00",
           end: "2025-06-13T16:00:00+09:00",
           timezone: "Asia/Seoul",
           location: "서울시 강서구 공항대로 165 C동",
           meetingLink: null,
           attendees: [],
           confidence: 0.9,
           dedupeKey: "mock-test-" + Date.now(),
           handledState: {
             status: 'PENDING',
             updatedAt: new Date().toISOString(),
             origin: 'received-open'
           },
           warnings: []
         };
         
         setEventData(mockEvent);
         setError(null);
         setIsLoading(false);
         console.log('✅ Mock data loaded:', mockEvent);
         return mockEvent;
      }
    };
  }, []);

  const loadEventData = async () => {
    setIsLoading(true);
    
    try {
      // 현재 활성 탭에서 Content Script로부터 이벤트 데이터 받아오기
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab || !tab.id) {
        throw new Error('활성 탭을 찾을 수 없습니다.');
      }

      // Gmail 페이지인지 확인
      if (!tab.url?.includes('mail.google.com')) {
        setError('Gmail 페이지에서만 사용할 수 있습니다.');
        setIsLoading(false);
        return;
      }

      // Content Script에서 현재 감지된 이벤트 데이터 요청 (재시도 로직 포함)
      console.log('📤 Sending GET_CURRENT_EVENT message to tab:', tab.id);
      
      let response = null;
      let retryCount = 0;
      const maxRetries = 3;
      
      // Content Script가 아직 로드되지 않았을 수 있으므로 재시도
      while (retryCount < maxRetries && !response) {
        try {
          response = await chrome.tabs.sendMessage(tab.id, {
            type: 'GET_CURRENT_EVENT'
          });
          
          if (response) {
            console.log('📥 Received response from Content Script:', response);
            break;
          }
        } catch (messageError) {
          console.log(`🔄 Retry ${retryCount + 1}/${maxRetries} - Content Script not ready:`, messageError);
          retryCount++;
          
          if (retryCount < maxRetries) {
            // 잠시 대기 후 재시도
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      }

      if (response && response.event) {
        console.log('✅ Using real event data from Content Script');
        setEventData(response.event);
      } else {
        console.log('⚠️ No event data from Content Script, using mock data');
        // 감지된 일정이 없는 경우 목업 데이터 사용 (개발/테스트용)
        const mockEvent: ExtractedEvent = {
          source: {
            type: 'gmail',
            threadId: 'thread_123',
            messageId: 'msg_456'
          },
          title: "팀 주간 미팅",
          start: "2025-01-15T14:00:00+09:00",
          end: "2025-01-15T15:00:00+09:00",
          timezone: "Asia/Seoul",
          location: "회의실 A (2층)",
          meetingLink: "https://meet.google.com/abc-defg-hij",
          attendees: ["user1@example.com", "user2@example.com"],
          confidence: 0.85,
          dedupeKey: "team-weekly-20250115-1400",
          handledState: {
            status: 'PENDING',
            updatedAt: new Date().toISOString(),
            origin: 'received-open'
          },
          warnings: []
        };
        
        setEventData(mockEvent);
        console.log('현재 감지된 일정이 없어 목업 데이터를 표시합니다.');
      }
      
      setIsLoading(false);
    } catch (err) {
      console.error('Failed to load event data:', err);
      setError('일정 정보를 불러올 수 없습니다.');
      setIsLoading(false);
    }
  };

  const handleCreate = async (event: ExtractedEvent) => {
    setIsCreating(true);
    try {
      console.log('📅 Creating calendar event:', event);
      
      // Service Worker를 통해 캘린더 이벤트 생성
      console.log('📤 Sending CREATE_EVENT message to Service Worker...');
      const response = await chrome.runtime.sendMessage({
        type: 'CREATE_EVENT',
        payload: {
          event,
          userEdits: {} // 사용자가 편집한 내용이 있다면 여기에 포함
        }
      });

      console.log('📥 Received response from Service Worker:', response);

      if (response && response.type === 'CREATE_RESULT') {
        if (response.payload.success) {
          // 성공
          const calendarUrl = `https://calendar.google.com/calendar/event?eid=${response.payload.eventId}`;
          
          // 성공 메시지와 함께 캘린더로 이동 옵션 제공
          const goToCalendar = confirm(
            '캘린더에 성공적으로 추가되었습니다!\n\n캘린더에서 확인하시겠습니까?'
          );
          
          if (goToCalendar) {
            chrome.tabs.create({ url: 'https://calendar.google.com' });
          }
          
          // 팝업 닫기
          window.close();
        } else {
          const errorDetails = response.payload.error || 'UNKNOWN_ERROR';
          console.error('❌ Calendar creation failed:', errorDetails);
          throw new Error(errorDetails);
        }
      } else {
        console.error('❌ Invalid response from Service Worker:', response);
        throw new Error('INVALID_RESPONSE');
      }
    } catch (error) {
      console.error('❌ Failed to create event:', error);
      
      // 사용자 친화적인 오류 메시지
      let errorMessage = '캘린더 추가에 실패했습니다.';
      
      if (error instanceof Error) {
        console.error('📋 Detailed error info:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        });
        
                          if (error.message.includes('OAUTH_REVOKED')) {
          errorMessage = '🔐 Google 캘린더 권한이 취소되었습니다.\n\n해결 방법:\n1. "캘린더 기록" 버튼을 다시 클릭하세요\n2. Google 권한 허용 팝업에서 "허용"을 선택하세요\n3. 필요한 모든 권한을 체크하세요\n\n💡 팁: Google 계정 설정에서 앱 권한을 확인할 수 있습니다.';
        } else if (error.message.includes('AUTH_USER_DENIED')) {
          errorMessage = '❌ Google 계정 권한이 거부되었습니다.\n\n해결 방법:\n1. 캘집사 아이콘을 다시 클릭\n2. "캘린더 기록" 버튼 다시 클릭\n3. Google 로그인 팝업에서 "허용" 선택';
        } else if (error.message.includes('AUTH_CONFIG_ERROR') || error.message.includes('AUTH_TOKEN_NULL')) {
          errorMessage = '⚙️ OAuth 설정에 문제가 있습니다.\n\n해결 방법:\n1. Chrome에서 chrome://extensions/ 접속\n2. 캘집사 확장 프로그램 "새로고침" 클릭\n3. 다시 시도\n\n문제가 지속되면 개발자에게 문의하세요.';
        } else if (error.message.includes('AUTH_NETWORK_ERROR')) {
          errorMessage = '🌐 네트워크 연결 문제입니다.\n\n해결 방법:\n1. 인터넷 연결 확인\n2. VPN 사용 중이면 잠시 해제\n3. 다시 시도';
        } else if (error.message.includes('AUTH_PERMISSION_ERROR')) {
          errorMessage = '🔐 캘린더 권한이 필요합니다.\n\n해결 방법:\n1. myaccount.google.com/permissions 접속\n2. "캘집사" 앱 권한 제거\n3. 확장 프로그램에서 다시 시도\n4. 모든 권한 허용';
        } else if (error.message.includes('AUTH')) {
          errorMessage = '🔑 Google 계정 인증에 실패했습니다.\n\n해결 방법:\n1. Google 계정에 로그인되어 있는지 확인\n2. 캘집사 확장 프로그램 새로고침\n3. 개발자 도구(F12) → Console에서 상세 로그 확인';
        } else if (error.message.includes('NETWORK')) {
            errorMessage = '네트워크 연결을 확인해주세요.\n\n개발자 도구(F12) → Console에서 자세한 오류를 확인하세요.';
          } else if (error.message.includes('QUOTA')) {
            errorMessage = 'API 사용량이 초과되었습니다. 잠시 후 다시 시도해주세요.';
          } else if (error.message.includes('INVALID_RESPONSE')) {
            errorMessage = 'Service Worker와의 통신에 실패했습니다.\n\n개발자 도구(F12) → Console에서 자세한 오류를 확인하세요.';
          } else {
            errorMessage = `캘린더 추가에 실패했습니다.\n\n오류 코드: ${error.message}\n\n해결 방법:\n1. 확장 프로그램 새로고침\n2. Google 계정 다시 로그인\n3. 개발자 도구(F12) → Console에서 자세한 내용 확인`;
          }
      }
      
      alert(errorMessage);
    } finally {
      setIsCreating(false);
    }
  };

  const handleEdit = () => {
    try {
      console.log('✏️ Edit button clicked, switching to edit mode');
      setIsEditing(true);
      console.log('✅ Edit mode set to true');
    } catch (error) {
      console.error('❌ Error in handleEdit:', error);
    }
  };

  const handleClose = () => {
    // TODO: 팝업 닫기 로직 (SKIPPED 상태로 설정)
    console.log('Popup closed');
    window.close?.();
  };

  if (isLoading) {
    return (
      <div className="w-[440px] max-w-full bg-white rounded-2xl shadow-xl p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">일정 정보를 확인하는 중...</p>
        </div>
      </div>
    );
  }

  if (error || !eventData) {
    return (
      <div className="w-[440px] max-w-full bg-white rounded-2xl shadow-xl p-6">
        <div className="text-center">
          <div className="text-red-500 mb-2">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">오류가 발생했습니다</h3>
          <p className="text-gray-600 mb-4">{error || '알 수 없는 오류가 발생했습니다.'}</p>
          <Button onClick={() => window.close?.()} variant="outline">
            닫기
          </Button>
        </div>
      </div>
    );
  }

  const showAmbiguousWarning = eventData.confidence < 0.6 || 
    eventData.warnings?.includes('AMBIGUOUS_TIME');

  return (
    <div className="w-[440px] max-w-full bg-white rounded-2xl shadow-xl p-6" data-testid="cal-butler-popup">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">
            메일에서 일정 정보를 발견했어요
          </h2>
          <p className="text-sm text-gray-600">
            확인 후 '캘린더 기록'을 눌러주세요.
          </p>
        </div>
        {/* Warning Badge */}
        <div className="flex gap-2 ml-4">
          {showAmbiguousWarning && (
            <Badge variant="warning" data-testid="badge-ambiguous">
              <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.99-.833-2.76 0L3.054 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              모호
            </Badge>
          )}
          {/* TODO: 중복 배지 */}
        </div>
      </div>

      {/* Body */}
      {isEditing ? (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">일정 수정</h4>
            <p className="text-sm text-blue-600 mb-4">
              제목, 시간, 장소를 수정할 수 있습니다.
            </p>
            
            <div className="space-y-4">
              {/* 제목 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
                <input 
                  type="text" 
                  defaultValue={eventData.title}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  id="edit-title"
                />
              </div>
              
              {/* 날짜 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                <input 
                  type="date" 
                  defaultValue={eventData.start.split('T')[0]}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  id="edit-date"
                />
              </div>
              
              {/* 시간 경고 메시지 */}
              {(() => {
                const startDate = new Date(eventData.start);
                const endDate = eventData.end ? new Date(eventData.end) : null;
                const hasTimeIssue = endDate && endDate <= startDate;
                
                if (hasTimeIssue) {
                  return (
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-center">
                        <svg className="w-4 h-4 text-yellow-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.99-.833-2.76 0L3.054 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <p className="text-sm text-yellow-800">
                          <strong>시간 오류:</strong> 종료 시간이 시작 시간보다 이전입니다. 자동으로 수정됩니다.
                        </p>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
              
              {/* 시작/종료 시간 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">시작 시간</label>
                  <input 
                    type="time" 
                    defaultValue={(eventData.start.split('T')[1] || '10:00:00').slice(0, 5)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    id="edit-start-time"
                    onChange={(e) => {
                      // 시작 시간 변경 시 종료 시간 자동 계산 (+1시간)
                      const startTime = e.target.value;
                      if (startTime) {
                        const [hours, minutes] = startTime.split(':');
                        const hoursNum = parseInt(hours || '0');
                        const minutesStr = minutes || '0';
                        const endHour = (hoursNum + 1) % 24;
                        const endTime = `${endHour.toString().padStart(2, '0')}:${minutesStr}`;
                        const endTimeInput = document.getElementById('edit-end-time') as HTMLInputElement;
                        if (endTimeInput) {
                          endTimeInput.value = endTime;
                        }
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">종료 시간</label>
                  <input 
                    type="time" 
                    defaultValue={(() => {
                      if (eventData.end) {
                        const endTimePart = eventData.end.split('T')[1];
                        return endTimePart ? endTimePart.slice(0, 5) : '11:00';
                      }
                      // 기본값: 시작 시간 + 1시간
                      const startTimePart = eventData.start.split('T')[1];
                      if (startTimePart) {
                        const startTime = startTimePart.slice(0, 5);
                        const [hours, minutes] = startTime.split(':');
                        const hoursNum = parseInt(hours || '0');
                        const minutesStr = minutes || '0';
                        const endHour = (hoursNum + 1) % 24;
                        return `${endHour.toString().padStart(2, '0')}:${minutesStr}`;
                      }
                      return '11:00';
                    })()}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    id="edit-end-time"
                  />
                </div>
              </div>
              
              {/* 장소 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">장소</label>
                <input 
                  type="text" 
                  defaultValue={eventData.location || ''}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  id="edit-location"
                />
              </div>
              
              {/* 온라인 회의 링크 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">온라인 회의 링크</label>
                <input 
                  type="url" 
                  defaultValue={eventData.meetingLink || ''}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  id="edit-meeting-link"
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-4">
              <Button 
                onClick={() => {
                  const title = (document.getElementById('edit-title') as HTMLInputElement)?.value || eventData.title;
                  const date = (document.getElementById('edit-date') as HTMLInputElement)?.value || eventData.start.split('T')[0];
                  const startTime = (document.getElementById('edit-start-time') as HTMLInputElement)?.value || '10:00';
                  const endTime = (document.getElementById('edit-end-time') as HTMLInputElement)?.value || '11:00';
                  const locationInput = (document.getElementById('edit-location') as HTMLInputElement)?.value || '';
                  const meetingLinkInput = (document.getElementById('edit-meeting-link') as HTMLInputElement)?.value || '';
                  
                  // 시간 검증: 종료 시간이 시작 시간보다 이전인지 확인
                  const startDateTime = new Date(`${date}T${startTime}:00+09:00`);
                  let endDateTime = new Date(`${date}T${endTime}:00+09:00`);
                  
                  // 종료 시간이 시작 시간보다 이전이면 다음 날로 조정
                  if (endDateTime <= startDateTime) {
                    console.warn('⚠️ 종료 시간이 시작 시간보다 이전입니다. 다음 날로 조정합니다.');
                    endDateTime = new Date(startDateTime.getTime() + 60 * 60 * 1000); // +1시간
                  }
                  
                  // ISO 문자열 생성 (Asia/Seoul 시간대)
                  const start = startDateTime.toISOString().slice(0, 19) + '+09:00';
                  const end = endDateTime.toISOString().slice(0, 19) + '+09:00';
                  
                  const updatedEvent = { 
                    ...eventData, 
                    title,
                    start,
                    end,
                    location: locationInput.trim() || null,
                    meetingLink: meetingLinkInput.trim() || null
                  };
                  
                  console.log('📝 Updated event data:', updatedEvent);
                  console.log('🕐 Start time:', start);
                  console.log('🕑 End time:', end);
                  setIsEditing(false);
                  handleCreate(updatedEvent);
                }} 
                className="flex-1"
              >
                저장 후 기록
              </Button>
              <Button variant="outline" onClick={() => setIsEditing(false)} className="flex-1">
                취소
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <EventPreview event={eventData} />
          {/* Footer Buttons */}
          <div className="flex gap-3 mt-6 pt-4 border-t">
            <Button variant="outline" onClick={handleEdit} className="flex-1">
              일정 수정
            </Button>
            <Button 
              onClick={() => handleCreate(eventData)} 
              disabled={isCreating}
              className="flex-1"
            >
              {isCreating ? '저장 중...' : '캘린더 기록'}
            </Button>
            <Button variant="ghost" onClick={handleClose}>
              닫기
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

// 오류 경계로 감싸진 메인 컴포넌트
export function PopupApp() {
  return (
    <ErrorBoundary>
      <PopupAppInner />
    </ErrorBoundary>
  );
} 