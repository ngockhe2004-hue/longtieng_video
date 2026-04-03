require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '500mb' }));
app.use(express.urlencoded({ limit: '500mb', extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

const { extractAudio, mergeAudioVideo } = require('./services/videoService');
const { transcribeAudio, translateToVietnamese } = require('./services/aiService');
const { generateVietnameseSpeech } = require('./services/ttsService');

// In-memory store for demo purposes (use DB for production)
const jobs = {};

// Routes
app.get('/', (req, res) => {
    res.send('TransDub AI Backend is running.');
});

// Step 1: Upload, Transcribe, and Translate
app.post('/api/process-video', upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send('No video file uploaded.');
        }

        const videoPath = path.resolve(req.file.path);
        const jobId = Date.now().toString();

        console.log(`\n========== JOB ${jobId} START ==========`);
        console.log(`[${jobId}] Video uploaded: ${videoPath}`);

        // 1. Extract Audio
        console.log(`[${jobId}] Step 1: Extracting audio...`);
        const audioPath = await extractAudio(videoPath);

        // 2. Transcribe with Timestamps (Gemini)
        console.log(`[${jobId}] Step 2: Transcribing with timestamps...`);
        const segments = await transcribeAudio(audioPath);
        
        // 3. Translate Segments (Gemini)
        console.log(`[${jobId}] Step 3: Translating segments...`);
        const translatedSegments = await translateToVietnamese(segments);
        
        // Store job data
        jobs[jobId] = {
            videoPath,
            audioPath,
            segments: translatedSegments,
            status: 'awaiting_edit'
        };

        // For compatibility with simple UI, we join the text but also return segments
        const originalText = translatedSegments.map(s => s.text).join('\n');
        const translatedText = translatedSegments.map(s => s.translated).join('\n');

        res.json({ jobId, originalText, translatedText, segments: translatedSegments });
    } catch (error) {
        console.error('Processing error:', error);
        res.status(500).json({ error: 'Failed to process video: ' + error.message });
    }
});

// Step 2: Confirm, Dub, and Merge
app.post('/api/dub-video', async (req, res) => {
    const { jobId, segments } = req.body;
    const job = jobs[jobId];

    if (!job) {
        return res.status(404).send('Job not found.');
    }

    try {
        job.status = 'dubbing';
        // Use segments from request if provided (allows editing on frontend)
        const finalSegments = segments || job.segments;
        
        if (!finalSegments || !Array.isArray(finalSegments) || finalSegments.length === 0) {
            console.error(`[${jobId}] Error: No segments found to dub! Segments:`, finalSegments);
            return res.status(400).json({ error: 'Không tìm thấy dữ liệu phân đoạn hội thoại. Vui lòng thử lại bước phân tích video.' });
        }
        
        const finalAudioPath = path.resolve('uploads', `${jobId}_vi.mp3`);
        const finalVideoPath = path.resolve('uploads', `final_${jobId}.mp4`);

        // 1. Generate Sync TTS
        console.log(`\n[${jobId}] Step 4: Generating Synced TTS (${finalSegments.length} segments)...`);
        await generateVietnameseSpeech(finalSegments, finalAudioPath);

        // 2. Merge dubbed audio with original video (Mixing 80/100)
        console.log(`[${jobId}] Step 5: Merging video + original(80%) + dubbed(100%)...`);
        await mergeAudioVideo(job.videoPath, finalAudioPath, finalVideoPath);

        job.status = 'completed';
        job.finalVideoPath = finalVideoPath;

        const relativeUrl = '/uploads/final_' + jobId + '.mp4';
        res.json({
            message: 'Dubbing completed!',
            videoUrl: relativeUrl,
            fileName: `final_${jobId}.mp4`
        });
    } catch (error) {
        console.error('Dubbing error:', error);
        res.status(500).json({ error: 'Failed to dub video: ' + error.message });
    }
});

app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
