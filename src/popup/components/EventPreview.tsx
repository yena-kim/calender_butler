import React from 'react';
import { ExtractedEvent } from '@/shared/types';
import { DateTime } from 'luxon';

interface EventPreviewProps {
  event: ExtractedEvent;
}

export function EventPreview({ event }: EventPreviewProps) {
  const startDateTime = DateTime.fromISO(event.start).setZone('Asia/Seoul');
  const endDateTime = DateTime.fromISO(event.end).setZone('Asia/Seoul');
  
  const formatDate = (dt: DateTime) => {
    return dt.toFormat('M월 d일 (EEE)', { locale: 'ko' });
  };
  
  const formatTime = (dt: DateTime) => {
    return dt.toFormat('HH:mm');
  };

  const formatTimeRange = () => {
    const startTime = formatTime(startDateTime);
    const endTime = formatTime(endDateTime);
    
    if (startDateTime.hasSame(endDateTime, 'day')) {
      return `${startTime} - ${endTime}`;
    } else {
      return `${formatDate(startDateTime)} ${startTime} - ${formatDate(endDateTime)} ${endTime}`;
    }
  };

  return (
    <div className="space-y-4">
      {/* 제목 */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-1">
          {event.title}
        </h3>
      </div>

      {/* 날짜 및 시간 */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 flex items-center justify-center">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <div className="font-medium text-gray-900">
              {formatDate(startDateTime)}
            </div>
            <div className="text-sm text-gray-600">
              {formatTimeRange()}
            </div>
          </div>
        </div>
      </div>

      {/* 장소 */}
      {event.location && (
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 flex items-center justify-center mt-0.5">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div className="text-sm text-gray-700">
            {event.location}
          </div>
        </div>
      )}

      {/* 온라인 회의 링크 */}
      {event.meetingLink && (
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 flex items-center justify-center mt-0.5">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </div>
          <div className="text-sm">
            <button
              onClick={() => copyToClipboard(event.meetingLink!)}
              className="text-blue-600 hover:text-blue-800 hover:underline"
              title="클릭하여 링크 복사"
            >
              {formatMeetingLink(event.meetingLink)}
            </button>
          </div>
        </div>
      )}

      {/* 참석자 */}
      {event.attendees && event.attendees.length > 0 && (
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 flex items-center justify-center mt-0.5">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <div className="text-sm text-gray-700">
            <div className="space-y-1">
              {event.attendees.map((email, index) => (
                <div key={index}>{email}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 신뢰도 정보 (낮은 신뢰도일 때만 표시) */}
      {event.confidence < 0.7 && (
        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-md">
          <div className="flex items-start gap-2">
            <svg className="w-4 h-4 text-amber-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.99-.833-2.76 0L3.054 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div className="text-sm text-amber-800">
              일부 정보가 모호할 수 있습니다. 저장하기 전에 내용을 확인해주세요.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatMeetingLink(url: string): string {
  try {
    const urlObj = new URL(url);
    if (urlObj.hostname.includes('meet.google.com')) {
      return 'Google Meet 링크';
    } else if (urlObj.hostname.includes('zoom.us')) {
      return 'Zoom 링크';
    } else if (urlObj.hostname.includes('teams.microsoft.com')) {
      return 'Teams 링크';
    } else {
      return '온라인 회의 링크';
    }
  } catch {
    return '회의 링크';
  }
}

function copyToClipboard(text: string): void {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      // 성공적으로 복사됨을 사용자에게 알릴 수 있음
      console.log('링크가 클립보드에 복사되었습니다.');
    }).catch(() => {
      fallbackCopyTextToClipboard(text);
    });
  } else {
    fallbackCopyTextToClipboard(text);
  }
}

function fallbackCopyTextToClipboard(text: string): void {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.top = '0';
  textArea.style.left = '0';
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';

  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  try {
    document.execCommand('copy');
    console.log('링크가 클립보드에 복사되었습니다.');
  } catch (err) {
    console.error('클립보드 복사에 실패했습니다.');
  }

  document.body.removeChild(textArea);
} 