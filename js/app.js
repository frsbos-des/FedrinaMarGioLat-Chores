/**
 * ==========================================================================
 * Family Chore Manager — Main UI Controller
 * ==========================================================================
 */
(function (global) {
  'use strict';

  const { Config, Cycles, UI, Store } = global.ChoreApp;

  const ui = {
    adminTab: 'tasks',
    adminTasksView: 'all', // 'all' | 'by-member'
    adminFreqFilter: 'all',
    adminCompPeriod: 'day',
    adminCompDate: new Date(),
    adminStarWeekDate: new Date(),

    memberTab: 'tasks',
    memberTasksView: 'mine', // 'mine' | 'by-member'
    memberFreqFilter: 'all',
    memberCompPeriod: 'day',
    memberCompDate: new Date(),

    deferredInstallPrompt: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function openModal(id) {
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function getChoreMembers(members) {
    return members.filter((m) => m.role !== 'admin');
  }

  function getActiveChoreMembers(members) {
    return members.filter((m) => m.role !== 'admin' && m.active !== false);
  }

  // ========================================================================
  // RENDERING: AUTH & HEADER
  // ========================================================================
  function renderConnectionStatus(state) {
    const dot = $('connection-dot');
    const label = $('connection-label');
    const badge = $('btn-cloud-badge');

    if (state.mode === 'cloud') {
      dot.classList.add('online');
      label.textContent = 'Cloud Sync Active (Firebase)';
      badge.textContent = '☁️ Cloud';
      badge.title = 'Connected to Firebase Cloud Sync';
    } else {
      dot.classList.remove('online');
      label.textContent = 'Local Preview Mode (This Device)';
      badge.textContent = '📱 Local';
      badge.title = 'Local Preview Mode — Click to connect Firebase';
    }
  }

  function renderAuthScreen(state) {
    const authScreen = $('auth-screen');
    const appShell = $('app-shell');

    if (!state.ready) {
      authScreen.classList.remove('hidden');
      appShell.classList.add('hidden');
      return;
    }

    if (!state.user) {
      authScreen.classList.remove('hidden');
      appShell.classList.add('hidden');

      const cloudPanel = $('cloud-auth-panel');
      const demoPanel = $('demo-auth-panel');
      if (state.mode === 'cloud') {
        cloudPanel.classList.remove('hidden');
        demoPanel.classList.add('hidden');
      } else {
        cloudPanel.classList.add('hidden');
        demoPanel.classList.remove('hidden');
        renderDemoProfileGrid(state.members);
      }
      return;
    }

    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');

    const user = state.user;
    $('header-avatar').textContent = user.avatar || '🧑';
    $('header-avatar').style.background = UI.hexToSoftBg(user.color);
    $('header-greeting').textContent = `Hi, ${user.name}!`;
    const roleBadge = $('header-role-badge');
    roleBadge.textContent = user.role === 'admin' ? 'Admin' : 'Family';
    roleBadge.classList.toggle('admin', user.role === 'admin');
    $('header-subline').textContent = state.mode === 'cloud'
      ? 'Synced across family devices'
      : 'Local preview mode';

    if (user.role === 'admin') {
      $('admin-view').classList.remove('hidden');
      $('admin-bottom-nav').classList.remove('hidden');
      $('member-view').classList.add('hidden');
      $('member-bottom-nav').classList.add('hidden');
      renderAdminView(state);
    } else {
      $('member-view').classList.remove('hidden');
      $('member-bottom-nav').classList.remove('hidden');
      $('admin-view').classList.add('hidden');
      $('admin-bottom-nav').classList.add('hidden');
      renderMemberView(state);
    }
  }

  function renderDemoProfileGrid(members) {
    const grid = $('demo-profile-grid');
    grid.innerHTML = members.map((m) => `
      <button type="button" class="profile-pick-card" data-demo-member-id="${UI.escapeHtml(m.id)}">
        <div class="profile-pick-avatar" style="background:${UI.hexToSoftBg(m.color)}">
          ${UI.escapeHtml(m.avatar || '🧑')}
        </div>
        <span class="profile-pick-name">${UI.escapeHtml(m.name)}</span>
        <span class="profile-pick-role">${m.role === 'admin' ? 'Admin' : 'Member'}</span>
      </button>
    `).join('');
  }

  // ========================================================================
  // SHARED TASK CARD BUILDERS
  // ========================================================================
  function buildTaskBadgesHtml(task, extraMemberLabel) {
    const fMeta = UI.FREQ_META[task.frequency] || UI.FREQ_META.daily;
    const schedLabel = task.scheduleType === 'one_time' ? '🎯 One-Time' : '🔁 Repeat';
    let assignLabel = extraMemberLabel || '';
    if (!assignLabel) {
      if (task.assignType === 'all_individual') assignLabel = '👨‍👩‍👧‍👦 Everyone (Own)';
      else if (task.assignType === 'all_shared') assignLabel = '🤝 Shared (Anyone)';
    }

    return `
      <div class="task-badges">
        <span class="badge ${fMeta.badgeClass}">${fMeta.icon} ${fMeta.label}</span>
        <span class="badge badge-type">${schedLabel}</span>
        ${assignLabel ? `<span class="badge badge-member">${UI.escapeHtml(assignLabel)}</span>` : ''}
      </div>
    `;
  }

  function renderEmptyState(emoji, title, desc) {
    return `
      <div class="empty-state">
        <div class="empty-emoji">${emoji}</div>
        <h3>${UI.escapeHtml(title)}</h3>
        <p class="muted-text">${UI.escapeHtml(desc)}</p>
      </div>
    `;
  }

  // ========================================================================
  // ADMIN VIEW RENDERING (5 TABS)
  // ========================================================================
  function renderAdminView(state) {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminTab === ui.adminTab);
    });
    ['tasks', 'add', 'completed', 'stars', 'family'].forEach((tab) => {
      const panel = $(`admin-tab-${tab}`);
      if (panel) panel.classList.toggle('hidden', ui.adminTab !== tab);
    });

    if (ui.adminTab === 'tasks') renderAdminTasks(state);
    if (ui.adminTab === 'add') renderAddTaskMemberPicker(state);
    if (ui.adminTab === 'completed') renderAdminCompleted(state);
    if (ui.adminTab === 'stars') renderAdminStars(state);
    if (ui.adminTab === 'family') renderAdminFamily(state);
  }

  function renderAdminTasks(state) {
    const activeMembers = getActiveChoreMembers(state.members);
    const now = new Date();
    const container = $('admin-tasks-container');

    document.querySelectorAll('[data-admin-tasks-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.adminTasksView === ui.adminTasksView);
    });
    $('admin-freq-filters').classList.toggle('hidden', ui.adminTasksView === 'by-member');
    document.querySelectorAll('#admin-freq-filters .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.freq === ui.adminFreqFilter);
    });

    if (ui.adminTasksView === 'all') {
      const pendingTasks = state.tasks.filter((t) => {
        if (t.archived) return false;
        if (ui.adminFreqFilter !== 'all' && t.frequency !== ui.adminFreqFilter) return false;
        return Cycles.getRemainingMembersForTask(t, state.completions, activeMembers, now).length > 0;
      });

      if (pendingTasks.length === 0) {
        container.innerHTML = renderEmptyState('🎉', 'All caught up!', 'No pending tasks match this filter.');
        return;
      }

      container.innerHTML = pendingTasks.map((task) => {
        const remaining = Cycles.getRemainingMembersForTask(task, state.completions, activeMembers, now);
        let assigneeText = '';
        if (task.assignType === 'one') {
          const m = state.members.find((x) => x.id === task.assignedMemberId);
          assigneeText = m ? `${m.avatar} ${m.name}` : 'Unassigned';
        } else if (task.assignType === 'all_individual') {
          assigneeText = `Left: ${remaining.map((m) => m.name).join(', ')}`;
        } else {
          assigneeText = '🤝 Shared (Anyone)';
        }

        return `
          <div class="task-card">
            <div class="task-left">
              <div class="task-icon-badge">${UI.escapeHtml(task.icon || '🧹')}</div>
              <div class="task-body">
                <h3 class="task-title">${UI.escapeHtml(task.title)}</h3>
                ${task.notes ? `<p class="task-note">${UI.escapeHtml(task.notes)}</p>` : ''}
                ${buildTaskBadgesHtml(task, assigneeText)}
              </div>
            </div>
            <div class="task-actions">
              <button type="button" class="btn-icon-sq" data-admin-complete="${UI.escapeHtml(task.id)}" title="Mark Done">✅</button>
              <button type="button" class="btn-icon-sq" data-admin-edit="${UI.escapeHtml(task.id)}" title="Edit Task">✏️</button>
              <button type="button" class="btn-icon-sq danger" data-admin-delete="${UI.escapeHtml(task.id)}" title="Delete Task">🗑️</button>
            </div>
          </div>
        `;
      }).join('');
      return;
    }

    // View 2: By Family Member
    if (activeMembers.length === 0) {
      container.innerHTML = renderEmptyState('👨‍👩‍👧‍👦', 'No active members', 'Add family members in the Family tab.');
      return;
    }

    container.innerHTML = activeMembers.map((member) => {
      const pending = Cycles.getPendingTasksForMember(member.id, state.tasks, state.completions, activeMembers, now);
      return `
        <div class="member-group-card">
          <div class="member-group-header">
            <div class="member-group-title">
              <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(member.color)}">${UI.escapeHtml(member.avatar)}</span>
              <span>${UI.escapeHtml(member.name)}</span>
            </div>
            <span class="count-pill">${pending.length} pending</span>
          </div>
          ${pending.length === 0
            ? `<p class="muted-text">🎉 All chores finished!</p>`
            : `<div class="group-tasks-stack">
                ${pending.map((task) => `
                  <div class="task-card">
                    <div class="task-left">
                      <div class="task-icon-badge">${UI.escapeHtml(task.icon || '🧹')}</div>
                      <div class="task-body">
                        <h3 class="task-title">${UI.escapeHtml(task.title)}</h3>
                        ${task.notes ? `<p class="task-note">${UI.escapeHtml(task.notes)}</p>` : ''}
                        ${buildTaskBadgesHtml(task)}
                      </div>
                    </div>
                    <div class="task-actions">
                      <button type="button" class="btn-icon-sq" data-complete-task="${UI.escapeHtml(task.id)}" data-complete-member="${UI.escapeHtml(member.id)}" title="Complete">✅</button>
                      <button type="button" class="btn-icon-sq" data-admin-edit="${UI.escapeHtml(task.id)}" title="Edit">✏️</button>
                      <button type="button" class="btn-icon-sq danger" data-admin-delete="${UI.escapeHtml(task.id)}" title="Delete">🗑️</button>
                    </div>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      `;
    }).join('');
  }

  function renderAddTaskMemberPicker(state) {
    const activeMembers = getActiveChoreMembers(state.members);
    const picker = $('new-task-member-picker');
    const hiddenInput = $('new-task-member-id');
    if (!hiddenInput.value && activeMembers.length > 0) {
      hiddenInput.value = activeMembers[0].id;
    }

    picker.innerHTML = activeMembers.map((m) => `
      <button type="button" class="member-pick-pill ${hiddenInput.value === m.id ? 'active' : ''}" data-pick-member="${UI.escapeHtml(m.id)}">
        <span>${UI.escapeHtml(m.avatar)}</span>
        <span>${UI.escapeHtml(m.name)}</span>
      </button>
    `).join('');

    const assignType = $('new-task-assign-type').value;
    $('new-task-member-group').classList.toggle('hidden', assignType !== 'one');
  }

  function renderCompletedListByMember(state, periodType, anchorDate, containerId, prioritizeMemberId) {
    const container = $(containerId);
    const filtered = state.completions
      .filter((c) => Cycles.isTimestampInPeriod(c.completedAt, periodType, anchorDate))
      .sort((a, b) => b.completedAt - a.completedAt);

    if (filtered.length === 0) {
      container.innerHTML = renderEmptyState('📭', 'No completed chores here', 'Try another day, week, or month using the arrows above.');
      return;
    }

    const choreMembers = getChoreMembers(state.members);
    const orderedMembers = [...choreMembers];
    if (prioritizeMemberId) {
      orderedMembers.sort((a, b) => {
        if (a.id === prioritizeMemberId) return -1;
        if (b.id === prioritizeMemberId) return 1;
        return 0;
      });
    }

    const sections = [];
    orderedMembers.forEach((member) => {
      const items = filtered.filter((c) => c.memberId === member.id);
      if (items.length === 0) return;
      const isSelf = prioritizeMemberId && member.id === prioritizeMemberId;
      sections.push(`
        <div class="member-group-card ${isSelf ? 'is-current-user' : ''}">
          <div class="member-group-header">
            <div class="member-group-title">
              <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(member.color)}">${UI.escapeHtml(member.avatar)}</span>
              <span>${UI.escapeHtml(member.name)}${isSelf ? ' (You)' : ''}</span>
            </div>
            <span class="count-pill">${items.length} done</span>
          </div>
          <div class="group-tasks-stack">
            ${items.map((c) => {
              const fMeta = UI.FREQ_META[c.frequency] || UI.FREQ_META.daily;
              return `
                <div class="completed-row">
                  <div class="completed-row-left">
                    <span style="font-size:1.25rem">${UI.escapeHtml(c.taskIcon || '✅')}</span>
                    <div>
                      <div style="font-weight:800">${UI.escapeHtml(c.taskTitle)}</div>
                      <span class="badge ${fMeta.badgeClass}">${fMeta.icon} ${fMeta.label}</span>
                    </div>
                  </div>
                  <div class="completed-time">${UI.escapeHtml(UI.formatTimeShort(c.completedAt))}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `);
    });

    container.innerHTML = sections.join('');
  }

  function renderAdminCompleted(state) {
    document.querySelectorAll('#admin-completed-period-type .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.period === ui.adminCompPeriod);
    });
    $('admin-period-label').textContent = Cycles.formatPeriodLabel(ui.adminCompPeriod, ui.adminCompDate);
    renderCompletedListByMember(state, ui.adminCompPeriod, ui.adminCompDate, 'admin-completed-container', null);
  }

  function renderStarLedger(members, starEvents, containerId, currentMemberId, tasks, completions) {
    const balances = Cycles.computeStarBalances(members, starEvents);
    const ordered = [...members];
    if (currentMemberId) {
      ordered.sort((a, b) => (a.id === currentMemberId ? -1 : b.id === currentMemberId ? 1 : 0));
    }

    $(containerId).innerHTML = ordered.map((m) => {
      const bal = balances[m.id] || { earned: 0, traded: 0, active: 0 };
      const isSelf = currentMemberId && m.id === currentMemberId;
      const wk = tasks ? Cycles.getWeeklyProgressForMember(m.id, tasks, completions, new Date()) : null;
      return `
        <div class="star-member-card ${isSelf ? 'is-current-user' : ''}">
          <div class="member-group-title">
            <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(m.color)}">${UI.escapeHtml(m.avatar)}</span>
            <span>${UI.escapeHtml(m.name)}${isSelf ? ' (You)' : ''}</span>
          </div>
          <div class="star-stats-row">
            <div class="star-stat-box active-box">
              <div class="star-stat-num">⭐ ${bal.active}</div>
              <div class="star-stat-lbl">Active</div>
            </div>
            <div class="star-stat-box">
              <div class="star-stat-num">${bal.earned}</div>
              <div class="star-stat-lbl">Earned</div>
            </div>
            <div class="star-stat-box">
              <div class="star-stat-num">${bal.traded}</div>
              <div class="star-stat-lbl">Traded</div>
            </div>
          </div>
          ${wk ? `
            <div style="margin-top:10px">
              <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:800;color:var(--text-muted)">
                <span>This Week's Chores</span>
                <span>${wk.totalDue ? `${wk.totalDone}/${wk.totalDue} (${wk.pct}%)` : 'None assigned'}</span>
              </div>
              <div class="progress-bar-track">
                <div class="progress-bar-fill" style="width:${wk.pct}%"></div>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function renderStarHistory(starEvents, members, containerId) {
    const container = $(containerId);
    const sorted = [...starEvents].sort((a, b) => b.createdAt - a.createdAt);
    if (sorted.length === 0) {
      container.innerHTML = renderEmptyState('🌟', 'No star history yet', 'Weekly stars and trade-ins will appear here.');
      return;
    }

    container.innerHTML = sorted.map((ev) => {
      const m = members.find((x) => x.id === ev.memberId);
      const isTrade = ev.type === 'trade';
      return `
        <div class="history-item">
          <div class="completed-row-left">
            <span style="font-size:1.3rem">${m ? UI.escapeHtml(m.avatar) : '⭐'}</span>
            <div>
              <div style="font-weight:800">${UI.escapeHtml(ev.memberName || (m ? m.name : 'Member'))}</div>
              <div class="muted-text" style="margin:0">${UI.escapeHtml(ev.description)}</div>
              <div class="completed-time">${UI.escapeHtml(UI.formatTimeShort(ev.createdAt))}</div>
            </div>
          </div>
          <span class="history-delta ${isTrade ? 'minus' : 'plus'}">
            ${isTrade ? `-${ev.amount} 🎁` : `+${ev.amount} ⭐`}
          </span>
        </div>
      `;
    }).join('');
  }

  function renderAdminStars(state) {
    const choreMembers = getChoreMembers(state.members);
    const activeMembers = getActiveChoreMembers(state.members);
    const weekKey = Cycles.getWeekKey(ui.adminStarWeekDate);
    $('admin-star-week-label').textContent = Cycles.formatPeriodLabel('week', ui.adminStarWeekDate);

    // Weekly checklist
    $('admin-weekly-star-checklist').innerHTML = activeMembers.map((m) => {
      const prog = Cycles.getWeeklyProgressForMember(m.id, state.tasks, state.completions, ui.adminStarWeekDate);
      const alreadyAwarded = state.starEvents.some(
        (ev) => ev.memberId === m.id && ev.type === 'weekly' && ev.weekKey === weekKey
      );
      return `
        <div class="weekly-star-row ${prog.isComplete ? 'ready-100' : ''}">
          <div style="flex:1;min-width:190px">
            <div class="member-group-title">
              <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(m.color)}">${UI.escapeHtml(m.avatar)}</span>
              <span>${UI.escapeHtml(m.name)}</span>
              ${prog.isComplete ? '<span class="code-badge ok">✨ 100% Done!</span>' : ''}
            </div>
            <div class="muted-text" style="margin-top:4px">
              ${prog.totalDue > 0 ? `${prog.totalDone} of ${prog.totalDue} chores completed (${prog.pct}%)` : 'No daily/weekly chores assigned'}
            </div>
            <div class="progress-bar-track">
              <div class="progress-bar-fill" style="width:${prog.pct}%"></div>
            </div>
          </div>
          <div>
            ${alreadyAwarded
              ? `<span class="code-badge ok">⭐ Weekly Star Awarded</span>`
              : `<button type="button" class="btn btn-amber btn-sm" data-award-weekly="${UI.escapeHtml(m.id)}">⭐ Award Weekly Star</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    renderStarLedger(choreMembers, state.starEvents, 'admin-star-ledger', null);

    // Populate dropdowns preserving selection if valid
    const fillSelect = (selId) => {
      const sel = $(selId);
      const prev = sel.value;
      sel.innerHTML = choreMembers.map((m) => `<option value="${UI.escapeHtml(m.id)}">${UI.escapeHtml(m.avatar)} ${UI.escapeHtml(m.name)}</option>`).join('');
      if (choreMembers.some((m) => m.id === prev)) sel.value = prev;
    };
    fillSelect('trade-member-select');
    fillSelect('bonus-member-select');

    renderStarHistory(state.starEvents, state.members, 'admin-star-history');
  }

  function renderAdminFamily(state) {
    $('family-list-container').innerHTML = state.members.map((m) => {
      const isAdmin = m.role === 'admin';
      const codeStatus = isAdmin
        ? `<span class="code-badge ok">📧 Gmail Admin</span>`
        : m.hasCode
          ? `<span class="code-badge ok">🔑 Login: ${UI.escapeHtml(m.loginHandle || UI.slugifyHandle(m.name))}</span>`
          : `<span class="code-badge missing">⚠️ Needs Access Code</span>`;

      return `
        <div class="family-member-card">
          <div class="family-card-top">
            <div class="member-group-title">
              <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(m.color)}">${UI.escapeHtml(m.avatar)}</span>
              <div>
                <div>${UI.escapeHtml(m.name)}</div>
                <div class="muted-text" style="font-size:0.78rem;margin:0">${m.active === false ? 'Paused' : 'Active'}</div>
              </div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" data-edit-member="${UI.escapeHtml(m.id)}">✏️ Edit</button>
          </div>
          <div>${codeStatus}</div>
        </div>
      `;
    }).join('');
  }

  // ========================================================================
  // MEMBER VIEW RENDERING (3 TABS)
  // ========================================================================
  function renderMemberView(state) {
    const user = state.user;
    const activeMembers = getActiveChoreMembers(state.members);
    const now = new Date();

    // Update bottom nav active state
    document.querySelectorAll('[data-member-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.memberTab === ui.memberTab);
    });
    ['tasks', 'completed', 'stars'].forEach((tab) => {
      const panel = $(`member-tab-${tab}`);
      if (panel) panel.classList.toggle('hidden', ui.memberTab !== tab);
    });

    // Update Hero Banner
    const myPending = Cycles.getPendingTasksForMember(user.memberId, state.tasks, state.completions, activeMembers, now);
    const todayLeft = myPending.filter((t) => t.frequency === 'daily').length;
    const balances = Cycles.computeStarBalances(state.members, state.starEvents);
    const myStars = balances[user.memberId] || { active: 0, earned: 0, traded: 0 };
    const wkProg = Cycles.getWeeklyProgressForMember(user.memberId, state.tasks, state.completions, now, now);

    $('member-today-pill').textContent = todayLeft === 0 ? '🎉 Today is all done!' : `☀️ ${todayLeft} left today`;
    $('member-hero-title').textContent = myPending.length === 0
      ? `Awesome job, ${user.name}! All chores done!`
      : `You have ${myPending.length} chore${myPending.length === 1 ? '' : 's'} waiting`;
    $('member-weekly-progress-text').textContent = wkProg.totalDue > 0
      ? `This week's star progress: ${wkProg.totalDone}/${wkProg.totalDue} (${wkProg.pct}%)`
      : `Keep checking off your chores to earn weekly stars!`;
    $('member-active-stars').textContent = String(myStars.active);

    if (ui.memberTab === 'tasks') renderMemberTasks(state);
    if (ui.memberTab === 'completed') renderMemberCompleted(state);
    if (ui.memberTab === 'stars') renderMemberStars(state);
  }

  function renderMemberTasks(state) {
    const user = state.user;
    const activeMembers = getActiveChoreMembers(state.members);
    const now = new Date();
    const container = $('member-tasks-container');

    document.querySelectorAll('[data-member-tasks-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.memberTasksView === ui.memberTasksView);
    });
    $('member-freq-filters').classList.toggle('hidden', ui.memberTasksView === 'by-member');
    document.querySelectorAll('#member-freq-filters .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.freq === ui.memberFreqFilter);
    });

    if (ui.memberTasksView === 'mine') {
      const pending = Cycles.getPendingTasksForMember(user.memberId, state.tasks, state.completions, activeMembers, now)
        .filter((t) => ui.memberFreqFilter === 'all' || t.frequency === ui.memberFreqFilter);

      if (pending.length === 0) {
        container.innerHTML = renderEmptyState('🌟', 'Nothing pending here!', 'Great job — enjoy your free time!');
        return;
      }

      container.innerHTML = pending.map((task) => `
        <div class="task-card">
          <div class="task-left">
            <div class="task-icon-badge">${UI.escapeHtml(task.icon || '🧹')}</div>
            <div class="task-body">
              <h3 class="task-title">${UI.escapeHtml(task.title)}</h3>
              ${task.notes ? `<p class="task-note">${UI.escapeHtml(task.notes)}</p>` : ''}
              ${buildTaskBadgesHtml(task)}
            </div>
          </div>
          <div class="task-actions">
            <button type="button" class="btn-done-big" data-complete-task="${UI.escapeHtml(task.id)}" data-complete-member="${UI.escapeHtml(user.memberId)}">
              <span>✅</span> Done!
            </button>
          </div>
        </div>
      `).join('');
      return;
    }

    // View 2: By Family Member (Current user first)
    const ordered = [...activeMembers].sort((a, b) => (a.id === user.memberId ? -1 : b.id === user.memberId ? 1 : 0));
    container.innerHTML = ordered.map((member) => {
      const pending = Cycles.getPendingTasksForMember(member.id, state.tasks, state.completions, activeMembers, now);
      const isSelf = member.id === user.memberId;
      return `
        <div class="member-group-card ${isSelf ? 'is-current-user' : ''}">
          <div class="member-group-header">
            <div class="member-group-title">
              <span class="member-avatar-sm" style="background:${UI.hexToSoftBg(member.color)}">${UI.escapeHtml(member.avatar)}</span>
              <span>${UI.escapeHtml(member.name)}${isSelf ? ' (You)' : ''}</span>
            </div>
            <span class="count-pill">${pending.length} pending</span>
          </div>
          ${pending.length === 0
            ? `<p class="muted-text">🎉 All caught up!</p>`
            : `<div class="group-tasks-stack">
                ${pending.map((task) => `
                  <div class="task-card">
                    <div class="task-left">
                      <div class="task-icon-badge">${UI.escapeHtml(task.icon || '🧹')}</div>
                      <div class="task-body">
                        <h3 class="task-title">${UI.escapeHtml(task.title)}</h3>
                        ${task.notes ? `<p class="task-note">${UI.escapeHtml(task.notes)}</p>` : ''}
                        ${buildTaskBadgesHtml(task)}
                      </div>
                    </div>
                    ${isSelf ? `
                      <div class="task-actions">
                        <button type="button" class="btn-done-big" data-complete-task="${UI.escapeHtml(task.id)}" data-complete-member="${UI.escapeHtml(member.id)}">
                          <span>✅</span> Done!
                        </button>
                      </div>
                    ` : ''}
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      `;
    }).join('');
  }

  function renderMemberCompleted(state) {
    document.querySelectorAll('#member-completed-period-type .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.period === ui.memberCompPeriod);
    });
    $('member-period-label').textContent = Cycles.formatPeriodLabel(ui.memberCompPeriod, ui.memberCompDate);
    renderCompletedListByMember(state, ui.memberCompPeriod, ui.memberCompDate, 'member-completed-container', state.user.memberId);
  }

  function renderMemberStars(state) {
    const choreMembers = getChoreMembers(state.members);
    renderStarLedger(choreMembers, state.starEvents, 'member-star-ledger', state.user.memberId, state.tasks, state.completions);
    renderStarHistory(state.starEvents, state.members, 'member-star-history');
  }

  // ========================================================================
  // STATIC PICKER INITIALIZATION & EVENT BINDING
  // ========================================================================
  function initPickers() {
    $('task-icon-picker').innerHTML = UI.TASK_ICONS.map((ic, idx) => `
      <button type="button" class="emoji-btn ${idx === 0 ? 'active' : ''}" data-task-icon="${ic}">${ic}</button>
    `).join('');

    $('new-member-avatar-picker').innerHTML = UI.AVATAR_ICONS.map((av, idx) => `
      <button type="button" class="emoji-btn ${av === '🦊' ? 'active' : ''}" data-member-avatar="${av}">${av}</button>
    `).join('');

    $('new-member-color-picker').innerHTML = UI.MEMBER_COLORS.map((col, idx) => `
      <button type="button" class="color-swatch ${idx === 0 ? 'active' : ''}" style="background:${col}" data-member-color="${col}" aria-label="Color ${col}"></button>
    `).join('');
  }

  function wireOptionGrid(gridId, hiddenInputId, onChange) {
    const grid = $(gridId);
    if (!grid) return;
    grid.addEventListener('click', (e) => {
      const card = e.target.closest('.option-card');
      if (!card) return;
      grid.querySelectorAll('.option-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
      $(hiddenInputId).value = card.dataset.value;
      if (onChange) onChange(card.dataset.value);
    });
  }

  function openEditTaskModal(taskId) {
    const state = Store.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const activeMembers = getActiveChoreMembers(state.members);
    const sel = $('edit-task-member-id');
    sel.innerHTML = activeMembers.map((m) => `<option value="${UI.escapeHtml(m.id)}">${UI.escapeHtml(m.avatar)} ${UI.escapeHtml(m.name)}</option>`).join('');

    $('edit-task-id').value = task.id;
    $('edit-task-title').value = task.title;
    $('edit-task-icon').value = task.icon || '🧹';
    $('edit-task-notes').value = task.notes || '';
    $('edit-task-frequency').value = task.frequency;
    $('edit-task-schedule').value = task.scheduleType;
    $('edit-task-assign-type').value = task.assignType;
    if (task.assignedMemberId) sel.value = task.assignedMemberId;
    $('edit-task-member-group').classList.toggle('hidden', task.assignType !== 'one');

    openModal('edit-task-modal');
  }

  function openEditMemberModal(memberId) {
    const state = Store.getState();
    const m = state.members.find((x) => x.id === memberId);
    if (!m) return;

    $('edit-member-id').value = m.id;
    $('edit-member-name').value = m.name;
    $('edit-member-avatar').value = m.avatar || '🧑';
    $('edit-member-color').value = m.color || '#FF8A5B';
    $('edit-member-active').checked = m.active !== false;
    $('edit-member-new-code').value = '';

    const codeBox = $('edit-member-new-code').closest('.code-reset-box');
    if (m.role === 'admin') {
      codeBox.classList.add('hidden');
    } else {
      codeBox.classList.remove('hidden');
      $('edit-member-handle-hint').textContent = m.hasCode
        ? `Current login handle: "${m.loginHandle || UI.slugifyHandle(m.name)}". Entering a new code issues a fresh login handle.`
        : `Initial login handle will be "${m.loginHandle || UI.slugifyHandle(m.name)}". Enter a 6+ character code so they can sign in.`;
    }

    openModal('edit-member-modal');
  }

  function openCompleteAsModal(taskId) {
    const state = Store.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const activeMembers = getActiveChoreMembers(state.members);
    const remaining = Cycles.getRemainingMembersForTask(task, state.completions, activeMembers, new Date());

    if (task.assignType === 'one' && remaining.length === 1) {
      Store.completeTask(task, remaining[0]).then(() => {
        UI.showToast(`✅ Marked "${task.title}" done for ${remaining[0].name}!`, 'success');
      });
      return;
    }

    $('complete-as-task-title').textContent = `Task: ${task.icon || '🧹'} ${task.title}`;
    $('complete-as-member-list').innerHTML = remaining.map((m) => `
      <button type="button" class="profile-pick-card" data-complete-task="${UI.escapeHtml(task.id)}" data-complete-member="${UI.escapeHtml(m.id)}">
        <div class="profile-pick-avatar" style="background:${UI.hexToSoftBg(m.color)}">${UI.escapeHtml(m.avatar)}</div>
        <span class="profile-pick-name">${UI.escapeHtml(m.name)}</span>
      </button>
    `).join('');
    openModal('complete-as-modal');
  }

  function bindEvents() {
    // Cloud setup modal
    const openSetup = () => {
      const cfg = Config.getActiveConfig();
      $('setup-admin-email').value = cfg.adminEmail || '';
      $('setup-firebase-json').value = Config.isValidFirebaseConfig(cfg.firebaseConfig)
        ? JSON.stringify(cfg.firebaseConfig, null, 2)
        : '';
      openModal('cloud-setup-modal');
    };
    $('btn-open-cloud-setup').addEventListener('click', openSetup);
    $('btn-cloud-badge').addEventListener('click', openSetup);

    $('cloud-setup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        const email = $('setup-admin-email').value.trim().toLowerCase();
        let rawJson = $('setup-firebase-json').value.trim();
        if (!rawJson) {
          throw new Error('Please paste your Firebase Web Config JSON first (or upload your updated js/config.js to GitHub).');
        }
        // Support pasting `const firebaseConfig = { ... };` directly from Firebase Console
        rawJson = rawJson
          .replace(/^(?:const|let|var)\s+\w+\s*=\s*/i, '')
          .replace(/;+\s*$/, '');
        let parsed;
        try {
          parsed = JSON.parse(rawJson);
        } catch (_) {
          const normalized = rawJson
            .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
            .replace(/'([^']*)'/g, '"$1"')
            .replace(/,\s*}/g, '}');
          parsed = JSON.parse(normalized);
        }
        if (!Config.isValidFirebaseConfig(parsed)) {
          throw new Error('Please paste a valid Firebase config JSON with apiKey and projectId.');
        }
        Config.saveOverride(parsed, email);
        closeModal('cloud-setup-modal');
        UI.showToast('☁️ Firebase config saved! Reloading...', 'success');
        setTimeout(() => global.location.reload(), 500);
      } catch (err) {
        UI.showToast(err.message || 'Invalid Firebase JSON', 'error');
      }
    });

    $('btn-use-demo-mode').addEventListener('click', () => {
      Config.clearOverride();
      closeModal('cloud-setup-modal');
      UI.showToast('📱 Switched to Local Preview Mode', 'success');
      setTimeout(() => global.location.reload(), 400);
    });

    // Auth forms
    $('member-signin-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('auth-error');
      errBox.classList.add('hidden');
      try {
        await Store.signInMember($('member-login-name').value, $('member-login-code').value);
      } catch (err) {
        errBox.textContent = err.message || 'Could not sign in. Check your name and 6+ character code.';
        errBox.classList.remove('hidden');
      }
    });

    $('btn-google-admin-signin').addEventListener('click', async () => {
      const errBox = $('auth-error');
      errBox.classList.add('hidden');
      try {
        await Store.signInAdminGoogle();
      } catch (err) {
        errBox.textContent = err.message || 'Google sign-in failed.';
        errBox.classList.remove('hidden');
      }
    });

    $('demo-profile-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-demo-member-id]');
      if (!card) return;
      Store.selectDemoProfile(card.dataset.demoMemberId);
    });

    $('btn-switch-user').addEventListener('click', async () => {
      await Store.signOut();
      UI.showToast('Signed out — choose a profile', '');
    });

    // Bottom Navigation (Admin & Member)
    $('admin-bottom-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-admin-tab]');
      if (!btn) return;
      ui.adminTab = btn.dataset.adminTab;
      renderAdminView(Store.getState());
    });

    $('member-bottom-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-member-tab]');
      if (!btn) return;
      ui.memberTab = btn.dataset.memberTab;
      renderMemberView(Store.getState());
    });

    // Admin All Tasks filters
    $('admin-tab-tasks').addEventListener('click', async (e) => {
      const viewBtn = e.target.closest('[data-admin-tasks-view]');
      if (viewBtn) {
        ui.adminTasksView = viewBtn.dataset.adminTasksView;
        renderAdminTasks(Store.getState());
        return;
      }
      const freqBtn = e.target.closest('#admin-freq-filters .chip');
      if (freqBtn) {
        ui.adminFreqFilter = freqBtn.dataset.freq;
        renderAdminTasks(Store.getState());
        return;
      }
      const editBtn = e.target.closest('[data-admin-edit]');
      if (editBtn) {
        openEditTaskModal(editBtn.dataset.adminEdit);
        return;
      }
      const delBtn = e.target.closest('[data-admin-delete]');
      if (delBtn) {
        if (global.confirm('Delete this task? Completed history will still be kept.')) {
          await Store.deleteTask(delBtn.dataset.adminDelete);
          UI.showToast('🗑️ Task deleted', '');
        }
        return;
      }
      const compBtn = e.target.closest('[data-admin-complete]');
      if (compBtn) {
        openCompleteAsModal(compBtn.dataset.adminComplete);
        return;
      }
      const directDoneBtn = e.target.closest('[data-complete-task]');
      if (directDoneBtn) {
        const st = Store.getState();
        const task = st.tasks.find((t) => t.id === directDoneBtn.dataset.completeTask);
        const member = st.members.find((m) => m.id === directDoneBtn.dataset.completeMember);
        if (task && member) {
          await Store.completeTask(task, member);
          UI.showToast(`🎉 "${task.title}" completed for ${member.name}!`, 'success');
        }
      }
    });

    // Add New Task pickers & submit
    $('task-icon-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-task-icon]');
      if (!btn) return;
      $('task-icon-picker').querySelectorAll('.emoji-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      $('new-task-icon').value = btn.dataset.taskIcon;
    });

    wireOptionGrid('new-task-freq-grid', 'new-task-frequency');
    wireOptionGrid('new-task-schedule-grid', 'new-task-schedule');
    wireOptionGrid('new-task-assign-grid', 'new-task-assign-type', () => {
      renderAddTaskMemberPicker(Store.getState());
    });

    $('new-task-member-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-member]');
      if (!btn) return;
      $('new-task-member-id').value = btn.dataset.pickMember;
      renderAddTaskMemberPicker(Store.getState());
    });

    $('add-task-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const assignType = $('new-task-assign-type').value;
      const assignedMemberId = $('new-task-member-id').value;
      if (assignType === 'one' && !assignedMemberId) {
        UI.showToast('Please select a family member.', 'error');
        return;
      }
      await Store.addTask({
        title: $('new-task-title').value,
        notes: $('new-task-notes').value,
        icon: $('new-task-icon').value,
        frequency: $('new-task-frequency').value,
        scheduleType: $('new-task-schedule').value,
        assignType,
        assignedMemberId
      });
      $('new-task-title').value = '';
      $('new-task-notes').value = '';
      UI.showToast('✨ New chore created!', 'success');
      ui.adminTab = 'tasks';
      renderAdminView(Store.getState());
    });

    // Edit task modal
    $('edit-task-assign-type').addEventListener('change', (e) => {
      $('edit-task-member-group').classList.toggle('hidden', e.target.value !== 'one');
    });

    $('edit-task-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await Store.updateTask($('edit-task-id').value, {
        title: $('edit-task-title').value,
        icon: $('edit-task-icon').value,
        notes: $('edit-task-notes').value,
        frequency: $('edit-task-frequency').value,
        scheduleType: $('edit-task-schedule').value,
        assignType: $('edit-task-assign-type').value,
        assignedMemberId: $('edit-task-member-id').value
      });
      closeModal('edit-task-modal');
      UI.showToast('✏️ Task updated!', 'success');
    });

    // Complete-As modal
    $('complete-as-member-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-complete-task]');
      if (!btn) return;
      const st = Store.getState();
      const task = st.tasks.find((t) => t.id === btn.dataset.completeTask);
      const member = st.members.find((m) => m.id === btn.dataset.completeMember);
      if (task && member) {
        await Store.completeTask(task, member);
        closeModal('complete-as-modal');
        UI.showToast(`🎉 "${task.title}" completed for ${member.name}!`, 'success');
      }
    });

    // Admin Completed filters
    $('admin-completed-period-type').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      ui.adminCompPeriod = btn.dataset.period;
      ui.adminCompDate = new Date();
      renderAdminCompleted(Store.getState());
    });
    $('admin-period-prev').addEventListener('click', () => {
      ui.adminCompDate = Cycles.shiftPeriodDate(ui.adminCompPeriod, ui.adminCompDate, -1);
      renderAdminCompleted(Store.getState());
    });
    $('admin-period-next').addEventListener('click', () => {
      ui.adminCompDate = Cycles.shiftPeriodDate(ui.adminCompPeriod, ui.adminCompDate, 1);
      renderAdminCompleted(Store.getState());
    });

    // Admin Stars
    $('star-week-prev').addEventListener('click', () => {
      ui.adminStarWeekDate = Cycles.shiftPeriodDate('week', ui.adminStarWeekDate, -1);
      renderAdminStars(Store.getState());
    });
    $('star-week-next').addEventListener('click', () => {
      ui.adminStarWeekDate = Cycles.shiftPeriodDate('week', ui.adminStarWeekDate, 1);
      renderAdminStars(Store.getState());
    });

    $('admin-weekly-star-checklist').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-award-weekly]');
      if (!btn) return;
      const st = Store.getState();
      const member = st.members.find((m) => m.id === btn.dataset.awardWeekly);
      if (!member) return;
      const weekKey = Cycles.getWeekKey(ui.adminStarWeekDate);
      await Store.addStarEvent({
        member,
        type: 'weekly',
        amount: 1,
        description: `Weekly chores star (${Cycles.formatPeriodLabel('week', ui.adminStarWeekDate)})`,
        weekKey
      });
      UI.showToast(`⭐ Awarded weekly star to ${member.name}!`, 'star');
    });

    $('trade-stars-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const st = Store.getState();
      const member = st.members.find((m) => m.id === $('trade-member-select').value);
      const amount = parseInt($('trade-stars-amount').value, 10);
      const desc = $('trade-stars-desc').value.trim();
      if (!member || !amount || amount < 1 || !desc) return;

      const balances = Cycles.computeStarBalances(st.members, st.starEvents);
      const active = (balances[member.id] && balances[member.id].active) || 0;
      if (amount > active) {
        UI.showToast(`${member.name} only has ${active} active star(s).`, 'error');
        return;
      }
      await Store.addStarEvent({ member, type: 'trade', amount, description: desc });
      $('trade-stars-amount').value = '';
      $('trade-stars-desc').value = '';
      UI.showToast(`🎁 Traded ${amount} star(s) for ${member.name}!`, 'star');
    });

    $('bonus-stars-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const st = Store.getState();
      const member = st.members.find((m) => m.id === $('bonus-member-select').value);
      const amount = parseInt($('bonus-stars-amount').value, 10);
      const desc = $('bonus-stars-desc').value.trim();
      if (!member || !amount || amount < 1 || !desc) return;

      await Store.addStarEvent({ member, type: 'bonus', amount, description: desc });
      $('bonus-stars-amount').value = '1';
      $('bonus-stars-desc').value = '';
      UI.showToast(`⭐ Awarded ${amount} bonus star(s) to ${member.name}!`, 'star');
    });

    // Family Tab
    $('new-member-avatar-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-member-avatar]');
      if (!btn) return;
      $('new-member-avatar-picker').querySelectorAll('.emoji-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      $('new-member-avatar').value = btn.dataset.memberAvatar;
    });

    $('new-member-color-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-member-color]');
      if (!btn) return;
      $('new-member-color-picker').querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      $('new-member-color').value = btn.dataset.memberColor;
    });

    $('add-member-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const m = await Store.addFamilyMember({
          name: $('new-member-name').value,
          avatar: $('new-member-avatar').value,
          color: $('new-member-color').value,
          initialCode: $('new-member-code').value.trim()
        });
        $('new-member-name').value = '';
        $('new-member-code').value = '';
        UI.showToast(`🎉 Added ${m.name} (login: "${m.loginHandle}")!`, 'success');
      } catch (err) {
        UI.showToast(err.message || 'Could not add family member.', 'error');
      }
    });

    $('family-list-container').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-member]');
      if (btn) openEditMemberModal(btn.dataset.editMember);
    });

    $('edit-member-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await Store.updateFamilyMember($('edit-member-id').value, {
          name: $('edit-member-name').value,
          avatar: $('edit-member-avatar').value,
          color: $('edit-member-color').value,
          active: $('edit-member-active').checked,
          newCode: $('edit-member-new-code').value
        });
        closeModal('edit-member-modal');
        if (res && res.issuedHandle) {
          UI.showToast(`🔑 Updated! Login handle is "${res.issuedHandle}".`, 'success');
        } else {
          UI.showToast('✅ Family member updated!', 'success');
        }
      } catch (err) {
        UI.showToast(err.message || 'Could not update member.', 'error');
      }
    });

    // Member View interactions
    $('member-tab-tasks').addEventListener('click', async (e) => {
      const viewBtn = e.target.closest('[data-member-tasks-view]');
      if (viewBtn) {
        ui.memberTasksView = viewBtn.dataset.memberTasksView;
        renderMemberTasks(Store.getState());
        return;
      }
      const freqBtn = e.target.closest('#member-freq-filters .chip');
      if (freqBtn) {
        ui.memberFreqFilter = freqBtn.dataset.freq;
        renderMemberTasks(Store.getState());
        return;
      }
      const doneBtn = e.target.closest('[data-complete-task]');
      if (doneBtn) {
        const st = Store.getState();
        const task = st.tasks.find((t) => t.id === doneBtn.dataset.completeTask);
        const member = st.members.find((m) => m.id === doneBtn.dataset.completeMember);
        if (task && member) {
          await Store.completeTask(task, member);
          UI.showToast(`🎉 Great job! "${task.title}" done!`, 'success');
        }
      }
    });

    $('member-completed-period-type').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      ui.memberCompPeriod = btn.dataset.period;
      ui.memberCompDate = new Date();
      renderMemberCompleted(Store.getState());
    });
    $('member-period-prev').addEventListener('click', () => {
      ui.memberCompDate = Cycles.shiftPeriodDate(ui.memberCompPeriod, ui.memberCompDate, -1);
      renderMemberCompleted(Store.getState());
    });
    $('member-period-next').addEventListener('click', () => {
      ui.memberCompDate = Cycles.shiftPeriodDate(ui.memberCompPeriod, ui.memberCompDate, 1);
      renderMemberCompleted(Store.getState());
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    // PWA Install prompt
    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      ui.deferredInstallPrompt = e;
      $('btn-install-pwa').classList.remove('hidden');
    });
    $('btn-install-pwa').addEventListener('click', async () => {
      if (!ui.deferredInstallPrompt) return;
      ui.deferredInstallPrompt.prompt();
      await ui.deferredInstallPrompt.userChoice;
      ui.deferredInstallPrompt = null;
      $('btn-install-pwa').classList.add('hidden');
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (global.location.protocol === 'https:' || global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker registration skipped:', err);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPickers();
    bindEvents();
    registerServiceWorker();

    Store.onStateChange((state) => {
      renderConnectionStatus(state);
      renderAuthScreen(state);
    });
    Store.init();
  });
})(window);
