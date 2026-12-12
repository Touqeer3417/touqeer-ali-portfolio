"""Incrementally synchronize the Knowledge Base into BM25 and the FAISS vectors."""

from __future__ import annotations

import logging
import threading
from collections import defaultdict
from typing import Any

import numpy as np
from langchain_core.documents import Document

from app.config import settings
from app.ingestion.loader import load_markdown_documents
from app.ingestion.splitter import INDEX_SCHEMA_VERSION, chunking_fingerprint, split_source
from app.ingestion.state import (
    IndexSnapshot,
    read_snapshot,
    read_vectors,
    vector_key,
    write_snapshot,
    write_vectors,
)
from app.providers import get_embeddings


logger = logging.getLogger("rag_ingestion")

# Start-up warm-up and a first request may both try to build the index.
_sync_lock = threading.Lock()


def _group_documents(documents: list[Document]) -> dict[str, list[Document]]:
    grouped: dict[str, list[Document]] = defaultdict(list)
    for document in documents:
        grouped[str(document.metadata["source"])].append(document)
    return grouped


def _embed_missing(documents: list[Document], vectors: dict[str, np.ndarray]) -> int:
    """Embed the chunk texts that have no saved vector; return how many were embedded."""
    missing = {
        vector_key(document.page_content): document.page_content
        for document in documents
        if vector_key(document.page_content) not in vectors
    }
    keys = list(missing)
    batch_size = settings.ingestion_batch_size
    for start in range(0, len(keys), batch_size):
        batch = keys[start:start + batch_size]
        embedded = get_embeddings().embed_documents([missing[key] for key in batch])
        for key, vector in zip(batch, embedded):
            vectors[key] = np.asarray(vector, dtype=np.float32)
    return len(keys)


def sync_knowledge_base() -> dict[str, Any]:
    """Bring the BM25 snapshot and dense vectors up to date as one generation.

    Only new or changed chunks are embedded. If embedding fails the exception
    propagates and the previously published index is left as it was.
    """
    with _sync_lock:
        return _sync()


def _sync() -> dict[str, Any]:
    corpus = load_markdown_documents(settings.knowledge_dir)
    current_snapshot = read_snapshot() or IndexSnapshot(documents=[], source_hashes={}, legacy_sources=set())

    previous_docs = _group_documents(current_snapshot.documents)
    source_hashes = dict(current_snapshot.source_hashes)
    legacy_sources = set(current_snapshot.legacy_sources)
    next_docs = dict(previous_docs)
    updated_sources: list[str] = []
    unchanged_sources: list[str] = []
    deleted_sources = sorted(
        (set(source_hashes) | legacy_sources) - corpus.discovered_sources
    )

    for source, loaded in corpus.sources.items():
        current_chunks = previous_docs.get(source, [])
        # Chunks built with other chunk settings (or before settings were recorded)
        # are stale even when the source file itself is unchanged.
        fingerprint = chunking_fingerprint()
        metadata_schema_current = not current_chunks or all(
            document.metadata.get("index_schema_version") == INDEX_SCHEMA_VERSION
            and all(document.metadata.get(key) == value for key, value in fingerprint.items())
            for document in current_chunks
        )
        if (
            source_hashes.get(source) == loaded.document_hash
            and source not in legacy_sources
            and metadata_schema_current
        ):
            unchanged_sources.append(source)
            continue

        next_docs[source] = split_source(loaded)
        source_hashes[source] = loaded.document_hash
        legacy_sources.discard(source)
        updated_sources.append(source)

    # Unreadable files keep their previous version (already in next_docs).
    # Missing files are deletions.
    for source in deleted_sources:
        next_docs.pop(source, None)
        source_hashes.pop(source, None)
        legacy_sources.discard(source)

    # Keep no stale chunks for sources that have been removed.
    active_sources = set(source_hashes) | legacy_sources
    next_docs = {source: docs for source, docs in next_docs.items() if source in active_sources}
    snapshot = IndexSnapshot(
        documents=[document for docs in next_docs.values() for document in docs],
        source_hashes=source_hashes,
        legacy_sources=legacy_sources,
        generation=current_snapshot.generation + 1,
    )

    vectors = read_vectors(settings.embed_model)
    embedded = _embed_missing(snapshot.documents, vectors)

    # Vectors first, keeping the previous generation's too: a server still reading
    # the old snapshot loses nothing before the new snapshot is published.
    keep = {
        vector_key(document.page_content)
        for document in (*current_snapshot.documents, *snapshot.documents)
    }
    write_vectors({key: value for key, value in vectors.items() if key in keep}, settings.embed_model)
    write_snapshot(snapshot)

    summary = {
        "knowledge_base": str(settings.knowledge_dir),
        "generation": snapshot.generation,
        "loaded_sources": len(corpus.sources),
        "active_chunks": len(snapshot.documents),
        "embedded_chunks": embedded,
        "updated_sources": updated_sources,
        "unchanged_sources": unchanged_sources,
        "deleted_sources": deleted_sources,
        "failed_sources": sorted(corpus.failed_sources),
        "bm25_snapshot": str(settings.bm25_index_path),
        "vector_index": str(settings.vector_index_path),
    }
    logger.info("Knowledge Base synchronization complete: %s", summary)
    return summary
