# 🏡 Family Chore Manager (PWA)

A light, colorful, mobile-first **Progressive Web App (PWA)** for managing household chores, tracking completed tasks, and celebrating family progress with weekly stars and rewards.

Zero build tools required — runs directly from static files and syncs online across every family member's phone via **Firebase (Free Spark Plan)**.

---

## ✨ Features

### Admin View (Federico — Gmail Sign-In)
- **All Tasks:** View pending chores (`ALL / TODAY / WEEKLY / MONTHLY / SEASONAL`) or grouped **By Member**. Edit, mark complete, or delete any task.
- **Add New Task:** Create `Daily`, `Weekly`, `Monthly`, or `Seasonal` chores; set as `Repeat` (resets cleanly each cycle) or `One-Time`; assign to one member, everyone individually, or shared (first to complete).
- **All Completed Tasks:** Chronological history grouped **By Member**, filterable by any `Day`, `Week`, or `Month`.
- **Stars Earned:** Weekly 100% completion spotlight with 1-tap weekly star awards, bonus stars, full ledger (`Earned`, `Traded`, `Active`), and star trade-in recording with required reward descriptions.
- **Family:** Add/edit family members and issue/reset their 6+ character login codes.

### Family Member View (Cristina, Marcos, Diego, Latte)
- **One-Time Login:** Enter name + 6+ character code once; Firebase remembers the device automatically.
- **All Tasks:** Big, colorful tap-to-complete buttons for their chores (`ALL / TODAY / WEEKLY / MONTHLY / SEASONAL`) plus a view of everyone's pending tasks.
- **All Completed Tasks:** Grouped by member (always starting with their own completed chores at the top), filterable by `Day`, `Week`, or `Month`.
- **Stars:** Read-only family star board showing everyone's earned, active, and traded stars, weekly progress bars, and reward redemption history.

---

## 📱 Try Locally Right Now (Local Preview Mode)

1. Open `index.html` in Chrome, Edge, or Safari (or serve via a local HTTP server).
2. The app launches in **Local Preview Mode** with pre-seeded chores and stars for Federico, Cristina, Marcos, Diego, and Latte so you can test every view immediately.

---

## ☁️ Set Up Online Sync (Firebase Free Spark Plan)

### Step 1: Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Create a project** / **Add project** (Free **Spark** plan).
2. **Find Authentication & Firestore in the left sidebar:**
   - Firebase now shows a dynamic **Project shortcuts** list at the top plus **All products** at the bottom of the left sidebar.
   - If you don't see **Authentication** or **Firestore Database** right away under **Build** or **Databases & Storage**, click **All products** in the left sidebar to open them (Firebase will then pin them to your **Project shortcuts**).
3. **Authentication:**
   - Open **Authentication** → click **Get started** → go to the **Sign-in method** tab.
   - Enable **Google** (pick a Project support email, then Save) for Federico's Admin login.
   - Enable **Email/Password** (leave "Email link (passwordless sign-in)" off) for family member 6+ character access codes.
4. **Firestore Database:**
   - Open **Firestore Database** (under **All products** or **Databases & Storage** / **Build**) → click **Create database**.
   - **Edition:** Select **Standard edition** → Next.
   - **Location:** Choose the region closest to you → Next.
   - **Security rules:** Select **Locked mode** (or **Production mode**) → **Create**.
   - Once created, open the **Rules** tab at the top, paste the contents of `firestore.rules`, replace `'federico@gmail.com'` with your exact Gmail address, and click **Publish**.
   - *(Note: You do **not** need to manually create any collections or documents—the app automatically creates `families/default-family/members`, `tasks`, `completions`, and `starEvents` when you first sign in as Admin.)*
5. **Web App Config:**
   - Click the **⚙️ Gear icon** next to **Project Overview** (top-left) → **Project settings** → **General** tab → scroll down to **Your apps** → click the **Web (`</>`)** icon.
   - Register a web app and copy the `firebaseConfig` object.

### Step 2: Add Your Config to the App
1. Open `js/config.js`.
2. Paste your `firebaseConfig` values into `DEFAULT_FIREBASE_CONFIG`.
3. Set `DEFAULT_ADMIN_EMAIL` to your exact Gmail address.

### Step 3: Publish to Netlify Drop or GitHub Pages (HTTPS)
- **Netlify Drop:** Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag & drop the entire `Chore App` folder.
- **GitHub Pages:** Push the `Chore App` folder to a GitHub repository and enable **Settings → Pages**.
- **Important:** In Firebase Console → **Authentication → Settings → Authorized domains**, add your published domain (e.g., `your-app.netlify.app` or `yourusername.github.io`) so Google Sign-In works!

### Step 4: First-Time Family Setup
1. Open your published URL on your phone and tap **Sign in with Gmail**.
2. Go to the **Family** tab → tap **Edit** on Cristina, Marcos, Diego, and Latte to set each person's initial 6+ character access code.
3. On each family member's phone:
   - Open the URL, enter their name (e.g., `Diego`) and their code **once**.
   - Tap **Share → Add to Home Screen** (iPhone Safari) or **Install App** (Android Chrome) to install it like a native app!
