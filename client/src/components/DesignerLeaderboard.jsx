import React, { useState, useMemo } from 'react';
import { 
  Trophy, Medal, Crown, Flame, Zap, Award, Target, TrendingUp, 
  Clock, CheckCircle2, User, Sparkles, Star, ArrowUp, ArrowRight, ShieldCheck, ChevronRight
} from 'lucide-react';

// UTC date parser avoiding double timezone offsets
const parseUtcDate = (dateStr) => {
  if (!dateStr) return null;
  if (typeof dateStr === 'string') {
    let s = dateStr.trim();
    if (!s.endsWith('Z') && !s.includes('+')) {
      s = s.replace(' ', 'T') + 'Z';
    }
    return new Date(s);
  }
  return new Date(dateStr);
};

// Local calendar date string (YYYY-MM-DD)
const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Time formatting helper
const formatSeconds = (sec = 0) => {
  if (!sec || sec <= 0) return '00m 00s';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
};

const formatHoursBrief = (sec = 0) => {
  if (!sec || sec <= 0) return '0.0h';
  const hrs = sec / 3600;
  return `${hrs.toFixed(1)}h`;
};

export default function DesignerLeaderboard({ 
  currentDesigner, 
  designers = [], 
  tasks = [], 
  theme = 'dark',
  onSelectDesigner = null
}) {
  const isLight = theme === 'light';
  const [timeframe, setTimeframe] = useState('today'); // 'today' | 'week' | 'month' | 'all'

  const todayStr = useMemo(() => getLocalDateString(), []);

  // Week range (Monday to Sunday)
  const weekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      start: getLocalDateString(monday),
      end: getLocalDateString(sunday)
    };
  }, []);

  // Month range
  const monthRange = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    return {
      start: getLocalDateString(firstDay),
      end: getLocalDateString(lastDay)
    };
  }, []);

  // Calculate live active seconds for a single task
  const getTaskActiveSeconds = (task) => {
    if (!task) return 0;
    let total = task.total_active_seconds || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      const startD = parseUtcDate(task.updated_at);
      if (startD && !isNaN(startD.getTime())) {
        const delta = Math.floor((Date.now() - startD.getTime()) / 1000);
        if (delta > 0) total += delta;
      }
    }
    return total;
  };

  // Calculate active seconds for a task within [startDate, endDate]
  const getTaskActiveSecondsForRange = (task, startDate, endDate) => {
    if (!task) return 0;
    const logs = task.time_logs || [];
    if (logs.length > 0) {
      let total = 0;
      logs.forEach(log => {
        if (!log.start_time) return;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return;
        const dStr = getLocalDateString(logD);
        if (dStr >= startDate && dStr <= endDate) {
          let dur = log.duration_seconds || 0;
          if (!log.end_time && task.timer_status === 'running') {
            dur += Math.max(0, Math.floor((Date.now() - logD.getTime()) / 1000));
          }
          total += dur;
        }
      });
      return total;
    }
    const taskD = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
    if (taskD && taskD >= startDate && taskD <= endDate) {
      return getTaskActiveSeconds(task);
    }
    return 0;
  };

  // Build ranked leaderboard dataset
  const leaderboard = useMemo(() => {
    // Only include real designers
    const designerList = (designers && designers.length > 0)
      ? designers.filter(d => !d.role || d.role.toLowerCase() === 'designer')
      : [];

    const computed = designerList.map((d) => {
      const dTasks = tasks.filter(t => Number(t.user_id) === Number(d.id));

      let seconds = 0;
      let completedCount = 0;
      let pendingCount = 0;

      if (timeframe === 'today') {
        seconds = dTasks.reduce((sum, t) => sum + getTaskActiveSecondsForRange(t, todayStr, todayStr), 0);
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          if (t.completed_at) {
            const compD = parseUtcDate(t.completed_at);
            return compD && getLocalDateString(compD) === todayStr;
          }
          return t.task_date === todayStr;
        }).length;
        pendingCount = dTasks.filter(t => t.status !== 'completed' && t.task_date <= todayStr).length;
      } else if (timeframe === 'week') {
        seconds = dTasks.reduce((sum, t) => sum + getTaskActiveSecondsForRange(t, weekRange.start, weekRange.end), 0);
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          const compDate = t.completed_at ? getLocalDateString(parseUtcDate(t.completed_at)) : t.task_date;
          return compDate >= weekRange.start && compDate <= weekRange.end;
        }).length;
        pendingCount = dTasks.filter(t => t.status !== 'completed').length;
      } else if (timeframe === 'month') {
        seconds = dTasks.reduce((sum, t) => sum + getTaskActiveSecondsForRange(t, monthRange.start, monthRange.end), 0);
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          const compDate = t.completed_at ? getLocalDateString(parseUtcDate(t.completed_at)) : t.task_date;
          return compDate >= monthRange.start && compDate <= monthRange.end;
        }).length;
        pendingCount = dTasks.filter(t => t.status !== 'completed').length;
      } else {
        // 'all'
        seconds = dTasks.reduce((sum, t) => sum + getTaskActiveSeconds(t), 0);
        completedCount = dTasks.filter(t => t.status === 'completed').length;
        pendingCount = dTasks.filter(t => t.status !== 'completed').length;
      }

      const runningTask = dTasks.find(t => t.timer_status === 'running');
      const isLiveWorking = Boolean(runningTask);
      const isPaused = !isLiveWorking && dTasks.some(t => t.timer_status === 'paused');

      return {
        ...d,
        seconds,
        completedCount,
        pendingCount,
        totalTasks: dTasks.length,
        isLiveWorking,
        runningTaskTitle: runningTask?.title || null,
        isPaused,
        isSelf: currentDesigner && Number(d.id) === Number(currentDesigner.id)
      };
    });

    // Rank sorting: seconds descending, then completedCount descending, then name
    computed.sort((a, b) => {
      if (b.seconds !== a.seconds) return b.seconds - a.seconds;
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      return a.name.localeCompare(b.name);
    });

    // Assign rank positions
    return computed.map((entry, idx) => ({
      ...entry,
      rank: idx + 1
    }));
  }, [designers, tasks, timeframe, todayStr, weekRange, monthRange, currentDesigner]);

  // Max seconds for progress bar baseline
  const maxActiveSeconds = useMemo(() => {
    const max = Math.max(...leaderboard.map(d => d.seconds), 0);
    return max > 0 ? max : 3600; // at least 1h baseline
  }, [leaderboard]);

  // Current logged in designer entry and comparative insights
  const myEntry = useMemo(() => {
    return leaderboard.find(d => d.isSelf) || null;
  }, [leaderboard]);

  const top3 = useMemo(() => {
    return leaderboard.slice(0, 3);
  }, [leaderboard]);

  // Overall studio totals in selected period
  const studioSummary = useMemo(() => {
    const totalSecs = leaderboard.reduce((acc, d) => acc + d.seconds, 0);
    const totalDelivered = leaderboard.reduce((acc, d) => acc + d.completedCount, 0);
    const activeOnClock = leaderboard.filter(d => d.isLiveWorking).length;
    const avgSecs = leaderboard.length > 0 ? Math.round(totalSecs / leaderboard.length) : 0;
    return { totalSecs, totalDelivered, activeOnClock, avgSecs };
  }, [leaderboard]);

  // Comparative motivation message for the logged-in designer
  const motivationInsight = useMemo(() => {
    if (!myEntry) return null;
    const myRank = myEntry.rank;

    if (myRank === 1) {
      const runnerUp = leaderboard[1];
      if (runnerUp && runnerUp.seconds > 0) {
        const leadSecs = myEntry.seconds - runnerUp.seconds;
        return {
          type: 'gold',
          icon: Trophy,
          title: "You're Leading the Studio Leaderboard! 👑",
          desc: `You hold 1st Place with a lead of ${formatSeconds(leadSecs)} ahead of ${runnerUp.name}. Maintain your focus!`
        };
      }
      return {
        type: 'gold',
        icon: Crown,
        title: "You're in 1st Place! 🏆",
        desc: "You have logged the most productive hours in the studio for this timeframe. Keep up the high velocity!"
      };
    }

    if (myRank === 2) {
      const leader = leaderboard[0];
      const gapSecs = Math.max(0, leader.seconds - myEntry.seconds);
      return {
        type: 'silver',
        icon: Zap,
        title: "You're in 2nd Place — Fighting for Gold! 🥈",
        desc: `You are only ${formatSeconds(gapSecs)} behind ${leader.name}. A solid work sprint can propel you to #1!`
      };
    }

    if (myRank === 3) {
      const secondPlace = leaderboard[1];
      const gapToSecond = Math.max(0, secondPlace.seconds - myEntry.seconds);
      return {
        type: 'bronze',
        icon: Medal,
        title: "You're on the Podium in 3rd Place! 🥉",
        desc: `You're holding a medal spot! Only ${formatSeconds(gapToSecond)} behind 2nd place ${secondPlace.name}.`
      };
    }

    // Rank 4 or lower
    const podiumSpot = leaderboard[2];
    if (podiumSpot) {
      const gapToPodium = Math.max(0, podiumSpot.seconds - myEntry.seconds);
      return {
        type: 'climbing',
        icon: Flame,
        title: `You are Ranked #${myRank} in the Team! 🚀`,
        desc: `You need ${formatSeconds(gapToPodium)} of productive work to reach the Top 3 Podium (currently held by ${podiumSpot.name}). Climb up!`
      };
    }

    return {
      type: 'climbing',
      icon: TrendingUp,
      title: `Ranked #${myRank} in the Team`,
      desc: "Track your live hours and deliver tasks to rise through the studio standings!"
    };
  }, [myEntry, leaderboard]);

  return (
    <div className="space-y-6">

      {/* 1. Header & Timeframe Switcher Ribbon */}
      <div className={`p-5 rounded-3xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition ${
        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center font-extrabold shadow-md shadow-amber-500/20 shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Studio Productivity Leaderboard
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Live Rankings
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Rankings based on active stopwatch production time & completed task deliveries
            </p>
          </div>
        </div>

        {/* Timeframe Pill Tabs */}
        <div className={`p-1 rounded-2xl border flex items-center space-x-1 self-start md:self-auto shrink-0 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <button
            type="button"
            onClick={() => setTimeframe('today')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ${
              timeframe === 'today'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Today's Sprint</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('week')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ${
              timeframe === 'week'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>This Week</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('month')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ${
              timeframe === 'month'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>This Month</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ${
              timeframe === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>All-Time</span>
          </button>
        </div>
      </div>

      {/* 2. Personal Motivation & Position Spotlight Banner */}
      {myEntry && motivationInsight && (
        <div className={`relative overflow-hidden p-6 rounded-3xl border shadow-lg transition-all ${
          myEntry.rank === 1
            ? isLight
              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/50 to-amber-100/40 border-amber-300'
              : 'bg-gradient-to-r from-amber-950/40 via-[#161b22] to-amber-950/30 border-amber-500/50 shadow-amber-500/10'
            : myEntry.rank <= 3
            ? isLight
              ? 'bg-gradient-to-r from-blue-50 via-indigo-50/40 to-slate-50 border-blue-200'
              : 'bg-gradient-to-r from-blue-950/40 via-[#161b22] to-slate-900 border-blue-500/40'
            : isLight
            ? 'bg-gradient-to-r from-slate-50 via-white to-purple-50/30 border-slate-200'
            : 'bg-gradient-to-r from-[#1c2128] via-[#161b22] to-[#21262d] border-[#30363d]'
        }`}>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start space-x-4">
              {/* Rank Position Badge */}
              <div className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center font-heading font-black shrink-0 border shadow-md ${
                myEntry.rank === 1
                  ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 border-amber-300'
                  : myEntry.rank === 2
                  ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 border-slate-100'
                  : myEntry.rank === 3
                  ? 'bg-gradient-to-br from-amber-600 to-amber-800 text-white border-amber-500/50'
                  : 'bg-blue-600 text-white border-blue-400'
              }`}>
                <span className="text-[10px] uppercase font-bold tracking-wider leading-none">RANK</span>
                <span className="text-2xl leading-none font-black mt-0.5">#{myEntry.rank}</span>
              </div>

              <div>
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-blue-600 text-white shadow-sm">
                    Your Performance Spotlight
                  </span>
                  {myEntry.isLiveWorking && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse flex items-center space-x-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      <span>Live on Clock</span>
                    </span>
                  )}
                  {myEntry.isPaused && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Work Paused
                    </span>
                  )}
                </div>

                <h4 className={`text-lg md:text-xl font-heading font-black mt-1.5 ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  {motivationInsight.title}
                </h4>

                <p className={`text-xs md:text-sm mt-0.5 font-medium max-w-2xl leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}>
                  {motivationInsight.desc}
                </p>
              </div>
            </div>

            {/* Current Designer Key Metrics Pill Box */}
            <div className={`p-4 rounded-2xl border flex items-center space-x-6 shrink-0 shadow-sm ${
              isLight ? 'bg-white/90 border-slate-200' : 'bg-[#0d1117]/80 border-[#30363d]'
            }`}>
              <div>
                <div className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
                  Productive Hours
                </div>
                <div className="text-xl font-heading font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight">
                  {formatSeconds(myEntry.seconds)}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {formatHoursBrief(myEntry.seconds)} total on tasks
                </div>
              </div>

              <div className="border-l border-slate-200 dark:border-slate-800 pl-6">
                <div className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
                  Delivered
                </div>
                <div className="text-xl font-heading font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                  {myEntry.completedCount} tasks
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {myEntry.pendingCount} currently queued
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Top 3 Olympic-Style Podium Cards */}
      {top3.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-heading font-black text-sm uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Studio Podium Leaders</span>
            </h4>
            <span className="text-xs text-slate-400 font-medium">
              Top 3 Most Productive Designers
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            
            {/* Rank 2 (Silver) — Shown on Left */}
            {top3[1] && (
              <div className={`p-5 rounded-3xl border flex flex-col justify-between transition-all hover:scale-[1.01] shadow-md md:order-1 ${
                top3[1].isSelf ? 'ring-2 ring-blue-500' : ''
              } ${
                isLight 
                  ? 'bg-gradient-to-b from-slate-50 via-white to-slate-100/70 border-slate-300' 
                  : 'bg-gradient-to-b from-[#1c2128] via-[#161b22] to-[#12161b] border-slate-600/70'
              }`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-300 text-slate-900 border border-slate-400 flex items-center space-x-1 shadow-sm">
                    <Medal className="w-3 h-3 text-slate-700" />
                    <span>#2 Silver</span>
                  </span>
                  {top3[1].isLiveWorking && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500 text-white animate-pulse">
                      Live on Clock
                    </span>
                  )}
                  {top3[1].isSelf && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-600 text-white uppercase">
                      YOU
                    </span>
                  )}
                </div>

                <div className="text-center py-2 space-y-1">
                  <div className="w-14 h-14 rounded-2xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-xl flex items-center justify-center mx-auto border-2 border-slate-300 dark:border-slate-500 shadow-sm">
                    {top3[1].name.charAt(0)}
                  </div>
                  <h5 className="font-heading font-black text-base mt-2 truncate">
                    {top3[1].name}
                  </h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                    {top3[1].specialization || 'Graphic Designer'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-[#30363d] mt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Productive Time:</span>
                    <span className="font-mono font-black text-amber-600 dark:text-amber-400">
                      {formatSeconds(top3[1].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Tasks Delivered:</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {top3[1].completedCount} completed
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Rank 1 (Gold) — Center, Elevated */}
            {top3[0] && (
              <div className={`p-6 rounded-3xl border-2 flex flex-col justify-between transition-all hover:scale-[1.02] shadow-xl md:order-2 ${
                top3[0].isSelf ? 'ring-4 ring-amber-400/40' : ''
              } ${
                isLight
                  ? 'bg-gradient-to-b from-amber-50/90 via-white to-amber-100/60 border-amber-400 shadow-amber-500/10'
                  : 'bg-gradient-to-b from-amber-950/60 via-[#161b22] to-amber-950/40 border-amber-400/80 shadow-amber-500/20'
              }`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 border border-amber-300 flex items-center space-x-1.5 shadow-md">
                    <Crown className="w-3.5 h-3.5" />
                    <span>#1 Gold Champion</span>
                  </span>
                  {top3[0].isLiveWorking && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500 text-white animate-pulse">
                      Live on Clock
                    </span>
                  )}
                  {top3[0].isSelf && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white uppercase shadow-sm">
                      YOU
                    </span>
                  )}
                </div>

                <div className="text-center py-3 space-y-1.5">
                  <div className="relative inline-block">
                    <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-black text-2xl flex items-center justify-center mx-auto border-4 border-amber-300 shadow-lg">
                      {top3[0].name.charAt(0)}
                    </div>
                    <span className="absolute -top-3 -right-2 text-xl">👑</span>
                  </div>
                  <h5 className="font-heading font-black text-lg md:text-xl mt-2 truncate">
                    {top3[0].name}
                  </h5>
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-bold truncate">
                    {top3[0].specialization || 'Lead Graphic Designer'}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-amber-300/40 dark:border-amber-700/40 mt-2 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">Production Time:</span>
                    <span className="font-mono font-black text-base text-amber-600 dark:text-amber-400">
                      {formatSeconds(top3[0].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">Tasks Delivered:</span>
                    <span className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{top3[0].completedCount} completed</span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Rank 3 (Bronze) — Shown on Right */}
            {top3[2] && (
              <div className={`p-5 rounded-3xl border flex flex-col justify-between transition-all hover:scale-[1.01] shadow-md md:order-3 ${
                top3[2].isSelf ? 'ring-2 ring-blue-500' : ''
              } ${
                isLight 
                  ? 'bg-gradient-to-b from-amber-50/40 via-white to-orange-50/50 border-amber-700/30' 
                  : 'bg-gradient-to-b from-amber-950/20 via-[#161b22] to-[#12161b] border-amber-800/40'
              }`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-700 text-white border border-amber-600 flex items-center space-x-1 shadow-sm">
                    <Medal className="w-3 h-3 text-amber-300" />
                    <span>#3 Bronze</span>
                  </span>
                  {top3[2].isLiveWorking && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500 text-white animate-pulse">
                      Live on Clock
                    </span>
                  )}
                  {top3[2].isSelf && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-600 text-white uppercase">
                      YOU
                    </span>
                  )}
                </div>

                <div className="text-center py-2 space-y-1">
                  <div className="w-14 h-14 rounded-2xl bg-amber-800/30 text-amber-600 dark:text-amber-400 font-black text-xl flex items-center justify-center mx-auto border-2 border-amber-700/50 shadow-sm">
                    {top3[2].name.charAt(0)}
                  </div>
                  <h5 className="font-heading font-black text-base mt-2 truncate">
                    {top3[2].name}
                  </h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                    {top3[2].specialization || 'Graphic Designer'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-[#30363d] mt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Productive Time:</span>
                    <span className="font-mono font-black text-amber-600 dark:text-amber-400">
                      {formatSeconds(top3[2].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Tasks Delivered:</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {top3[2].completedCount} completed
                    </span>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* 4. Full Studio Rankings Table */}
      <div className={`rounded-3xl border overflow-hidden shadow-sm ${
        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        <div className={`p-4 border-b flex items-center justify-between gap-3 ${
          isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <h4 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Full Studio Standings
            </h4>
            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              {leaderboard.length} Designers
            </span>
          </div>

          <div className="text-xs text-slate-400 font-medium hidden sm:block">
            Ranked by productive work hours logged
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b text-[11px] font-heading font-extrabold uppercase tracking-wider ${
                isLight ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-[#1c2128] text-slate-400 border-[#30363d]'
              }`}>
                <th className="py-3 px-4 w-20 text-center">Rank</th>
                <th className="py-3 px-4">Designer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 w-64">Productive Time & Share</th>
                <th className="py-3 px-4 text-center">Delivered</th>
                <th className="py-3 px-4 text-center">Queued</th>
                <th className="py-3 px-4">Achievements</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                    No designer records found.
                  </td>
                </tr>
              ) : (
                leaderboard.map((d) => {
                  const pct = maxActiveSeconds > 0 ? Math.round((d.seconds / maxActiveSeconds) * 100) : 0;
                  const isCurrent = d.isSelf;

                  return (
                    <tr 
                      key={d.id}
                      onClick={() => onSelectDesigner && onSelectDesigner(d)}
                      className={`transition cursor-pointer ${
                        isCurrent 
                          ? isLight 
                            ? 'bg-blue-50/70 hover:bg-blue-100/70 font-semibold ring-1 ring-blue-400/30' 
                            : 'bg-blue-950/20 hover:bg-blue-950/40 font-semibold ring-1 ring-blue-500/40'
                          : isLight 
                          ? 'hover:bg-slate-50/80 text-slate-800' 
                          : 'hover:bg-[#21262d]/60 text-[#e6edf3]'
                      }`}
                    >
                      {/* Rank Position */}
                      <td className="py-3.5 px-4 text-center align-middle">
                        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-xl font-heading font-black text-xs shadow-sm ${
                          d.rank === 1
                            ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 ring-2 ring-amber-300'
                            : d.rank === 2
                            ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 ring-2 ring-slate-300'
                            : d.rank === 3
                            ? 'bg-gradient-to-br from-amber-700 to-amber-900 text-white ring-2 ring-amber-600'
                            : isLight 
                            ? 'bg-slate-100 text-slate-600 border border-slate-200' 
                            : 'bg-[#21262d] text-slate-300 border border-[#30363d]'
                        }`}>
                          {d.rank === 1 ? '🥇' : d.rank === 2 ? '🥈' : d.rank === 3 ? '🥉' : `#${d.rank}`}
                        </span>
                      </td>

                      {/* Designer Name & Specialization */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center space-x-2.5">
                          <div className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 border ${
                            d.rank === 1
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-400/40'
                              : isLight ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-300 border-[#30363d]'
                          }`}>
                            {d.name.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="font-extrabold text-sm leading-tight">
                                {d.name}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.2 rounded-full text-[9px] font-black uppercase bg-blue-600 text-white shadow-sm animate-pulse">
                                  YOU
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {d.specialization || 'Graphic Designer'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Live Status */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        {d.isLiveWorking ? (
                          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white shadow-sm animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                            <span>Live on Clock</span>
                          </span>
                        ) : d.isPaused ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <span>Paused</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-[#21262d]">
                            <span>Idle / Ready</span>
                          </span>
                        )}
                      </td>

                      {/* Productive Time & Relative Progress Bar */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-xs">
                              {formatSeconds(d.seconds)}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {pct}%
                            </span>
                          </div>
                          <div className={`w-full h-2 rounded-full overflow-hidden ${
                            isLight ? 'bg-slate-100' : 'bg-[#21262d]'
                          }`}>
                            <div 
                              className={`h-full rounded-full transition-all duration-700 ${
                                d.rank === 1
                                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 shadow-sm'
                                  : d.rank === 2
                                  ? 'bg-gradient-to-r from-slate-300 to-slate-400'
                                  : d.rank === 3
                                  ? 'bg-gradient-to-r from-amber-600 to-amber-700'
                                  : isCurrent
                                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500'
                                  : 'bg-blue-500/80'
                              }`}
                              style={{ width: `${Math.max(pct, d.seconds > 0 ? 3 : 0)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Delivered Count */}
                      <td className="py-3.5 px-4 text-center align-middle whitespace-nowrap">
                        <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                          d.completedCount > 0
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'text-slate-400'
                        }`}>
                          {d.completedCount > 0 && <CheckCircle2 className="w-3 h-3 mr-0.5 text-emerald-500" />}
                          <span>{d.completedCount}</span>
                        </span>
                      </td>

                      {/* Queued Count */}
                      <td className="py-3.5 px-4 text-center align-middle whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold font-mono text-slate-500 dark:text-slate-400">
                          {d.pendingCount}
                        </span>
                      </td>

                      {/* Achievement Badges */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center space-x-1 flex-wrap gap-y-1">
                          {d.rank === 1 && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 inline-flex items-center space-x-1">
                              <span>👑 Leader</span>
                            </span>
                          )}
                          {d.rank <= 3 && d.rank > 1 && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 inline-flex items-center space-x-1">
                              <span>🥉 Podium</span>
                            </span>
                          )}
                          {d.completedCount >= 2 && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center space-x-1">
                              <Zap className="w-2.5 h-2.5 mr-0.5" />
                              <span>Speed Deliverer</span>
                            </span>
                          )}
                          {d.seconds >= 7200 && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 inline-flex items-center space-x-1">
                              <Flame className="w-2.5 h-2.5 mr-0.5 text-purple-500" />
                              <span>Deep Focus</span>
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Studio Collective Productivity Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
            Studio Total Logged
          </div>
          <div className="text-xl md:text-2xl font-heading font-black text-amber-600 dark:text-amber-400 font-mono">
            {formatSeconds(studioSummary.totalSecs)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Cumulative work time</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
            Tasks Delivered
          </div>
          <div className="text-xl md:text-2xl font-heading font-black text-emerald-600 dark:text-emerald-400">
            {studioSummary.totalDelivered} tasks
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Finished in timeframe</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
            Designers on Clock
          </div>
          <div className="text-xl md:text-2xl font-heading font-black text-blue-600 dark:text-blue-400 flex items-center space-x-1.5">
            <span>{studioSummary.activeOnClock}</span>
            {studioSummary.activeOnClock > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
            )}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Currently active timers</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
            Average Production
          </div>
          <div className="text-xl md:text-2xl font-heading font-black text-purple-600 dark:text-purple-400 font-mono">
            {formatSeconds(studioSummary.avgSecs)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Average per designer</div>
        </div>
      </div>

    </div>
  );
}
