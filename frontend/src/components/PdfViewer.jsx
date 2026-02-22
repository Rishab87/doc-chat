import { useState, useRef, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Use CDN worker for pdf.js
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function PdfViewer({ pdfUrl }) {
    const [numPages, setNumPages] = useState(null);
    const [scale, setScale] = useState(1.0);
    const [loading, setLoading] = useState(true);
    const containerRef = useRef(null);

    const onDocumentLoadSuccess = useCallback(({ numPages }) => {
        setNumPages(numPages);
        setLoading(false);
    }, []);

    const zoomIn = () => setScale((s) => Math.min(s + 0.2, 3.0));
    const zoomOut = () => setScale((s) => Math.max(s - 0.2, 0.4));
    const zoomReset = () => setScale(1.0);

    const scrollToPage = (pageNum) => {
        const el = containerRef.current?.querySelector(`[data-page-number="${pageNum}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="pdf-viewer">
            <div className="pdf-toolbar">
                <button onClick={() => scrollToPage(1)} title="First page">⏮</button>
                <span className="pdf-page-info">
                    {numPages ? `${numPages} pages` : '...'}
                </span>
                <button onClick={() => scrollToPage(numPages)} title="Last page">⏭</button>

                <div className="pdf-zoom-controls">
                    <button onClick={zoomOut} title="Zoom out">−</button>
                    <span className="pdf-zoom-label">{Math.round(scale * 100)}%</span>
                    <button onClick={zoomIn} title="Zoom in">+</button>
                    <button onClick={zoomReset} title="Reset zoom" style={{ fontSize: 11 }}>↺</button>
                </div>
            </div>

            <div className="pdf-scroll-container" ref={containerRef}>
                {loading && (
                    <div className="pdf-loading">
                        <div className="spinner" />
                        <span>Loading PDF...</span>
                    </div>
                )}
                <Document
                    file={pdfUrl}
                    onLoadSuccess={onDocumentLoadSuccess}
                    loading=""
                >
                    {numPages &&
                        Array.from({ length: numPages }, (_, i) => (
                            <Page
                                key={i + 1}
                                pageNumber={i + 1}
                                scale={scale}
                                renderTextLayer={true}
                                renderAnnotationLayer={true}
                            />
                        ))}
                </Document>
            </div>
        </div>
    );
}
