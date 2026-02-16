# VueJS Recorder

Minimal Vue app for one purpose:
- Ask permission for camera + microphone
- Let user choose devices when multiple are available
- Start/stop video recording with audio
- Save recordings to local PC
- Save recordings into project temp storage (`tmp-recordings/`)
- Play back local and temp recordings

## Stack

- Vue 3 + Vite 7
- Express 5 + Multer 2 (for temp file storage)
- Concurrently (run client/server together)

## Run

```bash
npm install
npm run dev
```

Then open the Vite URL shown in terminal (usually `http://localhost:5173`).
Optional: set `RECORDER_API_PORT` if you need a different API port than `5174`.

## Notes on Audio Quality

The recorder requests high-clarity settings:
- `sampleRate: 48000`
- stereo (`channelCount: 2`)
- `echoCancellation`, `noiseSuppression`, `autoGainControl`
- `audioBitsPerSecond: 192000`

Actual quality still depends on the browser, OS audio stack, and microphone hardware.

## Temp Storage

Uploaded recordings are stored in:

- `tmp-recordings/`

API endpoints:
- `GET /api/recordings` list temp recordings
- `POST /api/recordings` upload one recording
- `GET /temp-recordings/:filename` stream/download a temp recording
