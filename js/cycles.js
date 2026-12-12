/**
 * ==========================================================================
 * Pure Date, Cycle & Task Progress Calculations
 * ==========================================================================
 */
(function (global) {
  'use strict';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function startOfLocalDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function getDayKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  /**
   * Returns Monday (00:00:00) and Sunday (23:59:59.999) of the week containing `date`.
   */
  function getWeekBounds(date) {
    const d = startOfLocalDay(date);
    const day = d.getDay(); // 0=Sun, 1=Mon, ...
    const diffToMon = day === 0 ? -6 : 1 - day;
    const start = new Date(d);
    start.setDate(d.getDate() + diffToMon);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  function getWeekKey(date) {
    const { start } = getWeekBounds(date);
    return `W-${getDayKey(start)}`;
  }

  function getMonthKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function getSeasonKey(date) {
    const d = new Date(date);
    const m = d.getMonth(); // 0=Jan ... 11=Dec
    const y = d.getFullYear();
    if (m === 11) return `${y}-winter`;
    if (m <= 1) return `${y - 1}-winter`;
    if (m <= 4) return `${y}-spring`;
    if (m <= 7) return `${y}-summer`;
    return `${y}-fall`;
  }

  function getCycleKey(frequency, date) {
    const d = date || new Date();
    switch (frequency) {
      case 'daily': return getDayKey(d);
      case 'weekly': return getWeekKey(d);
      case 'monthly': return getMonthKey(d);
      case 'seasonal': return getSeasonKey(d);
      default: return getDayKey(d);
    }
  }

  function shiftPeriodDate(periodType, anchorDate, delta) {
    const d = new Date(anchorDate);
    if (periodType === 'day') {
      d.setDate(d.getDate() + delta);
    } else if (periodType === 'week') {
      d.setDate(d.getDate() + delta * 7);
    } else if (periodType === 'month') {
      d.setMonth(d.getMonth() + delta);
    }
    return d;
  }

  function formatPeriodLabel(periodType, anchorDate, nowDate) {
    const now = nowDate || new Date();
    const d = new Date(anchorDate);
    if (periodType === 'day') {
      const k = getDayKey(d);
      if (k === getDayKey(now)) return 'Today';
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      if (k === getDayKey(yest)) return 'Yesterday';
      return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (periodType === 'week') {
      const { start, end } = getWeekBounds(d);
      const isCurrent = getWeekKey(d) === getWeekKey(now);
      const fmt = (x) => x.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return `${isCurrent ? 'This Week • ' : ''}${fmt(start)} – ${fmt(end)}`;
    }
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  function isTimestampInPeriod(ts, periodType, anchorDate) {
    if (!ts) return false;
    const d = new Date(ts);
    if (periodType === 'day') {
      return getDayKey(d) === getDayKey(anchorDate);
    }
    if (periodType === 'week') {
      const { start, end } = getWeekBounds(anchorDate);
      return d >= start && d <= end;
    }
    return getMonthKey(d) === getMonthKey(anchorDate);
  }

  /**
   * Checks whether a specific task is already completed for a given member and cycle.
   */
  function isTaskCompletedForMember(task, memberId, completions, date) {
    const cycleKey = task.scheduleType === 'one_time'
      ? 'one_time'
      : getCycleKey(task.frequency, date);

    if (task.assignType === 'all_shared') {
      return completions.some((c) => c.taskId === task.id && c.cycleKey === cycleKey);
    }
    return completions.some(
      (c) => c.taskId === task.id && c.memberId === memberId && c.cycleKey === cycleKey
    );
  }

  /**
   * Returns which active members still need to complete `task` in the current cycle.
   */
  function getRemainingMembersForTask(task, completions, activeMembers, date) {
    if (task.assignType === 'one') {
      const target = activeMembers.find((m) => m.id === task.assignedMemberId);
      if (!target) return [];
      return isTaskCompletedForMember(task, target.id, completions, date) ? [] : [target];
    }
    if (task.assignType === 'all_shared') {
      const cycleKey = task.scheduleType === 'one_time' ? 'one_time' : getCycleKey(task.frequency, date);
      const done = completions.some((c) => c.taskId === task.id && c.cycleKey === cycleKey);
      return done ? [] : activeMembers;
    }
    // all_individual
    return activeMembers.filter((m) => !isTaskCompletedForMember(task, m.id, completions, date));
  }

  /**
   * Returns pending tasks for a specific member (used in Member View & By-Member grouping).
   */
  function getPendingTasksForMember(memberId, tasks, completions, activeMembers, date) {
    const isActive = activeMembers.some((m) => m.id === memberId);
    if (!isActive) return [];
    return tasks.filter((task) => {
      if (task.archived) return false;
      if (task.assignType === 'one' && task.assignedMemberId !== memberId) return false;
      return !isTaskCompletedForMember(task, memberId, completions, date);
    });
  }

  /**
   * Calculates a member's weekly chore completion ratio (Daily + Weekly tasks) for `weekDate`.
   */
  function getWeeklyProgressForMember(memberId, tasks, completions, weekDate, nowDate) {
    const now = nowDate || new Date();
    const { start: weekStart, end: weekEnd } = getWeekBounds(weekDate);
    const weekKey = getWeekKey(weekDate);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const evalEnd = weekEnd < todayEnd ? weekEnd : todayEnd;

    let totalDue = 0;
    let totalDone = 0;

    tasks.forEach((task) => {
      if (task.archived && task.scheduleType === 'one_time') {
        // Keep counting one-time tasks completed during this week if assigned to member
      }
      if (task.assignType === 'one' && task.assignedMemberId !== memberId) return;
      if (task.frequency !== 'daily' && task.frequency !== 'weekly') return;

      const createdAt = task.createdAt ? new Date(task.createdAt) : weekStart;
      if (createdAt > evalEnd) return;

      if (task.frequency === 'weekly') {
        const cycleKey = task.scheduleType === 'one_time' ? 'one_time' : weekKey;
        if (task.scheduleType === 'one_time' && task.archived) {
          const doneThisWeek = completions.some(
            (c) => c.taskId === task.id && c.completedAt >= weekStart.getTime() && c.completedAt <= weekEnd.getTime()
              && (task.assignType === 'all_shared' || c.memberId === memberId)
          );
          if (!doneThisWeek) return;
        }
        totalDue += 1;
        const done = task.assignType === 'all_shared'
          ? completions.some((c) => c.taskId === task.id && c.cycleKey === cycleKey)
          : completions.some((c) => c.taskId === task.id && c.memberId === memberId && c.cycleKey === cycleKey);
        if (done) totalDone += 1;
      } else if (task.frequency === 'daily') {
        const createdDay = startOfLocalDay(createdAt);
        const firstDay = createdDay > weekStart ? createdDay : weekStart;
        const lastDay = startOfLocalDay(evalEnd);
        if (lastDay < firstDay) return;

        if (task.scheduleType === 'one_time') {
          totalDue += 1;
          const done = task.assignType === 'all_shared'
            ? completions.some((c) => c.taskId === task.id && c.cycleKey === 'one_time')
            : completions.some((c) => c.taskId === task.id && c.memberId === memberId && c.cycleKey === 'one_time');
          if (done) totalDone += 1;
          return;
        }

        const cursor = new Date(firstDay);
        while (cursor <= lastDay) {
          const dayKey = getDayKey(cursor);
          totalDue += 1;
          const done = task.assignType === 'all_shared'
            ? completions.some((c) => c.taskId === task.id && c.cycleKey === dayKey)
            : completions.some((c) => c.taskId === task.id && c.memberId === memberId && c.cycleKey === dayKey);
          if (done) totalDone += 1;
          cursor.setDate(cursor.getDate() + 1);
        }
      }
    });

    const pct = totalDue > 0 ? Math.round((totalDone / totalDue) * 100) : 0;
    return {
      weekKey,
      totalDue,
      totalDone,
      pct,
      isComplete: totalDue > 0 && totalDone >= totalDue
    };
  }

  /**
   * Computes Earned, Traded, and Active stars for each member from the starEvents ledger.
   */
  function computeStarBalances(members, starEvents) {
    const map = {};
    members.forEach((m) => {
      map[m.id] = { earned: 0, traded: 0, active: 0 };
    });

    starEvents.forEach((ev) => {
      if (!map[ev.memberId]) {
        map[ev.memberId] = { earned: 0, traded: 0, active: 0 };
      }
      if (ev.type === 'trade') {
        map[ev.memberId].traded += Math.abs(Number(ev.amount) || 0);
      } else {
        map[ev.memberId].earned += Number(ev.amount) || 0;
      }
    });

    Object.keys(map).forEach((id) => {
      map[id].active = Math.max(0, map[id].earned - map[id].traded);
    });

    return map;
  }

  global.ChoreApp = global.ChoreApp || {};
  global.ChoreApp.Cycles = {
    getDayKey,
    getWeekBounds,
    getWeekKey,
    getMonthKey,
    getSeasonKey,
    getCycleKey,
    shiftPeriodDate,
    formatPeriodLabel,
    isTimestampInPeriod,
    isTaskCompletedForMember,
    getRemainingMembersForTask,
    getPendingTasksForMember,
    getWeeklyProgressForMember,
    computeStarBalances
  };
})(window);
