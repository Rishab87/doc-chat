import sqlite3
import os
import time

DB_PATH = os.path.join(os.path.dirname(__file__), "docchat.db")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            file_path TEXT NOT NULL,
            num_chunks INTEGER DEFAULT 0,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            doc_id TEXT NOT NULL,
            title TEXT NOT NULL,
            created_at REAL NOT NULL,
            updated_at REAL NOT NULL,
            FOREIGN KEY (doc_id) REFERENCES documents(id)
        );

        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at REAL NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_conv_doc ON conversations(doc_id);
        CREATE INDEX IF NOT EXISTS idx_conv_updated ON conversations(updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id);
    """)
    conn.commit()
    conn.close()


def save_document(doc_id, filename, file_path, num_chunks):
    conn = get_db()
    conn.execute(
        "INSERT INTO documents (id, filename, file_path, num_chunks, created_at) VALUES (?, ?, ?, ?, ?)",
        (doc_id, filename, file_path, num_chunks, time.time()),
    )
    conn.commit()
    conn.close()


def get_document(doc_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def create_conversation(conv_id, doc_id, title):
    now = time.time()
    conn = get_db()
    conn.execute(
        "INSERT INTO conversations (id, doc_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        (conv_id, doc_id, title, now, now),
    )
    conn.commit()
    conn.close()


def list_conversations():
    conn = get_db()
    rows = conn.execute("""
        SELECT c.id, c.doc_id, c.title, c.created_at, c.updated_at, d.filename,
            (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message
        FROM conversations c
        JOIN documents d ON c.doc_id = d.id
        ORDER BY c.updated_at DESC
    """).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_conversation(conv_id):
    conn = get_db()
    row = conn.execute("""
        SELECT c.*, d.filename
        FROM conversations c
        JOIN documents d ON c.doc_id = d.id
        WHERE c.id = ?
    """, (conv_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def get_messages(conv_id):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conv_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def save_message(conv_id, role, content):
    now = time.time()
    conn = get_db()
    conn.execute(
        "INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)",
        (conv_id, role, content, now),
    )
    conn.execute(
        "UPDATE conversations SET updated_at = ? WHERE id = ?",
        (now, conv_id),
    )
    conn.commit()
    conn.close()


def update_conversation_title(conv_id, title):
    conn = get_db()
    conn.execute("UPDATE conversations SET title = ? WHERE id = ?", (title, conv_id))
    conn.commit()
    conn.close()


def delete_conversation(conv_id):
    conn = get_db()
    row = conn.execute("SELECT doc_id FROM conversations WHERE id = ?", (conv_id,)).fetchone()
    doc_id = row[0] if row else None
    conn.execute("DELETE FROM messages WHERE conversation_id = ?", (conv_id,))
    conn.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))
    conn.commit()
    conn.close()
    return doc_id
def count_doc_conversations(doc_id):
    conn = get_db()
    row = conn.execute("SELECT COUNT(*) FROM conversations WHERE doc_id = ?", (doc_id,)).fetchone()
    conn.close()
    return row[0] if row else 0
def delete_document(doc_id):
    conn = get_db()
    conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
    conn.commit()
    conn.close()
