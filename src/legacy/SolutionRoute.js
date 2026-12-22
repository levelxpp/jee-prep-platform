"use client";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import TestSolution from '@/legacy/TestSolution';

export default function SolutionPage() {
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

  const navigateToAnalysis = () => {
    router.push(`/results/${attemptId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#1D4ED8] mx-auto mb-4"></div>
          <p className="text-slate-900 text-lg">Loading Solutions...</p>
        </div>
      </div>
    );
  }

  if (error || !sessionId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-slate-900 text-2xl font-bold mb-3">Unable to Load Solutions</h2>
          <p className="text-slate-500 mb-6">{error || 'Failed to load test data'}</p>
          <button
            onClick={() => router.push(`/results/${attemptId}`)}
            className="w-full px-6 py-3 bg-[#1D4ED8] text-white rounded-lg font-semibold hover:bg-[#1E40AF] transition-colors"
          >
            ← Back to Analysis
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FFFFFF' }}>
      <TestSolution 
        attemptId={attemptId}
        sessionId={sessionId}
        onNavigateToAnalysis={navigateToAnalysis}
      />
    </div>
  );
}