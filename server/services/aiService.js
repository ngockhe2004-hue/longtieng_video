const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
require('dotenv').config();

let genAI = null;

const getGenAI = () => {
    if (!genAI) {
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.includes('your_')) {
            throw new Error('Thiếu GEMINI_API_KEY trong tệp .env');
        }
        genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    }
    return genAI;
};

const transcribeAudio = async (audioPath) => {
    try {
        const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash";
        console.log(`--- Sử dụng ${modelName} để nghe âm thanh & trích timestamps ---`);
        const client = getGenAI();
        const model = client.getGenerativeModel({
            model: modelName,
            generationConfig: { responseMimeType: "application/json" } // Force JSON response
        });
        
        const audioData = fs.readFileSync(audioPath).toString('base64');
        
        const prompt = `Hãy nghe đoạn âm thanh này và tạo một bản ghi (transcription) chi tiết.
        Bắt buộc phải trả về một mảng JSON các đối tượng. Mỗi đối tượng gồm:
        - "start": (số) thời điểm bắt đầu nói (giây).
        - "end": (số) thời điểm kết thúc (giây).
        - "text": (chuỗi) nội dung đã nghe được.
        
        LƯU Ý QUAN TRỌNG:
        - Trong trường "text", nếu có dấu ngoặc kép, hãy sử dụng dấu thoát (\" ) để KHÔNG làm hỏng cấu trúc JSON.
        - Ví dụ: [{"start": 0.5, "end": 2.1, "text": "Anh ấy nói \"Chào bạn\""}]
        - Chỉ trả về duy nhất mảng JSON, không có lời dẫn.`;
        
        const result = await model.generateContent([
            {
                inlineData: {
                    data: audioData,
                    mimeType: "audio/mp3"
                }
            },
            prompt,
        ]);
        
        const rawText = result.response.text();
        
        // Extract ONLY the JSON part (between first [ and last ])
        const firstBracket = rawText.indexOf('[');
        const lastBracket = rawText.lastIndexOf(']');
        
        if (firstBracket === -1 || lastBracket === -1) {
            console.error('[AI] Raw response was not a JSON array:', rawText);
            throw new Error('AI returned an invalid format. Please try again.');
        }
        
        const jsonOnly = rawText.substring(firstBracket, lastBracket + 1);
        
        try {
            let parsed = JSON.parse(jsonOnly);
            // Ensure it always returns an array
            if (!Array.isArray(parsed)) {
                if (parsed && typeof parsed === 'object') {
                    if (parsed.segments) parsed = parsed.segments;
                    else if (parsed.data) parsed = parsed.data;
                    else parsed = [parsed];
                } else {
                    parsed = [];
                }
            }
            return parsed;
        } catch (e) {
            console.error('[AI] JSON Parse Fail. Raw:', jsonOnly);
            throw e;
        }
    } catch (error) {
        console.error('Error in Gemini transcription:', error);
        throw error;
    }
};

const translateToVietnamese = async (segments) => {
    try {
        const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash";
        console.log(`--- Sử dụng ${modelName} để dịch thuật theo segments ---`);
        const client = getGenAI();
        const model = client.getGenerativeModel({
            model: modelName,
            generationConfig: { responseMimeType: "application/json" }
        });

        // Convert segments to a string Gemini can understand easily but keeps context
        const prompt = `Bạn là chuyên gia dịch lồng tiếng phim. Hãy dịch danh sách các đoạn thoại sau sang tiếng Việt.
        
        Yêu cầu quan trọng:
        - Trả về mảng JSON đúng thứ tự, thêm trường "translated" cho mỗi đoạn.
        - Giữ nguyên "start" và "end".
        - Dịch tự nhiên, ngắn gọn để khớp với video.
        - Nếu trong phần dịch có dấu ngoặc kép, BẮT BUỘC phải sử dụng dấu thoát (\\\" ) để tránh lỗi JSON.
        - Chỉ trả về duy nhất mảng JSON.

        Dữ liệu cần dịch:
        ${JSON.stringify(segments)}`;

        const result = await model.generateContent(prompt);
        const rawText = result.response.text();
        
        const firstBracket = rawText.indexOf('[');
        const lastBracket = rawText.lastIndexOf(']');
        
        if (firstBracket === -1 || lastBracket === -1) {
            console.error('[AI-Trans] Raw response was not a JSON array:', rawText);
            throw new Error('AI translate returned an invalid format. Please try again.');
        }
        
        const jsonOnly = rawText.substring(firstBracket, lastBracket + 1);
        
        try {
            let parsed = JSON.parse(jsonOnly);
            // Ensure it always returns an array
            if (!Array.isArray(parsed)) {
                if (parsed && typeof parsed === 'object') {
                    if (parsed.segments) parsed = parsed.segments;
                    else parsed = [parsed];
                } else {
                    parsed = [];
                }
            }
            return parsed;
        } catch (e) {
            console.error('[AI-Trans] JSON Parse Fail. Raw:', jsonOnly);
            throw e;
        }
    } catch (error) {
        console.error('Error in Gemini translation:', error);
        throw error;
    }
};

module.exports = {
    transcribeAudio,
    translateToVietnamese
};
