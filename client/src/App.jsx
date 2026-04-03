import React, { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Edit3, Mic, Video, CheckCircle, Download, Loader2 } from 'lucide-react';

const steps = [
  { id: 'upload', title: 'Tải Video', icon: <Upload /> },
  { id: 'edit', title: 'Sửa Bản Dịch', icon: <Edit3 /> },
  { id: 'dubbing', title: 'Lồng Tiếng', icon: <Mic /> },
  { id: 'complete', title: 'Hoàn Thành', icon: <CheckCircle /> },
];

function App() {
  const [currentStep, setCurrentStep] = useState(0);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [segments, setSegments] = useState([]);
  const [finalVideoUrl, setFinalVideoUrl] = useState('');
  const [finalFileName, setFinalFileName] = useState('video-long-tieng.mp4');
  const [dragActive, setDragActive] = useState(false);

  const handleFileUpload = async (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);

    setLoading(true);
    const formData = new FormData();
    formData.append('video', selectedFile);

    try {
      const res = await axios.post('/api/process-video', formData);
      setJobId(res.data.jobId);
      setSegments(res.data.segments || []);
      setCurrentStep(1);
    } catch (err) {
      alert('Lỗi xử lý video: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleDubbing = async () => {
    setLoading(true);
    try {
      const res = await axios.post('/api/dub-video', {
        jobId,
        segments: segments
      });
      setFinalVideoUrl(res.data.videoUrl);
      setFinalFileName(res.data.fileName || 'video-long-tieng.mp4');
      setCurrentStep(3);
    } catch (err) {
      alert('Lỗi lồng tiếng: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  return (
    <div className="container">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card"
      >
        <h1>TransDub AI</h1>
        <p className="subtitle">Dịch thuật và lồng tiếng mọi video chỉ trong giây lát</p>

        {/* Stepper Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3rem', position: 'relative' }}>
          {steps.map((step, index) => (
            <div key={step.id} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              zIndex: 1,
              opacity: index <= currentStep ? 1 : 0.4
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: index <= currentStep ? 'var(--primary)' : 'var(--glass-border)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                marginBottom: '0.5rem'
              }}>
                {React.cloneElement(step.icon, { size: 20 })}
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{step.title}</span>
            </div>
          ))}
          {/* Progress Line */}
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '30px',
            right: '30px',
            height: '2px',
            background: 'var(--glass-border)',
            zIndex: 0
          }} />
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '30px',
            width: `${(currentStep / (steps.length - 1)) * 92}%`,
            height: '2px',
            background: 'var(--primary)',
            zIndex: 0,
            transition: 'width 0.5s ease'
          }} />
        </div>

        <AnimatePresence mode="wait">
          {currentStep === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <label
                className={`upload-area ${dragActive ? "drag-active" : ""}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input type="file" hidden accept="video/*" onChange={handleChange} />
                <div className="upload-icon"><Video size={48} /></div>
                <h3 style={{ marginBottom: '1rem' }}>{loading ? 'Đang xử lý...' : 'Chọn hoặc thả video vào đây'}</h3>
                {loading && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div className="loader"></div>
                    <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>
                      Đang trích xuất và dịch thuật... Bước này có thể mất vài phút.
                    </p>
                  </div>
                )}
                {!loading && <p style={{ color: 'var(--text-muted)' }}>Hỗ trợ MP4, MKV, MOV...</p>}
              </label>
            </motion.div>
          )}

          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h3 style={{ marginBottom: '1.5rem' }}>Phân tích hội thoại & Tự động đồng bộ</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
                Hệ thống đã tự động chia video thành các phân đoạn. Bạn có thể sửa lại bản dịch nếu muốn.
              </p>
              
              <div style={{ maxHeight: '400px', overflowY: 'auto', marginBottom: '2rem', paddingRight: '10px' }}>
                {segments.map((seg, index) => (
                  <div key={index} style={{ 
                    background: 'rgba(255,255,255,0.05)', 
                    padding: '1rem', 
                    borderRadius: '8px', 
                    marginBottom: '1rem',
                    border: '1px solid var(--glass-border)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 'bold' }}>
                        {seg.start.toFixed(2)}s - {seg.end.toFixed(2)}s
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Đoạn {index + 1}</span>
                    </div>
                    <p style={{ fontSize: '0.8rem', fontStyle: 'italic', marginBottom: '0.5rem', opacity: 0.7 }}>
                      Gốc: {seg.text}
                    </p>
                    <textarea
                      style={{ minHeight: '60px', padding: '10px', fontSize: '0.95rem' }}
                      value={seg.translated}
                      onChange={(e) => {
                        const newSegments = [...segments];
                        newSegments[index].translated = e.target.value;
                        setSegments(newSegments);
                      }}
                      placeholder="Nhập bản dịch..."
                    />
                  </div>
                ))}
              </div>

              <button
                className="btn"
                onClick={handleDubbing}
                disabled={loading}
              >
                {loading ? <><div className="loader"></div>Đang trộn âm & đồng bộ...</> : 'Bắt Đầu Lồng Tiếng Tự Động'}
              </button>
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step3"
              className="success-card"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="success-icon"><CheckCircle size={64} /></div>
              <h2 style={{ marginBottom: '1rem' }}>Lồng Tiếng Hoàn Tất!</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Video đã được dịch và lồng tiếng thành công. Bạn có thể xem trước và tải xuống bên dưới.
              </p>

              {/* Video Preview */}
              <video
                className="video-preview"
                controls
                src={finalVideoUrl}
                style={{ width: '100%', borderRadius: '12px', marginBottom: '1.5rem', background: '#000' }}
              >
                Trình duyệt của bạn không hỗ trợ video.
              </video>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <a
                  href={finalVideoUrl}
                  download={finalFileName}
                  className="btn"
                  style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}
                >
                  <Download size={20} style={{ marginRight: '8px' }} /> Tải Xuống Video MP4
                </a>
                <button
                  className="btn"
                  style={{ background: 'transparent', border: '1px solid var(--glass-border)', flex: 1 }}
                  onClick={() => window.location.reload()}
                >
                  Tạo Video Mới
                </button>
              </div>
            </motion.div>
          )}
    </AnimatePresence>
      </motion.div >
    <p style={{ textAlign: 'center', marginTop: '2rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
      Phát triển bởi <strong>Antigravity AI</strong> • Sử dụng Google Gemini & OpenAI Whisper
    </p>
      </div>
    );
}

export default App;
