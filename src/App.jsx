import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play, Pause, RotateCcw, Plus, Trash2, Mic, MicOff, Volume2, VolumeX,
  CheckCircle2, Circle, Flame, Target, BookOpen, Brain, Sparkles,
  Sun, Moon, Settings, Download, Upload, Send, X, Edit3, Calendar,
  Clock, Zap, AlertCircle, ChevronDown, ChevronUp, Share2, ShieldAlert,
  Music, Filter, Layers, MessageSquare, ArrowRight, RefreshCw
} from 'lucide-react';

// --- Safe Error Boundary ---
class StudyHubErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0d1025] text-white flex flex-col items-center justify-center p-6 text-center">
          <ShieldAlert className="w-12 h-12 text-amber-400 mb-3" />
          <h2 className="text-xl font-bold mb-2">Benkyo hit a tiny glitch</h2>
          <p className="text-sm text-slate-300 mb-4 max-w-sm">
            Don't worry, your saved study data is safe. Tap below to reload cleanly.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-2xl bg-cyan-500 text-slate-950 font-semibold"
          >
            Reload Benkyo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Defaults & Constants (Keeping legacy localStorage keys so saved data stays safe) ---
const DEFAULT_SUBJECTS = [
  { id: 'acc', name: 'Accountancy', chapters: 14, completed: 4, color: '#22d3ee' },
  { id: 'eco', name: 'Microeconomics', chapters: 10, completed: 3, color: '#a78bfa' },
  { id: 'stat', name: 'Statistics', chapters: 9, completed: 2, color: '#fbbf24' },
  { id: 'eng', name: 'English', chapters: 12, completed: 5, color: '#34d399' },
];

const COLOR_OPTIONS = ['#22d3ee', '#a78bfa', '#fbbf24', '#34d399', '#fb7185', '#60a5fa'];

const BUDDIES = [
  { id: 'nova', name: 'Nova', role: 'High-Energy Coach', pitch: 1.05, rate: 1.05, color: '#22d3ee', emoji: '⚡' },
  { id: 'hoot', name: 'Hoot', role: 'Calm Strategist', pitch: 0.9, rate: 0.95, color: '#a78bfa', emoji: '🦉' },
  { id: 'kora', name: 'Kora', role: 'Warm Companion', pitch: 1.15, rate: 1.0, color: '#fbbf24', emoji: '✨' },
];

const SAMPLE_MCQS = [
  { id: 'm1', subjectId: 'acc', q: 'Which accounting principle requires recording assets at historical cost?', options: ['Matching Principle', 'Cost Principle', 'Conservatism', 'Materiality'], answer: 1 },
  { id: 'm2', subjectId: 'eco', q: 'When marginal utility becomes zero, total utility is:', options: ['Zero', 'Minimum', 'Maximum', 'Negative'], answer: 2 },
  { id: 'm3', subjectId: 'stat', q: 'Which measure of central tendency is least affected by extreme values?', options: ['Mean', 'Median', 'Range', 'Variance'], answer: 1 },
];

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 9999;
  const match = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return 9999;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2] || '0', 10);
  const mer = (match[3] || '').toLowerCase();
  if (mer === 'pm' && h < 12) h += 12;
  if (mer === 'am' && h === 12) h = 0;
  return h * 60 + m;
}

function BenkyoApp() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('focus'); // focus | routine | subjects | radar | tutor
  const [subjects, setSubjects] = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyhub_subjects')) || DEFAULT_SUBJECTS; }
    catch { return DEFAULT_SUBJECTS; }
  });
  const [routine, setRoutine] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('studyhub_routine')) || [
        { id: 'r1', time: '05:30 AM', title: 'Morning Workout', category: 'Health', done: false },
        { id: 'r2', time: '05:20 PM', title: 'Tuition', category: 'Study', done: false },
        { id: 'r3', time: '06:30 PM', title: 'Boxing & Run', category: 'Health', done: false },
        { id: 'r4', time: '08:30 PM', title: 'Accountancy Revision', category: 'Study', done: false },
      ];
    } catch { return []; }
  });
  const [radarItems, setRadarItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyhub_radar')) || []; }
    catch { return []; }
  });
  const [streak, setStreak] = useState(() => {
    try { return Number(localStorage.getItem('studyhub_streak')) || 1; }
    catch { return 1; }
  });
  const [studyMinutesToday, setStudyMinutesToday] = useState(() => {
    try { return Number(localStorage.getItem('studyhub_mins')) || 0; }
    catch { return 0; }
  });

  // Focus Timer
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || 'acc');
  const [timerDuration, setTimerDuration] = useState(25 * 60);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  // Talking Buddy & Voice Chat
  const [activeBuddyId, setActiveBuddyId] = useState('nova');
  const [talkMode, setTalkMode] = useState('voice_bubble'); // voice_bubble | bubble | off
  const [autoQuietInFocus, setAutoQuietInFocus] = useState(true);
  const [bubbleText, setBubbleText] = useState('Ready to lock in? Tap mic or start focus!');
  const [isListening, setIsListening] = useState(false);
  const [showBuddyDrawer, setShowBuddyDrawer] = useState(false);

  // AI Tutor Chat
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Yo! Main Benkyo hoon. Koi doubt ho ya routine adjust karna ho toh seedha bolo ya mic tap karo.' }
  ]);
  const [isThinking, setIsThinking] = useState(false);

  // Custom Subject Form
  const [newSubName, setNewSubName] = useState('');
  const [newSubChapters, setNewSubChapters] = useState(10);
  const [newSubColor, setNewSubColor] = useState(COLOR_OPTIONS[0]);

  // Routine Parser / Editor / Adjust My Day
  const [quickRoutineText, setQuickRoutineText] = useState('');
  const [newSlotTime, setNewSlotTime] = useState('');
  const [newSlotTitle, setNewSlotTitle] = useState('');
  const [adjustOpen, setAdjustOpen] = useState(false);

  // Smart Radar & MCQ Test
  const [radarFilter, setRadarFilter] = useState('all');
  const [selectedRadarIds, setSelectedRadarIds] = useState([]);
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [mcqSubmitted, setMcqSubmitted] = useState(false);

  const fileInputRef = useRef(null);
  const activeBuddy = BUDDIES.find(b => b.id === activeBuddyId) || BUDDIES[0];

  // Persist to localStorage
  useEffect(() => { localStorage.setItem('studyhub_subjects', JSON.stringify(subjects)); }, [subjects]);
  useEffect(() => { localStorage.setItem('studyhub_routine', JSON.stringify(routine)); }, [routine]);
  useEffect(() => { localStorage.setItem('studyhub_radar', JSON.stringify(radarItems)); }, [radarItems]);
  useEffect(() => { localStorage.setItem('studyhub_streak', String(streak)); }, [streak]);
  useEffect(() => { localStorage.setItem('studyhub_mins', String(studyMinutesToday)); }, [studyMinutesToday]);

  // Timer tick
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          setIsRunning(false);
          const addedMins = Math.round(timerDuration / 60);
          setStudyMinutesToday(m => m + addedMins);
          triggerBuddySay(`Boom! ${addedMins} min session complete! Solid discipline.`, true);
          return timerDuration;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, timerDuration]);

  // --- Talking Buddy (Explicit voice picker + Android resume safety) ---
  const speakBuddy = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (talkMode !== 'voice_bubble') return;
    if (autoQuietInFocus && isRunning) return;

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(v => /en-IN/i.test(v.lang)) ||
        voices.find(v => /en/i.test(v.lang)) ||
        voices[0];
      if (preferred) utter.voice = preferred;
      utter.pitch = activeBuddy.pitch;
      utter.rate = activeBuddy.rate;
      window.speechSynthesis.speak(utter);
    } catch {
      // Fail silently on restricted sandboxes
    }
  };

  const triggerBuddySay = (text, forceVoice = false) => {
    if (talkMode === 'off') return;
    setBubbleText(text);
    if (forceVoice || (!autoQuietInFocus || !isRunning)) {
      speakBuddy(text);
    }
  };

  // --- Gemini API Call (reads VITE_GEMINI_API_KEY from Vercel env) ---
  const askAI = async (userPrompt) => {
    const cleanPrompt = userPrompt.trim();
    if (!cleanPrompt) return;

    setMessages(prev => [...prev, { role: 'user', text: cleanPrompt }]);
    setChatInput('');
    setIsThinking(true);

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    let reply = '';

    if (apiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                role: 'user',
                parts: [{
                  text: `You are ${activeBuddy.name}, a friendly, crisp, motivating study buddy inside the Benkyo app. Reply in 1-2 short natural sentences (Hinglish/English matching the user). User says: ${cleanPrompt}`
                }]
              }]
            })
          }
        );
        const data = await res.json();
        reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      } catch {
        reply = '';
      }
    }

    if (!reply) {
      reply = apiKey
        ? 'Network glitch lag raha hai, ek second baad phir try karo!'
        : `Suna! "${cleanPrompt}" — Abhi short focus sprint laga lo. (Tip: Live AI replies ke liye Vercel mein VITE_GEMINI_API_KEY add karo.)`;
    }

    setMessages(prev => [...prev, { role: 'assistant', text: reply }]);
    setIsThinking(false);
    triggerBuddySay(reply, true);
  };

  // --- Walkie-Talkie Voice Chat (Web Speech API with graceful fallback) ---
  const startVoiceChat = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      triggerBuddySay('Is browser mein mic support nahi hai, neeche type kar lo!');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListening(true);
      setBubbleText('Listening...');

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setIsListening(false);
        if (transcript) {
          askAI(transcript);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setBubbleText('Awaaz clear nahi aayi, dobara tap karke bolo!');
      };
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  // --- Super-Enhanced Routine Maker (Multi-activity parser + chronological sort) ---
  const handleParseRoutine = () => {
    if (!quickRoutineText.trim()) return;
    const chunks = quickRoutineText
      .split(/\b(?:and|or|aur|,|;|\+)\b/i)
      .map(s => s.trim())
      .filter(Boolean);

    const parsed = chunks.map((chunk, idx) => {
      const timeMatch = chunk.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
      const time = timeMatch ? timeMatch[1].toUpperCase() : 'TBD';
      const title = chunk.replace(timeMatch?.[0] || '', '').replace(/^[-–:\s]+|[-–:\s]+$/g, '').trim() || chunk;
      const isHealth = /gym|workout|run|boxing|exercise|walk/i.test(title);
      return {
        id: `rt_${Date.now()}_${idx}`,
        time,
        title: title.charAt(0).toUpperCase() + title.slice(1),
        category: isHealth ? 'Health' : 'Study',
        done: false,
      };
    });

    setRoutine(prev => [...prev, ...parsed].sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)));
    setQuickRoutineText('');
    triggerBuddySay(`${parsed.length} slot(s) sorted order mein add ho gaye!`);
  };

  const handleAddSingleSlot = () => {
    if (!newSlotTitle.trim()) return;
    const item = {
      id: `rt_${Date.now()}`,
      time: newSlotTime.trim() || '09:00 PM',
      title: newSlotTitle.trim(),
      category: 'Study',
      done: false,
    };
    setRoutine(prev => [...prev, item].sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)));
    setNewSlotTime('');
    setNewSlotTitle('');
  };

  const applyQuickAdjust = (type) => {
    if (type === 'tired') {
      setTimerDuration(15 * 60);
      setTimeLeft(15 * 60);
      setIsRunning(false);
      triggerBuddySay('Koi scene nahi! Timer 15 min light sprint par set kar diya.');
    } else if (type === 'busy') {
      setRoutine(prev => prev.map(r => r.done ? r : { ...r, category: r.category }));
      triggerBuddySay('Aaj sirf top 2 Study slots par focus karo, baaki kal dekhenge.');
    }
    setAdjustOpen(false);
  };

  // --- Custom Subject Manager ---
  const handleAddSubject = () => {
    if (!newSubName.trim()) return;
    const sub = {
      id: `sub_${Date.now()}`,
      name: newSubName.trim(),
      chapters: Math.max(1, Number(newSubChapters) || 10),
      completed: 0,
      color: newSubColor,
    };
    setSubjects(prev => [...prev, sub]);
    setNewSubName('');
    setNewSubChapters(10);
  };

  const handleDeleteSubject = (id) => {
    if (subjects.length <= 1) return;
    setSubjects(prev => prev.filter(s => s.id !== id));
    if (selectedSubjectId === id) setSelectedSubjectId(subjects.find(s => s.id !== id)?.id || '');
  };

  // --- Smart Radar ---
  const addWrongToRadar = (mcq) => {
    if (radarItems.some(r => r.id === mcq.id)) return;
    setRadarItems(prev => [...prev, { id: mcq.id, subjectId: mcq.subjectId, q: mcq.q, note: mcq.options[mcq.answer] }]);
    triggerBuddySay('Question Smart Radar mein save ho gaya!');
  };

  const filteredRadar = useMemo(() => {
    if (radarFilter === 'all') return radarItems;
    return radarItems.filter(r => r.subjectId === radarFilter);
  }, [radarItems, radarFilter]);

  const deleteSelectedRadar = () => {
    setRadarItems(prev => prev.filter(r => !selectedRadarIds.includes(r.id)));
    setSelectedRadarIds([]);
  };

  // --- Backup Export / Import ---
  const exportBackup = () => {
    const payload = { app: 'Benkyo', exportedAt: new Date().toISOString(), subjects, routine, radarItems, streak, studyMinutesToday };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `benkyo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (Array.isArray(data.subjects)) setSubjects(data.subjects);
        if (Array.isArray(data.routine)) setRoutine(data.routine);
        if (Array.isArray(data.radarItems)) setRadarItems(data.radarItems);
        triggerBuddySay('Backup successfully restore ho gaya!');
      } catch {
        triggerBuddySay('Backup file valid JSON nahi thi.');
      }
    };
    reader.readAsText(file);
  };

  const cardBg = darkMode
    ? 'bg-[#151a38]/90 border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
    : 'bg-white/90 border-slate-200 shadow-lg';

  return (
    <div className={`min-h-screen transition-colors ${darkMode ? 'bg-[#0d1025] text-white' : 'bg-slate-100 text-slate-900'} pb-28`}>
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#0d1025]/80 border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-600 flex items-center justify-center font-black text-slate-950 shadow-lg shadow-cyan-500/20">
            B
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight tracking-tight text-white">Benkyo</h1>
            <p className="text-[11px] text-cyan-300/90 flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-400" /> {streak}d streak • {studyMinutesToday}m today
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={exportBackup} title="Backup JSON" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200">
            <Download className="w-4 h-4" />
          </button>
          <button onClick={() => fileInputRef.current?.click()} title="Restore JSON" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200">
            <Upload className="w-4 h-4" />
          </button>
          <input ref={fileInputRef} type="file" accept="application/json" onChange={importBackup} className="hidden" />
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200">
            {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* FOCUS TAB */}
        {activeTab === 'focus' && (
          <div className={`rounded-3xl border p-5 ${cardBg} space-y-5`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" /> Focus Timer
              </span>
              <select
                value={selectedSubjectId}
                onChange={e => setSelectedSubjectId(e.target.value)}
                className="text-xs bg-white/10 border border-white/10 rounded-xl px-3 py-1.5 text-white outline-none"
              >
                {subjects.map(s => <option key={s.id} value={s.id} className="bg-slate-900">{s.name}</option>)}
              </select>
            </div>

            <div className="text-center py-4">
              <div className="text-6xl font-black tracking-tight tabular-nums bg-gradient-to-b from-white to-cyan-300 bg-clip-text text-transparent">
                {formatTime(timeLeft)}
              </div>
              <div className="flex justify-center gap-2 mt-4">
                {[15, 25, 45, 60].map(mins => (
                  <button
                    key={mins}
                    onClick={() => { setIsRunning(false); setTimerDuration(mins * 60); setTimeLeft(mins * 60); }}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold border transition ${
                      timerDuration === mins * 60
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  setIsRunning(r => {
                    if (!r) triggerBuddySay('Lock in mode ON! Main shant rahunga jab tak tum bulao.');
                    return !r;
                  });
                }}
                className="flex-1 max-w-[180px] py-3.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-bold flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25"
              >
                {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                {isRunning ? 'Pause' : 'Start Focus'}
              </button>
              <button
                onClick={() => { setIsRunning(false); setTimeLeft(timerDuration); }}
                className="p-3.5 rounded-2xl bg-white/10 hover:bg-white/15"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* ROUTINE TAB */}
        {activeTab === 'routine' && (
          <div className="space-y-4">
            <div className={`rounded-3xl border p-4 ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-cyan-400" /> Smart Routine Maker
                </h2>
                <button
                  onClick={() => setAdjustOpen(!adjustOpen)}
                  className="text-[11px] px-2.5 py-1 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 font-semibold"
                >
                  Adjust My Day
                </button>
              </div>

              {adjustOpen && (
                <div className="flex gap-2 p-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/20">
                  <button onClick={() => applyQuickAdjust('tired')} className="flex-1 text-xs py-2 rounded-xl bg-white/10 font-semibold">Low Energy (15m)</button>
                  <button onClick={() => applyQuickAdjust('busy')} className="flex-1 text-xs py-2 rounded-xl bg-white/10 font-semibold">Busy Day Mode</button>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={quickRoutineText}
                  onChange={e => setQuickRoutineText(e.target.value)}
                  placeholder='e.g. Tuition 5:20 PM or boxing 6:30 PM'
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button onClick={handleParseRoutine} className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs">
                  Parse
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  value={newSlotTime}
                  onChange={e => setNewSlotTime(e.target.value)}
                  placeholder="Time (09:00 PM)"
                  className="w-28 bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs outline-none"
                />
                <input
                  value={newSlotTitle}
                  onChange={e => setNewSlotTitle(e.target.value)}
                  placeholder="Activity name"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs outline-none"
                />
                <button onClick={handleAddSingleSlot} className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {routine.map(item => (
                <div key={item.id} className={`rounded-2xl border px-3.5 py-3 flex items-center justify-between ${cardBg}`}>
                  <button
                    onClick={() => setRoutine(prev => prev.map(r => r.id === item.id ? { ...r, done: !r.done } : r))}
                    className="flex items-center gap-3 text-left flex-1"
                  >
                    {item.done ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /> : <Circle className="w-5 h-5 text-slate-400 shrink-0" />}
                    <div>
                      <p className={`text-sm font-semibold ${item.done ? 'line-through opacity-50' : ''}`}>{item.title}</p>
                      <p className="text-[11px] text-cyan-300">{item.time} • {item.category}</p>
                    </div>
                  </button>
                  <button onClick={() => setRoutine(prev => prev.filter(r => r.id !== item.id))} className="p-1.5 text-slate-400 hover:text-rose-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUBJECTS TAB */}
        {activeTab === 'subjects' && (
          <div className="space-y-4">
            <div className={`rounded-3xl border p-4 ${cardBg} space-y-3`}>
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-cyan-400" /> Add Custom Subject
              </h2>
              <div className="flex gap-2">
                <input
                  value={newSubName}
                  onChange={e => setNewSubName(e.target.value)}
                  placeholder="Subject name"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  value={newSubChapters}
                  onChange={e => setNewSubChapters(e.target.value)}
                  className="w-16 bg-white/5 border border-white/10 rounded-xl px-2 py-2 text-xs outline-none text-center"
                />
                <button onClick={handleAddSubject} className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs">
                  Add
                </button>
              </div>
              <div className="flex gap-2">
                {COLOR_OPTIONS.map(c => (
                  <button
                    key={c}
                    onClick={() => setNewSubColor(c)}
                    className={`w-6 h-6 rounded-full border-2 ${newSubColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {subjects.map(s => {
                const pct = Math.round((s.completed / s.chapters) * 100);
                return (
                  <div key={s.id} className={`rounded-2xl border p-3.5 ${cardBg} space-y-2`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="font-semibold text-sm">{s.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-300">{s.completed}/{s.chapters} ch</span>
                        <button
                          onClick={() => setSubjects(prev => prev.map(x => x.id === s.id ? { ...x, completed: Math.min(x.chapters, x.completed + 1) } : x))}
                          className="p-1 rounded-lg bg-white/10 text-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDeleteSubject(s.id)} className="p-1 text-slate-400 hover:text-rose-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: s.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SMART RADAR TAB */}
        {activeTab === 'radar' && (
          <div className="space-y-4">
            <div className={`rounded-3xl border p-4 ${cardBg} space-y-3`}>
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-400" /> Quick MCQ Check
              </h2>
              {SAMPLE_MCQS.map(mcq => (
                <div key={mcq.id} className="p-3 rounded-2xl bg-white/5 space-y-2">
                  <p className="text-xs font-semibold">{mcq.q}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {mcq.options.map((opt, idx) => {
                      const picked = mcqAnswers[mcq.id] === idx;
                      const isCorrect = mcqSubmitted && idx === mcq.answer;
                      const isWrong = mcqSubmitted && picked && idx !== mcq.answer;
                      return (
                        <button
                          key={opt}
                          onClick={() => setMcqAnswers(prev => ({ ...prev, [mcq.id]: idx }))}
                          className={`text-[11px] px-2.5 py-1.5 rounded-xl border text-left transition ${
                            isCorrect ? 'bg-emerald-500/30 border-emerald-400' :
                            isWrong ? 'bg-rose-500/30 border-rose-400' :
                            picked ? 'bg-cyan-500/30 border-cyan-400' : 'bg-white/5 border-white/10'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {mcqSubmitted && mcqAnswers[mcq.id] !== mcq.answer && (
                    <button
                      onClick={() => addWrongToRadar(mcq)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold"
                    >
                      + Add to Smart Radar
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => setMcqSubmitted(true)}
                className="w-full py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs"
              >
                Submit Test
              </button>
            </div>

            <div className={`rounded-3xl border p-4 ${cardBg} space-y-3`}>
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm">Smart Radar ({filteredRadar.length})</h2>
                {selectedRadarIds.length > 0 && (
                  <button onClick={deleteSelectedRadar} className="text-[11px] text-rose-400 font-semibold">
                    Delete ({selectedRadarIds.length})
                  </button>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setRadarFilter('all')}
                  className={`text-[11px] px-2.5 py-1 rounded-full border shrink-0 ${radarFilter === 'all' ? 'bg-cyan-400 text-slate-950 font-bold' : 'border-white/15'}`}
                >
                  All
                </button>
                {subjects.map(s => (
                  <button
                    key={s.id}
                    onClick={() => setRadarFilter(s.id)}
                    className={`text-[11px] px-2.5 py-1 rounded-full border shrink-0 ${radarFilter === s.id ? 'bg-cyan-400 text-slate-950 font-bold' : 'border-white/15'}`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              {filteredRadar.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">Radar clean hai! Koi weak question add nahi hua.</p>
              ) : (
                filteredRadar.map(item => (
                  <div key={item.id} className="p-2.5 rounded-xl bg-white/5 flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedRadarIds.includes(item.id)}
                      onChange={e =>
                        setSelectedRadarIds(prev => e.target.checked ? [...prev, item.id] : prev.filter(x => x !== item.id))
                      }
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <p className="text-xs font-medium">{item.q}</p>
                      <p className="text-[11px] text-emerald-300 mt-0.5">Ans: {item.note}</p>
                    </div>
                    <button
                      onClick={() => { setActiveTab('tutor'); askAI(`Explain briefly: ${item.q}`); }}
                      className="text-[10px] px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 shrink-0"
                    >
                      Ask Buddy
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* AI TUTOR TAB */}
        {activeTab === 'tutor' && (
          <div className={`rounded-3xl border p-4 ${cardBg} flex flex-col h-[62vh]`}>
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-auto bg-cyan-400 text-slate-950 font-medium'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {isThinking && <p className="text-xs text-cyan-300 animate-pulse">Thinking...</p>}
            </div>
            <div className="pt-3 flex items-center gap-2 border-t border-white/10 mt-2">
              <button
                onClick={startVoiceChat}
                className={`p-2.5 rounded-xl shrink-0 ${isListening ? 'bg-rose-500 animate-pulse' : 'bg-cyan-400/20 text-cyan-300'}`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && askAI(chatInput)}
                placeholder="Ask Benkyo..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button onClick={() => askAI(chatInput)} className="p-2.5 rounded-xl bg-cyan-400 text-slate-950">
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Floating Talking Buddy + Walkie-Talkie Mic */}
      <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2">
        {showBuddyDrawer && (
          <div className="w-64 rounded-2xl bg-[#151a38]/95 border border-white/15 p-3 shadow-2xl space-y-2.5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300">{activeBuddy.emoji} {activeBuddy.name} Studio</span>
              <button onClick={() => setShowBuddyDrawer(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-[11px] bg-white/5 rounded-xl p-2 text-slate-200">{bubbleText}</p>
            <div className="flex gap-1.5">
              {BUDDIES.map(b => (
                <button
                  key={b.id}
                  onClick={() => setActiveBuddyId(b.id)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-semibold border ${activeBuddyId === b.id ? 'bg-cyan-400 text-slate-950' : 'border-white/15'}`}
                >
                  {b.name}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span>Talk Mode</span>
              <select
                value={talkMode}
                onChange={e => setTalkMode(e.target.value)}
                className="bg-slate-900 border border-white/15 rounded-lg px-2 py-0.5 text-[11px]"
              >
                <option value="voice_bubble">Voice + Bubble</option>
                <option value="bubble">Bubble Only</option>
                <option value="off">Off</option>
              </select>
            </div>
            <label className="flex items-center justify-between text-[11px]">
              <span>Auto-Quiet in Focus</span>
              <input type="checkbox" checked={autoQuietInFocus} onChange={e => setAutoQuietInFocus(e.target.checked)} />
            </label>
            <button
              onClick={() => triggerBuddySay(`Hey! Main ${activeBuddy.name} hoon. Voice ekdum sharp chal rahi hai!`, true)}
              className="w-full py-1.5 rounded-xl bg-cyan-400/20 text-cyan-300 text-[11px] font-semibold"
            >
              Test Voice
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={startVoiceChat}
            title="Walkie-Talkie Voice Chat"
            className={`w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition ${
              isListening ? 'bg-rose-500 ring-4 ring-rose-500/40 animate-pulse' : 'bg-cyan-400 text-slate-950'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setShowBuddyDrawer(v => !v)}
            className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center text-xl shadow-xl border-2 border-white/20"
          >
            {activeBuddy.emoji}
          </button>
        </div>
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0d1025]/95 backdrop-blur-xl border-t border-white/10 px-2 py-2">
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {[
            { id: 'focus', label: 'Focus', icon: Clock },
            { id: 'routine', label: 'Routine', icon: Calendar },
            { id: 'subjects', label: 'Subjects', icon: BookOpen },
            { id: 'radar', label: 'Radar', icon: Zap },
            { id: 'tutor', label: 'Buddy', icon: MessageSquare },
          ].map(t => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition ${
                  active ? 'text-cyan-300 bg-white/10' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <StudyHubErrorBoundary>
      <BenkyoApp />
    </StudyHubErrorBoundary>
  );
}
