const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const ffprobePath = require('@ffprobe-installer/ffprobe').path;
const path = require('path');
const fs = require('fs');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

/**
 * Normalizes a file path for Windows FFmpeg.
 */
const normalizePath = (filePath) => {
    return filePath.replace(/\\/g, '/');
};

/**
 * Extracts audio from a video file.
 */
const extractAudio = (videoPath) => {
    const audioPath = videoPath.replace(path.extname(videoPath), '.mp3');
    return new Promise((resolve, reject) => {
        ffmpeg(normalizePath(videoPath))
            .toFormat('mp3')
            .on('end', () => resolve(audioPath))
            .on('error', (err) => reject(err))
            .save(audioPath);
    });
};

/**
 * Merges a video stream with a new audio stream.
 * Mixing 40% original audio and 150% dubbed audio for clarity.
 */
const mergeAudioVideo = async (videoPath, audioPath, outputPath) => {
    console.log(`[ffmpeg] Merging: \n  Video: ${videoPath}\n  Audio: ${audioPath}\n  Output: ${outputPath}`);
    
    // Check if files exist
    if (!fs.existsSync(videoPath)) throw new Error(`Video file not found: ${videoPath}`);
    if (!fs.existsSync(audioPath)) throw new Error(`Audio file not found: ${audioPath}`);

    return new Promise((resolve, reject) => {
        ffmpeg()
            // Input 0: original video (contains original audio)
            .input(normalizePath(videoPath))
            // Input 1: new dubbed audio (synced)
            .input(normalizePath(audioPath))
            .complexFilter([
                // [0:a] is original audio, [1:a] is dubbed audio
                // volume=0.4: Background audio at 40%
                // volume=2.5: Boosted dubbed voice to compensate for amix volume drop
                '[0:a]volume=0.4[bg]',       
                '[1:a]volume=2.5[dub]',      
                '[bg][dub]amix=inputs=2:duration=first[outa]' 
            ])
            .outputOptions([
                '-map 0:v:0',       // Take VIDEO from original
                '-map [outa]',      // Take MIXED AUDIO from filter
                '-c:v copy',        // No video re-encoding (extra fast)
                '-c:a aac',         // Encode audio to AAC
                '-b:a 192k',
                '-y',               // Overwrite
            ])
            .format('mp4')
            .on('start', (cmd) => console.log('[ffmpeg] merge cmd:', cmd))
            .on('end', () => {
                console.log('[ffmpeg] Merge completed successfully');
                // Verify output exists and has size
                if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
                    resolve(outputPath);
                } else {
                    reject(new Error('Output file is empty or missing after merge'));
                }
            })
            .on('error', (err, stdout, stderr) => {
                console.error('[ffmpeg] Error:', err.message);
                console.error('[ffmpeg] stderr:', stderr);
                reject(err);
            })
            .save(normalizePath(outputPath));
    });
};

module.exports = {
    extractAudio,
    mergeAudioVideo
};
