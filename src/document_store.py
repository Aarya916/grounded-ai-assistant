import os
import fitz
import chromadb
from sentence_transformers import SentenceTransformer
from .config import DOCUMENTS_DIR, CHROMA_DIR, COLLECTION_NAME

_embedding_model = None
_chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)
_collection = _chroma_client.get_or_create_collection(
    name=COLLECTION_NAME,
    metadata={"hnsw:space": "cosine"}
)

def embedding_model():
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
    return _embedding_model

def load_file(path):
    records = []
    extension = os.path.splitext(path)[1].lower()
    if extension == ".txt":
        with open(path, "r", encoding="utf-8") as f:
            records.append({"text": f.read(), "page": None})
    elif extension == ".pdf":
        with fitz.open(path) as pdf:
            for page_number, page in enumerate(pdf, start=1):
                text = page.get_text().strip()
                if text:
                    records.append({"text": text, "page": page_number})
    else:
        return []
    return records

def split_text(text, chunk_size=500, overlap=50):
    chunks = []
    start = 0
    while start < len(text):
        part = text[start:start + chunk_size].strip()
        if part:
            chunks.append(part)
        start += chunk_size - overlap
    return chunks

def index_documents():
    os.makedirs(DOCUMENTS_DIR, exist_ok=True)
    indexed = 0
    for filename in os.listdir(DOCUMENTS_DIR):
        path = os.path.join(DOCUMENTS_DIR, filename)
        if not os.path.isfile(path) or not filename.lower().endswith((".txt", ".pdf")):
            continue
        records = load_file(path)
        texts, metadatas, ids = [], [], []
        for record_index, record in enumerate(records):
            for chunk_index, chunk in enumerate(split_text(record["text"])):
                texts.append(chunk)
                metadata = {"source": filename}
                if record["page"] is not None:
                    metadata["page"] = record["page"]
                metadatas.append(metadata)
                ids.append(f"{filename}_{record_index}_{chunk_index}")
        if texts:
            _collection.upsert(
                ids=ids,
                documents=texts,
                metadatas=metadatas,
                embeddings=embedding_model().encode(texts).tolist()
            )
            indexed += len(texts)
    return indexed

def retrieve(query, top_k=3):
    if _collection.count() == 0:
        return []
    vector = embedding_model().encode([query]).tolist()
    result = _collection.query(
        query_embeddings=vector,
        n_results=min(top_k, _collection.count()),
        include=["documents", "metadatas", "distances"]
    )
    matches = []
    for doc, metadata, distance in zip(
        result["documents"][0], result["metadatas"][0], result["distances"][0]
    ):
        matches.append({
            "text": doc,
            "metadata": metadata,
            "similarity": 1 - float(distance)
        })
    return matches
