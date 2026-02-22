import { useState, useRef, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import UploadZone from './components/UploadZone';
import PdfViewer from './components/PdfViewer';
import ChatPanel from './components/ChatPanel';

const API_URL = 'http://localhost:8000';

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.45);
  const [resizing, setResizing] = useState(false);
  const containerRef = useRef(null);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/conversations`);
      const data = await res.json();
      setConversations(data.conversations || []);
      return data.conversations || [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    fetchConversations().then((convs) => {
      if (convs.length > 0 && !activeConv) {
        loadConversation(convs[0]);
      } else if (convs.length === 0) {
        setShowUpload(true);
      }
    });
  }, []);

  const loadConversation = useCallback(async (conv) => {
    setShowUpload(false);
    setActiveConv({
      id: conv.id,
      docId: conv.doc_id,
      filename: conv.filename || conv.title,
      pdfUrl: `${API_URL}/pdf/${conv.doc_id}`,
    });
  }, []);

  const handleSelectConv = useCallback((conv) => {
    loadConversation(conv);
  }, [loadConversation]);

  const handleNewChat = useCallback(() => {
    setShowUpload(true);
    setActiveConv(null);
  }, []);

  const handleDeleteConv = useCallback(async (convId) => {
    try {
      await fetch(`${API_URL}/conversations/${convId}`, { method: 'DELETE' });
      const convs = await fetchConversations();
      if (activeConv?.id === convId) {
        if (convs.length > 0) {
          loadConversation(convs[0]);
        } else {
          setActiveConv(null);
          setShowUpload(true);
        }
      }
    } catch { }
  }, [activeConv, fetchConversations, loadConversation]);

  const handleUploadComplete = useCallback(async (docInfo) => {
    await fetchConversations();
    setShowUpload(false);
    setActiveConv({
      id: docInfo.conversationId,
      docId: docInfo.docId,
      filename: docInfo.filename,
      pdfUrl: docInfo.pdfUrl,
    });
  }, [fetchConversations]);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    setResizing(true);
  }, []);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setSplitRatio(Math.max(0.2, Math.min(0.8, (e.clientX - rect.left) / rect.width)));
    };
    const onUp = () => setResizing(false);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [resizing]);

  return (
    <div className="app">
      <Sidebar
        conversations={conversations}
        activeConvId={activeConv?.id}
        onSelectConv={handleSelectConv}
        onNewChat={handleNewChat}
        onDeleteConv={handleDeleteConv}
      />

      <div className="main-area">
        {activeConv && (
          <div className="main-header">
            <span className="main-doc-name">{activeConv.filename}</span>
          </div>
        )}

        {showUpload || !activeConv ? (
          <UploadZone onUploadComplete={handleUploadComplete} />
        ) : (
          <div
            className="split-container"
            ref={containerRef}
            style={{ cursor: resizing ? 'col-resize' : 'default' }}
          >
            <div className="split-pane split-pane-pdf" style={{ width: `${splitRatio * 100}%` }}>
              <PdfViewer pdfUrl={activeConv.pdfUrl} />
            </div>
            <div className={`split-resizer ${resizing ? 'active' : ''}`} onMouseDown={onMouseDown} />
            <div className="split-pane split-pane-chat" style={{ width: `${(1 - splitRatio) * 100}%` }}>
              <ChatPanel key={activeConv.id} conversationId={activeConv.id} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
