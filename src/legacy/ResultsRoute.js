"use client";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import TestAnalysis from '@/legacy/TestAnalysis';

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = params.attemptId;
  
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // The attempt id is all the screens need; access is checked on the server.
    const fetchSessionId = async () => {
      setSessionId(attemptId);
      setLoading(false);
    };

    if (attemptId) {
      fetchSessionId();
    } else {
      setError('Invalid attempt ID');
      setLoading(false);
    }
  }, [attemptId]);

  const navigateToSolution = () => {
    router.push(`/results/${attemptId}/solution`);
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#1D4ED8] mx-auto mb-4"></div>
          <p className="text-slate-900 text-lg">Loading Results...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error || !sessionId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-slate-900 text-2xl font-bold mb-3">Unable to Load Results</h2>
          <p className="text-slate-500 mb-6">{error || 'Failed to load test data'}</p>
          <div className="space-y-3">
            <button
              onClick={() => window.location.reload()}
              className="w-full px-6 py-3 bg-[#1D4ED8] text-white rounded-lg font-semibold hover:bg-[#1E40AF] transition-colors"
            >
              🔄 Retry
            </button>
            <button
              onClick={() => window.location.href = '/dashboard/ai-prep'}
              className="w-full px-6 py-3 bg-gray-700 text-white rounded-lg font-semibold hover:bg-[#1E40AF] transition-colors"
            >
              🏠 Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FFFFFF' }}>
      <TestAnalysis 
        sessionIdProp={sessionId} 
        attemptId={attemptId}
        onNavigateToSolution={navigateToSolution}
      />
    </div>
  );
}