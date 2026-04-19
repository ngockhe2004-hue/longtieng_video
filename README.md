# LongTieng - Hệ thống Lồng tiếng Video AI

Hệ thống lồng tiếng video tự động sử dụng trí tuệ nhân tạo để dịch và chuyển đổi giọng nói trong video sang tiếng Việt hoặc các ngôn ngữ khác.

## ✨ Tính năng nổi bật
- **Dịch thuật AI**: Sử dụng Gemini AI và OpenAI để dịch nội dung video chính xác.
- **Chuyển đổi văn bản thành giọng nói (TTS)**: Hỗ trợ Microsoft Edge TTS cho giọng đọc tự nhiên.
- **Xử lý video chuyên nghiệp**: Tích hợp FFmpeg để ghép âm thanh và điều chỉnh đồng bộ.
- **Giao diện thân thiện**: Được xây dựng với React/Vite (Client) và Express (Server).

## 🚀 Công nghệ sử dụng
- **Backend**: Node.js, Express
- **AI**: Google Generative AI, OpenAI
- **Xử lý âm thanh/video**: Fluent-ffmpeg, MS Edge TTS
- **Frontend**: Vite, React, CSS3 cao cấp

## 🛠 Cài đặt

### 1. Server
```bash
cd server
npm install
# Tạo file .env và thêm các API Key cần thiết
npm start
```

### 2. Client
```bash
cd client
npm install
npm run dev
```

## 📝 Yêu cầu hệ thống
- Node.js > 16.x
- FFmpeg được cài đặt trong hệ thống hoặc qua npm.

---
© 2024 LongTieng Video AI Project.
