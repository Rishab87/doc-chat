import { useState, useRef, useCallback } from 'react';

const API_URL = 'http://localhost:8000';

export default function UploadZone({ onUploadComplete }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = useCallback(async (file) => {
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a PDF file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('File too large. Maximum size is 50MB.');
      return;
    }

    setError(null);
    setUploading(true);
    setProgress(10);

    const formData = new FormData();
    formData.append('file', file);

    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 5, 85));
    }, 500);

    try {
      const res = await fetch(`${API_URL}/upload`, { method: 'POST', body: formData });
      clearInterval(progressInterval);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Upload failed.');
      }

      setProgress(100);
      const data = await res.json();

      setTimeout(() => {
        onUploadComplete({
          docId: data.doc_id,
          conversationId: data.conversation_id,
          filename: data.filename,
          numChunks: data.num_chunks,
          pdfUrl: `${API_URL}/pdf/${data.doc_id}`,
        });
      }, 300);
    } catch (err) {
      clearInterval(progressInterval);
      setError(err.message || 'Upload failed. Is the server running?');
      setUploading(false);
      setProgress(0);
    }
  }, [onUploadComplete]);

  return (
    <div className="upload-zone-wrapper">
      <div
        className={`upload-zone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
        onClick={() => !uploading && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: 'none' }}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="upload-icon">
          <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
            <path d="M14 6h14l10 10v26a2 2 0 01-2 2H14a2 2 0 01-2-2V8a2 2 0 012-2z" />
            <polyline points="28 6 28 16 38 16" />
            <line x1="18" y1="28" x2="30" y2="28" />
            <line x1="18" y1="34" x2="26" y2="34" />
          </svg>
        </div>
        <h2 className="upload-title">Upload a PDF document</h2>
        <p className="upload-subtitle">Drag and drop or click to browse</p>

        {!uploading && (
          <button className="upload-btn" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
            Choose file
          </button>
        )}

        <p className="upload-hint">PDF files up to 50MB</p>

        {uploading && (
          <div className="upload-progress">
            <div className="progress-bar-track">
              <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="upload-progress-text">
              {progress < 90 ? 'Processing document...' : 'Almost done...'}
            </p>
          </div>
        )}

        {error && <p className="upload-error">{error}</p>}
      </div>
    </div>
  );
}
