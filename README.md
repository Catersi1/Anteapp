# Ante ServicePro

A production-ready field-service assistant for technician Ante, built with Expo SDK 52, TypeScript, NativeWind, and React Navigation 7.

## Features

- **Work Orders** – Card list with progress rings (Clocked In / Before Photos / Notes / After Photos / Clocked Out)
- **Work Order Detail** – Step-by-step wizard with glove-friendly large buttons
- **Full Checklist** – Clock In, Before Photos, Notes, After Photos, Clock Out, EMS Confirmation (for lighting)
- **IVR Fallback** – One-tap call with pre-filled Phone, PIN, Reference
- **General Guidelines** – Full email instructions
- **Submit & Report** – PDF-style summary, Share, Save to Photos, Mark as Completed
- **Settings** – Technician name, default store, quick-add template
- **Dark mode** – Default for field techs working at night
- **Due-date reminders** – Via expo-notifications

## Tech Stack

- Expo SDK 52
- TypeScript
- NativeWind (Tailwind CSS)
- React Navigation 7 (Expo Router)
- Expo Camera / Image Picker
- Expo Location
- AsyncStorage
- Expo Sharing
- Expo Notifications

## Getting Started

```bash
npm install
npx expo start
```

Then scan the QR code with Expo Go (Android) or Camera (iOS).

### Assets

Replace the placeholder assets in `assets/` with your own:

- `icon.png` – App icon (1024x1024)
- `splash.png` – Splash screen (recommended 1284x2778)
- `adaptive-icon.png` – Android adaptive icon (1024x1024)
- `favicon.png` – Web favicon
- `notification-icon.png` – Android notification icon (96x96, white on transparent)

## Deploy to Vercel

1. Push the project to GitHub (if you haven’t already).
2. Go to [vercel.com](https://vercel.com) and sign in.
3. Click **Add New → Project** and import your repo.
4. Vercel will use the repo’s `vercel.json`:
   - **Build Command:** `npx expo export --platform web`
   - **Output Directory:** `dist`
5. Click **Deploy**.

Or from the CLI:

```bash
npm i -g vercel
vercel
```

Follow the prompts and deploy. The web app will be at `https://your-project.vercel.app`.

**Note:** The web build is a preview. Camera, GPS, and some native features are limited or simulated in the browser. For full functionality use the native app (Expo Go or a dev/build on device).

## Project Structure

```
app/
  (tabs)/           # Bottom tabs: Work Orders, Guidelines, Settings
  work-order/[id]   # Work order detail wizard
components/
  ProgressRing.tsx
  ReportModal.tsx
lib/
  storage.ts        # AsyncStorage helpers
  checklistUtils.ts
  notifications.ts
types/
  workOrder.ts
```
