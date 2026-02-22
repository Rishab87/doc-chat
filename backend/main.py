import os
import uuid
import json
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sse_starlette.sse import EventSourceResponse
from rag import ingest_pdf, stream_chat, ensure_models, UPLOAD_DIR, delete_collection
from database import (
    init_db, save_document, get_document,
    create_conversation, list_conversations, get_conversation,
    get_messages, save_message, delete_conversation,
    count_doc_conversations, delete_document
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[INFO] Starting PDF RAG server...")
    init_db()
    ensure_models()
    print("[INFO] Server is live.")
    yield


app = FastAPI(title="DocChat", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    try:
        import ollama as _ollama
        _ollama.list()
        ollama_ok = True
    except Exception:
        ollama_ok = False
    return {"status": "ok", "ollama": ollama_ok}


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    contents = await file.read()
    if len(contents) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max 50MB.")

    doc_id = uuid.uuid4().hex[:12]
    file_path = os.path.join(UPLOAD_DIR, f"{doc_id}.pdf")
    with open(file_path, "wb") as f:
        f.write(contents)

    try:
        num_chunks = await asyncio.to_thread(ingest_pdf, file_path, doc_id)
    except ValueError as e:
        os.remove(file_path)
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")

    save_document(doc_id, file.filename, file_path, num_chunks)

    conv_id = uuid.uuid4().hex[:12]
    title = file.filename.replace(".pdf", "").replace(".PDF", "")
    create_conversation(conv_id, doc_id, title)

    return {
        "doc_id": doc_id,
        "conversation_id": conv_id,
        "filename": file.filename,
        "num_chunks": num_chunks,
    }


@app.get("/conversations")
async def api_list_conversations():
    convs = list_conversations()
    return {"conversations": convs}


@app.get("/conversations/{conv_id}")
async def api_get_conversation(conv_id: str):
    conv = get_conversation(conv_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = get_messages(conv_id)
    return {"conversation": conv, "messages": msgs}


@app.post("/conversations")
async def api_create_conversation(doc_id: str = Query(...)):
    doc = get_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    conv_id = uuid.uuid4().hex[:12]
    title = doc["filename"].replace(".pdf", "").replace(".PDF", "")
    create_conversation(conv_id, doc_id, title)
    conv = get_conversation(conv_id)
    return {"conversation": conv}


@app.delete("/conversations/{conv_id}")
async def api_delete_conversation(conv_id: str):
    conv = get_conversation(conv_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    doc_id = delete_conversation(conv_id)
    if doc_id:
        count = count_doc_conversations(doc_id)
        if count == 0:
            doc = get_document(doc_id)
            if doc and os.path.exists(doc["file_path"]):
                try:
                    os.remove(doc["file_path"])
                except Exception as e:
                    print(f"[WARN] Failed to delete file {doc['file_path']}: {e}")
            delete_collection(doc_id)
            delete_document(doc_id)
    return {"deleted": True}


@app.get("/chat")
async def chat(
    conversation_id: str = Query(...),
    query: str = Query(...),
):
    conv = get_conversation(conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    doc_id = conv["doc_id"]

    save_message(conversation_id, "user", query)

    history = get_messages(conversation_id)
    history_for_llm = [{"role": m["role"], "content": m["content"]} for m in history]

    async def event_generator():
        try:
            full_response = ""
            async for token in stream_chat(doc_id, query, history_for_llm):
                full_response += token
                yield {
                    "event": "token",
                    "data": json.dumps({"token": token}),
                }

            save_message(conversation_id, "assistant", full_response)

            yield {
                "event": "done",
                "data": json.dumps({"done": True, "full_response": full_response}),
            }
        except Exception as e:
            yield {
                "event": "error",
                "data": json.dumps({"error": str(e)}),
            }

    return EventSourceResponse(event_generator())


@app.get("/pdf/{doc_id}")
async def get_pdf(doc_id: str):
    file_path = os.path.join(UPLOAD_DIR, f"{doc_id}.pdf")
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="PDF not found.")
    return FileResponse(
        file_path,
        media_type="application/pdf",
        filename=f"{doc_id}.pdf",
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
