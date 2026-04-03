const axios = require('axios');
require('dotenv').config();

async function listSupportedModels() {
    const apiKey = process.env.GEMINI_API_KEY;
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

    try {
        console.log("Đang lấy danh sách mô hình từ Google AI Studio...");
        const response = await axios.get(url);
        const models = response.data.models;
        
        console.log("\n--- Danh sách các mô hình bạn ĐƯỢC PHÉP dùng ---");
        models.forEach(m => {
            if (m.supportedGenerationMethods.includes("generateContent")) {
                console.log(`ID: ${m.name.replace('models/', '')} (${m.displayName})`);
            }
        });
        console.log("\n------------------------------------------------");
        console.log("Hãy copy phần ID (ví dụ: gemini-1.5-flash) và dán vào GEMINI_MODEL trong tệp .env");
    } catch (error) {
        console.error("Lỗi khi lấy danh sách:", error.response?.data?.error?.message || error.message);
    }
}

listSupportedModels();
