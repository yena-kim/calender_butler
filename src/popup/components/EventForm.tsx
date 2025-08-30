import React, { useState } from 'react';
import { ExtractedEvent } from '@/shared/types';
import { DateTime } from 'luxon';

// Temporary UI components (simplified versions)
const Button = ({ children, onClick, variant = 'default', className = '' }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'outline';
  className?: string;
}) => {
  const baseClasses = 'px-4 py-2 font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500';
  const variantClasses = variant === 'outline' 
    ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50' 
    : 'bg-blue-600 text-white hover:bg-blue-700';

  return (
    <button 
      className={`${baseClasses} ${variantClasses} ${className}`}
      onClick={onClick}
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

const Input = ({ id, type = 'text', value, onChange, placeholder, className = '' }: {
  id: string;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
}) => (
  <input
    id={id}
    type={type}
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${className}`}
  />
);

const Textarea = ({ id, value, onChange, placeholder, rows = 3 }: {
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
}) => (
  <textarea
    id={id}
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    rows={rows}
    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
  />
);

interface EventFormProps {
  event: ExtractedEvent;
  onSave: (event: ExtractedEvent) => void;
  onCancel: () => void;
}

// Debug helper - 팝업에서 직접 테스트 가능
(window as any).debugEventForm = {
  testValidation: (formData: any) => {
    console.log('🧪 Testing form validation with:', formData);
    const errors: Record<string, string> = {};
    
    if (!formData.title?.trim()) errors.title = '제목은 필수입니다';
    if (!formData.date) errors.date = '날짜는 필수입니다';
    if (!formData.startTime) errors.startTime = '시작 시간은 필수입니다';
    
    console.log(Object.keys(errors).length === 0 ? '✅ Validation passed' : '❌ Validation failed:', errors);
    return Object.keys(errors).length === 0;
  }
};

export function EventForm({ event, onSave, onCancel }: EventFormProps) {
  const [formData, setFormData] = useState(() => {
    const start = DateTime.fromISO(event.start).setZone('Asia/Seoul');
    const end = DateTime.fromISO(event.end).setZone('Asia/Seoul');
    
    return {
      title: event.title,
      date: start.toFormat('yyyy-MM-dd'),
      startTime: start.toFormat('HH:mm'),
      endTime: end.toFormat('HH:mm'),
      location: event.location || '',
      meetingLink: event.meetingLink || '',
      attendees: event.attendees?.join(', ') || ''
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = '제목은 필수입니다';
    }

    if (!formData.date) {
      newErrors.date = '날짜는 필수입니다';
    }

    if (!formData.startTime) {
      newErrors.startTime = '시작 시간은 필수입니다';
    }

    if (formData.meetingLink && !isValidURL(formData.meetingLink)) {
      newErrors.meetingLink = '올바른 URL 형식이 아닙니다';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    console.log('💾 EventForm save button clicked');
    console.log('📝 Current form data:', formData);
    
    if (!validateForm()) {
      console.log('❌ Form validation failed');
      return;
    }
    
    console.log('✅ Form validation passed, creating updated event...');

    // 날짜와 시간을 조합하여 ISO 문자열 생성
    const startDateTime = DateTime.fromFormat(
      `${formData.date} ${formData.startTime}`, 
      'yyyy-MM-dd HH:mm',
      { zone: 'Asia/Seoul' }
    );

    const endDateTime = formData.endTime 
      ? DateTime.fromFormat(
          `${formData.date} ${formData.endTime}`, 
          'yyyy-MM-dd HH:mm',
          { zone: 'Asia/Seoul' }
        )
      : startDateTime.plus({ hours: 1 });

    const updatedEvent: ExtractedEvent = {
      ...event,
      title: formData.title.trim(),
      start: startDateTime.toISO()!,
      end: endDateTime.toISO()!,
      location: formData.location.trim() || null,
      meetingLink: formData.meetingLink.trim() || null,
      attendees: formData.attendees 
        ? formData.attendees.split(',').map(email => email.trim()).filter(Boolean)
        : []
    };

    console.log('📤 Calling onSave with updated event:', updatedEvent);
    onSave(updatedEvent);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="title">일정 제목</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          placeholder="미팅 제목을 입력하세요"
          className={errors.title ? 'border-red-500' : ''}
        />
        {errors.title && <p className="text-sm text-red-600 mt-1">{errors.title}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="date">날짜</Label>
          <Input
            id="date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
            className={errors.date ? 'border-red-500' : ''}
          />
          {errors.date && <p className="text-sm text-red-600 mt-1">{errors.date}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="startTime">시작</Label>
            <Input
              id="startTime"
              type="time"
              value={formData.startTime}
              onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
              className={errors.startTime ? 'border-red-500' : ''}
            />
            {errors.startTime && <p className="text-sm text-red-600 mt-1">{errors.startTime}</p>}
          </div>
          
          <div>
            <Label htmlFor="endTime">종료</Label>
            <Input
              id="endTime"
              type="time"
              value={formData.endTime}
              onChange={(e) => setFormData(prev => ({ ...prev, endTime: e.target.value }))}
            />
          </div>
        </div>
      </div>

      <div>
        <Label htmlFor="location">장소</Label>
        <Input
          id="location"
          value={formData.location}
          onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
          placeholder="예: 강남역 위워크 2층"
        />
      </div>

      <div>
        <Label htmlFor="meetingLink">온라인 회의 링크</Label>
        <Input
          id="meetingLink"
          type="url"
          value={formData.meetingLink}
          onChange={(e) => setFormData(prev => ({ ...prev, meetingLink: e.target.value }))}
          placeholder="https://meet.google.com/..."
          className={errors.meetingLink ? 'border-red-500' : ''}
        />
        {errors.meetingLink && <p className="text-sm text-red-600 mt-1">{errors.meetingLink}</p>}
      </div>

      <div>
        <Label htmlFor="attendees">참석자</Label>
        <Input
          id="attendees"
          value={formData.attendees}
          onChange={(e) => setFormData(prev => ({ ...prev, attendees: e.target.value }))}
          placeholder="이메일을 쉼표로 구분: user1@example.com, user2@example.com"
        />
      </div>

      <div className="flex gap-3 pt-4">
        <Button onClick={handleSave} className="flex-1">
          저장 후 기록
        </Button>
        <Button variant="outline" onClick={onCancel}>
          취소
        </Button>
      </div>
    </div>
  );
}

function isValidURL(string: string): boolean {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
} 