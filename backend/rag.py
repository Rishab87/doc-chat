import os
import asyncio
import fitz
import chromadb
import ollama
from langchain_text_splitters import RecursiveCharacterTextSplitter

EMBED_MODEL = "nomic-embed-text"
LLM_MODEL = "llama3.2:3b"
CHROMA_DIR = os.path.join(os.path.dirname(__file__), ".chromadb")
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")

os.makedirs(UPLOAD_DIR, exist_ok=True)

chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)

splitter = RecursiveCharacterTextSplitter(
    chunk_size=800,
    chunk_overlap=200,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def _get_collection(doc_id: str):
    return chroma_client.get_or_create_collection(
        name=f"doc_{doc_id}",
        metadata={"hnsw:space": "cosine"},
    )


def _embed_texts(texts: list[str]) -> list[list[float]]:
    response = ollama.embed(model=EMBED_MODEL, input=texts)
    return response["embeddings"]


def extract_text_from_pdf(file_path: str) -> str:
    doc = fitz.open(file_path)
    text = ""
    for page in doc:
        text += page.get_text()
    doc.close()
    return text


def ingest_pdf(file_path: str, doc_id: str) -> int:
    text = extract_text_from_pdf(file_path)
    if not text.strip():
        raise ValueError("Could not extract any text from the PDF.")

    chunks = splitter.split_text(text)
    if not chunks:
        raise ValueError("No chunks generated from the PDF text.")

    collection = _get_collection(doc_id)
    batch_size = 50
    total = 0

    for i in range(0, len(chunks), batch_size):
        batch = chunks[i : i + batch_size]
        embeddings = _embed_texts(batch)
        ids = [f"{doc_id}_{i + j}" for j in range(len(batch))]
        collection.add(
            ids=ids,
            documents=batch,
            embeddings=embeddings,
            metadatas=[{"chunk_index": i + j} for j in range(len(batch))],
        )
        total += len(batch)

    return total


SYSTEM_PROMPT = """You are a helpful assistant that answers questions about a document.
Use ONLY the provided context to answer. If the answer is not in the context, say so.
Be concise but thorough. Cite specific parts of the context when relevant.

Context from the document:
{context}
"""


def retrieve_context(doc_id: str, query: str, top_k: int = 5) -> list[str]:
    collection = _get_collection(doc_id)
    if collection.count() == 0:
        return []
    query_embedding = _embed_texts([query])[0]
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, collection.count()),
    )
    return results["documents"][0] if results["documents"] else []


async def stream_chat(doc_id: str, query: str, history: list[dict] | None = None):
    context_chunks = retrieve_context(doc_id, query)
    context = "\n\n---\n\n".join(context_chunks)
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT.format(context=context)},
    ]
    if history:
        for msg in history[:-1]:
            messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": query})
    queue = asyncio.Queue()
    loop = asyncio.get_event_loop()
    def _run_sync():
        try:
            stream = ollama.chat(
                model=LLM_MODEL,
                messages=messages,
                stream=True,
            )
            for chunk in stream:
                token = chunk["message"]["content"]
                if token:
                    loop.call_soon_threadsafe(queue.put_nowait, token)
        except Exception as e:
            loop.call_soon_threadsafe(queue.put_nowait, e)
        finally:
            loop.call_soon_threadsafe(queue.put_nowait, None)
    asyncio.get_event_loop().run_in_executor(None, _run_sync)
    while True:
        item = await queue.get()
        if item is None:
            break
        if isinstance(item, Exception):
            raise item
        yield item
def delete_collection(doc_id: str):
    try:
        chroma_client.delete_collection(name=f"doc_{doc_id}")
    except Exception as e:
        print(f"[WARN] Could not delete collection doc_{doc_id}: {e}")
def ensure_models():
    try:
        ollama.list()
    except Exception as e:
        print(f"[WARN] Cannot connect to Ollama: {e}")
        print("       Install: curl -fsSL https://ollama.com/install.sh | sh")
        print("       Then run: ollama serve")
        return
    try:
        models = ollama.list()
        model_names = [m.model for m in models.models] if models.models else []
        for model in [EMBED_MODEL, LLM_MODEL]:
            found = any(model in name for name in model_names)
            if not found:
                print(f"[INFO] Pulling model '{model}'... (this may take a while)")
                ollama.pull(model)
                print(f"[INFO] Model '{model}' ready.")
    except Exception as e:
        print(f"[WARN] Could not pull models: {e}")
