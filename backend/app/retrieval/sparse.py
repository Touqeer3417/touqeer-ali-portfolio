"""Persisted BM25 sparse retrieval over the active corpus snapshot."""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from time import perf_counter
from typing import Any

from langchain_community.retrievers import BM25Retriever
from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain_core.callbacks import AsyncCallbackManagerForRetrieverRun
from langchain_core.documents import Document
from langchain_core.retrievers import BaseRetriever
from pydantic import ConfigDict

from app.config import settings
from app.ingestion.loader import load_markdown_documents
from app.ingestion.splitter import split_source
from app.ingestion.state import IndexSnapshot, read_snapshot
from app.latency import set_flag


logger = logging.getLogger("rag")


def snapshot_from_sources() -> IndexSnapshot:
    """Chunk the Markdown sources in memory, for a host that has no saved index yet."""
    corpus = load_markdown_documents(settings.knowledge_dir)
    return IndexSnapshot(
        documents=[chunk for loaded in corpus.sources.values() for chunk in split_source(loaded)],
        source_hashes={source: loaded.document_hash for source, loaded in corpus.sources.items()},
        legacy_sources=set(),
    )


class EmptyRetriever(BaseRetriever):
    """A valid LangChain retriever used when the Knowledge Base is empty."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    def _get_relevant_documents(
        self, query: str, *, run_manager: CallbackManagerForRetrieverRun
    ) -> list[Document]:
        return []


class TimedBM25Retriever(BaseRetriever):
    """Time BM25 retrieval while preserving its LangChain async interface."""

    model_config = ConfigDict(arbitrary_types_allowed=True)
    delegate: Any

    def _with_scores(self, query: str, documents: list[Document]) -> list[Document]:
        corpus_scores = self.delegate.vectorizer.get_scores(
            self.delegate.preprocess_func(query)
        )
        scores_by_id = {
            str(document.metadata.get("chunk_id")): float(score)
            for document, score in zip(self.delegate.docs, corpus_scores)
        }
        return [
            Document(
                page_content=document.page_content,
                metadata={
                    **document.metadata,
                    "bm25_score": scores_by_id.get(str(document.metadata.get("chunk_id"))),
                    "retrieval_method": "bm25",
                },
            )
            for document in documents
        ]

    def _get_relevant_documents(
        self, query: str, *, run_manager: CallbackManagerForRetrieverRun
    ) -> list[Document]:
        started = perf_counter()
        try:
            return self._with_scores(query, self.delegate.invoke(query))
        finally:
            logger.info("rag_stage stage=bm25_retrieval duration_ms=%.1f", (perf_counter() - started) * 1000)

    async def _aget_relevant_documents(
        self, query: str, *, run_manager: AsyncCallbackManagerForRetrieverRun
    ) -> list[Document]:
        started = perf_counter()
        try:
            documents = await self.delegate.ainvoke(query)
            return self._with_scores(query, documents)
        finally:
            logger.info("rag_stage stage=bm25_retrieval duration_ms=%.1f", (perf_counter() - started) * 1000)


class BM25Index:
    """Reload the persisted BM25 corpus only when its snapshot changes."""

    def __init__(self, path: Path | None = None) -> None:
        self.path = path or settings.bm25_index_path
        self._lock = threading.RLock()
        self._mtime_ns: int | None = None
        self._snapshot: IndexSnapshot | None = None
        self._retrievers: dict[str | None, BaseRetriever] = {}

    def snapshot(self, *, force: bool = False) -> IndexSnapshot:
        with self._lock:
            mtime = self.path.stat().st_mtime_ns if self.path.exists() else None
            if self._snapshot is None or force or mtime != self._mtime_ns:
                snapshot = read_snapshot(self.path)
                if snapshot is None:
                    snapshot = snapshot_from_sources()
                self._snapshot = snapshot
                self._mtime_ns = self.path.stat().st_mtime_ns if self.path.exists() else None
                self._retrievers.clear()
            return self._snapshot

    def retriever(self, project_id: str | None = None) -> BaseRetriever:
        with self._lock:
            snapshot = self.snapshot()
            if project_id not in self._retrievers:
                documents = [
                    document
                    for document in snapshot.documents
                    if project_id is None or document.metadata.get("project_id") == project_id
                ]
                if not documents:
                    self._retrievers[project_id] = EmptyRetriever()
                else:
                    started = perf_counter()
                    retriever = BM25Retriever.from_documents(documents)
                    retriever.k = settings.bm25_top_k
                    self._retrievers[project_id] = TimedBM25Retriever(delegate=retriever)
                    # Cold marker: this request paid for building the BM25 index.
                    set_flag("bm25_index_built")
                    logger.info(
                        "rag_stage stage=bm25_index_load duration_ms=%.1f documents=%d project_id=%s",
                        (perf_counter() - started) * 1000,
                        len(documents),
                        project_id or "all",
                    )
            return self._retrievers[project_id]


_bm25_index = BM25Index()


def get_bm25_index() -> BM25Index:
    return _bm25_index


def get_bm25_retriever(project_id: str | None = None) -> BaseRetriever:
    return _bm25_index.retriever(project_id)
