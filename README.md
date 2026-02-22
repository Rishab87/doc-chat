# DocChat

DocChat is a local-first PDF chatbot designed for private and efficient document interaction. It leverages Retrieval-Augmented Generation (RAG) to allow users to ask questions about their PDF documents and receive answers based solely on the content of those files.

The application is built with a focus on privacy, running entirely on your local machine using Ollama for language models and embeddings.

## Key Features

- **Local-First Design**: Your documents and conversations never leave your machine.
- **Persistent Storage**: Uses SQLite to save conversation history and document metadata.
- **Vector Search**: High-performance retrieval using ChromaDB and Nomic embeddings.
- **Professional UI**: A warm, earthy interface built with React, Tailwind CSS v4, and shadcn/ui.
- **Streaming Responses**: Token-by-token streaming for a responsive chat experience.

## Technical Architecture

The system consists of a FastAPI backend and a React frontend.

### Backend
- **Python/FastAPI**: Handles API requests and orchestrates the RAG pipeline.
- **ChromaDB**: Manages vector embeddings for efficient similarity search.
- **SQLite**: Stores relational data such as messaging history and document records.
- **Ollama**: Serves the `llama3.2:3b` model for chat and `nomic-embed-text` for embeddings.

### Frontend
- **React/Vite**: Modern, fast development environment.
- **Tailwind CSS v4**: Utility-first styling with high specificity control.
- **shadcn/ui**: Accessible and beautiful UI components.
- **react-pdf**: Integrated PDF viewing within the chat interface.

## Getting Started

### Prerequisites

1. Install [Ollama](https://ollama.com/).
2. Pull the required models:
   ```bash
   ollama pull llama3.2:3b
   ollama pull nomic-embed-text
   ```

### Installation

1. Clone the repository and navigate into the project directory.
2. **Backend Setup**:
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows use `venv\Scripts\activate`
   pip install -r requirements.txt
   python main.py
   ```
3. **Frontend Setup**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

The application will be available at `http://localhost:5173`.

