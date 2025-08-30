export const GMAIL_SELECTORS = {
  // 메시지 컨테이너 (다양한 선택자로 대응)
  MESSAGE_CONTAINER: '[data-message-id], .h7, .ii',
  THREAD_VIEW: '[role="main"] [data-thread-id], [role="main"]',
  
  // 메시지 내용 (다양한 Gmail 레이아웃 대응)
  MESSAGE_BODY: '.ii.gt .a3s.aiL, .a3s.aiL, [data-message-id] .ii .a3s, .ii .a3s',
  MESSAGE_HEADERS: '.go .gD, .gD',
  
  // 메타데이터
  MESSAGE_ID_ATTR: 'data-message-id',
  THREAD_ID_ATTR: 'data-thread-id',
  
  // 보낸편함 감지
  SENT_LABEL: '[data-thread-id][aria-label*="Sent"]',
  
  // 전송 토스트
  SEND_TOAST: '[role="alert"][aria-live="assertive"]',
} as const;

export function isGmailPage(): boolean {
  return window.location.hostname === 'mail.google.com';
}

export function isSentView(): boolean {
  return window.location.hash.includes('#sent') || 
         document.querySelector(GMAIL_SELECTORS.SENT_LABEL) !== null;
} 