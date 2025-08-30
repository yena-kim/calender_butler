import { GMAIL_SELECTORS } from './selectors';

export class GmailObserver {
  private observer: MutationObserver;
  private callbacks: Array<(element: Element) => void> = [];

  constructor() {
    this.observer = new MutationObserver(this.handleMutations.bind(this));
  }

  start(): void {
    console.log('👀 Starting Gmail observer...');
    
    // 즉시 기존 메시지들 스캔
    this.scanExistingMessages();
    
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-message-id', 'data-thread-id']
    });
    
    console.log('✅ Gmail observer started');
  }

  private scanExistingMessages(): void {
    console.log('🔍 Scanning existing messages...');
    const messageElements = document.querySelectorAll(GMAIL_SELECTORS.MESSAGE_CONTAINER);
    console.log(`📊 Found ${messageElements.length} existing message elements`);
    
    messageElements.forEach((element, index) => {
      console.log(`📧 Processing existing message ${index + 1}/${messageElements.length}`);
      this.callbacks.forEach(callback => {
        try {
          callback(element);
        } catch (error) {
          console.error('Error in callback for existing message:', error);
        }
      });
    });
  }

  stop(): void {
    this.observer.disconnect();
  }

  onMessageOpen(callback: (element: Element) => void): void {
    this.callbacks.push(callback);
  }

  getMessageSelector(): string {
    return GMAIL_SELECTORS.MESSAGE_CONTAINER;
  }

  private handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            const messageContainer = element.querySelector(GMAIL_SELECTORS.MESSAGE_CONTAINER);
            if (messageContainer) {
              this.callbacks.forEach(callback => callback(messageContainer));
            }
          }
        }
      }
    }
  }
} 