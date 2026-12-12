"""Persist the corpus snapshot (BM25) and chunk embeddings (FAISS) on local disk."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import tempfile
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from langchain_core.documents import Document

from app.config import settings


logger = logging.getLogger("rag_ingestion")

SCHEMA_VERSION = 1


@dataclass
class IndexSnapshot:
    documents: list[Document]
    source_hashes: dict[str, str]
    legacy_sources: set[str]
    generation: int = 0


def read_snapshot(path: Path | None = None) -> IndexSnapshot | None:
    target = path or settings.bm25_index_path
    if not target.exists():
        return None
    payload = json.loads(target.read_text(encoding="utf-8"))
    if payload.get("schema_version") != SCHEMA_VERSION:
        raise ValueError(f"Unsupported BM25 snapshot schema in {target}")
    documents = [
        Document(page_content=row["page_content"], metadata=row.get("metadata", {}))
        for row in payload.get("documents", [])
    ]
    return IndexSnapshot(
        documents=documents,
        source_hashes={str(key): str(value) for key, value in payload.get("source_hashes", {}).items()},
        legacy_sources=set(payload.get("legacy_sources", [])),
        generation=int(payload.get("generation", 0)),
    )


def write_snapshot(snapshot: IndexSnapshot, path: Path | None = None) -> None:
    """Atomically publish the active document version used by both retrievers."""
    target = path or settings.bm25_index_path
    target.parent.mkdir(parents=True, exist_ok=True)
    payload: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "generation": snapshot.generation,
        "source_hashes": snapshot.source_hashes,
        "legacy_sources": sorted(snapshot.legacy_sources),
        "documents": [
            {"page_content": document.page_content, "metadata": document.metadata}
            for document in snapshot.documents
        ],
    }
    fd, temporary_name = tempfile.mkstemp(prefix="bm25-", suffix=".json", dir=target.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary_name, target)
    except Exception:
        try:
            os.unlink(temporary_name)
        except OSError:
            pass
        raise


def vector_key(text: str) -> str:
    """Vectors are addressed by chunk text, so a saved one can never be stale for it."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read_vectors(model: str, path: Path | None = None) -> dict[str, np.ndarray]:
    """Saved vectors by ``vector_key``; empty if absent, unreadable or from another model."""
    target = path or settings.vector_index_path
    if not target.exists():
        return {}
    try:
        with np.load(target, allow_pickle=False) as payload:
            if str(payload["model"]) != model:
                return {}
            return dict(zip(payload["keys"].tolist(), payload["vectors"]))
    except (OSError, ValueError, KeyError, zipfile.BadZipFile):
        logger.warning("Unreadable vector file, it will be rebuilt: %s", target, exc_info=True)
        return {}


def write_vectors(vectors: dict[str, np.ndarray], model: str, path: Path | None = None) -> None:
    """Atomically replace the vector file."""
    target = path or settings.vector_index_path
    target.parent.mkdir(parents=True, exist_ok=True)
    keys = list(vectors)
    matrix = np.array([vectors[key] for key in keys], dtype=np.float32)
    fd, temporary_name = tempfile.mkstemp(prefix="vectors-", suffix=".npz", dir=target.parent)
    try:
        with os.fdopen(fd, "wb") as handle:
            np.savez(handle, model=np.array(model), keys=np.array(keys, dtype="U64"), vectors=matrix)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary_name, target)
    except Exception:
        try:
            os.unlink(temporary_name)
        except OSError:
            pass
        raise
