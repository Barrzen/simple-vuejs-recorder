import express from 'express'
import multer from 'multer'
import fs from 'node:fs/promises'
import path from 'node:path'

const app = express()
const port = Number(process.env.RECORDER_API_PORT) || 5174
const recordingsDir = path.resolve(process.cwd(), 'tmp-recordings')

await fs.mkdir(recordingsDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, recordingsDir),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname) || '.webm'
    cb(null, `recording-${Date.now()}${extension}`)
  },
})

const upload = multer({ storage })

app.use('/temp-recordings', express.static(recordingsDir, {
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'no-store')
  },
}))

app.get('/api/recordings', async (_req, res, next) => {
  try {
    const names = await fs.readdir(recordingsDir)
    const files = await Promise.all(
      names
        .filter((name) => /\.(webm|mp4|ogg)$/i.test(name))
        .map(async (name) => {
          const fullPath = path.join(recordingsDir, name)
          const stat = await fs.stat(fullPath)
          return {
            name,
            size: stat.size,
            createdAt: stat.birthtime.toISOString(),
            url: `/temp-recordings/${encodeURIComponent(name)}`,
          }
        }),
    )

    files.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    res.json(files)
  } catch (error) {
    next(error)
  }
})

app.post('/api/recordings', upload.single('recording'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No recording file was uploaded.' })
  }

  return res.status(201).json({
    name: req.file.filename,
    size: req.file.size,
    createdAt: new Date().toISOString(),
    url: `/temp-recordings/${encodeURIComponent(req.file.filename)}`,
  })
})

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: 'Internal server error' })
})

app.listen(port, () => {
  console.log(`Recorder API listening on http://localhost:${port}`)
})
