import React, { useState, useMemo } from 'react';
import { 
  Trophy, Medal, Crown, Flame, Zap, Award, Target, TrendingUp, 
  Clock, CheckCircle2, User, Sparkles, Star, ArrowUp, ArrowRight, ShieldCheck, ChevronRight,
  Palette, Ruler, Layers, Building2
} from 'lucide-react';
import { getPersonDeduplicatedActiveSeconds, getUserAssociatedTasks, isBreakTask } from '../utils/timeUtils';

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

// Time formatting helpers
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

// Two-letter monogram initials for designers (e.g. AS for Abhishek Shaji)
export const getDesignerInitials = (name) => {
  if (!name) return 'DS';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Helper: classify designer into department (interior vs signage)
export const getDesignerDepartment = (user) => {
  if (!user) return 'signage';
  if (user.department) {
    const d = user.department.toLowerCase();
    if (d.includes('interior') || d.includes('exterior')) return 'interior';
    if (d.includes('signage') || d.includes('graphic')) return 'signage';
  }
  const spec = (user.specialization || '').toLowerCase();
  if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect')) {
    return 'interior';
  }
  return 'signage';
};

export const getDepartmentLabel = (deptKey) => {
  return deptKey === 'interior' ? 'Interior & Exterior' : 'Signage';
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
  const [departmentFilter, setDepartmentFilter] = useState(() => {
    if (currentDesigner) return getDesignerDepartment(currentDesigner);
    return 'all';
  });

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

  // Compute all designer metrics with department metadata
  const allDesignersRanked = useMemo(() => {
    const designerList = (designers && designers.length > 0)
      ? designers.filter(d => !d.role || d.role.toLowerCase() === 'designer')
      : [];

    const computed = designerList.map((d) => {
      const dTasks = getUserAssociatedTasks(tasks, d.id).filter(t => !isBreakTask(t));

      let seconds = 0;
      let completedCount = 0;
      let pendingCount = 0;

      if (timeframe === 'today') {
        seconds = getPersonDeduplicatedActiveSeconds(dTasks, { startDate: todayStr, endDate: todayStr, userId: d.id });
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          if (Number(t.user_id) !== Number(d.id)) return false;
          if (t.completed_at) {
            const compD = parseUtcDate(t.completed_at);
            return compD && getLocalDateString(compD) === todayStr;
          }
          return t.task_date === todayStr;
        }).length;
        pendingCount = dTasks.filter(t => Number(t.user_id) === Number(d.id) && t.status !== 'completed' && t.task_date <= todayStr).length;
      } else if (timeframe === 'week') {
        seconds = getPersonDeduplicatedActiveSeconds(dTasks, { startDate: weekRange.start, endDate: weekRange.end, userId: d.id });
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          if (Number(t.user_id) !== Number(d.id)) return false;
          const compDate = t.completed_at ? getLocalDateString(parseUtcDate(t.completed_at)) : t.task_date;
          return compDate >= weekRange.start && compDate <= weekRange.end;
        }).length;
        pendingCount = dTasks.filter(t => Number(t.user_id) === Number(d.id) && t.status !== 'completed').length;
      } else if (timeframe === 'month') {
        seconds = getPersonDeduplicatedActiveSeconds(dTasks, { startDate: monthRange.start, endDate: monthRange.end, userId: d.id });
        completedCount = dTasks.filter(t => {
          if (t.status !== 'completed') return false;
          if (Number(t.user_id) !== Number(d.id)) return false;
          const compDate = t.completed_at ? getLocalDateString(parseUtcDate(t.completed_at)) : t.task_date;
          return compDate >= monthRange.start && compDate <= monthRange.end;
        }).length;
        pendingCount = dTasks.filter(t => Number(t.user_id) === Number(d.id) && t.status !== 'completed').length;
      } else {
        // 'all'
        seconds = getPersonDeduplicatedActiveSeconds(dTasks, { userId: d.id });
        completedCount = dTasks.filter(t => Number(t.user_id) === Number(d.id) && t.status === 'completed').length;
        pendingCount = dTasks.filter(t => Number(t.user_id) === Number(d.id) && t.status !== 'completed').length;
      }

      const runningTask = dTasks.find(t => Number(t.user_id) === Number(d.id) && t.timer_status === 'running');
      const isLiveWorking = Boolean(runningTask);
      const isPaused = !isLiveWorking && dTasks.some(t => Number(t.user_id) === Number(d.id) && t.timer_status === 'paused');

      const deptKey = getDesignerDepartment(d);

      return {
        ...d,
        deptKey,
        deptLabel: getDepartmentLabel(deptKey),
        seconds,
        completedCount,
        pendingCount,
        totalTasks: dTasks.filter(t => Number(t.user_id) === Number(d.id)).length,
        isLiveWorking,
        runningTaskTitle: runningTask?.title || null,
        isPaused,
        isSelf: currentDesigner && Number(d.id) === Number(currentDesigner.id)
      };
    });

    // 1. Overall sort: seconds descending, completedCount descending, name ascending
    computed.sort((a, b) => {
      if (b.seconds !== a.seconds) return b.seconds - a.seconds;
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      return a.name.localeCompare(b.name);
    });

    // 2. Assign overall rank
    const withOverall = computed.map((entry, idx) => ({
      ...entry,
      overallRank: idx + 1
    }));

    // 3. Assign department rank
    const deptCounters = { interior: 0, signage: 0 };
    return withOverall.map((entry) => {
      deptCounters[entry.deptKey] = (deptCounters[entry.deptKey] || 0) + 1;
      return {
        ...entry,
        departmentRank: deptCounters[entry.deptKey]
      };
    });
  }, [designers, tasks, timeframe, todayStr, weekRange, monthRange, currentDesigner]);

  // Filtered leaderboard according to active departmentFilter
  const leaderboard = useMemo(() => {
    if (departmentFilter === 'all') {
      return allDesignersRanked.map(d => ({ ...d, rank: d.overallRank }));
    }
    return allDesignersRanked
      .filter(d => d.deptKey === departmentFilter)
      .map(d => ({ ...d, rank: d.departmentRank }));
  }, [allDesignersRanked, departmentFilter]);

  // Department Summaries for Battle / Comparative View
  const departmentStats = useMemo(() => {
    const interiorList = allDesignersRanked.filter(d => d.deptKey === 'interior');
    const signageList = allDesignersRanked.filter(d => d.deptKey === 'signage');

    const computeSummary = (list) => {
      const totalSecs = list.reduce((sum, d) => sum + d.seconds, 0);
      const totalDelivered = list.reduce((sum, d) => sum + d.completedCount, 0);
      const activeOnClock = list.filter(d => d.isLiveWorking).length;
      const avgSecs = list.length > 0 ? Math.round(totalSecs / list.length) : 0;
      const topDesigner = list[0] || null;
      return { count: list.length, totalSecs, totalDelivered, activeOnClock, avgSecs, topDesigner };
    };

    return {
      interior: computeSummary(interiorList),
      signage: computeSummary(signageList)
    };
  }, [allDesignersRanked]);

  // Max seconds for progress bar baseline in the current filtered view
  const maxActiveSeconds = useMemo(() => {
    const max = Math.max(...leaderboard.map(d => d.seconds), 0);
    return max > 0 ? max : 3600;
  }, [leaderboard]);

  // Current logged in designer entry
  const myEntry = useMemo(() => {
    return allDesignersRanked.find(d => d.isSelf) || null;
  }, [allDesignersRanked]);

  // Top 3 for the currently selected filter (Overall, Interior, or Signage)
  const top3 = useMemo(() => {
    return leaderboard.slice(0, 3);
  }, [leaderboard]);

  // Overall studio totals
  const studioSummary = useMemo(() => {
    const totalSecs = allDesignersRanked.reduce((acc, d) => acc + d.seconds, 0);
    const totalDelivered = allDesignersRanked.reduce((acc, d) => acc + d.completedCount, 0);
    const activeOnClock = allDesignersRanked.filter(d => d.isLiveWorking).length;
    const avgSecs = allDesignersRanked.length > 0 ? Math.round(totalSecs / allDesignersRanked.length) : 0;
    return { totalSecs, totalDelivered, activeOnClock, avgSecs };
  }, [allDesignersRanked]);

  // Motivational insights tailored to the current designer
  const motivationInsight = useMemo(() => {
    if (!myEntry) return null;
    const myDeptRank = myEntry.departmentRank;
    const myOverallRank = myEntry.overallRank;
    const myDeptKey = myEntry.deptKey;
    const deptLabel = myEntry.deptLabel;

    const deptPeers = allDesignersRanked.filter(d => d.deptKey === myDeptKey);
    const deptLeader = deptPeers[0];

    // Leading their department
    if (myDeptRank === 1) {
      const runnerUp = deptPeers[1];
      if (runnerUp && runnerUp.seconds > 0) {
        const leadSecs = myEntry.seconds - runnerUp.seconds;
        return {
          type: 'gold',
          icon: Trophy,
          title: `You're #1 in ${deptLabel}!`,
          desc: `You lead the ${deptLabel} Department with a ${formatSeconds(leadSecs)} lead ahead of ${runnerUp.name}. You're also Ranked #${myOverallRank} overall!`
        };
      }
      return {
        type: 'gold',
        icon: Crown,
        title: `You're #1 in ${deptLabel}!`,
        desc: `You hold 1st Place in the ${deptLabel} Department! Keep setting the standard for your team.`
      };
    }

    // 2nd in department
    if (myDeptRank === 2 && deptLeader) {
      const gapSecs = Math.max(0, deptLeader.seconds - myEntry.seconds);
      return {
        type: 'silver',
        icon: Zap,
        title: `Rank #2 in ${deptLabel} — Striking Distance!`,
        desc: `You are only ${formatSeconds(gapSecs)} behind department leader ${deptLeader.name}. A solid work sprint can take you to #1 in ${deptLabel}!`
      };
    }

    // 3rd in department
    if (myDeptRank === 3) {
      const secondPlace = deptPeers[1];
      const gapToSecond = secondPlace ? Math.max(0, secondPlace.seconds - myEntry.seconds) : 0;
      return {
        type: 'bronze',
        icon: Medal,
        title: `Podium Spot in ${deptLabel} (Rank #3)!`,
        desc: `You hold a medal place in ${deptLabel}! Only ${formatSeconds(gapToSecond)} behind 2nd place ${secondPlace?.name || 'ahead'}.`
      };
    }

    // Rank 4 or lower in department
    const podiumSpot = deptPeers[2];
    if (podiumSpot) {
      const gapToPodium = Math.max(0, podiumSpot.seconds - myEntry.seconds);
      return {
        type: 'climbing',
        icon: Flame,
        title: `Ranked #${myDeptRank} in ${deptLabel}`,
        desc: `You need ${formatSeconds(gapToPodium)} of focused work to claim a podium spot in ${deptLabel} (currently held by ${podiumSpot.name}). Climb up!`
      };
    }

    return {
      type: 'climbing',
      icon: TrendingUp,
      title: `Ranked #${myDeptRank} in ${deptLabel}`,
      desc: `Log your live active work hours to rise in both ${deptLabel} and overall standings!`
    };
  }, [myEntry, allDesignersRanked]);

  return (
    <div className="space-y-6">

      {/* 1. Leaderboard Header Ribbon with Timeframe Filters */}
      <div className={`p-4 sm:p-6 lg:p-7 rounded-3xl border shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div className={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div className={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div className="relative z-10 flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center font-extrabold shadow-md shadow-amber-500/20 shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Designer Productivity Leaderboard
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Live Rankings
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Live tracking by department: Interior & Exterior vs Signage Designers
            </p>
          </div>
        </div>

        {/* Timeframe Pill Tabs (Authentic iOS Segmented Track) */}
        <div className="relative z-10 segmented-pill-track p-1 rounded-2xl flex items-center space-x-1 max-w-full overflow-x-auto scrollbar-none self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setTimeframe('today')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring select-none ${
              timeframe === 'today'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Today's Sprint</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('week')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring select-none ${
              timeframe === 'week'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>This Week</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('month')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring select-none ${
              timeframe === 'month'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-500" />
            <span>This Month</span>
          </button>

          <button
            type="button"
            onClick={() => setTimeframe('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring select-none ${
              timeframe === 'all'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span>All-Time</span>
          </button>
        </div>
      </div>

      {/* 2. Department Division Selector Tabs */}
      <div className={`p-2 rounded-[22px] ios-glass border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isLight ? 'border-slate-200/90 text-slate-900' : 'border-[#30363d] text-white'
      }`}>
        <div className="segmented-pill-track flex items-center space-x-2 overflow-x-auto scrollbar-none pb-0.5">
          <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-slate-400 pl-2 shrink-0">
            Department:
          </span>

          {/* All Departments */}
          <button
            type="button"
            onClick={() => setDepartmentFilter('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-2 shrink-0 ios-btn-spring select-none ${
              departmentFilter === 'all'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Building2 className="w-4 h-4 text-amber-500" />
            <span>All Departments</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              departmentFilter === 'all' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {allDesignersRanked.length}
            </span>
          </button>

          {/* Interior & Exterior Designers */}
          <button
            type="button"
            onClick={() => setDepartmentFilter('interior')}
            className={`px-3.5 py-2 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-2 shrink-0 ios-btn-spring select-none ${
              departmentFilter === 'interior'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Ruler className="w-4 h-4 text-amber-500" />
            <span>Interior & Exterior Designers</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              departmentFilter === 'interior' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {departmentStats.interior.count}
            </span>
          </button>

          {/* Signage Designers */}
          <button
            type="button"
            onClick={() => setDepartmentFilter('signage')}
            className={`px-3.5 py-2 rounded-xl text-xs font-heading font-extrabold transition-all flex items-center space-x-2 shrink-0 ios-btn-spring select-none ${
              departmentFilter === 'signage'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Palette className="w-4 h-4 text-amber-500" />
            <span>Signage Designers</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              departmentFilter === 'signage' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {departmentStats.signage.count}
            </span>
          </button>
        </div>

        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-2 shrink-0">
          Showing: <strong className="text-amber-600 dark:text-amber-400">{departmentFilter === 'all' ? 'Overall' : departmentFilter === 'interior' ? 'Interior & Exterior' : 'Signage'}</strong> standings
        </div>
      </div>

      {/* 3. Department Comparison Battle Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Interior & Exterior Card */}
        <div 
          onClick={() => setDepartmentFilter('interior')}
          className={`p-5 rounded-[26px] border transition cursor-pointer ios-card-interactive ${
            departmentFilter === 'interior' ? 'ring-2 ring-amber-500 shadow-md' : ''
          } ${
            isLight ? 'bg-gradient-to-br from-amber-50/70 via-white to-amber-100/40 border-amber-200' : 'bg-gradient-to-br from-amber-950/20 via-[#161b22] to-amber-950/10 border-amber-800/40'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Ruler className="w-4 h-4" />
              </span>
              <div>
                <h4 className={`font-heading font-black text-sm ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
                  Interior & Exterior Department
                </h4>
                <p className="text-[11px] text-slate-400 font-medium">
                  {departmentStats.interior.count} Specialized Designers
                </p>
              </div>
            </div>
            {departmentStats.interior.activeOnClock > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span>{departmentStats.interior.activeOnClock} on Clock</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-200/60 dark:border-amber-900/40">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Total Logged</div>
              <div className="text-base font-heading font-black text-amber-600 dark:text-amber-400 font-mono">
                {formatHoursBrief(departmentStats.interior.totalSecs)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Delivered</div>
              <div className="text-base font-heading font-black text-emerald-600 dark:text-emerald-400">
                {departmentStats.interior.totalDelivered} tasks
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Dept #1 Leader</div>
              <div className="text-xs font-heading font-black truncate text-slate-900 dark:text-white" title={departmentStats.interior.topDesigner?.name}>
                {departmentStats.interior.topDesigner?.name ? (
                  <span className="flex items-center space-x-1">
                    <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                    <span className="truncate">{departmentStats.interior.topDesigner.name}</span>
                  </span>
                ) : '--'}
              </div>
            </div>
          </div>
        </div>

        {/* Signage Card */}
        <div 
          onClick={() => setDepartmentFilter('signage')}
          className={`p-5 rounded-[26px] border transition cursor-pointer ios-card-interactive ${
            departmentFilter === 'signage' ? 'ring-2 ring-cyan-500 shadow-md' : ''
          } ${
            isLight ? 'bg-gradient-to-br from-blue-50/70 via-white to-cyan-50/40 border-blue-200' : 'bg-gradient-to-br from-blue-950/20 via-[#161b22] to-cyan-950/10 border-blue-800/40'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-blue-500/20 text-blue-600 dark:text-blue-400">
                <Palette className="w-4 h-4" />
              </span>
              <div>
                <h4 className={`font-heading font-black text-sm ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                  Signage Department
                </h4>
                <p className="text-[11px] text-slate-400 font-medium">
                  {departmentStats.signage.count} Specialized Designers
                </p>
              </div>
            </div>
            {departmentStats.signage.activeOnClock > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span>{departmentStats.signage.activeOnClock} on Clock</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-blue-200/60 dark:border-blue-900/40">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Total Logged</div>
              <div className="text-base font-heading font-black text-blue-600 dark:text-blue-400 font-mono">
                {formatHoursBrief(departmentStats.signage.totalSecs)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Delivered</div>
              <div className="text-base font-heading font-black text-emerald-600 dark:text-emerald-400">
                {departmentStats.signage.totalDelivered} tasks
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Dept #1 Leader</div>
              <div className="text-xs font-heading font-black truncate text-slate-900 dark:text-white" title={departmentStats.signage.topDesigner?.name}>
                {departmentStats.signage.topDesigner?.name ? (
                  <span className="flex items-center space-x-1">
                    <Crown className="w-3.5 h-3.5 text-blue-500 fill-blue-500 shrink-0" />
                    <span className="truncate">{departmentStats.signage.topDesigner.name}</span>
                  </span>
                ) : '--'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Personal Motivation & Department Spotlight Banner */}
      {myEntry && motivationInsight && (
        <div className={`relative overflow-hidden p-6 rounded-[28px] ios-glass border shadow-lg transition-all ${
          myEntry.departmentRank === 1
            ? isLight
              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/50 to-amber-100/40 border-amber-300'
              : 'bg-gradient-to-r from-amber-950/40 via-[#161b22] to-amber-950/30 border-amber-500/50 shadow-amber-500/10'
            : myEntry.departmentRank <= 3
            ? isLight
              ? 'bg-gradient-to-r from-blue-50 via-indigo-50/40 to-slate-50 border-blue-200'
              : 'bg-gradient-to-r from-blue-950/40 via-[#161b22] to-slate-900 border-blue-500/40'
            : isLight
            ? 'bg-gradient-to-r from-slate-50 via-white to-amber-50/20 border-slate-200'
            : 'bg-gradient-to-r from-[#1c2128] via-[#161b22] to-[#21262d] border-[#30363d]'
        }`}>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start space-x-4">
              {/* Department Rank Position Badge */}
              <div className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center font-heading font-black shrink-0 border shadow-md ${
                myEntry.departmentRank === 1
                  ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 border-amber-300'
                  : myEntry.departmentRank === 2
                  ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 border-slate-100'
                  : myEntry.departmentRank === 3
                  ? 'bg-gradient-to-br from-amber-600 to-amber-800 text-white border-amber-500/50'
                  : 'bg-blue-600 text-white border-blue-400'
              }`}>
                <span className="text-[9px] uppercase font-bold tracking-wider leading-none">DEPT</span>
                <span className="text-2xl leading-none font-black mt-0.5">#{myEntry.departmentRank}</span>
              </div>

              <div>
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase text-white shadow-sm flex items-center space-x-1 ${
                    myEntry.deptKey === 'interior' ? 'bg-amber-600' : 'bg-blue-600'
                  }`}>
                    {myEntry.deptKey === 'interior' ? <Ruler className="w-3 h-3" /> : <Palette className="w-3 h-3" />}
                    <span>{myEntry.deptLabel} Department</span>
                  </span>

                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                    Overall: Rank #{myEntry.overallRank}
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
                <div className="text-xl md:text-2xl font-heading font-black text-amber-600 dark:text-amber-400 font-mono">
                  {formatSeconds(myEntry.seconds)}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {timeframe === 'today' ? "Today's log" : timeframe === 'week' ? "This week" : timeframe === 'month' ? "This month" : "Cumulative"}
                </div>
              </div>

              <div className="border-l pl-6 border-slate-200 dark:border-slate-800">
                <div className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
                  Delivered
                </div>
                <div className="text-xl md:text-2xl font-heading font-black text-emerald-600 dark:text-emerald-400">
                  {myEntry.completedCount} <span className="text-xs font-bold text-slate-400">tasks</span>
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {myEntry.pendingCount} queued
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Podium Showcase (Reflects Filter: Overall or Department) */}
      {top3.length > 0 && (
        <div className={`p-6 rounded-[28px] ios-glass border shadow-sm ${
          isLight ? 'border-slate-200/90 text-slate-900' : 'border-[#30363d] text-white'
        }`}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shadow-sm">
                <Trophy className="w-4 h-4 fill-amber-500/20" />
              </div>
              <div>
                <h4 className={`font-heading font-black text-base ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  {departmentFilter === 'interior' 
                    ? 'Interior & Exterior Podium Leaders' 
                    : departmentFilter === 'signage' 
                    ? 'Signage Podium Leaders' 
                    : 'Overall Podium Leaders'}
                </h4>
              </div>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              Top 3 Most Productive {departmentFilter === 'all' ? 'Designers' : `${getDepartmentLabel(departmentFilter)} Designers`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            
            {/* Rank 2 (Silver) — Shown on Left on Desktop, 2nd on Mobile */}
            {top3[1] && (
              <div className={`p-5 sm:p-6 rounded-[24px] border flex flex-col justify-between transition-all ios-card-interactive shadow-md order-2 md:order-1 h-full ${
                top3[1].isSelf ? 'ring-2 ring-blue-500' : ''
              } ${
                isLight 
                  ? 'bg-gradient-to-b from-slate-50 via-white to-slate-100/70 border-slate-300' 
                  : 'bg-gradient-to-b from-[#1c2128] via-[#161b22] to-[#12161b] border-slate-600/70'
              }`}>
                {/* Header: Rank + Dept */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="px-3 py-1 rounded-full text-[11px] font-heading font-black uppercase tracking-wider bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 flex items-center space-x-1.5 shadow-xs shrink-0">
                    <Medal className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    <span>#2 Silver</span>
                  </span>
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      top3[1].deptKey === 'interior' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30' : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                    }`}>
                      {top3[1].deptKey === 'interior' ? 'Interior & Exterior' : 'Signage'}
                    </span>
                    {top3[1].isSelf && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-600 text-white uppercase shadow-xs">
                        YOU
                      </span>
                    )}
                  </div>
                </div>

                {/* Body: Avatar + Name + Specialization */}
                <div className="flex-1 flex flex-col items-center justify-center text-center py-2 space-y-1.5">
                  <div className="h-20 flex items-center justify-center mb-1">
                    <div className="relative inline-block">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300 dark:from-slate-700 dark:via-slate-600 dark:to-slate-800 text-slate-800 dark:text-slate-100 font-heading font-black text-xl flex items-center justify-center mx-auto border-2 border-slate-300 dark:border-slate-500 shadow-md">
                        {getDesignerInitials(top3[1].name)}
                      </div>
                      <div className="absolute -top-2.5 -right-2 w-7 h-7 rounded-full bg-gradient-to-tr from-slate-200 via-slate-100 to-slate-300 text-slate-800 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-md">
                        <Medal className="w-3.5 h-3.5 text-slate-700" />
                      </div>
                    </div>
                  </div>
                  <h5 className="font-heading font-black text-base truncate max-w-[220px] px-1 text-slate-900 dark:text-white" title={top3[1].name}>
                    {top3[1].name}
                  </h5>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[220px] px-1" title={top3[1].specialization}>
                    {top3[1].specialization}
                  </p>
                </div>

                {/* Footer: Stats */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#30363d] mt-auto space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Productive Time:</span>
                    </span>
                    <span className="font-mono font-black text-sm text-slate-800 dark:text-slate-100">
                      {formatSeconds(top3[1].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Tasks Delivered:</span>
                    </span>
                    <span className="font-black text-xs text-emerald-600 dark:text-emerald-400">
                      {top3[1].completedCount} completed
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Rank 1 (Gold) — Center, Elevated Highlight */}
            {top3[0] && (
              <div className={`p-5 sm:p-6 rounded-[24px] border-2 flex flex-col justify-between transition-all ios-card-interactive shadow-xl order-1 md:order-2 h-full ${
                top3[0].isSelf ? 'ring-4 ring-amber-400/40' : ''
              } ${
                isLight
                  ? 'bg-gradient-to-b from-amber-50/90 via-white to-amber-100/60 border-amber-400 shadow-amber-500/10'
                  : 'bg-gradient-to-b from-amber-950/60 via-[#161b22] to-amber-950/40 border-amber-400/80 shadow-amber-500/20'
              }`}>
                {/* Header: Rank + Dept */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="px-3.5 py-1 rounded-full text-[11px] font-heading font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-amber-950 border border-amber-300 flex items-center space-x-1.5 shadow-md ring-2 ring-amber-400/25 shrink-0">
                    <Crown className="w-3.5 h-3.5 fill-amber-950" />
                    <span>#1 Gold Champion</span>
                  </span>
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      top3[0].deptKey === 'interior' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30' : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                    }`}>
                      {top3[0].deptKey === 'interior' ? 'Interior & Exterior' : 'Signage'}
                    </span>
                    {top3[0].isSelf && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-600 text-white uppercase shadow-xs">
                        YOU
                      </span>
                    )}
                  </div>
                </div>

                {/* Body: Avatar + Name + Specialization */}
                <div className="flex-1 flex flex-col items-center justify-center text-center py-2 space-y-1.5">
                  <div className="h-20 flex items-center justify-center mb-1">
                    <div className="relative inline-block">
                      <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-amber-950 font-heading font-black text-2xl flex items-center justify-center mx-auto shadow-xl border-2 border-amber-200 ring-4 ring-amber-400/25">
                        {getDesignerInitials(top3[0].name)}
                      </div>
                      <div className="absolute -top-2.5 -right-2 w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 via-yellow-300 to-amber-500 flex items-center justify-center text-amber-950 shadow-lg ring-2 ring-white dark:ring-slate-900">
                        <Crown className="w-3.5 h-3.5 fill-amber-950" />
                      </div>
                    </div>
                  </div>
                  <h5 className="font-heading font-black text-base truncate max-w-[220px] px-1 text-slate-900 dark:text-white" title={top3[0].name}>
                    {top3[0].name}
                  </h5>
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-bold truncate max-w-[220px] px-1" title={top3[0].specialization}>
                    {top3[0].specialization}
                  </p>
                </div>

                {/* Footer: Stats */}
                <div className="pt-4 border-t border-amber-300/60 dark:border-amber-900/60 mt-auto space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Productive Time:</span>
                    </span>
                    <span className="font-mono font-black text-sm text-amber-700 dark:text-amber-300">
                      {formatSeconds(top3[0].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Tasks Delivered:</span>
                    </span>
                    <span className="font-black text-xs text-emerald-600 dark:text-emerald-400">
                      {top3[0].completedCount} completed
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Rank 3 (Bronze) — Shown on Right on Desktop, 3rd on Mobile */}
            {top3[2] && (
              <div className={`p-5 sm:p-6 rounded-[24px] border flex flex-col justify-between transition-all ios-card-interactive shadow-md order-3 md:order-3 h-full ${
                top3[2].isSelf ? 'ring-2 ring-blue-500' : ''
              } ${
                isLight 
                  ? 'bg-gradient-to-b from-amber-50/40 via-white to-orange-50/50 border-amber-700/30' 
                  : 'bg-gradient-to-b from-amber-950/20 via-[#161b22] to-[#12161b] border-amber-800/40'
              }`}>
                {/* Header: Rank + Dept */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="px-3 py-1 rounded-full text-[11px] font-heading font-black uppercase tracking-wider bg-gradient-to-r from-amber-700 via-amber-600 to-amber-800 text-amber-100 border border-amber-600 flex items-center space-x-1.5 shadow-xs shrink-0">
                    <Award className="w-3.5 h-3.5 text-amber-200" />
                    <span>#3 Bronze</span>
                  </span>
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      top3[2].deptKey === 'interior' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30' : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                    }`}>
                      {top3[2].deptKey === 'interior' ? 'Interior & Exterior' : 'Signage'}
                    </span>
                    {top3[2].isSelf && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-600 text-white uppercase shadow-xs">
                        YOU
                      </span>
                    )}
                  </div>
                </div>

                {/* Body: Avatar + Name + Specialization */}
                <div className="flex-1 flex flex-col items-center justify-center text-center py-2 space-y-1.5">
                  <div className="h-20 flex items-center justify-center mb-1">
                    <div className="relative inline-block">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-700 via-amber-800 to-amber-900 text-amber-100 font-heading font-black text-xl flex items-center justify-center mx-auto border-2 border-amber-600/60 shadow-md">
                        {getDesignerInitials(top3[2].name)}
                      </div>
                      <div className="absolute -top-2.5 -right-2 w-7 h-7 rounded-full bg-amber-700 text-amber-100 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-md">
                        <Award className="w-3.5 h-3.5 text-amber-200" />
                      </div>
                    </div>
                  </div>
                  <h5 className="font-heading font-black text-base truncate max-w-[220px] px-1 text-slate-900 dark:text-white" title={top3[2].name}>
                    {top3[2].name}
                  </h5>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[220px] px-1" title={top3[2].specialization}>
                    {top3[2].specialization}
                  </p>
                </div>

                {/* Footer: Stats */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#30363d] mt-auto space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Productive Time:</span>
                    </span>
                    <span className="font-mono font-black text-sm text-slate-800 dark:text-slate-100">
                      {formatSeconds(top3[2].seconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Tasks Delivered:</span>
                    </span>
                    <span className="font-black text-xs text-emerald-600 dark:text-emerald-400">
                      {top3[2].completedCount} completed
                    </span>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* 6. Full Standings Table */}
      <div className={`rounded-[28px] ios-card border overflow-hidden shadow-sm ${
        isLight ? 'border-slate-200' : 'border-[#30363d]'
      }`}>
        <div className={`p-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-amber-500 shrink-0" />
            <h4 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {departmentFilter === 'all' 
                ? 'Overall Standings' 
                : departmentFilter === 'interior' 
                ? 'Interior & Exterior Department Standings' 
                : 'Signage Department Standings'}
            </h4>
            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              {leaderboard.length} Designers
            </span>
          </div>

          {/* Department Selecting Options */}
          <div className="flex items-center space-x-2 flex-wrap gap-2">
            <div className={`inline-flex items-center p-1 rounded-xl border text-xs font-bold ${
              isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setDepartmentFilter('all')}
                className={`px-3 py-1 rounded-lg transition-all font-heading text-xs ${
                  departmentFilter === 'all'
                    ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
                    : isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-[#21262d]'
                }`}
              >
                All ({allDesignersRanked.length})
              </button>
              <button
                type="button"
                onClick={() => setDepartmentFilter('interior')}
                className={`px-3 py-1 rounded-lg transition-all font-heading text-xs ${
                  departmentFilter === 'interior'
                    ? 'bg-amber-500 text-slate-950 shadow-xs font-extrabold'
                    : isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-[#21262d]'
                }`}
              >
                Interior & Exterior ({departmentStats.interior.count})
              </button>
              <button
                type="button"
                onClick={() => setDepartmentFilter('signage')}
                className={`px-3 py-1 rounded-lg transition-all font-heading text-xs ${
                  departmentFilter === 'signage'
                    ? 'bg-blue-600 text-white shadow-xs font-extrabold'
                    : isLight ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-[#21262d]'
                }`}
              >
                Signage ({departmentStats.signage.count})
              </button>
            </div>

            <div className="text-xs text-slate-400 font-medium pl-1">
              Ranked by productive work hours logged
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b text-[11px] font-heading font-extrabold uppercase tracking-wider ${
                isLight ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-[#1c2128] text-slate-400 border-[#30363d]'
              }`}>
                <th className="py-3 px-4 w-16 text-center">Rank</th>
                <th className="py-3 px-4">Designer</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 w-60">Productive Time & Share</th>
                <th className="py-3 px-4 text-center">Delivered</th>
                <th className="py-3 px-4 text-center">Queued</th>
                <th className="py-3 px-4">Achievements</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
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
                      className={`transition ${onSelectDesigner ? 'cursor-pointer hover:bg-blue-50/50' : 'cursor-default'} ${
                        isCurrent 
                          ? isLight 
                            ? 'bg-blue-50/70 font-semibold ring-1 ring-blue-400/30' 
                            : 'bg-blue-950/20 font-semibold ring-1 ring-blue-500/40'
                          : isLight 
                          ? 'hover:bg-slate-50/80 text-slate-800' 
                          : 'hover:bg-[#21262d]/60 text-[#e6edf3]'
                      }`}
                    >
                      {/* Rank Position */}
                      <td className="py-3.5 px-4 text-center align-middle">
                        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-heading font-black text-xs shadow-sm ${
                          d.rank === 1
                            ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-amber-950 ring-2 ring-amber-300 shadow-amber-500/20'
                            : d.rank === 2
                            ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 ring-2 ring-slate-300'
                            : d.rank === 3
                            ? 'bg-gradient-to-br from-amber-700 to-amber-900 text-amber-100 ring-2 ring-amber-600/70'
                            : isLight 
                            ? 'bg-slate-100 text-slate-600 border border-slate-200' 
                            : 'bg-[#21262d] text-slate-300 border border-[#30363d]'
                        }`}>
                          {d.rank === 1 ? (
                            <Crown className="w-4 h-4 fill-amber-950 text-amber-950" />
                          ) : d.rank === 2 ? (
                            <Medal className="w-4 h-4 text-slate-800" />
                          ) : d.rank === 3 ? (
                            <Award className="w-4 h-4 text-amber-100" />
                          ) : (
                            <span>#{d.rank}</span>
                          )}
                        </span>
                      </td>

                      {/* Designer Name & Details */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center space-x-2.5">
                          <div className={`w-9 h-9 rounded-xl font-heading font-black text-xs flex items-center justify-center shrink-0 border shadow-sm ${
                            d.rank === 1
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400/40'
                              : isLight ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-300 border-[#30363d]'
                          }`}>
                            {getDesignerInitials(d.name)}
                          </div>
                          <div>
                            <div className="font-heading font-black text-sm flex items-center space-x-1.5">
                              <span>{d.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.2 rounded-md text-[9px] font-black bg-blue-600 text-white uppercase">
                                  YOU
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {d.specialization}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Department Badge & Specific Ranks */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <div className="space-y-1">
                          <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            d.deptKey === 'interior'
                              ? isLight ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
                              : isLight ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-blue-950/40 text-blue-300 border-blue-800/40'
                          }`}>
                            {d.deptKey === 'interior' ? <Ruler className="w-3 h-3 text-amber-500" /> : <Palette className="w-3 h-3 text-blue-500" />}
                            <span>{d.deptLabel}</span>
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Dept Rank: <strong>#{d.departmentRank}</strong> • Overall: <strong>#{d.overallRank}</strong>
                          </div>
                        </div>
                      </td>

                      {/* Working Status */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        {d.isLiveWorking ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse shadow-sm">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                              <span>Live on Clock</span>
                            </span>
                            {d.runningTaskTitle && (
                              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate max-w-[140px] font-medium" title={d.runningTaskTitle}>
                                {d.runningTaskTitle}
                              </p>
                            )}
                          </div>
                        ) : d.isPaused ? (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <span>Paused</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-[#21262d] text-slate-400">
                            <span>Idle / Off</span>
                          </span>
                        )}
                      </td>

                      {/* Productive Time & Benchmark Progress Bar */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="font-heading font-black text-slate-800 dark:text-slate-100">
                              {formatSeconds(d.seconds)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold">
                              {maxActiveSeconds > 0 ? `${pct}% of #1` : '—'}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${
                                d.rank === 1
                                  ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                                  : d.rank === 2
                                  ? 'bg-gradient-to-r from-slate-300 to-slate-400'
                                  : d.rank === 3
                                  ? 'bg-gradient-to-r from-amber-700 to-amber-600'
                                  : d.deptKey === 'interior'
                                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500'
                                  : 'bg-gradient-to-r from-blue-500 to-indigo-500'
                              }`}
                              style={{ width: `${maxActiveSeconds > 0 ? Math.min(100, Math.max(5, pct)) : 0}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Completed Tasks */}
                      <td className="py-3.5 px-4 text-center align-middle">
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl font-heading font-black text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{d.completedCount}</span>
                        </span>
                      </td>

                      {/* Pending Queued */}
                      <td className="py-3.5 px-4 text-center align-middle font-mono font-bold text-slate-500 dark:text-slate-400">
                        {d.pendingCount}
                      </td>

                      {/* Dynamic Achievement Badges */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <div className="flex items-center space-x-1 flex-wrap gap-1">
                          {d.departmentRank === 1 && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1 shadow-xs" title={`#1 in ${d.deptLabel}`}>
                              <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500/30" />
                              <span>{d.deptKey === 'interior' ? 'Interior Lead' : 'Signage Lead'}</span>
                            </span>
                          )}
                          {d.overallRank === 1 && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500 text-slate-950 flex items-center space-x-1 shadow-xs" title="Overall leader">
                              <Trophy className="w-3.5 h-3.5 fill-current" />
                              <span>Overall #1</span>
                            </span>
                          )}
                          {d.completedCount >= 5 && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30 flex items-center space-x-1 shadow-xs" title="High volume task deliverer">
                              <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                              <span>High Delivery</span>
                            </span>
                          )}
                          {d.seconds >= 14400 && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1 shadow-xs" title="Over 4 hours productive work">
                              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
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

      {/* 7. Studio Summary Metrics Footnote */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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
          <div className="text-xl md:text-2xl font-heading font-black text-amber-600 dark:text-amber-400 flex items-center space-x-1.5">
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
          <div className="text-xl md:text-2xl font-heading font-black text-orange-600 dark:text-orange-400 font-mono">
            {formatSeconds(studioSummary.avgSecs)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Average per designer</div>
        </div>
      </div>

    </div>
  );
}
