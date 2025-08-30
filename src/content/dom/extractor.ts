import { GMAIL_SELECTORS, isSentView } from './selectors';
import { SourceMeta } from '@/shared/types';

export interface MessageMeta {
  messageId: string;
  threadId: string;
  timestamp: string;
  isSent: boolean;
  bodyText: string;
}

export function extractMessageMeta(element: Element): MessageMeta | null {
  console.log('📧 Extracting message metadata from element:', element);
  
  let messageId = element.getAttribute(GMAIL_SELECTORS.MESSAGE_ID_ATTR);
  const threadContainer = element.closest(`[${GMAIL_SELECTORS.THREAD_ID_ATTR}]`);
  let threadId = threadContainer?.getAttribute(GMAIL_SELECTORS.THREAD_ID_ATTR);

  // 대체 방법으로 ID 생성
  if (!messageId) {
    const bodyElement = element.querySelector(GMAIL_SELECTORS.MESSAGE_BODY);
    const bodyText = bodyElement?.textContent || '';
    messageId = 'msg_' + btoa(bodyText.substring(0, 50).replace(/\s/g, '')).replace(/[^a-zA-Z0-9]/g, '').substring(0, 10);
    console.log('⚠️ No message ID found, generated:', messageId);
  }
  
  if (!threadId) {
    threadId = 'thread_' + Date.now();
    console.log('⚠️ No thread ID found, generated:', threadId);
  }

  if (!messageId || !threadId) {
    console.log('❌ Could not extract or generate message/thread ID');
    return null;
  }

  const bodyElement = element.querySelector(GMAIL_SELECTORS.MESSAGE_BODY);
  const bodyText = normalizeText(bodyElement?.textContent || '');
  
  console.log('📄 Extracted body text length:', bodyText.length);
  console.log('📄 Body text preview:', bodyText.substring(0, 100) + '...');

  return {
    messageId,
    threadId,
    timestamp: new Date().toISOString(),
    isSent: isSentView(),
    bodyText
  };
}

function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/--\s*$.*$/gm, '') // 서명 제거
    .replace(/^>.*$/gm, '') // 인용 제거
    .trim();
} 