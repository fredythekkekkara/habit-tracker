# Tend

**Tend** is a habit tracker and day planner for the whole family. It runs on Android, iPhone, tablets, PCs and TV browsers, and uses a **Google Sheet as its database**, so you don't need a server.

```
Phone / PC / TV  ──►  web app (free hosting: GitHub Pages)  ──►  Google Apps Script  ──►  Google Sheet
```

## Design
The brand, colours, fonts, motion and component rules are documented in [DESIGN.md](DESIGN.md). In short:
- the day dial is the signature element
- pine and marigold, with Dusk and Lagoon as alternative themes and light/dark mode
- Bricolage Grotesque and Atkinson Hyperlegible Next, bundled with the app so they work offline
- colour-blind-safe chart colours, checked with a validator
- the motion respects your device's reduce-motion setting

## Features
- **Accounts:** one or more admins plus members. Each person logs in with a name and PIN.
  - Admins see a **Family** dashboard with everyone's progress and can manage anyone's habits.
  - Members see only their own data.
- **Habits** come in three types:
  - Yes / no, e.g. "Meditate"
  - Amount, e.g. "8 glasses of water" or "8,000 steps"
  - Time, e.g. "30 min reading"
  - Each habit can repeat on chosen weekdays.
- **Jump to any date:** tap the date at the top of Today or Planner to open a calendar. It has quick jumps, marks days with planned activities and shows past habit completion.
- **Today dashboard:** all of one person's habits in one place, with streaks 🔥, a progress ring and today's plan.
- **Day planner:**
  - A 24-hour bar showing activities by category, with a "now" marker.
  - A daily scheduler timeline with one-off or repeating activities (daily, weekdays, weekends, custom days).
  - Overnight activities such as sleep from 22:30 to 06:30 are handled.
  - You can tick off activities as done.
  - A time breakdown per category.
- **Progress:**
  - completion % for the last 7, 30 or 90 days, and week-over-week change
  - a heatmap per habit
  - daily amount charts with a goal line
  - streaks and success rate
  - planned time per category for the last 7 days
- **Reminders and alarms:**
  - Habits can have reminder times, e.g. water at 08:00, 11:00 and 14:00.
  - Planner activities can remind you when they start, or 5 to 60 minutes before.
  - When a reminder rings you can **Snooze** (5, 10 or 15 minutes), **Move** it to another time, mark it **Done**, or **Dismiss** it.
  - In the Android app, the alarm vibrates (no sound) until you respond, even when the phone is locked.
- **Habits and the planner work together:**
  - Add a habit to the planner from the Habits screen.
  - Ticking off a linked planner activity marks the habit done, and the other way round.
- **Move to another time:**
  - Pick a new time on a clock face, or use a quick shift (+15 min, +30 min, +1 hour, +2 hours).
  - Move it to tomorrow or any other date.
  - For repeating activities, choose whether to move only that day or every day it repeats.
  - Tend warns you about **conflicts** with other activities and offers the next free slot.
- **Works offline:** changes are saved on the device and sync when you're back online.
- **Installable** on the home screen, with light and dark mode and TV remote/keyboard navigation.

---

## Setup (about 10 minutes, one time)

### 1. Create the Google Sheet and backend
1. Go to <https://sheets.new> and name the sheet, e.g. **Tend DB**.
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the sample code, paste in everything from [`apps-script/Code.gs`](apps-script/Code.gs), and click **Save**.
4. Optional: choose `initSheets` in the function dropdown and click **Run**. This creates the tabs now and asks for permission. Otherwise they're created on first use.
5. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**. The app has its own PIN login. "Anyone" only means the app can reach the script without a Google login.
6. Click **Deploy**, approve the permissions, and copy the **Web app URL**. It ends in `/exec`.

> When you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version**. That keeps the same URL.

### 2. Put the web app online (free)
The `web/` folder is a plain static site with no build step. Pick one option:
- **GitHub Pages:**
  1. Push this repo to GitHub.
  2. Go to **Settings → Pages**, deploy from the branch, and choose the `/web` folder. If the `/web` folder isn't offered, copy the contents of `web/` to the repo root or a `docs/` folder.
- **Netlify Drop:** drag the `web/` folder onto <https://app.netlify.com/drop>.
- **Cloudflare Pages / Vercel:** set the output directory to `web`.

The site must be served over **https** for installing and offline use to work.

### 3. First run
1. Open your site, choose **Connect my Google Sheet**, and paste the `/exec` URL.
2. Create the **admin** account with your name and a PIN.
3. Go to **Family → Add person** and create an account and PIN for each family member.
4. Go to **Settings → Copy invite link** and send it to them. The link opens the app already connected to your Sheet, so they only need to log in.

### 4. Install on each device
- **Android (recommended, for real alarms):**
  1. On the phone, open the latest **tend.apk** from the repository's [Releases page](../../releases/tag/android-latest).
  2. Allow "Install unknown apps" for your browser when Android asks.
  3. Open Tend and paste your `/exec` URL or invite link.
  4. Allow notifications. If Settings shows Exact alarm times or Full-screen alarm when locked as not allowed, tap **Open settings** next to each.
- **iPhone / iPad:** open in Safari, tap Share, then **Add to Home Screen**. For the native iOS app, see "iPhone app" below.
- **Android in the browser:** open in Chrome, tap ⋮, then **Install app**. Reminders then ring only while Tend is open.
- **Windows / Mac:** in Chrome or Edge, click the install icon in the address bar.
- **TV:** open the URL in the TV browser. Arrow keys and OK work.

You can also tap **Try it on this device** to use the app without a Sheet. Data then stays in that browser only.

---

## The Sheet
| Tab | Holds |
|---|---|
| Persons | people, roles, salted and hashed PINs |
| Habits | each person's habits (type, daily goal, unit, weekdays, color, `remind` times) |
| Logs | one row per habit per day, with the value |
| Schedule | planner activities (one-off `date` or repeating `days`), with an optional `remind` lead time and the `habit_id` of a linked habit |
| Checks | which planner activities were ticked off on which date |

Rows are never physically deleted. Deleted items get `deleted = 1`, which keeps syncing between devices safe. You can read the data, chart it or back it up straight from the Sheet.

## Security notes
This is designed for personal or family use:
- PINs are salted and hashed.
- Logins are rate-limited.
- Sessions use signed tokens that stop working when the PIN changes.
- Members can only read and write their own rows.

Anyone who has edit access to the Google Sheet itself can see everything, so keep the Sheet private.

## Limits
Apps Script is free and its quotas are generous for a family. Each sync takes about 1–2 seconds, but the app updates instantly and syncs in the background. A Sheet holds up to 10 million cells, which is decades of daily logs.

## Development
```bash
node test/backend.test.js        # backend tests (Code.gs run against an in-memory fake Sheet)
node test/mock-server.js 8787    # serves web/ plus a fake backend at /api
```
To use the mock backend, open http://localhost:8787, then in the browser console run
`localStorage.setItem('habit-tracker.v1', JSON.stringify({mode:'server', apiUrl:'/api'}))` and reload.

## Updating the Apps Script
Reminders and habit links need the latest `apps-script/Code.gs` (version 2):
1. Paste it into your Sheet's Apps Script.
2. Choose **Deploy → Manage deployments → Edit → Version: New version**. The URL stays the same.
3. Your existing data is kept. The new columns are added at the end of each tab.

Until you update, Tend shows a reminder about this in Settings.

## Phone apps
The `android/` and `ios/` folders are [Capacitor](https://capacitorjs.com) projects that wrap the same `web/` app and add a native reminder plugin called `TendAlarm`.

### Android
| Where | What happens |
|---|---|
| `.github/workflows/android.yml` | Builds the APK on every push to `main` and publishes it to the **android-latest** release |
| `AlarmStore` | Schedules exact alarms with `AlarmManager.setAlarmClock` and re-schedules them after a reboot |
| `Alarms` | Shows an insistent full-screen notification that keeps vibrating (no sound) until answered |
| `AlarmActivity` | The lock-screen alarm, with Snooze 5/10/15, Move, Done and Dismiss. **Move** opens Tend's clock picker, which includes the conflict check |
| Done / Dismiss | Saved on the phone and applied (and synced) the next time Tend opens |

**Signing:** add a `TEND_KEYSTORE_B64` secret (a base64-encoded PKCS12 keystore with alias `tend`) and a `TEND_KEYSTORE_PASSWORD` secret under Settings → Secrets and variables → Actions. Every build is then signed with the same key and updates install over the old app. Without these secrets, each build uses a temporary key, so you must uninstall before installing a new build.

To build locally (needs the Android SDK and JDK 21):
```bash
npm install
npm run sync
cd android && ./gradlew assembleRelease
```

### iPhone
`.github/workflows/ios.yml` compiles the iOS app on a macOS runner to check it builds.

To install it on an iPhone:
1. Open `ios/App/App.xcodeproj` in Xcode on a Mac.
2. Sign in with your Apple ID and choose your team.
3. Run it on your phone. With a free Apple account the app expires after 7 days. A $99/year developer account removes that limit and allows TestFlight.

On iOS, reminders are time-sensitive notifications with Snooze, Move, Done and Dismiss buttons. iOS doesn't allow an app to vibrate continuously from a notification, so each reminder rings once. Alarm-style ringing would need Apple's AlarmKit (iOS 26+). It isn't added yet.
