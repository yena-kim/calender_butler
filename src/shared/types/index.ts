export type HandledStatus = 'PENDING' | 'RECORDED' | 'SKIPPED';

export interface SourceMeta {
  type: 'gmail';
  threadId: string;
  messageId: string;
}

export interface ExtractedEvent {
  source: SourceMeta;
  title: string;
  start: string;  // ISO8601 with offset
  end: string;
  timezone: string;
  location?: string | null;
  meetingLink?: string | null;
  attendees?: string[];
  confidence: number;
  dedupeKey: string;
  handledState: {
    status: HandledStatus;
    updatedAt: string;
    origin: 'received-open' | 'sent-postsend';
  };
  warnings?: Array<'AMBIGUOUS_TIME'|'AMBIGUOUS_DATE'|'MISSING_END'|'MULTIPLE_CANDIDATES'>;
}

export type ErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_DENIED' 
  | 'OAUTH_REVOKED'
  | 'NETWORK_ERROR'
  | 'QUOTA_EXCEEDED'
  | 'PARSE_FAILED'
  | 'CAL_DUPLICATE'
  | 'CAL_INSERT_FAILED'
  | 'INVALID_INPUT';

export interface Settings {
  defaultCalendarId: string | 'primary';
  defaultDurationMin: number;
  defaultTimezone: string;
  showPostSendOnce: boolean;
  dedupeWarning: boolean;
  ignoreWindowHours: number;
  locale: 'ko-KR';
}

// 메시징 타입들
export interface MsgParseResult {
  type: 'PARSE_RESULT';
  payload: ExtractedEvent;
}

export interface MsgRequestDedupe {
  type: 'REQUEST_DEDUPE';
  payload: { event: ExtractedEvent };
}

export interface MsgCreateEvent {
  type: 'CREATE_EVENT';
  payload: { event: ExtractedEvent; userEdits?: Partial<ExtractedEvent> };
}

export interface MsgDedupeResult {
  type: 'DEDUPE_RESULT';
  payload: { isDuplicate: boolean; matchedEventId?: string; matchedSummary?: string; matchedStart?: string };
}

export interface MsgCreateResult {
  type: 'CREATE_RESULT';
  payload: { ok: true; calendarHtmlLink: string } | { ok: false; errorCode: ErrorCode; hint?: string };
}

export interface MsgGetSettings {
  type: 'GET_SETTINGS';
}

export interface MsgSaveSettings {
  type: 'SAVE_SETTINGS';
  payload: Partial<Settings>;
}

export interface MsgTestOAuth {
  type: 'TEST_OAUTH';
}

export interface MsgClearAuth {
  type: 'CLEAR_AUTH';
}

export interface MsgForceCleanTokens {
  type: 'FORCE_CLEAN_TOKENS';
}

export type ChromeMessage = 
  | MsgParseResult 
  | MsgRequestDedupe
  | MsgCreateEvent
  | MsgDedupeResult
  | MsgCreateResult
  | MsgGetSettings
  | MsgSaveSettings
  | MsgTestOAuth
  | MsgClearAuth
  | MsgForceCleanTokens; 