# Product Requirements Document (PRD): Family Chore Manager

> **Status:** Finalized with Option 1 (Database-Locked Member Codes) — Ready for Approval to Build

---

## 1. Product Vision & Goals

**Family Chore Manager** is a lighthearted, colorful, mobile-first **Progressive Web App (PWA)** designed as a centralized household chore hub for the family.

- **For the Admin (Federico):** Fast task creation, flexible recurring or one-time assignments, completion tracking across the household, star reward management, and family roster control.
- **For Family Members (Cristina, Marcos, Diego, Latte):** Fast, lightweight access — enter their name + personal 6+ character code **once** on first launch, after which their phone remembers them automatically. Big colorful buttons to check off chores, visibility into everyone's progress, and motivating star rewards.
- **Distribution:** Hosted on a free HTTPS static host (**Netlify Drop** or **GitHub Pages**) with **Firebase** cloud sync so all family phones update in real time and can install the app directly onto their home screens.

---

## 2. Users, Roles & Security Model (Option 1)

### Initial Family Circle
| Name | Role | Access Method |
| :--- | :--- | :--- |
| **Federico** | Admin | **Google (Gmail) Sign-In** (Firebase Auth) |
| **Cristina** | Member | First-visit **Name + 6+ char Access Code** (persisted via Firebase Auth) |
| **Marcos** | Member | First-visit **Name + 6+ char Access Code** (persisted via Firebase Auth) |
| **Diego** | Member | First-visit **Name + 6+ char Access Code** (persisted via Firebase Auth) |
| **Latte** | Member | First-visit **Name + 6+ char Access Code** (persisted via Firebase Auth) |

### Identity, Onboarding & Security Behavior
1. **Database-Locked Access (`request.auth != null`):** All Firestore data (chores, family profiles, completion logs, stars) requires authentication—no unauthenticated visitor on the internet can read or write your family's data.
2. **First-Time Member Flow:**
   - On first launch on a phone, the member enters their **Name** and **6+ character Access Code**.
   - Behind the scenes, the app authenticates with Firebase Auth and saves the session locally, so future launches skip login and open straight to that member's chores.
3. **Admin Onboarding & Code Management:**
   - Federico signs in with **Google (Gmail) Sign-In**.
   - On initial setup (and anytime in the **FAMILY** tab), Federico sets each family member's 6+ character access code directly inside the app—keeping all codes out of the public source code.
   - If someone forgets their code, Federico can issue a replacement login handle + new code from the **FAMILY** tab.
4. **Role-Enforced Firestore Rules:**
   - **Admin (`Federico`'s verified Gmail):** Full read/write access (create/edit/delete tasks, award/trade stars, manage family members).
   - **Members:** Can read household chores/completed logs/stars and mark chores complete; cannot delete tasks, alter star balances, or modify family members.
5. **Switch Member:** A "Switch Member" option lets shared devices sign out and enter another member's name + code.

---

## 3. Core Functional Requirements

### 3.1 Admin View (5 Tabs)

#### 1. `ALL TASKS` Tab
- **Capabilities:** View all pending tasks across the family, **Edit** any task, **Delete** any task, and optionally mark tasks complete.
- **View 1 — All Pending Tasks:** Filter chips for `ALL` / `TODAY` / `WEEKLY` / `MONTHLY` / `SEASONAL`.
- **View 2 — Pending Tasks by Family Member:** Grouped/filterable per family member.

#### 2. `ADD NEW TASK` Tab
- **Task Title** (plus optional colorful icon/emoji & short note).
- **Category / Frequency:** `Daily` (`Today`), `Weekly`, `Monthly`, `Seasonal`.
- **Assignment Options:**
  - **Assign to One Member** (select member), OR
  - **Assign to All Members**, with a choice of:
    - **Everyone completes their own** (individual completion required per member, e.g., *Make your bed*), OR
    - **Shared — first person completes** (single household chore; once anyone completes it, it's done for that cycle, e.g., *Take out trash*).
- **Schedule Type:**
  - **One-time** task (disappears once completed), OR
  - **Repeat** task (resets cleanly at the start of the next Day / Week / Month / Season without piling up missed duplicates).

#### 3. `ALL COMPLETED TASKS` Tab
- **View:** Grouped **By Member** in chronological order (most recent first), showing which chores each member completed and when.
- **Time Filters:** Filter/sort completed chores by a specific **DAY** / **WEEK** / **MONTH** (with period picker/navigation).

#### 4. `STARS EARNED` Tab
- **Weekly Completion Highlights:** Automatically highlights which members completed **100% of their assigned chores** for the current/selected week so Federico can manually award weekly stars with one tap (plus support for bonus stars anytime).
- **Summary Ledger per Member:**
  - **All Earned Stars** (lifetime total since app start)
  - **Traded-In Stars** (cumulative redeemed)
  - **Active Stars** (`Earned - Traded`, e.g., Diego: 12 earned − 10 traded = **2 active stars**)
- **Trade-In / Redemption Mechanism:**
  - Select member, enter stars to trade in (up to Active Stars), and enter a **required Description** (e.g., *"Movie night pick"*, *"Ice cream treat"*).
  - Appends to a permanent **Redemption History** log with date, member, stars traded, and description.

#### 5. `FAMILY` Tab
- Add new family members or edit existing members (name, colorful icon/avatar, theme color, active/inactive status).
- Set initial access codes for family members or issue a reset code if someone forgets theirs.

---

### 3.2 Member View (3 Tabs)

#### 1. `ALL TASKS` Tab
- **View 1 — My Pending Tasks (Default):** Shows the signed-in member's pending tasks first, with filter chips for `ALL` / `TODAY` / `WEEKLY` / `MONTHLY` / `SEASONAL` and large tap-to-complete buttons with celebratory feedback.
- **View 2 — Pending Tasks by Family Member:** View what chores other family members currently have pending.

#### 2. `ALL COMPLETED TASKS` Tab
- **View:** Grouped **By Member** in chronological order, **starting with the signed-in member's completed chores at the top**, followed by all other family members.
- **Time Filters:** Filter/sort by specific **DAY** / **WEEK** / **MONTH**.

#### 3. `STARS` Tab (Read-Only)
- Displays **all family members'** star standings since the start of the app:
  - **Total Earned Stars**, **Traded-In Stars**, and **Active Stars**.
  - **Weekly Progress Indicator** (e.g., `4/5 chores done this week`) so members can see how close they are to earning this week's star.
  - **Reward Redemption History** showing past star trade-ins and their descriptions.

---

## 4. Visual Style, Light Feel & PWA Experience

- **Light & Playful Aesthetic:** Bright, airy background (`#FFFDF9` / soft warm neutrals), rounded cards, distinct pastel color accents per family member, and vibrant colorful icons for categories (`Today`, `Weekly`, `Monthly`, `Seasonal`) and stars.
- **Mobile-First Touch Ergonomics:**
  - Large, easy-to-tap buttons (`48px+` touch targets) and big chore completion cards.
  - Clean bottom tab bar on mobile screens.
  - Joyful micro-animations when checking off a chore.
- **Installable PWA:** Includes `manifest.webmanifest`, custom app icons, and a service worker so every family member can tap **"Add to Home Screen"** (iOS Safari / Android Chrome) after publishing to **Netlify Drop** or **GitHub Pages**.

---

## 5. Technical Stack & Deployment Plan

- **Frontend:** React + Vite + Tailwind CSS + Lucide/custom colorful icons (builds to a lightweight static `dist/` folder).
- **Backend & Real-Time Sync:** **Firebase** (Free Spark Plan) — **Cloud Firestore** for real-time chore/star/member sync + **Firebase Auth** (Google Sign-In for Admin + Email/Password backing for per-member 6+ char codes).
- **Hosting:** Static deploy via **Netlify Drop** (drag-and-drop `dist/` folder) or **GitHub Pages**, with step-by-step setup instructions to connect your Firebase project config and set your Admin Gmail.
