import { useState, useCallback } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';

function formatTime(timestamp) {
    if (!timestamp) return '';
    const d = new Date(timestamp * 1000);
    const now = new Date();
    const diff = now - d;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function truncate(str, len) {
    if (!str) return '';
    return str.length > len ? str.slice(0, len) + '...' : str;
}

export default function Sidebar({ conversations, activeConvId, onSelectConv, onNewChat, onDeleteConv }) {
    const [deleteTarget, setDeleteTarget] = useState(null);

    const confirmDelete = useCallback(() => {
        if (deleteTarget) {
            onDeleteConv(deleteTarget);
            setDeleteTarget(null);
        }
    }, [deleteTarget, onDeleteConv]);

    return (
        <div className="sidebar">
            <div className="sidebar-header">
                <div className="sidebar-logo">
                    <div className="sidebar-logo-icon">D</div>
                    <span className="sidebar-logo-text">DocChat</span>
                </div>
                <button className="sidebar-new-btn" onClick={onNewChat} title="Upload new PDF">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                </button>
            </div>

            <div className="sidebar-list">
                {conversations.length === 0 ? (
                    <div className="sidebar-empty">
                        Upload a PDF to start a conversation
                    </div>
                ) : (
                    conversations.map((conv) => (
                        <div
                            key={conv.id}
                            className={`sidebar-item ${conv.id === activeConvId ? 'active' : ''}`}
                            onClick={() => onSelectConv(conv)}
                        >
                            <div className="sidebar-item-text">
                                <div className="sidebar-item-title">{conv.title || conv.filename}</div>
                                {conv.last_message && (
                                    <div className="sidebar-item-preview">{truncate(conv.last_message, 40)}</div>
                                )}
                            </div>
                            <span className="sidebar-item-time">{formatTime(conv.updated_at)}</span>
                            <div className="sidebar-item-actions" onClick={(e) => e.stopPropagation()}>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button style={{
                                            width: 22, height: 22, borderRadius: 4, border: 'none',
                                            background: 'transparent', color: 'var(--text-muted)',
                                            cursor: 'pointer', display: 'flex', alignItems: 'center',
                                            justifyContent: 'center', fontSize: 14
                                        }}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
                                            </svg>
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-40 p-1">
                                        <DropdownMenuItem
                                            onClick={() => setDeleteTarget(conv.id)}
                                            className="text-red-600 focus:text-red-600 py-2.5 px-3 cursor-pointer"
                                        >
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mr-2">
                                                <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                            </svg>
                                            Delete
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="sm:max-w-[450px] p-8">
                    <AlertDialogHeader className="gap-2">
                        <AlertDialogTitle className="text-xl">Delete conversation?</AlertDialogTitle>
                        <AlertDialogDescription className="text-base leading-relaxed">
                            This will permanently delete this conversation and all its messages. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-6 gap-3">
                        <AlertDialogCancel className="px-5 py-2">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDelete}
                            className="bg-red-600 hover:bg-red-700 text-white px-5 py-2"
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
