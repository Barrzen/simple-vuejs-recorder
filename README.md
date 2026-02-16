# VueJS Recorder

Minimal Vue app for one purpose:
- Ask permission for camera + microphone
- Let user choose devices when multiple are available
- Start/stop video recording with audio
- Play recorded videos in-page
- Save/download recordings only when user chooses

## Important Behavior

- No recording is saved to project directory.
- No backend storage is used.
- Recordings are held only in browser memory for the current page session.
- If the user refreshes or closes the page, all recordings are deleted.

## Stack

- Vue 3 + Vite 7

## Run

```bash
npm install
npm run dev
```

Then open the Vite URL shown in terminal (usually `http://localhost:5173`).

## Notes on Audio Quality

The recorder requests high-clarity settings:
- `sampleRate: 48000`
- stereo (`channelCount: 2`)
- `echoCancellation`, `noiseSuppression`, `autoGainControl`
- `audioBitsPerSecond: 192000`

Actual quality still depends on browser support, OS audio stack, and microphone hardware.
