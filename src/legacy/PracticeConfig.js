'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/legacy/supabase';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Target, Zap, BookOpen, Brain, ChevronRight, PlayCircle, FileText, LayoutGrid, Star, Search, ChevronDown, ChevronUp } from 'lucide-react';

export default function PracticeConfig({ stats, onBack, onStart, currentUserId }) {
  const router = useRouter();
  const THEME_PRIMARY = "#F59E0B";
  
  // Basic Configuration
  const [testName, setTestName] = useState('');
  const [testNumber, setTestNumber] = useState(1);
  const [numQuestions, setNumQuestions] = useState(30);
  const [duration, setDuration] = useState(60);
  const [questionType, setQuestionType] = useState('mixed');
  const [difficulty, setDifficulty] = useState('mixed');
  
  // Filter Options
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [sources, setSources] = useState([]);
  const [tags, setTags] = useState([]);
  
  // Selected Filters
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [selectedChapters, setSelectedChapters] = useState([]);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [selectedSources, setSelectedSources] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  
  // Search States
  const [subjectSearch, setSubjectSearch] = useState('');
  const [chapterSearch, setChapterSearch] = useState('');
  const [topicSearch, setTopicSearch] = useState('');
  const [sourceSearch, setSourceSearch] = useState('');
  const [tagSearch, setTagSearch] = useState('');
  
  // Progress Stats
  const [studyStreak, setStudyStreak] = useState(0);
  const [questionsSolved, setQuestionsSolved] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [testsTaken, setTestsTaken] = useState(0);
  const [timeSpent, setTimeSpent] = useState('0h');
  const [overallStats, setOverallStats] = useState({ correct: 0, incorrect: 0, unattempted: 0 });
  const [subjectStats, setSubjectStats] = useState([]);
  const [difficultyStats, setDifficultyStats] = useState({
    easy: { solved: 0, correct: 0, incorrect: 0, unattempted: 0 },
    medium: { solved: 0, correct: 0, incorrect: 0, unattempted: 0 },
    hard: { solved: 0, correct: 0, incorrect: 0, unattempted: 0 }
  });
  const [recentTests, setRecentTests] = useState([]);
  
  // UI States
  const [subjectWiseOpen, setSubjectWiseOpen] = useState(false);
  const [difficultyWiseOpen, setDifficultyWiseOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [subjectsOpen, setSubjectsOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [maxQuestions, setMaxQuestions] = useState(0);

  // Filter values come from the server in one call (practice_filters_v2) and are shared here.
  const filtersRef = useRef(null);
  const getFilterData = async () => {
    if (!filtersRef.current) {
      filtersRef.current = supabase.rpc('practice_filters_v2').then(({ data, error }) => {
        if (error) throw error;
        return data || { total: 0, subjects: [], chapters: [], topics: [], sources: [], tags: [] };
      });
    }
    return filtersRef.current;
  };

  useEffect(() => {
    fetchSubjects();
    fetchSources();
    fetchTags();
    fetchUserProgress();
    fetchQuestionCount();
    fetchNextTestNumber();
  }, []);

  useEffect(() => {
    if (selectedSubjects.length > 0 && !selectedSubjects.includes('all')) {
      fetchChapters();
    } else {
      setChapters([]);
      setSelectedChapters([]);
    }
  }, [selectedSubjects]);

  useEffect(() => {
    if (selectedChapters.length > 0 && !selectedChapters.includes('all')) {
      fetchTopics();
    } else {
      setTopics([]);
      setSelectedTopics([]);
    }
  }, [selectedChapters]);

  const fetchNextTestNumber = async () => {
    try {
      const { data, error } = await supabase.rpc('my_practice_progress');
      if (error) throw error;
      setTestNumber((data?.tests?.length || 0) + 1);
    } catch (err) {
      console.error('Test number fetch error:', err);
      setTestNumber(1);
    }
  };

  const fetchQuestionCount = async () => {
    try {
      const f = await getFilterData();
      setMaxQuestions(Number(f.total) || 0);
    } catch (err) {
      console.error('Question count error:', err);
      setMaxQuestions(0);
    }
  };

  const fetchSubjects = async () => {
    try {
      const f = await getFilterData();
      setSubjects(f.subjects || []);
    } catch (error) {
      console.error('Error fetching subjects:', error);
    }
  };

  const fetchChapters = async () => {
    try {
      const f = await getFilterData();
      const list = (f.chapters || []).filter(c => selectedSubjects.includes(c.subject)).map(c => c.chapter);
      setChapters([...new Set(list)]);
    } catch (error) {
      console.error('Error fetching chapters:', error);
    }
  };

  const fetchTopics = async () => {
    try {
      const f = await getFilterData();
      const list = (f.topics || []).filter(t => selectedChapters.includes(t.chapter)).map(t => t.topic);
      setTopics([...new Set(list)]);
    } catch (error) {
      console.error('Error fetching topics:', error);
    }
  };

  const fetchSources = async () => {
    try {
      const f = await getFilterData();
      setSources(f.sources || []);
    } catch (error) {
      console.error('Error fetching sources:', error);
      setSources([]);
    }
  };

  const fetchTags = async () => {
    try {
      const f = await getFilterData();
      setTags(f.tags || []);
    } catch (error) {
      console.error('Error fetching tags:', error);
      setTags([]);
    }
  };

  // Progress of the student's own finished practice tests (scored on the server).
  const fetchUserProgress = async () => {
    try {
      if (!currentUserId) return;

      const { data, error } = await supabase.rpc('my_practice_progress');
      if (error) throw error;

      const tests = data?.tests || [];
      const subjectRows = data?.subjects || [];
      const diff = data?.difficulties || {};

      const totalCorrect = subjectRows.reduce((n, s) => n + Number(s.correct), 0);
      const totalIncorrect = subjectRows.reduce((n, s) => n + Number(s.incorrect), 0);
      const totalUnattempted = subjectRows.reduce((n, s) => n + Number(s.unattempted), 0);
      const totalQuestionsSolved = totalCorrect + totalIncorrect;

      const blank = { solved: 0, correct: 0, incorrect: 0, unattempted: 0 };
      const num = (o) => ({ solved: Number(o?.solved || 0), correct: Number(o?.correct || 0), incorrect: Number(o?.incorrect || 0), unattempted: Number(o?.unattempted || 0) });

      setTestsTaken(tests.length);
      setQuestionsSolved(totalQuestionsSolved);
      setAccuracy(totalQuestionsSolved > 0 ? Math.round((totalCorrect / totalQuestionsSolved) * 100) : 0);
      setOverallStats({ correct: totalCorrect, incorrect: totalIncorrect, unattempted: totalUnattempted });
      setSubjectStats(subjectRows.map(s => ({
        subject: s.subject,
        solved: Number(s.solved),
        correct: Number(s.correct),
        incorrect: Number(s.incorrect),
        unattempted: Number(s.unattempted),
        accuracy: Number(s.solved) > 0 ? Math.round((Number(s.correct) / Number(s.solved)) * 100) : 0
      })));
      setDifficultyStats({
        easy: diff.easy ? num(diff.easy) : { ...blank },
        medium: diff.medium ? num(diff.medium) : { ...blank },
        hard: diff.hard ? num(diff.hard) : { ...blank }
      });

      const totalSecs = tests.reduce((n, t) => n + Number(t.time_spent_seconds || 0), 0);
      const hours = Math.floor(totalSecs / 3600);
      const mins = Math.round((totalSecs % 3600) / 60);
      setTimeSpent(hours > 0 ? `${hours}h ${mins}m` : `${mins}m`);

      const asList = (v) => (v && v.length ? v : ['All']);
      setRecentTests(tests.map(t => ({
        ...t,
        filters: t.filters ? {
          subjects: asList(t.filters.subjects),
          chapters: asList(t.filters.chapters),
          topics: asList(t.filters.topics),
          sources: asList(t.filters.sources),
          tags: asList(t.filters.tags),
          question_type: t.filters.types?.length ? t.filters.types.join(', ') : 'mixed',
          difficulty: t.filters.difficulties?.length ? t.filters.difficulties.join(', ') : 'mixed'
        } : null
      })));
      calculateStudyStreak(tests);
    } catch (error) {
      console.error('Error fetching user progress:', error);
    }
  };

  const calculateStudyStreak = (attempts) => {
    if (!attempts || attempts.length === 0) return;
    
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const sortedDates = attempts
      .map(a => new Date(a.created_at))
      .sort((a, b) => b - a);
    
    for (let i = 0; i < sortedDates.length; i++) {
      const testDate = new Date(sortedDates[i]);
      testDate.setHours(0, 0, 0, 0);
      
      const daysDiff = Math.floor((today - testDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === streak) {
        streak++;
      } else {
        break;
      }
    }
    
    setStudyStreak(streak);
  };
 

  const handleSubjectToggle = (subject) => {
    if (subject === 'all') {
      if (selectedSubjects.includes('all')) {
        setSelectedSubjects([]);
      } else {
        setSelectedSubjects(['all']);
      }
    } else {
      const filtered = selectedSubjects.filter(s => s !== 'all');
      if (filtered.includes(subject)) {
        const updated = filtered.filter(s => s !== subject);
        setSelectedSubjects(updated);
      } else {
        setSelectedSubjects([...filtered, subject]);
      }
    }
  };

  const handleChapterToggle = (chapter) => {
    if (chapter === 'all') {
      if (selectedChapters.includes('all')) {
        setSelectedChapters([]);
      } else {
        setSelectedChapters(['all']);
      }
    } else {
      const filtered = selectedChapters.filter(c => c !== 'all');
      if (filtered.includes(chapter)) {
        const updated = filtered.filter(c => c !== chapter);
        setSelectedChapters(updated);
      } else {
        setSelectedChapters([...filtered, chapter]);
      }
    }
  };

  const handleTopicToggle = (topic) => {
    if (topic === 'all') {
      if (selectedTopics.includes('all')) {
        setSelectedTopics([]);
      } else {
        setSelectedTopics(['all']);
      }
    } else {
      const filtered = selectedTopics.filter(t => t !== 'all');
      if (filtered.includes(topic)) {
        const updated = filtered.filter(t => t !== topic);
        setSelectedTopics(updated);
      } else {
        setSelectedTopics([...filtered, topic]);
      }
    }
  };

  const handleSourceToggle = (source) => {
    if (source === 'all') {
      if (selectedSources.includes('all')) {
        setSelectedSources([]);
      } else {
        setSelectedSources(['all']);
      }
    } else {
      const filtered = selectedSources.filter(s => s !== 'all');
      if (filtered.includes(source)) {
        const updated = filtered.filter(s => s !== source);
        setSelectedSources(updated);
      } else {
        setSelectedSources([...filtered, source]);
      }
    }
  };

  const handleTagToggle = (tag) => {
    if (tag === 'all') {
      if (selectedTags.includes('all')) {
        setSelectedTags([]);
      } else {
        setSelectedTags(['all']);
      }
    } else {
      const filtered = selectedTags.filter(t => t !== 'all');
      if (filtered.includes(tag)) {
        const updated = filtered.filter(t => t !== tag);
        setSelectedTags(updated);
      } else {
        setSelectedTags([...filtered, tag]);
      }
    }
  };

  const filteredSubjects = subjects.filter(s => 
    s.toLowerCase().includes(subjectSearch.toLowerCase())
  );

  const filteredChapters = chapters.filter(c => 
    c.toLowerCase().includes(chapterSearch.toLowerCase())
  );

  const filteredTopics = topics.filter(t => 
    t.toLowerCase().includes(topicSearch.toLowerCase())
  );

  const filteredSources = sources.filter(s => 
    s.toLowerCase().includes(sourceSearch.toLowerCase())
  );

  const filteredTags = tags.filter(t => 
    t.toLowerCase().includes(tagSearch.toLowerCase())
  );

  const generateTest = async () => {
    setLoading(true);

    try {
      const pick = (list) => (list.includes('all') ? [] : list);
      const typeMap = { mcq: ['single'], multiple_correct: ['multiple'], numerical: ['integer', 'numerical'] };
      const difficultyMap = { very_hard: 'hard' };

      // The server picks the questions, so answer keys never reach the browser.
      const { data: practiceTestId, error } = await supabase.rpc('create_practice_test_v2', {
        p_name: testName || `Practice Test ${testNumber}`,
        p_subjects: pick(selectedSubjects),
        p_chapters: pick(selectedChapters),
        p_topics: pick(selectedTopics),
        p_sources: pick(selectedSources),
        p_tags: pick(selectedTags),
        p_difficulties: difficulty === 'mixed' ? [] : [difficultyMap[difficulty] || difficulty],
        p_types: questionType === 'mixed' ? [] : (typeMap[questionType] || []),
        p_count: Math.max(1, Math.min(Number(numQuestions) || 1, 90)),
        p_duration_minutes: duration === 0 ? 600 : Math.max(1, Math.min(Number(duration) || 60, 600))
      });

      if (error) {
        if (/no questions match/.test(error.message)) {
          alert('No questions found with selected criteria!');
          return;
        }
        throw error;
      }

      router.push(`/exam/${practiceTestId}?type=practice`);

    } catch (error) {
      console.error('Fatal error:', error);
      alert('Error generating test: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style jsx>{`
        .custom-checkbox {
          appearance: none;
          width: 16px;
          height: 16px;
          border: 2px solid #64748b;
          border-radius: 4px;
          background-color: #1e293b;
          cursor: pointer;
          position: relative;
          flex-shrink: 0;
        }
        
        .custom-checkbox:checked {
          background-color: ${THEME_PRIMARY};
          border-color: ${THEME_PRIMARY};
        }
        
        .custom-checkbox:checked::after {
          content: "✓";
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          color: white;
          font-size: 12px;
          font-weight: bold;
        }
        
        .custom-checkbox:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #1e293b;
          border-radius: 10px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #64748b;
          border-radius: 10px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }

        .glass-border {
          border: 1.5px solid rgba(255, 255, 255, 0.15);
          transition: all 0.3s ease;
        }

        .glass-border:hover {
          border-color: rgba(255, 255, 255, 0.25);
          box-shadow: 0 0 20px rgba(245, 158, 11, 0.15);
        }

        .yellow-border {
          border: 1.5px solid ${THEME_PRIMARY};
          transition: all 0.3s ease;
        }

        .yellow-border:hover {
          box-shadow: 0 0 20px ${THEME_PRIMARY}80;
          border-color: ${THEME_PRIMARY};
        }

        .yellow-border-thin {
          border: 1px solid rgba(245, 158, 11, 0.3);
          transition: all 0.3s ease;
        }

        .yellow-border-thin:hover {
          border-color: rgba(245, 158, 11, 0.5);
          box-shadow: 0 0 15px ${THEME_PRIMARY}40;
        }
      `}</style>

      <div className="min-h-screen bg-[#0E172A] text-slate-100 p-8 overflow-hidden fixed inset-0">
        <div className="max-w-7xl mx-auto h-full overflow-y-auto custom-scrollbar">
        <button 
  onClick={() => {
    console.log('🔙 Navigating to /dashboard/ai-prep');
    router.push('/dashboard/ai-prep');
  }}
  className="flex items-center gap-2 text-slate-500 hover:text-white mb-8 font-bold text-xs tracking-widest uppercase transition-colors group"
>
  <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform"/> 
  BACK TO COMMAND CENTER
</button>

          <div className="space-y-6">
            <div>
              <h1 className="text-5xl font-black mb-3 tracking-tighter">
                Custom <span style={{ color: THEME_PRIMARY }}>Drill</span>
              </h1>
              <p className="text-slate-400 font-medium max-w-lg">
                Build your perfect practice test - {maxQuestions || 'Loading...'} questions available
              </p>
            </div>

            {/* Test Number & Name - Line 1 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest mb-2">
                  Test Number
                </label>
                <input
                  type="text"
                  value={testNumber}
                  readOnly
                  disabled
                  className="w-full bg-slate-900/50 glass-border rounded-xl px-3 py-2 text-center text-lg font-bold cursor-not-allowed opacity-60"
                />
                <p className="text-[9px] text-slate-600 text-center mt-2">Auto-assigned</p>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest mb-2">
                  Test Name (Optional)
                </label>
                <input
                  type="text"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  placeholder={`Practice Test ${testNumber}`}
                  className="w-full bg-slate-900/50 glass-border rounded-xl px-3 py-2 text-sm focus:outline-none transition-all"
                />
                <p className="text-[9px] text-slate-600 invisible mt-2">Placeholder</p>
              </div>
            </div>

            {/* Questions, Duration, Type, Difficulty - Line 2 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest flex items-center gap-1 mb-2">
                  <LayoutGrid size={10}/> Questions
                </label>
                <input
                  type="number"
                  value={numQuestions}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 0;
                    const limited = Math.min(val, maxQuestions || 1000);
                    setNumQuestions(limited);
                  }}
                  onBlur={(e) => {
                    const val = parseInt(e.target.value);
                    if (!val || val === 0) {
                      setNumQuestions(Math.min(1, maxQuestions || 1));
                    } else if (val > maxQuestions) {
                      setNumQuestions(maxQuestions || 1);
                      alert(`Maximum ${maxQuestions} questions available!`);
                    }
                  }}
                  className="w-full bg-slate-900/50 glass-border rounded-lg px-3 py-2 text-center text-lg font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest mb-2">
                  Duration (min)
                </label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(parseInt(e.target.value) || 0)}
                  onBlur={(e) => {
                    if (e.target.value === '') {
                      setDuration(60);
                    }
                  }}
                  className="w-full bg-slate-900/50 glass-border rounded-lg px-3 py-2 text-center text-lg font-bold focus:outline-none"
                />
                <p className="text-[9px] text-slate-600 text-center mt-2">0 = No Timer</p>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest mb-2">
                  Type
                </label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  className="w-full bg-slate-900/50 glass-border rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                >
                  <option value="mixed">Mixed</option>
                  <option value="mcq">MCQ</option>
                  <option value="multiple_correct">Multiple</option>
                  <option value="numerical">Numerical</option>
                </select>
                <p className="text-[9px] text-slate-600 invisible text-center mt-2">Placeholder</p>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-widest flex items-center gap-1 mb-2">
                  <Star size={10}/> Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full bg-slate-900/50 glass-border rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                >
                  <option value="mixed">Mixed</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="very_hard">Very Hard</option>
                </select>
                <p className="text-[9px] text-slate-600 invisible text-center mt-2">Placeholder</p>
              </div>
            </div>

            {/* Subject, Chapter, Topic - Line 3 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-slate-900/50 glass-border rounded-lg overflow-hidden">
                <button
                  onClick={() => setSubjectsOpen(!subjectsOpen)}
                  className="w-full p-3 flex items-center justify-between hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <BookOpen size={14} style={{ color: THEME_PRIMARY }} />
                    <span className="text-xs font-black uppercase tracking-widest">Step 1: Subject</span>
                  </div>
                  {subjectsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {subjectsOpen && (
                  <div className="p-3 pt-0 space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2 top-2 text-slate-600" size={14} />
                      <input
                        type="text"
                        placeholder="Search subjects..."
                        value={subjectSearch}
                        onChange={(e) => setSubjectSearch(e.target.value)}
                        className="w-full bg-slate-900 glass-border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                      <label className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={selectedSubjects.includes('all')}
                          onChange={() => handleSubjectToggle('all')}
                          className="custom-checkbox"
                        />
                        <span className="text-xs font-bold" style={{ color: THEME_PRIMARY }}>All Subjects</span>
                      </label>
                      {filteredSubjects.map(subject => (
                        <label key={subject} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                          <input
                            type="checkbox"
                            checked={selectedSubjects.includes(subject)}
                            onChange={() => handleSubjectToggle(subject)}
                            disabled={selectedSubjects.includes('all')}
                            className="custom-checkbox"
                          />
                          <span className="text-xs">{subject}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-slate-900/50 glass-border rounded-lg overflow-hidden">
                <button
                  onClick={() => setChaptersOpen(!chaptersOpen)}
                  className="w-full p-3 flex items-center justify-between hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <FileText size={14} style={{ color: THEME_PRIMARY }} />
                    <span className="text-xs font-black uppercase tracking-widest">Step 2: Chapter</span>
                  </div>
                  {chaptersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {chaptersOpen && (
                  <div className="p-3 pt-0 space-y-2">
                    {chapters.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-6 text-slate-600">
                        <ChevronRight size={24} className="mb-1" />
                        <p className="text-[9px] text-center">Select a subject first</p>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Search className="absolute left-2 top-2 text-slate-600" size={14} />
                          <input
                            type="text"
                            placeholder="Search chapters..."
                            value={chapterSearch}
                            onChange={(e) => setChapterSearch(e.target.value)}
                            className="w-full bg-slate-900 glass-border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                          <label className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                            <input
                              type="checkbox"
                              checked={selectedChapters.includes('all')}
                              onChange={() => handleChapterToggle('all')}
                              className="custom-checkbox"
                            />
                            <span className="text-xs font-bold" style={{ color: THEME_PRIMARY }}>All Chapters</span>
                          </label>
                          {filteredChapters.map(chapter => (
                            <label key={chapter} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                              <input
                                type="checkbox"
                                checked={selectedChapters.includes(chapter)}
                                onChange={() => handleChapterToggle(chapter)}
                                disabled={selectedChapters.includes('all')}
                                className="custom-checkbox"
                              />
                              <span className="text-xs">{chapter}</span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-slate-900/50 glass-border rounded-lg overflow-hidden">
                <button
                  onClick={() => setTopicsOpen(!topicsOpen)}
                  className="w-full p-3 flex items-center justify-between hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Target size={14} style={{ color: THEME_PRIMARY }} />
                    <span className="text-xs font-black uppercase tracking-widest">Step 3: Topic</span>
                  </div>
                  {topicsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {topicsOpen && (
                  <div className="p-3 pt-0 space-y-2">
                    {topics.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-6 text-slate-600">
                        <ChevronRight size={24} className="mb-1" />
                        <p className="text-[9px] text-center">Select a chapter first</p>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Search className="absolute left-2 top-2 text-slate-600" size={14} />
                          <input
                            type="text"
                            placeholder="Search topics..."
                            value={topicSearch}
                            onChange={(e) => setTopicSearch(e.target.value)}
                            className="w-full bg-slate-900 glass-border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                          <label className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                            <input
                              type="checkbox"
                              checked={selectedTopics.includes('all')}
                              onChange={() => handleTopicToggle('all')}
                              className="custom-checkbox"
                            />
                            <span className="text-xs font-bold" style={{ color: THEME_PRIMARY }}>All Topics</span>
                          </label>
                          {filteredTopics.map(topic => (
                            <label key={topic} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                              <input
                                type="checkbox"
                                checked={selectedTopics.includes(topic)}
                                onChange={() => handleTopicToggle(topic)}
                                disabled={selectedTopics.includes('all')}
                                className="custom-checkbox"
                              />
                              <span className="text-xs">{topic}</span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sources & Tags - Line 4 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-slate-900/50 glass-border rounded-lg overflow-hidden">
                <button
                  onClick={() => setSourcesOpen(!sourcesOpen)}
                  className="w-full p-3 flex items-center justify-between hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <FileText size={14} style={{ color: THEME_PRIMARY }} />
                    <span className="text-xs font-black uppercase tracking-widest">Sources</span>
                  </div>
                  {sourcesOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {sourcesOpen && (
                  <div className="p-3 pt-0 space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2 top-2 text-slate-600" size={14} />
                      <input
                        type="text"
                        placeholder="Search sources..."
                        value={sourceSearch}
                        onChange={(e) => setSourceSearch(e.target.value)}
                        className="w-full bg-slate-900 glass-border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                      <label className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={selectedSources.includes('all')}
                          onChange={() => handleSourceToggle('all')}
                          className="custom-checkbox"
                        />
                        <span className="text-xs font-bold" style={{ color: THEME_PRIMARY }}>All Sources</span>
                      </label>
                      {filteredSources.map(source => (
                        <label key={source} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                          <input
                            type="checkbox"
                            checked={selectedSources.includes(source)}
                            onChange={() => handleSourceToggle(source)}
                            disabled={selectedSources.includes('all')}
                            className="custom-checkbox"
                          />
                          <span className="text-xs">{source}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-slate-900/50 glass-border rounded-lg overflow-hidden">
                <button
                  onClick={() => setTagsOpen(!tagsOpen)}
                  className="w-full p-3 flex items-center justify-between hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Star size={14} style={{ color: THEME_PRIMARY }} />
                    <span className="text-xs font-black uppercase tracking-widest">Tags</span>
                  </div>
                  {tagsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {tagsOpen && (
                  <div className="p-3 pt-0 space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2 top-2 text-slate-600" size={14} />
                      <input
                        type="text"
                        placeholder="Search tags..."
                        value={tagSearch}
                        onChange={(e) => setTagSearch(e.target.value)}
                        className="w-full bg-slate-900 glass-border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                      <label className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={selectedTags.includes('all')}
                          onChange={() => handleTagToggle('all')}
                          className="custom-checkbox"
                        />
                        <span className="text-xs font-bold" style={{ color: THEME_PRIMARY }}>All Tags</span>
                      </label>
                      {filteredTags.map(tag => (
                        <label key={tag} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer transition-colors">
                          <input
                            type="checkbox"
                            checked={selectedTags.includes(tag)}
                            onChange={() => handleTagToggle(tag)}
                            disabled={selectedTags.includes('all')}
                            className="custom-checkbox"
                          />
                          <span className="text-xs">{tag}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Launch Button */}
            <button 
              onClick={generateTest}
              disabled={loading}
              className={`w-full py-4 rounded-[20px] font-black text-sm uppercase tracking-widest shadow-xl transition-all flex items-center justify-center gap-2 text-slate-900 ${
                loading 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:brightness-110 hover:scale-[1.01] active:scale-95 cursor-pointer'
              }`}
              style={{ backgroundColor: THEME_PRIMARY }}
            >
              {loading ? 'Generating...' : 'Launch Simulation'} <Zap size={16} fill="currentColor"/>
            </button>

            {/* Progress Dashboard */}
            <div className="space-y-4 pt-4">
              {/* Progress Stats - Row 1 */}
              <div className="bg-slate-900/50 p-5 rounded-[24px] glass-border">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${THEME_PRIMARY}11` }}>
                    <Target size={16} style={{ color: THEME_PRIMARY }}/>
                  </div>
                  <h3 className="font-bold text-sm">Progress Dashboard</h3>
                </div>
                
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[8px] bg-green-600 text-white px-1.5 py-0.5 rounded-full font-black uppercase">Active</span>
                    </div>
                    <p className="text-[9px] text-slate-500 uppercase tracking-widest font-black">Study Streak</p>
                    <p className="text-2xl font-black">{studyStreak}</p>
                    <p className="text-[8px] text-slate-600">Days in a row</p>
                  </div>

                  <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                    <p className="text-[9px] text-slate-500 uppercase tracking-widest font-black mb-1">Solved</p>
                    <p className="text-2xl font-black">{questionsSolved}</p>
                  </div>

                  <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                    <p className="text-[9px] text-slate-500 uppercase tracking-widest font-black mb-1">Accuracy</p>
                    <p className="text-2xl font-black">{accuracy}%</p>
                  </div>

                  <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                    <p className="text-[9px] text-slate-500 uppercase tracking-widest font-black mb-1">Tests</p>
                    <p className="text-2xl font-black">{testsTaken}</p>
                  </div>
                </div>

                {/* Overall Performance */}
                <div className="space-y-3">
                  <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Overall Performance</h4>
                  
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-green-500">Correct</span>
                        <span className="text-xs font-black">{overallStats.correct}</span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 transition-all" style={{ width: `${accuracy}%` }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-red-500">Incorrect</span>
                        <span className="text-xs font-black">{overallStats.incorrect}</span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-red-500 transition-all" style={{ width: `${(overallStats.incorrect / (questionsSolved + overallStats.unattempted) * 100) || 0}%` }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-400">Unattempted</span>
                        <span className="text-xs font-black">{overallStats.unattempted}</span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-slate-500 transition-all" style={{ width: `${(overallStats.unattempted / (questionsSolved + overallStats.unattempted) * 100) || 0}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subject-wise & Difficulty Analysis - Row 2 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Subject-wise Analysis */}
                <div className="bg-slate-900/50 p-5 rounded-[24px] glass-border">
                  <button
                    onClick={() => setSubjectWiseOpen(!subjectWiseOpen)}
                    className="w-full flex items-center justify-between mb-4"
                  >
                    <div className="flex items-center gap-2">
                      <div className="bg-blue-500/10 p-1.5 rounded-lg">
                        <BookOpen size={16} className="text-blue-400"/>
                      </div>
                      <h3 className="font-bold text-sm">Subject Analysis</h3>
                    </div>
                    {subjectWiseOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  
                  {subjectWiseOpen && (
                    <div className="space-y-2">
                      {subjectStats.length === 0 ? (
                        <p className="text-slate-500 text-center py-4 text-xs">No data available yet</p>
                      ) : (
                        subjectStats.map(stat => (
                          <div key={stat.subject} className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold">{stat.subject}</span>
                              <span className="text-[8px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-black">{stat.accuracy}%</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2 text-[10px]">
                              <div>
                                <p className="text-slate-500 font-black uppercase">Solved</p>
                                <p className="font-bold">{stat.solved}</p>
                              </div>
                              <div>
                                <p className="text-green-400 font-black uppercase">Correct</p>
                                <p className="font-bold">{stat.correct}</p>
                              </div>
                              <div>
                                <p className="text-red-400 font-black uppercase">Wrong</p>
                                <p className="font-bold">{stat.incorrect}</p>
                              </div>
                              <div>
                                <p className="text-slate-500 font-black uppercase">Skip</p>
                                <p className="font-bold">{stat.unattempted}</p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Difficulty Analysis */}
                <div className="bg-slate-900/50 p-5 rounded-[24px] glass-border">
                  <button
                    onClick={() => setDifficultyWiseOpen(!difficultyWiseOpen)}
                    className="w-full flex items-center justify-between mb-4"
                  >
                    <div className="flex items-center gap-2">
                      <div className="bg-purple-500/10 p-1.5 rounded-lg">
                        <Target size={16} className="text-purple-400"/>
                      </div>
                      <h3 className="font-bold text-sm">Difficulty Analysis</h3>
                    </div>
                    {difficultyWiseOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  
                  {difficultyWiseOpen && (
                    <div className="space-y-3">
                      <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold">Easy</span>
                          <span className="text-[8px] bg-green-600 text-white px-1.5 py-0.5 rounded font-black">
                            {difficultyStats.easy.solved > 0 ? Math.round((difficultyStats.easy.correct / difficultyStats.easy.solved) * 100) : 0}%
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[10px]">
                          <div>
                            <p className="text-slate-500 font-black uppercase">Solved</p>
                            <p className="font-bold text-sm">{difficultyStats.easy.solved}</p>
                          </div>
                          <div>
                            <p className="text-green-400 font-black uppercase">Correct</p>
                            <p className="font-bold text-sm">{difficultyStats.easy.correct}</p>
                          </div>
                          <div>
                            <p className="text-red-400 font-black uppercase">Wrong</p>
                            <p className="font-bold text-sm">{difficultyStats.easy.incorrect}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-black uppercase">Skip</p>
                            <p className="font-bold text-sm">{difficultyStats.easy.unattempted}</p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold">Medium</span>
                          <span className="text-[8px] text-white px-1.5 py-0.5 rounded font-black" style={{ backgroundColor: THEME_PRIMARY }}>
                            {difficultyStats.medium.solved > 0 ? Math.round((difficultyStats.medium.correct / difficultyStats.medium.solved) * 100) : 0}%
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[10px]">
                          <div>
                            <p className="text-slate-500 font-black uppercase">Solved</p>
                            <p className="font-bold text-sm">{difficultyStats.medium.solved}</p>
                          </div>
                          <div>
                            <p className="text-green-400 font-black uppercase">Correct</p>
                            <p className="font-bold text-sm">{difficultyStats.medium.correct}</p>
                          </div>
                          <div>
                            <p className="text-red-400 font-black uppercase">Wrong</p>
                            <p className="font-bold text-sm">{difficultyStats.medium.incorrect}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-black uppercase">Skip</p>
                            <p className="font-bold text-sm">{difficultyStats.medium.unattempted}</p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white/5 p-3 rounded-xl yellow-border-thin">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold">Hard</span>
                          <span className="text-[8px] bg-red-600 text-white px-1.5 py-0.5 rounded font-black">
                            {difficultyStats.hard.solved > 0 ? Math.round((difficultyStats.hard.correct / difficultyStats.hard.solved) * 100) : 0}%
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[10px]">
                          <div>
                            <p className="text-slate-500 font-black uppercase">Solved</p>
                            <p className="font-bold text-sm">{difficultyStats.hard.solved}</p>
                          </div>
                          <div>
                            <p className="text-green-400 font-black uppercase">Correct</p>
                            <p className="font-bold text-sm">{difficultyStats.hard.correct}</p>
                          </div>
                          <div>
                            <p className="text-red-400 font-black uppercase">Wrong</p>
                            <p className="font-bold text-sm">{difficultyStats.hard.incorrect}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-black uppercase">Skip</p>
                            <p className="font-bold text-sm">{difficultyStats.hard.unattempted}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

{/* Recent Activity - Row 3 - ALL FILTERS */}
<div className="bg-slate-900/50 p-5 rounded-[24px] glass-border">
  <div className="flex items-center gap-2 mb-4">
    <div className="bg-amber-500/10 p-1.5 rounded-lg">
      <PlayCircle size={16} className="text-amber-400"/>
    </div>
    <h3 className="font-bold text-sm">Recent Activity</h3>
  </div>
  
  {recentTests.length === 0 ? (
    <div className="flex flex-col items-center justify-center py-6 border-2 border-dashed rounded-xl glass-border">
      <p className="text-xs font-bold text-slate-500">No tests taken yet</p>
      <p className="text-[9px] text-slate-600 mt-0.5">Start practicing!</p>
    </div>
  ) : (
    <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
      {recentTests.map((test, index) => {
        const totalQuestions = test.total_questions || 0;
        const correctAnswers = test.correct_answers || 0;
        const testAccuracy = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
        const testDate = new Date(test.created_at);
        const formattedDate = testDate.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric', 
          year: 'numeric' 
        });
        const formattedTime = testDate.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
        
        // Handle ALL filters
        const filters = test.filters || {};
        
        // Build filter parts array
        const filterParts = [];
        
        // Questions count
        filterParts.push(`${totalQuestions} Questions`);
        
        // Duration (from test config - need to fetch this)
        // For now showing if available in filters or test object
        const duration = test.duration_minutes || filters.duration_minutes;
        if (duration && duration > 0) {
          filterParts.push(`${duration} Min`);
        }
        
        // Subjects
        const subjects = filters.subjects && filters.subjects.length > 0 && !filters.subjects.includes('All') 
          ? filters.subjects.join(', ') 
          : 'All';
        filterParts.push(`Subjects: ${subjects}`);
        
        // Chapters
        if (filters.chapters && filters.chapters.length > 0 && !filters.chapters.includes('All')) {
          filterParts.push(`Chapters: ${filters.chapters.join(', ')}`);
        }
        
        // Topics
        if (filters.topics && filters.topics.length > 0 && !filters.topics.includes('All')) {
          filterParts.push(`Topics: ${filters.topics.join(', ')}`);
        }
        
        // Sources
        if (filters.sources && filters.sources.length > 0 && !filters.sources.includes('All')) {
          filterParts.push(`Sources: ${filters.sources.join(', ')}`);
        }
        
        // Tags
        if (filters.tags && filters.tags.length > 0 && !filters.tags.includes('All')) {
          filterParts.push(`Tags: ${filters.tags.join(', ')}`);
        }
        
        // Question Type
        const questionType = filters.question_type && filters.question_type !== 'mixed' 
          ? filters.question_type.toUpperCase() 
          : 'Mixed';
        if (questionType !== 'Mixed') {
          filterParts.push(`Type: ${questionType}`);
        }
        
        // Difficulty
        const difficulty = filters.difficulty && filters.difficulty !== 'mixed' 
          ? filters.difficulty.toUpperCase() 
          : 'Mixed';
        if (difficulty !== 'Mixed') {
          filterParts.push(`Difficulty: ${difficulty}`);
        }
        
        return (
          <div key={test.id} className="bg-white/5 p-3.5 rounded-xl yellow-border-thin hover:bg-white/8 transition-all">
            {/* Header - Test Name, Date/Time & Accuracy */}
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-black text-xs" style={{ color: THEME_PRIMARY }}>
                  #{test.test_number || index + 1}
                </span>
                <span className="font-bold text-sm">{test.test_name || 'Practice Test'}</span>
                <span className="text-white font-bold text-[10px]">
                  {formattedDate} • {formattedTime}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-black ${testAccuracy >= 70 ? 'bg-green-600' : testAccuracy >= 40 ? 'bg-amber-600' : 'bg-red-600'} text-white`}>
                  {testAccuracy}% ACC
                </span>
                <span className="text-[10px] text-slate-400 font-bold">{correctAnswers}/{totalQuestions}</span>
              </div>
            </div>
            {/* ALL Filters Line with Buttons - BOLD */}
<div className="flex items-center justify-between gap-3">
  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[10px] flex-1">
    {filterParts.map((part, idx) => (
      <span key={idx} className="flex items-center gap-2">
        <span className="text-slate-300 font-bold">{part}</span>
        {idx < filterParts.length - 1 && <span className="text-slate-600">•</span>}
      </span>
    ))}
  </div>
  
  {/* Buttons in same line */}
  <div className="flex items-center gap-2 flex-shrink-0">
    <button
      onClick={() => router.push(`/results/${test.id}`)}
      className="px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-widest transition-all hover:brightness-110 hover:scale-[1.02] active:scale-95 flex items-center gap-1.5 shadow-lg"
      style={{ backgroundColor: THEME_PRIMARY, color: '#0E172A' }}
    >
      <Brain size={13}/> Analysis
    </button>
    
    <button
      onClick={() => router.push(`/results/${test.id}/solution`)}
      className="px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-widest transition-all hover:brightness-110 hover:scale-[1.02] active:scale-95 flex items-center gap-1.5 bg-slate-700 text-white shadow-lg hover:bg-slate-600"
    >
      <FileText size={13}/> Solutions
    </button>
  </div>
</div>
            
          </div>
        );
      })}
    </div>
  )}
</div>

            </div>
          </div>
        </div>
      </div>
      </>
  );
}












