const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const gtts = require('node-gtts')('vi');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
require('dotenv').config();

ffmpeg.setFfmpegPath(ffmpegPath);

/**
 * Downloads TTS for a segment and saves to a temp file.
 * Priority: Microsoft Edge TTS (Free & High Quality)
 * Fallback: FPT.AI (if Key exists) or Google TTS
 */
const getAudioForSegment = async (text, tempPath) => {
    try {
        console.log(`[TTS] Generating voice for: "${text.substring(0, 30)}..."`);
        
        // 1. Priority: Microsoft Edge TTS
        const edgeVoice = process.env.EDGE_TTS_VOICE || 'vi-VN-HoaiMyNeural';
        console.log(`[TTS-Edge] Using voice: ${edgeVoice}`);
        const tts = new MsEdgeTTS();
        await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        
        // Use stream to have full control over the file path on Windows
        const writable = fs.createWriteStream(tempPath);
        const { audioStream } = tts.toStream(text);
        
        await new Promise((resolve, reject) => {
            audioStream.pipe(writable);
            writable.on('finish', resolve);
            audioStream.on('error', reject);
            writable.on('error', reject);
        });
        return;
    } catch (edgeError) {
        console.warn('[TTS-Edge] Failed, falling back...', edgeError.message);
        
        // 2. Fallback: FPT.AI
        if (process.env.FPT_TTS_KEY && !process.env.FPT_TTS_KEY.includes('XXX')) {
            try {
                const apiKey = process.env.FPT_TTS_KEY;
                const voice = process.env.FPT_TTS_VOICE || 'lannhi';
                const response = await axios.post('https://api.fpt.ai/hmi/tts/v5', text, {
                    headers: { 'api-key': apiKey, 'voice': voice, 'Content-Type': 'application/json' },
                    responseType: 'json'
                });
                
                const audioUrl = response.data.async;
                let audioBuffer = null;
                for (let attempt = 0; attempt < 10; attempt++) {
                    await new Promise(r => setTimeout(r, 2000));
                    const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer' });
                    if (audioRes.status === 200) {
                        audioBuffer = Buffer.from(audioRes.data);
                        break;
                    }
                }
                if (audioBuffer) {
                    fs.writeFileSync(tempPath, audioBuffer);
                    return;
                }
            } catch (fptError) {
                console.warn('[TTS-FPT] Failed, falling back...', fptError.message);
            }
        }

        // 3. Last Resource: Google TTS
        await new Promise((resolve, reject) => {
            gtts.save(tempPath, text, (err) => { if (err) reject(err); else resolve(); });
        });
    }
};

/**
 * Gets duration of an audio file using ffprobe.
 */
const getDuration = (filePath) => {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) reject(err);
            else resolve(metadata.format.duration);
        });
    });
};

/**
 * Main function to generate dubbed audio with sync.
 */
const generateVietnameseSpeech = async (segments, outputPath) => {
    try {
        console.log(`[TTS] Processing ${segments.length} segments with Microsoft Edge TTS...`);
        
        // Ensure relative path 'uploads/temp_tts' exists and get absolute path
        const relativeTempDir = path.join('uploads', 'temp_tts');
        const tempDir = path.resolve(relativeTempDir);
        
        if (!fs.existsSync(tempDir)) {
            console.log(`[TTS] Creating temp directory: ${tempDir}`);
            fs.mkdirSync(tempDir, { recursive: true });
        }

        const processedFiles = [];

        for (let i = 0; i < segments.length; i++) {
            const seg = segments[i];
            const tempFile = path.join(tempDir, `seg_${i}.mp3`);
            const syncedFile = path.join(tempDir, `synced_${i}.mp3`);
            
            await getAudioForSegment(seg.translated, tempFile);
            
            const originalDuration = seg.end - seg.start;
            const ttsDuration = await getDuration(tempFile);
            
            // Adjust speed if TTS is longer than original speaker's time
            let speed = 1.0;
            if (ttsDuration > originalDuration) {
                speed = Math.min(2.0, ttsDuration / originalDuration);
                console.log(`[TTS] Speedup segment ${i}: ${speed.toFixed(2)}x`);
            }

            await new Promise((resolve, reject) => {
                let f = ffmpeg(tempFile);
                if (speed > 1.0) f.audioFilters(`atempo=${speed}`);
                f.on('end', resolve).on('error', reject).save(syncedFile);
            });

            processedFiles.push({ path: syncedFile, start: seg.start });
        }

        // Mix all synced segments
        let mergeCmd = ffmpeg();
        processedFiles.forEach(f => mergeCmd.input(f.path));

        const filterComplex = processedFiles.map((f, i) => {
            const delayMs = Math.floor(f.start * 1000);
            return `[${i}:a]adelay=${delayMs}|${delayMs}[a${i}]`;
        }).join('; ');
        
        const mixInputs = processedFiles.map((_, i) => `[a${i}]`).join('');
        const numInputs = processedFiles.length;
        const finalFilter = `${filterComplex}; ${mixInputs}amix=inputs=${numInputs}:duration=longest[mixed]; [mixed]volume=${numInputs}[out]`;

        await new Promise((resolve, reject) => {
            mergeCmd
                .complexFilter(finalFilter, 'out')
                .on('end', () => {
                    // Cleanup temp files
                    try {
                        fs.readdirSync(tempDir).forEach(file => fs.unlinkSync(path.join(tempDir, file)));
                    } catch (e) {}
                    resolve();
                })
                .on('error', reject)
                .save(outputPath);
        });

        return outputPath;
    } catch (error) {
        console.error('[TTS] Error in synced speech generation:', error);
        throw error;
    }
};

module.exports = { generateVietnameseSpeech };
