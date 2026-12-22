'use client';
import { MathText } from '@/components/MathText';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { 
  ArrowLeft, CheckCircle, XCircle, MinusCircle, Target, Award, TrendingUp, 
  BookOpen, Layers, List, Zap, Trophy, Crown, Medal, Users, Star, Flame, 
  Activity, BarChart3, Timer, Clock, Eye, AlertCircle, Brain, Lightbulb,
  TrendingDown, BarChart2, PieChart as PieChartIcon, LineChart as LineChartIcon,
  ChevronUp, ChevronDown, Filter, Search, Download, Share2, Sparkles, Home, Info, ArrowRight
} from 'lucide-react';
import { supabase } from '@/legacy/supabase';
import { loadAttempt, loadStandings } from '@/legacy/attemptData';
import TestSolution from '@/legacy/TestSolution';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  AreaChart, Area, ScatterChart, Scatter, ZAxis
} from 'recharts';
import 'katex/dist/katex.min.css';

// MathRenderer component for LaTeX support
const MathRenderer = ({ children }) => {
  const contentRef = useRef(null);
  
  useEffect(() => {
    if (contentRef.current && typeof window !== 'undefined') {
      if (!window.katex) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js';
        script.onload = () => renderMath();
        document.head.appendChild(script);
      } else {
        renderMath();
      }
    }
  }, [children]);

  const renderMath = () => {
    if (!contentRef.current || !window.katex) return;
    
    const blockMathElements = contentRef.current.querySelectorAll('.block-math-placeholder');
    const inlineMathElements = contentRef.current.querySelectorAll('.inline-math-placeholder');
    
    blockMathElements.forEach(element => {
      const formula = element.getAttribute('data-formula');
      if (formula) {
        try {
          window.katex.render(decodeURIComponent(formula), element, { 
            displayMode: true, 
            throwOnError: false 
          });
        } catch (e) {
          console.error('KaTeX render error:', e);
        }
      }
    });
    
    inlineMathElements.forEach(element => {
      const formula = element.getAttribute('data-formula');
      if (formula) {
        try {
          window.katex.render(decodeURIComponent(formula), element, { 
            displayMode: false, 
            throwOnError: false 
          });
        } catch (e) {
          console.error('KaTeX render error:', e);
        }
      }
    });
  };
  
  return <div ref={contentRef} className="math-content">{children}</div>;
};

// Process LaTeX in HTML content
const processLatexInHTML = (html) => {
  if (!html) return html;
  
  let processed = html.replace(/\$\$([^\$]+)\$\$/g, (match, formula) => {
    return `<span class="block-math-placeholder" data-formula="${encodeURIComponent(formula)}"></span>`;
  });
  
  processed = processed.replace(/\$([^\$]+)\$/g, (match, formula) => {
    return `<span class="inline-math-placeholder" data-formula="${encodeURIComponent(formula)}"></span>`;
  });
  
  processed = processed.replace(/\\\[([^\]]+)\\\]/g, (match, formula) => {
    return `<span class="block-math-placeholder" data-formula="${encodeURIComponent(formula)}"></span>`;
  });
  
  processed = processed.replace(/\\\(([^\)]+)\\\)/g, (match, formula) => {
    return `<span class="inline-math-placeholder" data-formula="${encodeURIComponent(formula)}"></span>`;
  });
  
  return processed;
};

export default function TestAnalysis({ onNavigateToSolution }) {
  const router = useRouter();
  const pathname = usePathname();
  const THEME_PRIMARY = "#1D4ED8";
  const THEME_BG = "#F8FAFC";

  const [loading, setLoading] = useState(true);
  const [reattemptHref, setReattemptHref] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [activeTab, setActiveTab] = useState('performance'); // performance, leaderboard, solutions
  
  // Performance Stats State
  const [stats, setStats] = useState({
    totalQuestions: 0,
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    attempted: 0,
    accuracy: 0,
    totalMarks: 0,
    obtainedMarks: 0,
    totalTimeSpent: 0,
    avgTimePerQuestion: 0
  });

  const [difficultyData, setDifficultyData] = useState({
    easy: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 },
    medium: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 },
    hard: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 }
  });

  const [subjectData, setSubjectData] = useState({});
  const [sectionData, setSectionData] = useState({});
  const [questionDetails, setQuestionDetails] = useState([]);
  const [subjectScores, setSubjectScores] = useState({});
  const [timeAnalysis, setTimeAnalysis] = useState([]);
  const [attemptPattern, setAttemptPattern] = useState([]);
  const [confidenceData, setConfidenceData] = useState([]);
  const [speedAccuracyData, setSpeedAccuracyData] = useState([]);
  
  // Advanced Insights
  const [strengthWeaknessData, setStrengthWeaknessData] = useState([]);
  const [reviewPatternData, setReviewPatternData] = useState({});
  
  // Leaderboard State
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [filteredLeaderboard, setFilteredLeaderboard] = useState([]);
  const [contestName, setContestName] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const [isContest, setIsContest] = useState(false);
  const [currentUserRank, setCurrentUserRank] = useState(null);
  const [contestStats, setContestStats] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('rank');
  const [sortOrder, setSortOrder] = useState('asc');

  // Solutions State
  const [solutionSections, setSolutionSections] = useState([]);
  const [solutionQuestions, setSolutionQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [activeSolutionSection, setActiveSolutionSection] = useState('all');
  const [showAllQuestions, setShowAllQuestions] = useState(true);

  useEffect(() => {
    const pathSegments = pathname.split('/');
    const aid = pathSegments[pathSegments.length - 1];
    
    if (aid && aid !== 'results') {
      setAttemptId(aid);
      fetchAllData(aid);
    } else {
      setLoading(false);
    }
  }, [pathname]);

  useEffect(() => {
    filterAndSortLeaderboard();
  }, [searchQuery, sortBy, sortOrder, leaderboardData]);

 

  const fetchAllData = async (aid) => {
    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id);

      const data = await loadAttempt(aid);
      const { attempt, sections: finalSections, sectionsMap, questions, options, solutions, responses, correctAnswersMap } = data;
      setReattemptHref(attempt.contest_id
        ? `/exam/${attempt.contest_id}?type=contest`
        : attempt.practice_test_id ? `/exam/${attempt.practice_test_id}?type=practice` : null);

      if (attempt.contest_id) {
        setIsContest(true);
        setContestName(attempt.title || 'Live Contest');
        await fetchLeaderboardData(attempt.contest_id, user);
      } else {
        setContestName(attempt.title || 'Test Analysis');
      }

      const latestResponses = Object.fromEntries(responses.map(r => [r.question_id, r]));

      const enrichedQuestions = questions.map(q => {
        const userResponse = latestResponses[q.id];
        return {
          ...q,
          options: options.filter(opt => opt.question_id === q.id),
          solution: solutions.find(sol => sol.question_id === q.id) || null,
          userResponse: userResponse || null,
          isCorrect: userResponse?.is_correct || false,
          isAttempted: userResponse?.is_answered || false,
          isMarked: userResponse?.is_marked_for_review || false,
          timeSpent: userResponse?.time_spent_seconds || 0,
          selectedOptionId: null,
          selectedOptionLabel: userResponse?.selected_option_label,
          numericalAnswer: userResponse?.numerical_answer || '',
          marksObtained: userResponse?.marks_obtained || 0
        };
      });

      setSolutionSections(finalSections);
      setSolutionQuestions(enrichedQuestions);

      await processAnalysisData(responses, questions, correctAnswersMap, sectionsMap);

      setLoading(false);
    } catch (err) {
      console.error('Error:', err);
      alert('Failed to load results: ' + (err.message || err));
      setLoading(false);
    }
  };

  // MODIFIED PART 3 - REPLACE OLD PART 3 (Add incorrectMarkedCount calculation)

  const processAnalysisData = async (responses, questions, correctAnswersMap, sectionMap) => {
    let totalCorrect = 0, totalIncorrect = 0, totalUnattempted = 0;
    let totalMarks = 0, obtainedMarks = 0, totalTimeSpent = 0;

    const diffAnalysis = {
      easy: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 },
      medium: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 },
      hard: { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0, avgTime: 0 }
    };

    const subjAnalysis = {};
    const sectAnalysis = {};
    const questionDetailsList = [];
    const subjectScoresCalc = {};
    const timeAnalysisList = [];
    const topicPerformance = {};
    
    const reviewPatternCalc = {
      answeredAndMarked: 0,
      answeredNotMarked: 0,
      markedNotAnswered: 0,
      notAnsweredNotMarked: 0,
      incorrectMarkedCount: 0  // NEW: Track incorrect + marked separately
    };

    responses.forEach((response, index) => {
      const question = questions.find(q => q.id === response.question_id);
      if (!question) return;

      const posMarks = question.positive_marks || 0;
      const negMarks = question.negative_marks || 0;
      const difficulty = (question.difficulty || 'medium').toLowerCase();
      const subject = question.subject || 'Unknown';
      const sectionName = sectionMap[question.contest_section_id]?.section_name || 'General';
      const timeSpent = response.time_spent_seconds || 0;
      const topic = question.topic || '-';
      const chapter = question.chapter || 'General';

      totalMarks += posMarks;
      totalTimeSpent += timeSpent;

      if (diffAnalysis[difficulty]) {
        diffAnalysis[difficulty].total++;
        diffAnalysis[difficulty].totalTime += timeSpent;
      }

      if (!subjAnalysis[subject]) {
        subjAnalysis[subject] = { correct: 0, incorrect: 0, unattempted: 0, total: 0, totalTime: 0 };
        subjectScoresCalc[subject] = { obtained: 0, total: 0 };
      }
      subjAnalysis[subject].total++;
      subjAnalysis[subject].totalTime += timeSpent;
      subjectScoresCalc[subject].total += posMarks;

      if (!sectAnalysis[sectionName]) {
        sectAnalysis[sectionName] = { correct: 0, incorrect: 0, unattempted: 0, total: 0 };
      }
      sectAnalysis[sectionName].total++;

      if (!topicPerformance[topic]) {
        topicPerformance[topic] = { correct: 0, total: 0, subject, chapter };
      }
      topicPerformance[topic].total++;

      let isCorrect = false;
      let isAnswered = false;

      if (response.is_answered) {
        isAnswered = true;

        // processAnalysisData function mein - Line ~350 ke aas paas

        // Scored on the server (includes JEE Advanced partial marking).
        isCorrect = response.is_correct === true;

        if (isCorrect) {
          totalCorrect++;
          obtainedMarks += response.marks_obtained;
          if (diffAnalysis[difficulty]) diffAnalysis[difficulty].correct++;
          subjAnalysis[subject].correct++;
          subjectScoresCalc[subject].obtained += response.marks_obtained;
          sectAnalysis[sectionName].correct++;
          topicPerformance[topic].correct++;
        } else {
          totalIncorrect++;
          obtainedMarks += response.marks_obtained;
          if (diffAnalysis[difficulty]) diffAnalysis[difficulty].incorrect++;
          subjAnalysis[subject].incorrect++;
          subjectScoresCalc[subject].obtained += response.marks_obtained;
          sectAnalysis[sectionName].incorrect++;
        }
      } else {
        totalUnattempted++;
        if (diffAnalysis[difficulty]) diffAnalysis[difficulty].unattempted++;
        subjAnalysis[subject].unattempted++;
        sectAnalysis[sectionName].unattempted++;
      }

      // Review pattern - FIXED
      if (response.is_answered && response.is_marked_for_review) {
        reviewPatternCalc.answeredAndMarked++;
        if (!isCorrect) {
          reviewPatternCalc.incorrectMarkedCount++;  // Count incorrect + marked
        }
      } else if (response.is_answered && !response.is_marked_for_review) {
        reviewPatternCalc.answeredNotMarked++;
      } else if (!response.is_answered && response.is_marked_for_review) {
        reviewPatternCalc.markedNotAnswered++;
      } else {
        reviewPatternCalc.notAnsweredNotMarked++;
      }

      let answerStatus = 'Unattempted';
      let answerColor = 'text-slate-500';

      if (response.is_answered && response.is_marked_for_review) {
        answerStatus = isCorrect ? '✅ Correct & Marked' : '❌ Incorrect & Marked';
        answerColor = isCorrect ? 'text-green-400' : 'text-red-400';
      } else if (!response.is_answered && response.is_marked_for_review) {
        answerStatus = '🟣 Marked';
        answerColor = 'text-purple-400';
      } else if (response.is_answered) {
        answerStatus = isCorrect ? '✅ Correct' : '❌ Incorrect';
        answerColor = isCorrect ? 'text-green-400' : 'text-red-400';
      }

      timeAnalysisList.push({
        qno: index + 1,
        time: timeSpent,
        difficulty,
        isCorrect
      });

      questionDetailsList.push({
        qno: index + 1,
        chapter: question.chapter || '-',
        topic: question.topic || '-',
        difficulty: question.difficulty || 'Medium',
        timeSpent,
        attempted: response.is_attempted ? 'Yes' : 'No',
        answer: answerStatus,
        answerColor: answerColor,
        subject: subject,
        visitNumber: response.visit_number || 1,
        totalVisits: response.total_visits || 1,
        marksObtained: response.marks_obtained
      });
    });

    // Calculate averages
    Object.keys(diffAnalysis).forEach(diff => {
      if (diffAnalysis[diff].total > 0) {
        diffAnalysis[diff].avgTime = (diffAnalysis[diff].totalTime / diffAnalysis[diff].total).toFixed(1);
      }
    });

    // Strength/Weakness
    const strengthWeaknessList = [];
    Object.entries(topicPerformance).forEach(([topic, data]) => {
      if (data.total > 0) {
        const accuracy = (data.correct / data.total) * 100;
        strengthWeaknessList.push({
          topic,
          accuracy: accuracy.toFixed(1),
          correct: data.correct,
          total: data.total,
          subject: data.subject,
          chapter: data.chapter,
          type: accuracy >= 70 ? 'strength' : accuracy >= 40 ? 'moderate' : 'weakness'
        });
      }
    });
    strengthWeaknessList.sort((a, b) => parseFloat(b.accuracy) - parseFloat(a.accuracy));

    const totalAttempted = totalCorrect + totalIncorrect;
    const accuracy = totalAttempted > 0 ? parseFloat((totalCorrect / totalAttempted * 100).toFixed(2)) : 0;
    const avgTimePerQuestion = responses.length > 0 ? (totalTimeSpent / responses.length).toFixed(1) : 0;

    setStats({
      totalQuestions: responses.length,
      correct: totalCorrect,
      incorrect: totalIncorrect,
      unattempted: totalUnattempted,
      attempted: totalAttempted,
      accuracy,
      totalMarks,
      obtainedMarks,
      totalTimeSpent,
      avgTimePerQuestion
    });

    setDifficultyData(diffAnalysis);
    setSubjectData(subjAnalysis);
    setSectionData(sectAnalysis);
    setQuestionDetails(questionDetailsList);
    setSubjectScores(subjectScoresCalc);
    setTimeAnalysis(timeAnalysisList);
    setStrengthWeaknessData(strengthWeaknessList);
    setReviewPatternData(reviewPatternCalc);
  };

  const fetchLeaderboardData = async (testId, user) => {
    try {
      const rows = await loadStandings(testId);
      if (!rows.length) return;

      const minutes = (secs) => Math.round(((secs || 0) / 60) * 10) / 10;
      const accuracyOf = (r) => {
        const attempted = (r.correct || 0) + (r.partial || 0) + (r.incorrect || 0);
        return attempted ? parseFloat((((r.correct || 0) / attempted) * 100).toFixed(2)) : 0;
      };

      const totalParticipants = rows.length;
      const sum = (f) => rows.reduce((acc, r) => acc + f(r), 0);
      setContestStats({
        totalParticipants,
        avgScore: (sum(r => Number(r.score)) / totalParticipants).toFixed(2),
        avgAccuracy: (sum(accuracyOf) / totalParticipants).toFixed(2),
        avgTime: (sum(r => minutes(r.time_spent_seconds)) / totalParticipants).toFixed(1),
        topScore: Number(rows[0].score)
      });

      const rankedData = rows.map((r) => {
        const rank = Number(r.rank);
        const percentile = totalParticipants > 1
          ? (((totalParticipants - rank) / (totalParticipants - 1)) * 100).toFixed(1)
          : '100';
        if (r.is_me) setCurrentUserRank(rank);
        return {
          rank,
          username: r.full_name || r.username || 'Anonymous',
          userId: r.is_me ? user?.id : r.username,
          obtainedMarks: Number(r.score),
          accuracy: accuracyOf(r),
          timeSpent: minutes(r.time_spent_seconds),
          correctAnswers: r.correct,
          incorrectAnswers: (r.incorrect || 0) + (r.partial || 0),
          totalQuestions: (r.correct || 0) + (r.partial || 0) + (r.incorrect || 0) + (r.unattempted || 0),
          percentile: parseFloat(percentile),
          isCurrentUser: Boolean(r.is_me)
        };
      });

      setLeaderboardData(rankedData);
      setFilteredLeaderboard(rankedData);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
    }
  };

  const filterAndSortLeaderboard = () => {
    let filtered = [...leaderboardData];

    if (searchQuery.trim()) {
      filtered = filtered.filter(entry => 
        entry.username.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    filtered.sort((a, b) => {
      let compareA, compareB;
      switch(sortBy) {
        case 'marks': compareA = a.obtainedMarks; compareB = b.obtainedMarks; break;
        case 'accuracy': compareA = a.accuracy; compareB = b.accuracy; break;
        case 'time': compareA = a.timeSpent; compareB = b.timeSpent; break;
        default: compareA = a.rank; compareB = b.rank;
      }
      return sortOrder === 'asc' ? compareA - compareB : compareB - compareA;
    });

    setFilteredLeaderboard(filtered);
  };

  // Solutions handlers
  const getCurrentSectionQuestions = useMemo(() => {
    if (showAllQuestions || solutionSections.length === 0) {
      return solutionQuestions;
    }

    if (activeSolutionSection === 'all') {
      return solutionQuestions;
    }

    return solutionQuestions.filter(q => {
      if (typeof activeSolutionSection === 'string' && activeSolutionSection.includes('-')) {
        return q.contest_section_id === activeSolutionSection;
      } else {
        return q.subject === activeSolutionSection;
      }
    });
  }, [solutionSections, activeSolutionSection, solutionQuestions, showAllQuestions]);

  const getQuestionStatus = (question) => {
    const isAnswered = question.isAttempted;
    const isMarked = question.isMarked;
    const isCorrect = question.isCorrect;

    if (isAnswered && isMarked && isCorrect) return 'correct-marked';
    if (isAnswered && isMarked && !isCorrect) return 'incorrect-marked';
    if (isAnswered && isCorrect) return 'correct';
    if (isAnswered && !isCorrect) return 'incorrect';
    if (isMarked) return 'marked';
    return 'not-attempted';
  };

  const handleQuestionClick = (globalIndex) => {
    setCurrentQuestionIndex(globalIndex);
    
    const clickedQuestion = solutionQuestions[globalIndex];
    if (clickedQuestion && !showAllQuestions) {
      const sectionId = clickedQuestion.contest_section_id || clickedQuestion.subject;
      
      if (sectionId) {
        const questionSection = solutionSections.find(s => s.id === sectionId);
        if (questionSection && activeSolutionSection !== sectionId) {
          setActiveSolutionSection(sectionId);
        }
      }
    }
  };

  const handleSectionChange = (sectionId) => {
    setActiveSolutionSection(sectionId);
    setShowAllQuestions(false);
    
    const firstQuestion = solutionQuestions.find(q => {
      if (typeof sectionId === 'string' && sectionId.includes('-')) {
        return q.contest_section_id === sectionId;
      } else {
        return q.subject === sectionId;
      }
    });
    
    if (firstQuestion) {
      const index = solutionQuestions.findIndex(q => q.id === firstQuestion.id);
      if (index !== -1) {
        setCurrentQuestionIndex(index);
      }
    }
  };

  const handleShowAllQuestions = () => {
    setShowAllQuestions(true);
    setActiveSolutionSection('all');
    setCurrentQuestionIndex(0);
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      const newIndex = currentQuestionIndex - 1;
      setCurrentQuestionIndex(newIndex);
      
      const newQuestion = solutionQuestions[newIndex];
      if (newQuestion && newQuestion.contest_section_id && !showAllQuestions) {
        setActiveSolutionSection(newQuestion.contest_section_id);
      }
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < solutionQuestions.length - 1) {
      const newIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(newIndex);
      
      const newQuestion = solutionQuestions[newIndex];
      if (newQuestion && newQuestion.contest_section_id && !showAllQuestions) {
        setActiveSolutionSection(newQuestion.contest_section_id);
      }
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return '-';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const formatTotalTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  };

  const handleGoBack = () => router.push('/dashboard/ai-prep');

  const toggleSort = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder(column === 'time' || column === 'rank' ? 'asc' : 'desc');
    }
  };

  const getRankIcon = (rank) => {
    if (rank === 1) return <Crown className="text-blue-400" size={24} />;
    if (rank === 2) return <Award className="text-slate-700" size={24} />;
    if (rank === 3) return <Medal className="text-blue-600" size={24} />;
    return <span className="text-slate-500 font-bold">#{rank}</span>;
  };

  const getRankBadgeColor = (rank) => {
    if (rank === 1) return 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 border-blue-500/40 text-blue-400 shadow-lg shadow-blue-500/20';
    if (rank === 2) return 'bg-gradient-to-r from-gray-400/20 to-gray-500/20 border-gray-400/40 text-slate-700 shadow-lg shadow-gray-400/20';
    if (rank === 3) return 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 border-blue-600/40 text-blue-500 shadow-lg shadow-blue-500/20';
    return 'bg-slate-200 border-slate-200 text-slate-500';
  };

  const getPerformanceBadge = (accuracy) => {
    if (accuracy >= 90) return { text: 'EXCELLENT', color: 'text-green-400', bg: 'bg-green-500/10' };
    if (accuracy >= 75) return { text: 'GREAT', color: 'text-blue-400', bg: 'bg-blue-500/10' };
    if (accuracy >= 60) return { text: 'GOOD', color: 'text-blue-400', bg: 'bg-blue-500/10' };
    return { text: 'NEEDS WORK', color: 'text-red-400', bg: 'bg-red-500/10' };
  };

  const getDifficultyColor = (diff) => {
    const d = (diff || '').toLowerCase();
    if (d === 'easy') return 'text-green-400';
    if (d === 'medium') return 'text-blue-400';
    if (d === 'hard') return 'text-red-400';
    return 'text-slate-500';
  };

  const COLORS = {
    correct: '#22C55E',
    incorrect: '#EF4444',
    unattempted: '#64748B'
  };

  // Legend counts
  const correctCount = solutionQuestions.filter(q => q.isAttempted && q.isCorrect && !q.isMarked).length;
  const incorrectCount = solutionQuestions.filter(q => q.isAttempted && !q.isCorrect && !q.isMarked).length;
  const notAttemptedCount = solutionQuestions.filter(q => !q.isAttempted && !q.isMarked).length;
  const markedOnlyCount = solutionQuestions.filter(q => q.isMarked && !q.isAttempted).length;
  const correctMarkedCount = solutionQuestions.filter(q => q.isAttempted && q.isCorrect && q.isMarked).length;
  const incorrectMarkedCount = solutionQuestions.filter(q => q.isAttempted && !q.isCorrect && q.isMarked).length;

  const currentQuestion = solutionQuestions[currentQuestionIndex];

  

  const renderPieChart = (data) => {
    const chartData = [
      { name: 'Correct', value: data.correct, color: COLORS.correct },
      { name: 'Incorrect', value: data.incorrect, color: COLORS.incorrect },
      { name: 'Unattempted', value: data.unattempted, color: COLORS.unattempted }
    ].filter(item => item.value > 0);

    if (chartData.length === 0) return <div className="h-[200px] flex items-center justify-center"><p className="text-slate-500 text-sm">No data</p></div>;

    return (
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
            {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
          </Pie>
          <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', color: '#0F172A' }} />
          <Legend verticalAlign="bottom" height={36} iconType="circle" />
        </PieChart>
      </ResponsiveContainer>
    );
  };

  const renderBarChart = (dataObj) => {
    const chartData = Object.entries(dataObj).map(([name, data]) => ({
      name: name.length > 15 ? name.substring(0, 15) + '...' : name,
      Correct: data.correct,
      Incorrect: data.incorrect,
      Unattempted: data.unattempted
    }));

    if (chartData.length === 0) return <div className="h-[300px] flex items-center justify-center"><p className="text-slate-500 text-sm">No data</p></div>;

    return (
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', color: '#0F172A' }} />
          <Legend />
          <Bar dataKey="Correct" fill={COLORS.correct} />
          <Bar dataKey="Incorrect" fill={COLORS.incorrect} />
          <Bar dataKey="Unattempted" fill={COLORS.unattempted} />
        </BarChart>
      </ResponsiveContainer>
    );
  };

  const renderTimeAnalysisChart = () => {
    if (timeAnalysis.length === 0) return null;
    const chartData = timeAnalysis.slice(0, 20).map(item => ({ qno: `Q${item.qno}`, time: item.time }));

    return (
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="colorTime" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={THEME_PRIMARY} stopOpacity={0.8}/>
              <stop offset="95%" stopColor={THEME_PRIMARY} stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="qno" tick={{ fill: '#94a3b8', fontSize: 10 }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} label={{ value: 'Time (s)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }} />
          <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', color: '#0F172A' }} />
          <Area type="monotone" dataKey="time" stroke={THEME_PRIMARY} fillOpacity={1} fill="url(#colorTime)" />
        </AreaChart>
      </ResponsiveContainer>
    );
  };

  const renderRadarChart = () => {
    const radarData = Object.entries(subjectData).slice(0, 6).map(([subject, data]) => ({
      subject: subject.length > 10 ? subject.substring(0, 10) : subject,
      score: (data.total > 0 ? (data.correct / data.total) * 100 : 0).toFixed(1)
    }));

    if (radarData.length === 0) return null;

    return (
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart data={radarData}>
          <PolarGrid stroke="#E2E8F0" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: '#94a3b8' }} />
          <Radar name="Accuracy %" dataKey="score" stroke={THEME_PRIMARY} fill={THEME_PRIMARY} fillOpacity={0.6} />
          <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', color: '#0F172A' }} />
          <Legend />
        </RadarChart>
      </ResponsiveContainer>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: THEME_BG }}>
        <div className="text-center">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-blue-500/30 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <Trophy className="absolute inset-0 m-auto text-blue-500" size={32} />
          </div>
          <p className="text-slate-500 text-sm font-bold uppercase tracking-widest animate-pulse">Loading Ultimate Analysis...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col text-slate-800 overflow-hidden" style={{ backgroundColor: activeTab === 'solutions' ? '#FFFFFF' : THEME_BG }}>
      
      {/* Top Navbar - Hide when in Solutions tab */}
      {activeTab !== 'solutions' && (
        <nav className="h-20 border-b border-slate-200 glass-panel px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-6">
            <button onClick={handleGoBack} className="flex items-center gap-2 px-5 py-3 rounded-xl glass-panel border border-slate-200 hover:border-blue-500/50 transition-all group">
              <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
              <span className="text-xs font-bold uppercase tracking-widest">Back</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center rotate-3 shadow-xl border border-blue-500/20" style={{ backgroundColor: THEME_PRIMARY }}>
                <Zap size={24} className="text-slate-900 fill-white -rotate-3" />
              </div>
              <div>
                <h1 className="text-lg font-black tracking-tight text-slate-900 uppercase">ULTIMATE ANALYSIS</h1>
                <p className="text-xs text-slate-500 font-medium">{isContest ? contestName : 'Test Analysis'}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {reattemptHref && (
              <button
                onClick={() => {
                  if (window.confirm('Start this test again? Your current result stays saved.')) router.push(reattemptHref);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold transition-colors"
              >
                <ArrowRight size={16} /> Reattempt
              </button>
            )}
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg glass-panel border border-slate-200">
              <Clock size={16} className="text-blue-500" />
              <span className="text-sm font-bold text-slate-900">{formatTotalTime(stats.totalTimeSpent)}</span>
              <span className="text-xs text-slate-500">Total Time</span>
            </div>
            {isContest && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg glass-panel border border-slate-200">
                <Users size={16} className="text-blue-500" />
                <span className="text-sm font-bold text-slate-900">{contestStats.totalParticipants}</span>
                <span className="text-xs text-slate-500">Players</span>
              </div>
            )}
          </div>
        </nav>
      )}

      {/* Tab Navigation - Hide when in Solutions tab */}
      {activeTab !== 'solutions' && (
        <div className="border-b border-slate-200 glass-panel px-6 py-3 flex gap-2 shrink-0">
          <button onClick={() => setActiveTab('performance')} className={`px-6 py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all ${activeTab === 'performance' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'glass-panel border border-slate-200 hover:border-blue-500/30 text-slate-500'}`}>
            <div className="flex items-center gap-2"><BarChart3 size={18} /><span>Performance</span></div>
          </button>
          
          {isContest && (
            <button onClick={() => setActiveTab('leaderboard')} className={`px-6 py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all ${activeTab === 'leaderboard' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'glass-panel border border-slate-200 hover:border-blue-500/30 text-slate-500'}`}>
              <div className="flex items-center gap-2"><Trophy size={18} /><span>Leaderboard</span></div>
            </button>
          )}

          <button onClick={() => router.push(`/results/${attemptId}/solution`)} className={`px-6 py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all ${activeTab === 'solutions' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'glass-panel border border-slate-200 hover:border-blue-500/30 text-slate-500'}`}>
            <div className="flex items-center gap-2"><Lightbulb size={18} /><span>Solutions</span></div>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6 scrollbar-thin" style={{ backgroundColor: activeTab === 'solutions' ? '#FFFFFF' : 'transparent', padding: activeTab === 'solutions' ? '0' : '24px' }}>
        <div className={activeTab === 'solutions' ? 'h-full' : 'max-w-[1600px] mx-auto space-y-6 pb-20'}>

          {/* PERFORMANCE TAB */}
          {activeTab === 'performance' && (
            <>
              {/* Score Card - MODIFIED */}
              <div className="glass-panel rounded-3xl p-8 border-2 border-blue-500/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-3xl rounded-full -mr-32 -mt-32 group-hover:bg-blue-500/10 transition-all"></div>
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/5 blur-3xl rounded-full -ml-24 -mb-24"></div>
                
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <Sparkles size={24} className="text-blue-500" />
                      <h3 className="text-sm font-black uppercase tracking-widest text-blue-400">YOUR PERFORMANCE</h3>
                    </div>
                    <div className={`px-4 py-2 rounded-full ${getPerformanceBadge(stats.accuracy).bg} border border-slate-200`}>
                      <span className={`text-xs font-bold ${getPerformanceBadge(stats.accuracy).color}`}>
                        {getPerformanceBadge(stats.accuracy).text}
                      </span>
                    </div>
                  </div>

                  {/* First Row - Your Score, Rank, Accuracy, Percentile */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                    <div className="text-center">
                      <div className="text-6xl mb-2">
                        {stats.obtainedMarks >= stats.totalMarks * 0.8 ? '🔥' : 
                         stats.obtainedMarks >= stats.totalMarks * 0.6 ? '👍' : 
                         stats.obtainedMarks >= stats.totalMarks * 0.4 ? '📈' : '💪'}
                      </div>
                      <p className="text-5xl font-black text-slate-900 mb-1">{stats.obtainedMarks}</p>
                      <p className="text-sm text-slate-500">Your Score</p>
                      <p className="text-xs text-slate-500 mt-1">out of {stats.totalMarks}</p>
                    </div>

                    {isContest && currentUserRank ? (
                      <div className="text-center">
                        <div className="text-6xl mb-2">
                          {currentUserRank === 1 ? '🏆' : 
                           currentUserRank === 2 ? '🥈' :
                           currentUserRank === 3 ? '🥉' : '⭐'}
                        </div>
                        <p className="text-5xl font-black text-slate-900 mb-1">#{currentUserRank}</p>
                        <p className="text-sm text-slate-500">Your Rank</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {currentUserRank <= 3 ? 'TOP 3! 🎉' : `Top ${Math.ceil((currentUserRank / contestStats.totalParticipants) * 100)}%`}
                        </p>
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-2xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center mx-auto mb-3">
                          <Trophy size={32} className="text-slate-500" />
                        </div>
                        <p className="text-3xl font-black text-slate-900 mb-1">N/A</p>
                        <p className="text-sm text-slate-500">Rank</p>
                        <p className="text-xs text-slate-500 mt-1">Not a contest</p>
                      </div>
                    )}

                    <div className="text-center">
                      <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-3">
                        <Target size={32} className="text-blue-400" />
                      </div>
                      <p className="text-3xl font-black text-slate-900 mb-1">{stats.accuracy}%</p>
                      <p className="text-sm text-slate-500">Accuracy</p>
                      <p className="text-xs text-slate-500 mt-1">{stats.correct}/{stats.attempted} attempted</p>
                    </div>

                    {isContest && leaderboardData.find(e => e.isCurrentUser) ? (
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto mb-3">
                          <TrendingUp size={32} className="text-purple-400" />
                        </div>
                        <p className="text-3xl font-black text-slate-900 mb-1">{leaderboardData.find(e => e.isCurrentUser).percentile}%</p>
                        <p className="text-sm text-slate-500">Percentile</p>
                        <p className="text-xs text-slate-500 mt-1">Top performer</p>
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-2xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center mx-auto mb-3">
                          <Star size={32} className="text-slate-500" />
                        </div>
                        <p className="text-3xl font-black text-slate-900 mb-1">N/A</p>
                        <p className="text-sm text-slate-500">Percentile</p>
                        <p className="text-xs text-slate-500 mt-1">Not a contest</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats Grid - MODIFIED with Marked for Review */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-panel rounded-3xl p-6 border border-green-500/20 hover:border-green-500/40 transition-all group">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <CheckCircle size={24} className="text-green-500" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Answered & Correct</p>
                      <p className="text-3xl font-black text-green-500">{stats.correct}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Marked: {reviewPatternData.answeredAndMarked || 0}
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-6 border border-red-500/20 hover:border-red-500/40 transition-all group">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <XCircle size={24} className="text-red-500" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Answered & Incorrect</p>
                      <p className="text-3xl font-black text-red-500">{stats.incorrect}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Marked: {reviewPatternData.incorrectMarkedCount || 0}
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-6 border border-slate-200 hover:border-slate-200 transition-all group">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <MinusCircle size={24} className="text-slate-500" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Unattempted</p>
                      <p className="text-3xl font-black text-slate-500">{stats.unattempted}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Marked: {reviewPatternData.markedNotAnswered || 0}
                  </p>
                </div>

                <div className="glass-panel rounded-3xl p-6 border hover:border-blue-500/40 transition-all group" style={{ borderColor: `${THEME_PRIMARY}33` }}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center border group-hover:scale-110 transition-transform" style={{ backgroundColor: `${THEME_PRIMARY}11`, borderColor: `${THEME_PRIMARY}33` }}>
                      <Target size={24} style={{ color: THEME_PRIMARY }} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Accuracy</p>
                      <p className="text-3xl font-black" style={{ color: THEME_PRIMARY }}>{stats.accuracy}%</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    {stats.correct} correct out of {stats.attempted} attempted
                  </p>
                </div>
              </div>

              {/* Difficulty Analysis */}
              <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-6">
                  <TrendingUp size={20} style={{ color: THEME_PRIMARY }} />
                  <h2 className="text-lg font-black uppercase tracking-tighter">DIFFICULTY ANALYSIS</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-green-500/30 transition-all">
                    <h3 className="text-xs font-black text-green-400 mb-3 uppercase tracking-wider flex items-center justify-between">
                      <span>Easy ({difficultyData.easy.total} questions)</span>
                      <span className="text-[10px] text-slate-500">Avg: {difficultyData.easy.avgTime}s</span>
                    </h3>
                    {renderPieChart(difficultyData.easy)}
                    <div className="mt-4 space-y-1">
                      <p className="text-[10px] text-slate-500 font-bold">✅ Correct: {difficultyData.easy.correct}</p>
                      <p className="text-[10px] text-slate-500 font-bold">❌ Incorrect: {difficultyData.easy.incorrect}</p>
                      <p className="text-[10px] text-slate-500 font-bold">⚪ Unattempted: {difficultyData.easy.unattempted}</p>
                    </div>
                  </div>

                  <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-blue-500/30 transition-all">
                    <h3 className="text-xs font-black text-blue-400 mb-3 uppercase tracking-wider flex items-center justify-between">
                      <span>Medium ({difficultyData.medium.total} questions)</span>
                      <span className="text-[10px] text-slate-500">Avg: {difficultyData.medium.avgTime}s</span>
                    </h3>
                    {renderPieChart(difficultyData.medium)}
                    <div className="mt-4 space-y-1">
                      <p className="text-[10px] text-slate-500 font-bold">✅ Correct: {difficultyData.medium.correct}</p>
                      <p className="text-[10px] text-slate-500 font-bold">❌ Incorrect: {difficultyData.medium.incorrect}</p>
                      <p className="text-[10px] text-slate-500 font-bold">⚪ Unattempted: {difficultyData.medium.unattempted}</p>
                    </div>
                  </div>

                  <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-red-500/30 transition-all">
                    <h3 className="text-xs font-black text-red-400 mb-3 uppercase tracking-wider flex items-center justify-between">
                      <span>Hard ({difficultyData.hard.total} questions)</span>
                      <span className="text-[10px] text-slate-500">Avg: {difficultyData.hard.avgTime}s</span>
                    </h3>
                    {renderPieChart(difficultyData.hard)}
                    <div className="mt-4 space-y-1">
                      <p className="text-[10px] text-slate-500 font-bold">✅ Correct: {difficultyData.hard.correct}</p>
                      <p className="text-[10px] text-slate-500 font-bold">❌ Incorrect: {difficultyData.hard.incorrect}</p>
                      <p className="text-[10px] text-slate-500 font-bold">⚪ Unattempted: {difficultyData.hard.unattempted}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-6">
                  <BookOpen size={20} style={{ color: THEME_PRIMARY }} />
                  <h2 className="text-lg font-black uppercase tracking-tighter">SUBJECT-WISE SUMMARY</h2>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Subject</th>
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Score</th>
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Correct</th>
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Incorrect</th>
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Unattempted</th>
                        <th className="text-left p-4 font-black text-slate-500 uppercase text-[10px] tracking-widest">Total Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-200 hover:bg-slate-100 transition-colors">
                        <td className="p-4 font-black text-slate-900">Overall</td>
                        <td className="p-4 font-bold" style={{ color: THEME_PRIMARY }}>{stats.obtainedMarks}/{stats.totalMarks}</td>
                        <td className="p-4 text-slate-700 font-medium">{stats.correct}/{stats.totalQuestions}</td>
                        <td className="p-4 text-slate-700 font-medium">{stats.incorrect}/{stats.totalQuestions}</td>
                        <td className="p-4 text-slate-700 font-medium">{stats.unattempted}/{stats.totalQuestions}</td>
                        <td className="p-4 text-slate-700 font-medium">{formatTotalTime(stats.totalTimeSpent)}</td>
                      </tr>

                      {Object.entries(subjectData).map(([subject, data]) => {
                        const subjectObtainedMarks = subjectScores[subject]?.obtained || 0;
                        const subjectTotalMarks = subjectScores[subject]?.total || 0;
                        const totalTime = data.totalTime || 0;

                        return (
                          <tr key={subject} className="border-b border-slate-200 hover:bg-slate-100 transition-colors">
                            <td className="p-4 font-bold text-slate-800">{subject}</td>
                            <td className="p-4 font-bold text-blue-400">
                              {subjectObtainedMarks}/{subjectTotalMarks}
                            </td>
                            <td className="p-4 text-slate-700">{data.correct}/{data.total}</td>
                            <td className="p-4 text-slate-700">{data.incorrect}/{data.total}</td>
                            <td className="p-4 text-slate-700">{data.unattempted}/{data.total}</td>
                            <td className="p-4 text-slate-700">{formatTotalTime(totalTime)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <BarChart2 size={20} className="text-purple-400" />
                    <h2 className="text-lg font-black uppercase tracking-tighter">Subject Performance</h2>
                  </div>
                  {Object.keys(subjectData).length > 0 ? renderBarChart(subjectData) : (
                    <div className="text-center text-slate-500 py-8">No subject data</div>
                  )}
                </div>

                {/* Section Performance - MODIFIED with correct order */}
                <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <Layers size={20} className="text-cyan-400" />
                    <h2 className="text-lg font-black uppercase tracking-tighter">Section Performance</h2>
                  </div>
                  {(() => {
                    // Sort sections by their original order from solutionSections
                    const orderedSectionData = {};
                    solutionSections.forEach(section => {
                      const sectionName = section.section_name;
                      if (sectionData[sectionName]) {
                        orderedSectionData[sectionName] = sectionData[sectionName];
                      }
                    });
                    
                    return Object.keys(orderedSectionData).length > 0 ? renderBarChart(orderedSectionData) : (
                      <div className="text-center text-slate-500 py-8">No section data</div>
                    );
                  })()}
                </div>

                <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <LineChartIcon size={20} className="text-cyan-400" />
                    <h2 className="text-lg font-black uppercase tracking-tighter">TIME ANALYSIS</h2>
                  </div>
                  {renderTimeAnalysisChart()}
                </div>

                <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <PieChartIcon size={20} className="text-pink-400" />
                    <h2 className="text-lg font-black uppercase tracking-tighter">SUBJECT RADAR</h2>
                  </div>
                  {renderRadarChart()}
                </div>
              </div>

              {/* Strengths & Weaknesses - MODIFIED by Chapters */}
              <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-6">
                  <Brain size={20} className="text-purple-400" />
                  <h2 className="text-lg font-black uppercase tracking-tighter">CHAPTER-WISE ANALYSIS</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Strengths - Show by Chapters */}
                  <div className="max-h-[500px] overflow-y-auto pr-2">
                    <h3 className="text-sm font-black text-green-400 mb-4 uppercase tracking-wider flex items-center gap-2 sticky top-0 bg-[#F8FAFC] pb-2 z-10">
                      <TrendingUp size={16} />Strong Chapters
                    </h3>
                    <div className="space-y-3">
                      {(() => {
                        // Group by chapters
                        const chapterPerformance = {};
                        strengthWeaknessData.forEach(item => {
                          const chapter = item.chapter || 'Other';
                          if (!chapterPerformance[chapter]) {
                            chapterPerformance[chapter] = {
                              correct: 0,
                              total: 0,
                              subject: item.subject,
                              topics: []
                            };
                          }
                          chapterPerformance[chapter].correct += item.correct;
                          chapterPerformance[chapter].total += item.total;
                          chapterPerformance[chapter].topics.push(item.topic);
                        });

                        const chapterList = Object.entries(chapterPerformance).map(([chapter, data]) => ({
                          chapter,
                          accuracy: ((data.correct / data.total) * 100).toFixed(1),
                          correct: data.correct,
                          total: data.total,
                          subject: data.subject,
                          topics: data.topics.join(', ')
                        })).sort((a, b) => parseFloat(b.accuracy) - parseFloat(a.accuracy));

                        const strengths = chapterList.filter(item => parseFloat(item.accuracy) >= 70);

                        return strengths.length > 0 ? strengths.map((item, idx) => (
                          <div key={idx} className="glass-panel rounded-xl p-4 border border-green-500/20">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex-1">
                                <span className="font-bold text-slate-900 block">{item.chapter}</span>
                                <span className="text-xs text-slate-500">{item.subject}</span>
                              </div>
                              <span className="text-green-400 font-black text-lg ml-3">{item.accuracy}%</span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                              <span>{item.correct}/{item.total} correct</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-green-500 to-green-400 rounded-full" style={{ width: `${item.accuracy}%` }}></div>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2">Topics: {item.topics}</p>
                          </div>
                        )) : (
                          <div className="text-slate-500 text-sm">No strong chapters yet</div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Weaknesses - Show by Chapters */}
                  <div className="max-h-[500px] overflow-y-auto pr-2">
                    <h3 className="text-sm font-black text-red-400 mb-4 uppercase tracking-wider flex items-center gap-2 sticky top-0 bg-[#F8FAFC] pb-2 z-10">
                      <TrendingDown size={16} />Chapters to Improve
                    </h3>
                    <div className="space-y-3">
                      {(() => {
                        // Group by chapters
                        const chapterPerformance = {};
                        strengthWeaknessData.forEach(item => {
                          const chapter = item.chapter || 'Other';
                          if (!chapterPerformance[chapter]) {
                            chapterPerformance[chapter] = {
                              correct: 0,
                              total: 0,
                              subject: item.subject,
                              topics: []
                            };
                          }
                          chapterPerformance[chapter].correct += item.correct;
                          chapterPerformance[chapter].total += item.total;
                          chapterPerformance[chapter].topics.push(item.topic);
                        });

                        const chapterList = Object.entries(chapterPerformance).map(([chapter, data]) => ({
                          chapter,
                          accuracy: ((data.correct / data.total) * 100).toFixed(1),
                          correct: data.correct,
                          total: data.total,
                          subject: data.subject,
                          topics: data.topics.join(', ')
                        })).sort((a, b) => parseFloat(a.accuracy) - parseFloat(b.accuracy));

                        const weaknesses = chapterList.filter(item => parseFloat(item.accuracy) < 70);

                        return weaknesses.length > 0 ? weaknesses.map((item, idx) => (
                          <div key={idx} className="glass-panel rounded-xl p-4 border border-red-500/20">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex-1">
                                <span className="font-bold text-slate-900 block">{item.chapter}</span>
                                <span className="text-xs text-slate-500">{item.subject}</span>
                              </div>
                              <span className="text-red-400 font-black text-lg ml-3">{item.accuracy}%</span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                              <span>{item.correct}/{item.total} correct</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-red-500 to-red-400 rounded-full" style={{ width: `${item.accuracy}%` }}></div>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2">Topics: {item.topics}</p>
                          </div>
                        )) : (
                          <div className="text-slate-500 text-sm">All chapters are strong!</div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Question Analysis Table */}
              <div className="glass-panel rounded-3xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-6">
                  <List size={20} className="text-blue-400" />
                  <h2 className="text-lg font-black uppercase tracking-tighter">QUESTION ANALYSIS</h2>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">QNO</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Chapter</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Topic</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Difficulty</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Time</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Visits</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Marks</th>
                        <th className="text-left p-3 font-bold text-slate-500 uppercase text-xs">Answer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {questionDetails.map((q, idx) => (
                        <tr key={idx} className="border-b border-slate-200 hover:bg-slate-100 transition-colors">
                          <td className="p-3 text-slate-700 font-bold">{q.qno}</td>
                          <td className="p-3 text-slate-500">{q.chapter}</td>
                          <td className="p-3 text-slate-500">{q.topic}</td>
                          <td className={`p-3 font-semibold ${getDifficultyColor(q.difficulty)}`}>{q.difficulty}</td>
                          <td className="p-3 text-slate-500">{formatTime(q.timeSpent)}</td>
                          <td className="p-3 text-slate-500">{q.visitNumber}/{q.totalVisits}</td>
                          <td className="p-3 text-slate-700 font-bold">{q.marksObtained}</td>
                          <td className={`p-3 font-semibold ${q.answerColor}`}>{q.answer}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* LEADERBOARD TAB - MODIFIED (Removed Your Rank Card) */}
          {activeTab === 'leaderboard' && isContest && (
            <>
              {/* Contest Stats */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <BarChart3 size={20} className="text-blue-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Avg Score</p>
                      <p className="text-2xl font-black text-slate-900">{contestStats.avgScore}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">Average across all players</p>
                </div>

                <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Target size={20} className="text-green-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Avg Accuracy</p>
                      <p className="text-2xl font-black text-slate-900">{contestStats.avgAccuracy}%</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">Average accuracy rate</p>
                </div>

                <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Timer size={20} className="text-purple-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Avg Time</p>
                      <p className="text-2xl font-black text-slate-900">{contestStats.avgTime}m</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">Average completion time</p>
                </div>

                <div className="glass-panel rounded-2xl p-5 border border-slate-200 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Star size={20} className="text-blue-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Top Score</p>
                      <p className="text-2xl font-black text-slate-900">{contestStats.topScore}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">Highest score achieved</p>
                </div>
              </div>

              {/* Search Bar */}
              <div className="flex items-center gap-4">
                <div className="flex-1 relative">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search by username..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 rounded-xl glass-panel border border-slate-200 focus:border-blue-500/50 outline-none text-sm text-slate-900 placeholder-slate-500"
                  />
                </div>
              </div>

              {/* Leaderboard Table */}
              <div className="glass-panel rounded-3xl border border-slate-200 overflow-hidden">
                <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy size={22} style={{ color: THEME_PRIMARY }} />
                    <h2 className="text-xl font-black uppercase tracking-tighter">RANKINGS</h2>
                    <span className="ml-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-bold">
                      {filteredLeaderboard.length} Players
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th onClick={() => toggleSort('rank')} className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest cursor-pointer hover:text-blue-400 transition-colors">
                          <div className="flex items-center gap-2">
                            RANK
                            {sortBy === 'rank' && (sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                          </div>
                        </th>
                        <th className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest">PLAYER</th>
                        <th onClick={() => toggleSort('marks')} className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest cursor-pointer hover:text-blue-400 transition-colors">
                          <div className="flex items-center gap-2">
                            SCORE
                            {sortBy === 'marks' && (sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                          </div>
                        </th>
                        <th onClick={() => toggleSort('accuracy')} className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest cursor-pointer hover:text-blue-400 transition-colors">
                          <div className="flex items-center gap-2">
                            ACCURACY
                            {sortBy === 'accuracy' && (sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                          </div>
                        </th>
                        <th className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest">CORRECT/WRONG</th>
                        <th onClick={() => toggleSort('time')} className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest cursor-pointer hover:text-blue-400 transition-colors">
                          <div className="flex items-center gap-2">
                            TIME
                            {sortBy === 'time' && (sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                          </div>
                        </th>
                        <th className="text-left p-5 font-black text-slate-500 uppercase text-[11px] tracking-widest">PERCENTILE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeaderboard.map((entry, index) => (
                        <tr key={index} className={`border-b border-slate-200 transition-all hover:bg-slate-100 ${entry.isCurrentUser ? 'bg-gradient-to-r from-blue-500/10 to-transparent' : ''}`}>
                          <td className="p-5">
                            <div className={`inline-flex items-center gap-3 px-4 py-3 rounded-xl border-2 ${getRankBadgeColor(entry.rank)}`}>
                              {getRankIcon(entry.rank)}
                            </div>
                          </td>
                          <td className="p-5">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-lg ${entry.isCurrentUser ? 'bg-blue-500' : 'bg-slate-200'} flex items-center justify-center font-black text-white`}>
                                {entry.username.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold text-base ${entry.isCurrentUser ? 'text-blue-400' : 'text-slate-900'}`}>{entry.username}</span>
                                  {entry.isCurrentUser && (
                                    <span className="text-[9px] px-2 py-1 rounded-full bg-blue-500/20 text-blue-400 font-black border border-blue-500/30">YOU</span>
                                  )}
                                </div>
                                {entry.rank <= 3 && (
                                  <span className="text-xs text-slate-500">
                                    {entry.rank === 1 ? '👑 Champion' : entry.rank === 2 ? '⭐ Runner Up' : '🥉 Third Place'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-5">
                            <span className="font-black text-green-400 text-xl">{entry.obtainedMarks}</span>
                          </td>
                          <td className="p-5">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full transition-all" style={{ width: `${entry.accuracy}%` }}></div>
                              </div>
                              <span className="font-bold text-blue-400 text-base">{entry.accuracy.toFixed(1)}%</span>
                            </div>
                          </td>
                          <td className="p-5">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1 text-green-400">
                                <span className="font-bold">{entry.correctAnswers}</span>
                                <span className="text-xs">✓</span>
                              </div>
                              <div className="w-px h-4 bg-slate-200"></div>
                              <div className="flex items-center gap-1 text-red-400">
                                <span className="font-bold">{entry.incorrectAnswers}</span>
                                <span className="text-xs">✗</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-5">
                            <div className="flex items-center gap-2 text-purple-400">
                              <Clock size={16} />
                              <span className="font-bold text-base">{entry.timeSpent}</span>
                              <span className="text-xs text-slate-500">min</span>
                            </div>
                          </td>
                          <td className="p-5">
                            <div className="flex items-center gap-2">
                              <TrendingUp size={16} className="text-blue-500" />
                              <span className="font-bold text-blue-400 text-base">{entry.percentile}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* SOLUTIONS TAB - COMPLETE ORIGINAL DESIGN */}
          {activeTab === 'solutions' && (
            <TestSolution attemptId={attemptId} embedded onNavigateToAnalysis={() => setActiveTab('performance')} />
          )}
  
          </div>
        </div>
      </div>
    );
  }
                  