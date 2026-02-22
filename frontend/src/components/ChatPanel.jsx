import { useState, useRef, useEffect, useCallback } from 'react';

const API_URL = 'http://localhost:8000';

const SUGGESTIONS = [
    'Summarize this document',
    'What are the key points?',
    'Explain the main argument',
    'List important terms',
];

export default function ChatPanel({ conversationId }) {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [streaming, setStreaming] = useState(false);
    const [loading, setLoading] = useState(true);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetch(`${API_URL}/conversations/${conversationId}`)
            .then((r) => r.json())
            .then((data) => {
                if (cancelled) return;
                const msgs = (data.messages || []).map((m) => ({
                    role: m.role,
                    content: m.content,
                }));
                setMessages(msgs);
                setLoading(false);
            })
            .catch(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, [conversationId]);

    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

    const sendMessage = useCallback(async (text) => {
        const query = text || input.trim();
        if (!query || streaming) return;

        setInput('');
        setStreaming(true);

        setMessages((prev) => [
            ...prev,
            { role: 'user', content: query },
            { role: 'assistant', content: '', streaming: true },
        ]);

        try {
            const url = `${API_URL}/chat?conversation_id=${encodeURIComponent(conversationId)}&query=${encodeURIComponent(query)}`;
            const eventSource = new EventSource(url);

            eventSource.addEventListener('token', (e) => {
                const data = JSON.parse(e.data);
                setMessages((prev) => {
                    const updated = [...prev];
                    const last = updated[updated.length - 1];
                    if (last.role === 'assistant') {
                        updated[updated.length - 1] = { ...last, content: last.content + data.token };
                    }
                    return updated;
                });
            });

            eventSource.addEventListener('done', () => {
                setMessages((prev) => {
                    const updated = [...prev];
                    const last = updated[updated.length - 1];
                    if (last.role === 'assistant') {
                        updated[updated.length - 1] = { ...last, streaming: false };
                    }
                    return updated;
                });
                setStreaming(false);
                eventSource.close();
            });

            eventSource.addEventListener('error', (e) => {
                let errorMsg = 'Connection error. Is the server running?';
                try {
                    if (e.data) {
                        const data = JSON.parse(e.data);
                        errorMsg = data.error || errorMsg;
                    }
                } catch { }
                setMessages((prev) => {
                    const updated = [...prev];
                    const last = updated[updated.length - 1];
                    if (last.role === 'assistant') {
                        updated[updated.length - 1] = {
                            ...last,
                            content: last.content || `Error: ${errorMsg}`,
                            streaming: false,
                        };
                    }
                    return updated;
                });
                setStreaming(false);
                eventSource.close();
            });
        } catch (err) {
            setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last.role === 'assistant') {
                    updated[updated.length - 1] = { ...last, content: `Error: ${err.message}`, streaming: false };
                }
                return updated;
            });
            setStreaming(false);
        }
    }, [input, streaming, conversationId]);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleInput = (e) => {
        setInput(e.target.value);
        e.target.style.height = 'auto';
        e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
    };

    if (loading) {
        return (
            <div className="chat-panel">
                <div className="chat-messages">
                    <div className="pdf-loading"><div className="spinner" /></div>
                </div>
            </div>
        );
    }

    return (
        <div className="chat-panel">
            <div className="chat-messages">
                {messages.length === 0 ? (
                    <div className="chat-welcome">
                        <div className="chat-welcome-icon">
                            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                            </svg>
                        </div>
                        <h4>Ask about your document</h4>
                        <p>Your PDF has been processed and indexed. Ask questions to get answers grounded in the content.</p>
                        <div className="chat-suggestions">
                            {SUGGESTIONS.map((s) => (
                                <button key={s} className="chat-suggestion-btn" onClick={() => sendMessage(s)}>{s}</button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <>
                        {messages.map((msg, i) => (
                            <div key={i} className={`message ${msg.role}`}>
                                <div className="message-avatar">{msg.role === 'assistant' ? 'A' : 'U'}</div>
                                <div className="message-content">
                                    {msg.content}
                                    {msg.streaming && <span className="streaming-cursor" />}
                                </div>
                            </div>
                        ))}
                        {streaming && messages[messages.length - 1]?.content === '' && (
                            <div className="thinking-indicator">
                                <div className="message-avatar" style={{ background: 'var(--accent)', color: 'white' }}>A</div>
                                <div className="thinking-dots"><span /><span /><span /></div>
                            </div>
                        )}
                    </>
                )}
                <div ref={messagesEndRef} />
            </div>

            <div className="chat-input-container">
                <div className="chat-input-wrapper">
                    <textarea
                        className="chat-input"
                        placeholder="Ask a question..."
                        value={input}
                        onChange={handleInput}
                        onKeyDown={handleKeyDown}
                        rows={1}
                        disabled={streaming}
                    />
                    <button
                        className="chat-send-btn"
                        onClick={() => sendMessage()}
                        disabled={!input.trim() || streaming}
                    >
                        <svg viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="22" y1="2" x2="11" y2="13" />
                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}
