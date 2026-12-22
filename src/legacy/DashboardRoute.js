'use client'

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/legacy/useRequireAuth';
import { supabase } from '@/legacy/supabase';
import Dashboard from '@/legacy/Dashboard';

// Builds the `stats` object the original dashboard expects from the server's my_dashboard().
function toStats(d) {
  if (!d) return null;
  const weakBySubject = {};
  (d.weak_chapters || []).forEach(w => {
    (weakBySubject[w.subject] ||= []).push({ topic: w.chapter, accuracy: w.accuracy ?? 0 });
  });
  return {
    streak: d.streak || 0,
    rating: d.xp || 0,
    league: d.league || 'Bronze',
    globalRank: null,
    leagueProgress: d.league_progress || 0,
    preparednessScore: d.accuracy ?? 0,
    activityHeatmap: d.heatmap || {},
    subjectAnalytics: (d.subjects || []).map(s => ({
      subject: s.subject,
      proficiency: s.accuracy ?? 0,
      topics: weakBySubject[s.subject] || []
    })),
    topPerformers: [],
    recommendedStudy: (d.weak_chapters || []).slice(0, 2).map(w => ({
      type: w.subject,
      title: w.chapter,
      link: '/dashboard/ai-prep/practice'
    }))
  };
}

export default function DashboardRoute() {
  const router = useRouter();
  const { userId, checking } = useRequireAuth();
  const [stats, setStats] = useState({
    streak: 0, rating: 0, league: 'Bronze', globalRank: null, leagueProgress: 0, preparednessScore: 0,
    activityHeatmap: {}, subjectAnalytics: [], topPerformers: [], recommendedStudy: []
  });

  useEffect(() => {
    if (!userId) return;
    supabase.rpc('my_dashboard').then(({ data }) => {
      const s = toStats(data);
      if (s) setStats(s);
    });
  }, [userId]);

  const handleNavigate = useCallback((viewState) => {
    switch (viewState) {
      case 'ANALYTICS':
        router.push('/history');
        break;
      case 'PRACTICE_CONFIG':
        router.push('/dashboard/ai-prep/practice');
        break;
      default:
        break;
    }
  }, [router]);

  if (checking) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0E172A]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-400 font-medium">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return <Dashboard stats={stats} onNavigate={handleNavigate} currentUserId={userId} />;
}
