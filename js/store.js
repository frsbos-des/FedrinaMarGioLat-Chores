/**
 * ==========================================================================
 * Unified Data & Auth Store (Firebase Cloud Mode + Local Demo Mode)
 * ==========================================================================
 */
(function (global) {
  'use strict';

  const { Config, Cycles, UI } = global.ChoreApp;

  const LS_DEMO_DB_KEY = 'fcm_demo_db_v1';
  const LS_DEMO_USER_KEY = 'fcm_demo_user_v1';

  let state = {
    mode: 'demo', // 'cloud' | 'demo'
    ready: false,
    user: null,   // { role: 'admin'|'member', memberId, name, avatar, color, uid, email }
    members: [],
    tasks: [],
    completions: [],
    starEvents: []
  };

  let listeners = [];
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let unsubscribes = [];

  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (err) { console.error(err); }
    });
  }

  function setState(patch) {
    state = Object.assign({}, state, patch);
    notify();
  }

  function makeId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  // ========================================================================
  // LOCAL DEMO MODE HELPERS
  // ========================================================================
  function createSeedDemoDb() {
    const now = Date.now();
    const members = Config.DEFAULT_MEMBERS.map((m) => ({ ...m, hasCode: true }));
    const tasks = [
      {
        id: 'task-1',
        title: 'Make your bed',
        notes: 'Fluff pillows and straighten blanket',
        icon: '🛏️',
        frequency: 'daily',
        scheduleType: 'repeat',
        assignType: 'all_individual',
        assignedMemberId: null,
        createdAt: now - 3 * 86400000,
        archived: false
      },
      {
        id: 'task-2',
        title: 'Feed & walk Latte',
        notes: 'Fresh water bowl + morning walk',
        icon: '🐾',
        frequency: 'daily',
        scheduleType: 'repeat',
        assignType: 'one',
        assignedMemberId: 'member-diego',
        createdAt: now - 3 * 86400000,
        archived: false
      },
      {
        id: 'task-3',
        title: 'Empty dishwasher',
        notes: 'Put away cups and plates',
        icon: '🍽️',
        frequency: 'daily',
        scheduleType: 'repeat',
        assignType: 'all_shared',
        assignedMemberId: null,
        createdAt: now - 2 * 86400000,
        archived: false
      },
      {
        id: 'task-4',
        title: 'Organize study desk & backpack',
        notes: 'Ready for the school week',
        icon: '📚',
        frequency: 'weekly',
        scheduleType: 'repeat',
        assignType: 'one',
        assignedMemberId: 'member-marcos',
        createdAt: now - 2 * 86400000,
        archived: false
      },
      {
        id: 'task-5',
        title: 'Water indoor plants',
        notes: 'Living room and kitchen windowsill',
        icon: '🪴',
        frequency: 'weekly',
        scheduleType: 'repeat',
        assignType: 'one',
        assignedMemberId: 'member-cristina',
        createdAt: now - 2 * 86400000,
        archived: false
      },
      {
        id: 'task-6',
        title: 'Clean closet & donate unused clothes',
        notes: 'Seasonal refresh',
        icon: '✨',
        frequency: 'seasonal',
        scheduleType: 'repeat',
        assignType: 'all_individual',
        assignedMemberId: null,
        createdAt: now - 5 * 86400000,
        archived: false
      }
    ];

    const todayKey = Cycles.getDayKey(new Date());
    const completions = [
      {
        id: 'comp-1',
        taskId: 'task-1',
        taskTitle: 'Make your bed',
        taskIcon: '🛏️',
        frequency: 'daily',
        scheduleType: 'repeat',
        assignType: 'all_individual',
        memberId: 'member-cristina',
        memberName: 'Cristina',
        cycleKey: todayKey,
        completedAt: now - 3600000
      }
    ];

    const starEvents = [
      {
        id: 'star-1',
        memberId: 'member-diego',
        memberName: 'Diego',
        type: 'weekly',
        amount: 12,
        description: 'Weekly chores completed (starting balance)',
        weekKey: 'initial',
        createdAt: now - 10 * 86400000
      },
      {
        id: 'star-2',
        memberId: 'member-diego',
        memberName: 'Diego',
        type: 'trade',
        amount: 10,
        description: 'Traded for family movie night pick & ice cream',
        weekKey: '',
        createdAt: now - 4 * 86400000
      },
      {
        id: 'star-3',
        memberId: 'member-marcos',
        memberName: 'Marcos',
        type: 'weekly',
        amount: 5,
        description: 'Weekly chores completed',
        weekKey: 'initial',
        createdAt: now - 7 * 86400000
      },
      {
        id: 'star-4',
        memberId: 'member-cristina',
        memberName: 'Cristina',
        type: 'weekly',
        amount: 6,
        description: 'Weekly chores completed',
        weekKey: 'initial',
        createdAt: now - 7 * 86400000
      }
    ];

    return { members, tasks, completions, starEvents };
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(LS_DEMO_DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.members)) return parsed;
      }
    } catch (_) { /* ignore */ }
    const seeded = createSeedDemoDb();
    saveDemoDb(seeded);
    return seeded;
  }

  function saveDemoDb(db) {
    localStorage.setItem(LS_DEMO_DB_KEY, JSON.stringify(db));
  }

  function loadDemoUser(members) {
    try {
      const id = localStorage.getItem(LS_DEMO_USER_KEY);
      if (!id) return null;
      const m = members.find((x) => x.id === id);
      if (!m) return null;
      return {
        role: m.role === 'admin' ? 'admin' : 'member',
        memberId: m.id,
        name: m.name,
        avatar: m.avatar,
        color: m.color,
        uid: m.id,
        email: m.role === 'admin' ? Config.getActiveConfig().adminEmail : ''
      };
    } catch (_) {
      return null;
    }
  }

  // ========================================================================
  // FIREBASE CLOUD HELPERS
  // ========================================================================
  function familyRef() {
    return fbDb.collection('families').doc(Config.FAMILY_DOC_ID);
  }

  function detachListeners() {
    unsubscribes.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    unsubscribes = [];
  }

  function attachCloudListeners() {
    detachListeners();
    const base = familyRef();

    unsubscribes.push(
      base.collection('members').orderBy('name').onSnapshot((snap) => {
        const members = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setState({ members });
      })
    );

    unsubscribes.push(
      base.collection('tasks').orderBy('createdAt', 'desc').onSnapshot((snap) => {
        const tasks = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setState({ tasks });
      })
    );

    unsubscribes.push(
      base.collection('completions').orderBy('completedAt', 'desc').onSnapshot((snap) => {
        const completions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setState({ completions });
      })
    );

    unsubscribes.push(
      base.collection('starEvents').orderBy('createdAt', 'desc').onSnapshot((snap) => {
        const starEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setState({ starEvents });
      })
    );
  }

  async function seedDefaultMembersInCloudIfEmpty() {
    const col = familyRef().collection('members');
    const existing = await col.limit(1).get();
    if (!existing.empty) return;
    const batch = fbDb.batch();
    Config.DEFAULT_MEMBERS.forEach((m) => {
      const ref = col.doc(m.id);
      batch.set(ref, {
        ...m,
        hasCode: m.role === 'admin',
        authUid: null,
        createdAt: Date.now()
      });
    });
    await batch.commit();
  }

  async function createMemberAuthAccount(firebaseConfig, baseHandle, code, allowSuffixFallback) {
    const cleanBase = UI.slugifyHandle(baseHandle);
    const secondaryName = 'secondary-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const secondaryApp = global.firebase.initializeApp(firebaseConfig, secondaryName);
    const secondaryAuth = secondaryApp.auth();

    let chosenHandle = cleanBase;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const email = `${chosenHandle}@${Config.SYNTHETIC_EMAIL_DOMAIN}`;
        try {
          const cred = await secondaryAuth.createUserWithEmailAndPassword(email, code);
          await secondaryAuth.signOut();
          return { loginHandle: chosenHandle, authUid: cred.user.uid };
        } catch (err) {
          if (err && err.code === 'auth/email-already-in-use' && allowSuffixFallback) {
            chosenHandle = `${cleanBase}-${Math.floor(10 + Math.random() * 89)}`;
            continue;
          }
          throw err;
        }
      }
      throw new Error('Could not generate a unique login handle. Please try another name.');
    } finally {
      try { await secondaryApp.delete(); } catch (_) {}
    }
  }

  // ========================================================================
  // PUBLIC API
  // ========================================================================
  function init() {
    const cfg = Config.getActiveConfig();
    const hasFirebaseSdk = typeof global.firebase !== 'undefined';

    if (Config.isValidFirebaseConfig(cfg.firebaseConfig) && hasFirebaseSdk) {
      try {
        fbApp = global.firebase.apps && global.firebase.apps.length
          ? global.firebase.apps[0]
          : global.firebase.initializeApp(cfg.firebaseConfig);
        fbAuth = fbApp.auth();
        fbDb = fbApp.firestore();

        setState({ mode: 'cloud' });

        fbAuth.onAuthStateChanged(async (fbUser) => {
          if (!fbUser) {
            detachListeners();
            setState({ ready: true, user: null, members: [], tasks: [], completions: [], starEvents: [] });
            return;
          }

          const email = (fbUser.email || '').toLowerCase();
          const activeAdmin = Config.getActiveConfig().adminEmail;

          if (email && activeAdmin && email === activeAdmin) {
            try {
              await seedDefaultMembersInCloudIfEmpty();
            } catch (err) {
              console.warn('Seed check failed:', err);
            }
            attachCloudListeners();
            setState({
              ready: true,
              user: {
                role: 'admin',
                memberId: 'member-federico',
                name: fbUser.displayName || 'Federico',
                avatar: '🧑‍💼',
                color: '#FF8A5B',
                uid: fbUser.uid,
                email
              }
            });
            return;
          }

          // Member signed in with synthetic email
          if (email.endsWith(`@${Config.SYNTHETIC_EMAIL_DOMAIN}`)) {
            attachCloudListeners();
            const snap = await familyRef().collection('members').get();
            const members = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            const handleFromEmail = email.split('@')[0];
            const matched = members.find((m) => m.authUid === fbUser.uid)
              || members.find((m) => m.loginHandle === handleFromEmail);

            if (!matched) {
              await fbAuth.signOut();
              setState({ ready: true, user: null });
              return;
            }

            setState({
              ready: true,
              members,
              user: {
                role: 'member',
                memberId: matched.id,
                name: matched.name,
                avatar: matched.avatar,
                color: matched.color,
                uid: fbUser.uid,
                email
              }
            });
            return;
          }

          // Unauthorized Google email
          await fbAuth.signOut();
          setState({ ready: true, user: null });
          UI.showToast(`Signed-in email (${email}) is not configured as Admin.`, 'error');
        });
        return;
      } catch (err) {
        console.error('Firebase init failed, falling back to Demo Mode:', err);
      }
    }

    // Demo / Local Mode
    const db = loadDemoDb();
    const user = loadDemoUser(db.members);
    setState({
      mode: 'demo',
      ready: true,
      user,
      members: db.members,
      tasks: db.tasks,
      completions: db.completions,
      starEvents: db.starEvents
    });
  }

  function onStateChange(fn) {
    listeners.push(fn);
    fn(state);
    return () => {
      listeners = listeners.filter((x) => x !== fn);
    };
  }

  async function signInAdminGoogle() {
    if (state.mode !== 'cloud') throw new Error('Cloud mode is not configured.');
    const provider = new global.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await fbAuth.signInWithPopup(provider);
      const email = (res.user && res.user.email ? res.user.email : '').toLowerCase();
      const adminEmail = Config.getActiveConfig().adminEmail;
      if (adminEmail && email !== adminEmail) {
        await fbAuth.signOut();
        throw new Error(`This Gmail (${email}) does not match the configured Admin email (${adminEmail}).`);
      }
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
        await fbAuth.signInWithRedirect(provider);
        return;
      }
      throw err;
    }
  }

  async function signInMember(nameOrHandle, code) {
    if (state.mode !== 'cloud') throw new Error('Cloud mode is not configured.');
    const handle = UI.slugifyHandle(nameOrHandle);
    const email = `${handle}@${Config.SYNTHETIC_EMAIL_DOMAIN}`;
    await fbAuth.signInWithEmailAndPassword(email, code);
  }

  function selectDemoProfile(memberId) {
    const m = state.members.find((x) => x.id === memberId);
    if (!m) return;
    localStorage.setItem(LS_DEMO_USER_KEY, m.id);
    setState({
      user: {
        role: m.role === 'admin' ? 'admin' : 'member',
        memberId: m.id,
        name: m.name,
        avatar: m.avatar,
        color: m.color,
        uid: m.id,
        email: ''
      }
    });
  }

  async function signOut() {
    if (state.mode === 'cloud' && fbAuth) {
      await fbAuth.signOut();
    } else {
      localStorage.removeItem(LS_DEMO_USER_KEY);
      setState({ user: null });
    }
  }

  async function addTask(payload) {
    const task = {
      id: makeId('task'),
      title: payload.title.trim(),
      notes: (payload.notes || '').trim(),
      icon: payload.icon || '🧹',
      frequency: payload.frequency,
      scheduleType: payload.scheduleType,
      assignType: payload.assignType,
      assignedMemberId: payload.assignType === 'one' ? payload.assignedMemberId : null,
      createdAt: Date.now(),
      archived: false
    };

    if (state.mode === 'cloud') {
      await familyRef().collection('tasks').doc(task.id).set(task);
    } else {
      const db = loadDemoDb();
      db.tasks = [task, ...db.tasks];
      saveDemoDb(db);
      setState({ tasks: db.tasks });
    }
    return task;
  }

  async function updateTask(taskId, updates) {
    const clean = {
      title: updates.title.trim(),
      notes: (updates.notes || '').trim(),
      icon: updates.icon || '🧹',
      frequency: updates.frequency,
      scheduleType: updates.scheduleType,
      assignType: updates.assignType,
      assignedMemberId: updates.assignType === 'one' ? updates.assignedMemberId : null
    };

    if (state.mode === 'cloud') {
      await familyRef().collection('tasks').doc(taskId).update(clean);
    } else {
      const db = loadDemoDb();
      db.tasks = db.tasks.map((t) => (t.id === taskId ? { ...t, ...clean } : t));
      saveDemoDb(db);
      setState({ tasks: db.tasks });
    }
  }

  async function deleteTask(taskId) {
    if (state.mode === 'cloud') {
      await familyRef().collection('tasks').doc(taskId).delete();
    } else {
      const db = loadDemoDb();
      db.tasks = db.tasks.filter((t) => t.id !== taskId);
      saveDemoDb(db);
      setState({ tasks: db.tasks });
    }
  }

  async function completeTask(task, member) {
    const now = Date.now();
    const cycleKey = task.scheduleType === 'one_time'
      ? 'one_time'
      : Cycles.getCycleKey(task.frequency, new Date(now));

    const completion = {
      id: makeId('comp'),
      taskId: task.id,
      taskTitle: task.title,
      taskIcon: task.icon || '🧹',
      frequency: task.frequency,
      scheduleType: task.scheduleType,
      assignType: task.assignType,
      memberId: member.id,
      memberName: member.name,
      cycleKey,
      completedAt: now
    };

    if (state.mode === 'cloud') {
      await familyRef().collection('completions').doc(completion.id).set(completion);
    } else {
      const db = loadDemoDb();
      db.completions = [completion, ...db.completions];
      saveDemoDb(db);
      setState({ completions: db.completions });
    }
    return completion;
  }

  async function addStarEvent({ member, type, amount, description, weekKey }) {
    const ev = {
      id: makeId('star'),
      memberId: member.id,
      memberName: member.name,
      type, // 'weekly' | 'bonus' | 'trade'
      amount: Math.abs(Number(amount)),
      description: description.trim(),
      weekKey: weekKey || '',
      createdAt: Date.now()
    };

    if (state.mode === 'cloud') {
      await familyRef().collection('starEvents').doc(ev.id).set(ev);
    } else {
      const db = loadDemoDb();
      db.starEvents = [ev, ...db.starEvents];
      saveDemoDb(db);
      setState({ starEvents: db.starEvents });
    }
    return ev;
  }

  async function addFamilyMember({ name, avatar, color, initialCode }) {
    const cleanName = name.trim();
    const id = makeId('member');
    let loginHandle = UI.slugifyHandle(cleanName);
    let authUid = null;
    let hasCode = false;

    if (state.mode === 'cloud') {
      const cfg = Config.getActiveConfig().firebaseConfig;
      const acct = await createMemberAuthAccount(cfg, loginHandle, initialCode, true);
      loginHandle = acct.loginHandle;
      authUid = acct.authUid;
      hasCode = true;
    } else {
      hasCode = true;
    }

    const member = {
      id,
      name: cleanName,
      role: 'member',
      avatar: avatar || '🦊',
      color: color || '#FF8A5B',
      active: true,
      loginHandle,
      authUid,
      hasCode,
      createdAt: Date.now()
    };

    if (state.mode === 'cloud') {
      await familyRef().collection('members').doc(id).set(member);
    } else {
      const db = loadDemoDb();
      db.members = [...db.members, member];
      saveDemoDb(db);
      setState({ members: db.members });
    }
    return member;
  }

  async function updateFamilyMember(memberId, { name, avatar, color, active, newCode }) {
    const existing = state.members.find((m) => m.id === memberId);
    if (!existing) throw new Error('Member not found.');

    const patch = {
      name: name.trim(),
      avatar: avatar || existing.avatar,
      color: color || existing.color,
      active: Boolean(active)
    };

    let issuedHandle = null;
    if (state.mode === 'cloud' && newCode && newCode.trim().length >= 6) {
      const cfg = Config.getActiveConfig().firebaseConfig;
      // If member never had a code set before, try clean handle first; if resetting, allow suffix fallback
      const allowSuffix = Boolean(existing.hasCode);
      const base = existing.hasCode ? `${UI.slugifyHandle(patch.name)}` : (existing.loginHandle || UI.slugifyHandle(patch.name));
      const acct = await createMemberAuthAccount(cfg, base, newCode.trim(), true);
      patch.loginHandle = acct.loginHandle;
      patch.authUid = acct.authUid;
      patch.hasCode = true;
      issuedHandle = acct.loginHandle;
    }

    if (state.mode === 'cloud') {
      await familyRef().collection('members').doc(memberId).update(patch);
    } else {
      const db = loadDemoDb();
      db.members = db.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m));
      saveDemoDb(db);
      setState({ members: db.members });
    }

    return { issuedHandle };
  }

  global.ChoreApp = global.ChoreApp || {};
  global.ChoreApp.Store = {
    init,
    getState: () => state,
    onStateChange,
    signInAdminGoogle,
    signInMember,
    selectDemoProfile,
    signOut,
    addTask,
    updateTask,
    deleteTask,
    completeTask,
    addStarEvent,
    addFamilyMember,
    updateFamilyMember
  };
})(window);
