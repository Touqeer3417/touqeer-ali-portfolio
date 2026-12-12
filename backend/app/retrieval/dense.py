"""Dense retrieval over a local FAISS index of the active corpus snapshot."""

from __future__ import annotations

import asyncio
import logging
import threading
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from time import perf_counter
from typing import Any, Iterator

import faiss
import numpy as np
from langchain_core.callbacks import (
    AsyncCallbackManagerForRetrieverRun,
    CallbackManagerForRetrieverRun,
)
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.retrievers import BaseRetriever
from pydantic import ConfigDict, Field

from app.config import settings
from app.embedding_cache import query_embedding_cache
from app.ingestion.state import IndexSnapshot, read_vectors, vector_key
from app.ingestion.sync import sync_knowledge_base
from app.latency import RequestLatency, current_request_latency, record_stage_for
from app.providers import get_embeddings
from app.retrieval.sparse import BM25Index, EmptyRetriever


logger = logging.getLogger("rag")


class TimedEmbeddings(Embeddings):
    """Timing adapter around the application's existing cached embedding model."""

    def __init__(self, embeddings: Embeddings, latency_request: RequestLatency | None = None) -> None:
        self.embeddings = embeddings
        self.latency_request = latency_request

    def _cached(self, text: str) -> list[float] | None:
        vector = query_embedding_cache.get(settings.embed_model, text)
        if vector is not None and self.latency_request is not None:
            self.latency_request.flags["embedding_cache_hit"] = True
        return vector

    def embed_query(self, text: str) -> list[float]:
        started = perf_counter()
        try:
            vector = self._cached(text)
            if vector is None:
                vector = self.embeddings.embed_query(text)
                query_embedding_cache.put(settings.embed_model, text, vector)
            return vector
        finally:
            duration_ms = (perf_counter() - started) * 1000
            record_stage_for(self.latency_request, "embedding_ms", duration_ms)
            logger.info("rag_stage stage=query_embedding duration_ms=%.1f", duration_ms)

    async def aembed_query(self, text: str) -> list[float]:
        started = perf_counter()
        try:
            vector = self._cached(text)
            if vector is None:
                if hasattr(self.embeddings, "aembed_query"):
                    vector = await self.embeddings.aembed_query(text)
                else:
                    vector = self.embeddings.embed_query(text)
                query_embedding_cache.put(settings.embed_model, text, vector)
            return vector
        finally:
            duration_ms = (perf_counter() - started) * 1000
            record_stage_for(self.latency_request, "embedding_ms", duration_ms)
            logger.info("rag_stage stage=query_embedding duration_ms=%.1f", duration_ms)

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self.embeddings.embed_documents(texts)

    async def aembed_documents(self, texts: list[str]) -> list[list[float]]:
        if hasattr(self.embeddings, "aembed_documents"):
            return await self.embeddings.aembed_documents(texts)
        return self.embeddings.embed_documents(texts)


@contextmanager
def _vector_search_timer() -> Iterator[None]:
    """Record vector_search_ms = (timed block) - (query embedding inside it).

    TimedEmbeddings records embedding_ms during this window; subtracting it
    leaves the vector search itself. The request is captured on entry
    (embedding may be recorded from a worker thread).
    """
    request = current_request_latency()
    embedded_before = request.values.get("embedding_ms", 0.0) if request else 0.0
    started = perf_counter()
    try:
        yield
    finally:
        elapsed_ms = (perf_counter() - started) * 1000
        embedded_ms = (request.values.get("embedding_ms", 0.0) - embedded_before) if request else 0.0
        record_stage_for(request, "vector_search_ms", elapsed_ms - max(0.0, embedded_ms))


@dataclass
class DenseIndex:
    """FAISS index plus the chunks its rows stand for."""

    documents: list[Document]
    index: Any  # faiss.IndexFlatIP, or None when no chunk has a vector
    missing: int  # snapshot chunks that have no saved vector


_cache_lock = threading.Lock()
_cache: tuple[IndexSnapshot, tuple[Path, str, int | None], DenseIndex] | None = None


def load_dense_index(snapshot: IndexSnapshot) -> DenseIndex:
    """Index the snapshot's chunks, rebuilding only when the snapshot or vector file changes."""
    global _cache
    path = settings.vector_index_path
    model = settings.embed_model
    version = (path, model, path.stat().st_mtime_ns if path.exists() else None)
    with _cache_lock:
        if _cache is not None and _cache[0] is snapshot and _cache[1] == version:
            return _cache[2]
        vectors = read_vectors(model, path)
        documents: list[Document] = []
        rows: list[np.ndarray] = []
        for document in snapshot.documents:
            vector = vectors.get(vector_key(document.page_content))
            if vector is not None:
                documents.append(document)
                rows.append(vector)
        index = None
        if rows:
            matrix = np.array(rows, dtype=np.float32)  # a copy, safe to normalize in place
            faiss.normalize_L2(matrix)  # inner product of unit vectors = cosine similarity
            index = faiss.IndexFlatIP(matrix.shape[1])
            index.add(matrix)
        built = DenseIndex(documents, index, missing=len(snapshot.documents) - len(documents))
        _cache = (snapshot, version, built)
        return built


class FaissDenseRetriever(BaseRetriever):
    """Cosine search over the local FAISS index, optionally scoped to one project."""

    model_config = ConfigDict(arbitrary_types_allowed=True)
    index: Any = Field(exclude=True)  # BM25Index, owner of the active snapshot
    embeddings: Any = Field(exclude=True)
    project_id: str | None = None

    def _build_missing(self) -> DenseIndex:
        """Create vectors that do not exist yet (first start on a new host).

        Best effort: if it fails, the chunks that do have vectors are still
        searched and BM25 covers the rest.
        """
        try:
            sync_knowledge_base()
        except Exception:  # noqa: BLE001 - degrade to BM25 instead of failing the answer
            logger.warning("Could not build the dense index; run `python -m app.ingest`", exc_info=True)
        return load_dense_index(self.index.snapshot())

    def _search(self, vector: list[float], dense: DenseIndex) -> list[Document]:
        if dense.index is None:
            return []
        query = np.array([vector], dtype=np.float32)
        faiss.normalize_L2(query)
        # Rank the whole (small) corpus, then filter, so scoped results are exact.
        _, positions = dense.index.search(query, dense.index.ntotal)
        results: list[Document] = []
        for position in positions[0]:
            document = dense.documents[position]
            if self.project_id and document.metadata.get("project_id") != self.project_id:
                continue
            results.append(
                Document(
                    page_content=document.page_content,
                    metadata={**document.metadata, "retrieval_method": "dense"},
                )
            )
            if len(results) == settings.dense_top_k:
                break
        return results

    def _get_relevant_documents(
        self, query: str, *, run_manager: CallbackManagerForRetrieverRun
    ) -> list[Document]:
        started = perf_counter()
        try:
            dense = load_dense_index(self.index.snapshot())
            if dense.missing:
                dense = self._build_missing()
            with _vector_search_timer():
                return self._search(self.embeddings.embed_query(query), dense)
        finally:
            logger.info("rag_stage stage=dense_retrieval duration_ms=%.1f", (perf_counter() - started) * 1000)

    async def _aget_relevant_documents(
        self, query: str, *, run_manager: AsyncCallbackManagerForRetrieverRun
    ) -> list[Document]:
        started = perf_counter()
        try:
            dense = load_dense_index(self.index.snapshot())
            if dense.missing:
                dense = await asyncio.to_thread(self._build_missing)
            with _vector_search_timer():
                return self._search(await self.embeddings.aembed_query(query), dense)
        finally:
            logger.info("rag_stage stage=dense_retrieval duration_ms=%.1f", (perf_counter() - started) * 1000)


def build_dense_retriever(index: BM25Index, project_id: str | None = None) -> BaseRetriever:
    """Build the dense half of the hybrid retriever over the active snapshot."""
    if not index.snapshot().documents:
        return EmptyRetriever()
    return FaissDenseRetriever(
        index=index,
        embeddings=TimedEmbeddings(get_embeddings(), current_request_latency()),
        project_id=project_id,
    )
