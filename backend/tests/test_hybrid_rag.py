from __future__ import annotations

import asyncio
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from langchain_core.callbacks import AsyncCallbackManagerForRetrieverRun, CallbackManagerForRetrieverRun
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.retrievers import BaseRetriever
from pydantic import ConfigDict, Field
from fastapi.testclient import TestClient

from app.ingestion.loader import load_markdown_documents
from app.ingestion.splitter import split_source
from app.embedding_cache import query_embedding_cache
from app.ingestion.state import IndexSnapshot, read_snapshot, read_vectors, vector_key, write_snapshot
from app.retrieval.hybrid import HybridRRFRetriever, TimedEnsembleRetriever
from app.retrieval.dense import build_dense_retriever, load_dense_index
from app.retrieval.sparse import BM25Index
from app.ingestion import sync as ingestion_sync
from app.main import app
from app.config import settings
from app.rag import _context_notes


class DelayedRetriever(BaseRetriever):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    results: list[Document] = Field(default_factory=list)
    delay: float = 0.03
    started: list[str] = Field(default_factory=list, exclude=True)
    label: str

    def _get_relevant_documents(self, query: str, *, run_manager: CallbackManagerForRetrieverRun) -> list[Document]:
        return self.results

    async def _aget_relevant_documents(self, query: str, *, run_manager: AsyncCallbackManagerForRetrieverRun) -> list[Document]:
        self.started.append(self.label)
        await asyncio.sleep(self.delay)
        return self.results


class KeywordEmbeddings(Embeddings):
    """Direction depends on the words, so ranking by cosine similarity is observable."""

    def __init__(self) -> None:
        self.embedded: list[str] = []

    @staticmethod
    def _vector(text: str) -> list[float]:
        lowered = text.lower()
        return [float(lowered.count("python")), float(lowered.count("design")), 0.1]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        self.embedded.extend(texts)
        return [self._vector(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._vector(text)


class HybridRagTests(unittest.IsolatedAsyncioTestCase):
    def test_retrieved_project_caveats_are_preserved_as_source_notes(self) -> None:
        documents = [
            Document(
                page_content="Project stack.\n\nNote: The source does not confirm public deployment.",
                metadata={"source_filename": "projects.md"},
            ),
            Document(
                page_content="Another chunk.\n\nNote: The source does not confirm public deployment.",
                metadata={"source_filename": "projects.md"},
            ),
        ]
        self.assertEqual(
            _context_notes(documents),
            [("The source does not confirm public deployment.", "projects.md")],
        )

    def test_sync_builds_an_index_that_dense_search_ranks_by_similarity(self) -> None:
        with self._local_index({"python.md": "# Python\n\nPython python backend.", "design.md": "# Design\n\nDesign design work."}) as (index, embeddings):
            summary = ingestion_sync.sync_knowledge_base()
            self.assertEqual(summary["embedded_chunks"], summary["active_chunks"])
            result = build_dense_retriever(index).invoke("python")
            self.assertEqual(result[0].metadata["source"], "python.md")
            self.assertEqual(result[0].metadata["retrieval_method"], "dense")

            again = ingestion_sync.sync_knowledge_base()
            self.assertEqual(again["embedded_chunks"], 0)  # unchanged files cost nothing
            self.assertEqual(sorted(again["unchanged_sources"]), ["design.md", "python.md"])

    def test_edited_and_deleted_files_never_return_old_text(self) -> None:
        with self._local_index({"a.md": "# A\n\nOld python text.", "b.md": "# B\n\nDesign text."}) as (index, _):
            ingestion_sync.sync_knowledge_base()
            old_keys = {vector_key(d.page_content) for d in index.snapshot().documents}
            (settings.knowledge_dir / "a.md").write_text("# A\n\nNew python text.", encoding="utf-8")
            (settings.knowledge_dir / "b.md").unlink()
            ingestion_sync.sync_knowledge_base()

            found = [d.page_content for d in build_dense_retriever(index).invoke("python design")]
            self.assertEqual(len(found), 1)
            self.assertIn("New python text.", found[0])

            ingestion_sync.sync_knowledge_base()  # superseded vectors are pruned one sync later
            self.assertTrue(old_keys.isdisjoint(read_vectors(settings.embed_model)))

    def test_embedding_failure_leaves_the_published_index_untouched(self) -> None:
        with self._local_index({"a.md": "# A\n\nOld python text."}) as (_, embeddings):
            ingestion_sync.sync_knowledge_base()
            before = (settings.bm25_index_path.read_bytes(), settings.vector_index_path.read_bytes())
            (settings.knowledge_dir / "a.md").write_text("# A\n\nNew python text.", encoding="utf-8")
            with patch.object(embeddings, "embed_documents", side_effect=RuntimeError("provider down")):
                with self.assertRaises(RuntimeError):
                    ingestion_sync.sync_knowledge_base()
            self.assertEqual((settings.bm25_index_path.read_bytes(), settings.vector_index_path.read_bytes()), before)

    def test_first_request_on_a_fresh_host_builds_the_missing_index(self) -> None:
        with self._local_index({"python.md": "# Python\n\nPython backend."}) as (index, _):
            self.assertFalse(settings.bm25_index_path.exists())
            result = build_dense_retriever(index).invoke("python")
            self.assertEqual(result[0].metadata["source"], "python.md")
            self.assertTrue(settings.vector_index_path.exists())

    def test_unbuildable_index_degrades_to_an_empty_dense_result(self) -> None:
        with self._local_index({"python.md": "# Python\n\nPython backend."}) as (index, _):
            with patch("app.retrieval.dense.sync_knowledge_base", side_effect=RuntimeError("provider down")):
                with self.assertLogs("rag", level="WARNING"):
                    self.assertEqual(build_dense_retriever(index).invoke("python"), [])

    def test_vectors_from_another_embedding_model_are_ignored(self) -> None:
        with self._local_index({"a.md": "# A\n\nPython."}) as (index, _):
            ingestion_sync.sync_knowledge_base()
            with patch.object(settings, "embed_model", "another-model"):
                self.assertEqual(load_dense_index(index.snapshot()).missing, len(index.snapshot().documents))

    @contextmanager
    def _local_index(self, files: dict[str, str]):
        """A throwaway knowledge base and index directory with offline embeddings."""
        query_embedding_cache.clear()
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            (root / "kb").mkdir()
            for name, text in files.items():
                (root / "kb" / name).write_text(text, encoding="utf-8")
            embeddings = KeywordEmbeddings()
            with patch.object(settings, "knowledge_dir", root / "kb"), patch.object(
                settings, "bm25_index_path", root / "index" / "bm25.json"
            ), patch.object(settings, "vector_index_path", root / "index" / "vectors.npz"), patch(
                "app.ingestion.sync.get_embeddings", return_value=embeddings
            ), patch("app.retrieval.dense.get_embeddings", return_value=embeddings):
                yield BM25Index(), embeddings
        query_embedding_cache.clear()

    def test_streaming_chat_api_contract(self) -> None:
        async def fake_stream(messages):
            yield "Touqeer builds RAG systems."

        with patch("app.main.stream_answer", side_effect=fake_stream):
            response = TestClient(app).post(
                "/chat",
                headers={"x-api-key": settings.shared_secret},
                json={
                    "messages": [
                        {"role": "assistant", "content": "Prior answer. " * 60},
                        {"role": "user", "content": "Who is Touqeer?"},
                    ]
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.text, "Touqeer builds RAG systems.")

    def test_user_message_limit_is_preserved(self) -> None:
        response = TestClient(app).post(
            "/chat",
            headers={"x-api-key": settings.shared_secret},
            json={"messages": [{"role": "user", "content": "x" * 501}]},
        )
        self.assertEqual(response.status_code, 422)

    def test_recursive_markdown_loading_and_metadata(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            (root / "nested").mkdir()
            (root / "nested" / "profile.md").write_text("# Touqeer\n\nPython and RAG.", encoding="utf-8")
            (root / "empty.md").write_text("  ", encoding="utf-8")
            corpus = load_markdown_documents(root)
            self.assertEqual(set(corpus.sources), {"nested/profile.md", "empty.md"})
            profile = corpus.sources["nested/profile.md"]
            self.assertEqual(profile.document.metadata["file_name"], "profile.md")
            self.assertTrue(profile.document.metadata["document_hash"])
            self.assertEqual(corpus.failed_sources, set())
            self.assertEqual(split_source(profile)[0].metadata["source"], "nested/profile.md")

    def test_snapshot_round_trip_and_bm25(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "bm25.json"
            docs = [
                Document(page_content="touqeer built vector fusion architecture retrieval", metadata={"chunk_id": "1", "source": "projects.md"}),
                Document(page_content="backend engineering services delivery", metadata={"chunk_id": "2", "source": "services.md"}),
            ]
            write_snapshot(IndexSnapshot(docs, {"projects.md": "hash"}, set(), 4), path)
            loaded = read_snapshot(path)
            self.assertEqual(loaded.generation, 4)
            self.assertEqual(len(loaded.documents), 2)
            index = BM25Index(path)
            result = index.retriever().invoke("vector fusion architecture")
            self.assertEqual({item.metadata["chunk_id"] for item in result}, {"1", "2"})

    async def test_ensemble_runs_dense_and_bm25_concurrently_and_fuses(self) -> None:
        dense = DelayedRetriever(
            label="dense",
            results=[Document(page_content="shared", metadata={"chunk_id": "a", "source": "projects.md"}), Document(page_content="dense only", metadata={"chunk_id": "b"})],
        )
        sparse = DelayedRetriever(
            label="bm25",
            results=[Document(page_content="shared", metadata={"chunk_id": "a", "source": "projects.md"}), Document(page_content="sparse only", metadata={"chunk_id": "c"})],
        )
        ensemble = TimedEnsembleRetriever(
            retrievers=[dense, sparse], weights=[0.5, 0.5], c=2, id_key="chunk_id"
        )
        # Hermetic: do not read the gitignored BM25 snapshot.
        empty_index = MagicMock()
        empty_index.snapshot.return_value.documents = []
        with patch("app.retrieval.hybrid.get_bm25_index", return_value=empty_index), patch(
            "app.retrieval.hybrid._build_ensemble", return_value=ensemble
        ), patch(
            "app.retrieval.hybrid.rerank_documents", side_effect=lambda query, docs: docs
        ):
            result = await HybridRRFRetriever().ainvoke("shared")
        self.assertCountEqual(dense.started + sparse.started, ["dense", "bm25"])
        self.assertEqual(len({document.metadata["chunk_id"] for document in result}), len(result))
        self.assertEqual({document.metadata["chunk_id"] for document in result}, {"a", "b", "c"})
        self.assertTrue(all("hybrid_rank" in document.metadata for document in result))
        self.assertTrue(all("rrf_score" in document.metadata for document in result))

    def test_dense_search_is_scoped_to_the_requested_project(self) -> None:
        with self._local_index({"projects.md": "# Projects\n\n# 1. Corrective RAG\n\nPython graph.\n\n# 2. Document Search RAG\n\nPython search."}) as (index, _):
            ingestion_sync.sync_knowledge_base()
            result = build_dense_retriever(index, "document-search-rag").invoke("python")
            self.assertEqual({d.metadata.get("project_id") for d in result}, {"document-search-rag"})

    def test_project_specific_bm25_index_filters_to_document_identity(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "bm25.json"
            write_snapshot(
                IndexSnapshot(
                    [
                        Document(page_content="Document Search uses ChromaDB", metadata={"chunk_id": "a", "project_id": "document-search-rag"}),
                        Document(page_content="Corrective RAG uses Qdrant", metadata={"chunk_id": "b", "project_id": "corrective-rag"}),
                    ],
                    {},
                    set(),
                    1,
                ),
                path,
            )
            retriever = BM25Index(path).retriever("document-search-rag")
            result = retriever.invoke("Document Search RAG technologies")
        self.assertEqual([document.metadata["chunk_id"] for document in result], ["a"])
        self.assertIsNotNone(result[0].metadata["bm25_score"])

    def test_project_sections_are_split_and_metadata_is_preserved(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            source_path = root / "projects.md"
            source_path.write_text(
                "# Projects\n\n"
                "# 1. Corrective RAG –\n\n## Technology Stack\n\n"
                + ("Corrective technology stack details. " * 45)
                + "\n\n# 2. Document Search RAG – End-to-End System\n\n## Technology Stack\n\n"
                + ("Document Search uses Streamlit and ChromaDB. " * 45),
                encoding="utf-8",
            )
            corpus = load_markdown_documents(root)
            chunks = split_source(corpus.sources["projects.md"])

        corrective = [doc for doc in chunks if doc.metadata.get("project_id") == "corrective-rag"]
        document_search = [doc for doc in chunks if doc.metadata.get("project_id") == "document-search-rag"]
        self.assertTrue(corrective)
        self.assertTrue(document_search)
        self.assertTrue(all(doc.metadata["source_filename"] == "projects.md" for doc in chunks))
        self.assertTrue(all(doc.metadata["document_id"] and doc.metadata["chunk_id"] for doc in chunks))
        self.assertTrue(all(doc.metadata.get("section_heading") for doc in corrective + document_search))
        self.assertTrue(any(doc.metadata["section_heading"] == "Technology Stack" for doc in corrective + document_search))
        self.assertTrue(all("Document Search" not in doc.page_content for doc in corrective))
        self.assertTrue(all("Corrective RAG" not in doc.page_content for doc in document_search))

    def test_project_name_resolver_uses_indexed_metadata(self) -> None:
        from app.retrieval.document_awareness import resolve_project

        indexed_projects = [
            Document(page_content="corrective", metadata={"project_id": "corrective-rag", "project_name": "Corrective RAG"}),
            Document(page_content="document search", metadata={"project_id": "document-search-rag", "project_name": "Document Search RAG"}),
        ]
        self.assertEqual(
            resolve_project("What does the Document Search RAG project use?", indexed_projects),
            ("document-search-rag", "Document Search RAG"),
        )
        self.assertIsNone(resolve_project("What projects has Touqeer built?", indexed_projects))


if __name__ == "__main__":
    unittest.main()
