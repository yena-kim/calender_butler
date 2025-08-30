import React from 'react';

const OptionsApp: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Cal Butler 설정</h1>
          <p className="text-gray-600 mt-2">확장 프로그램 동작을 사용자 정의하세요</p>
        </header>
        
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h2 className="text-xl font-semibold mb-4">일반 설정</h2>
          <p className="text-gray-600">설정 옵션이 여기에 표시됩니다.</p>
          
          {/* TODO: 실제 설정 컴포넌트 구현 */}
        </div>
      </div>
    </div>
  );
};

export default OptionsApp; 