'use client';

import { useRequireAuth } from '@/legacy/useRequireAuth';
import PracticeConfig from '@/legacy/PracticeConfig';

export default function PracticePage() {
  const { userId, checking } = useRequireAuth();

  if (checking) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0E172A]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-400 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  return <PracticeConfig currentUserId={userId} stats={{}} />;
}
