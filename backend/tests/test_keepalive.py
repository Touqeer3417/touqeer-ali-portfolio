import unittest
from unittest.mock import patch

from app.http_clients import openai_http_kwargs


def _pool_expiry(http_client):
    pool = http_client._transport._pool
    return pool._keepalive_expiry


class KeepAliveTests(unittest.TestCase):
    def test_disabled_returns_no_overrides(self):
        from app.config import settings

        with patch.object(settings, "http_keepalive_expiry", 0.0):
            self.assertEqual(openai_http_kwargs(), {})

    def test_openai_clients_use_long_keepalive(self):
        from langchain_openai import ChatOpenAI, OpenAIEmbeddings

        from app.config import settings

        with patch.object(settings, "http_keepalive_expiry", 60.0):
            kwargs = openai_http_kwargs()
            chat = ChatOpenAI(model="gpt-4o-mini", api_key="x", **kwargs)
            emb = OpenAIEmbeddings(model="text-embedding-3-small", api_key="x", **openai_http_kwargs())
        self.assertEqual(_pool_expiry(chat.root_client._client), 60.0)
        self.assertEqual(_pool_expiry(chat.root_async_client._client), 60.0)
        self.assertEqual(_pool_expiry(emb.client._client._client), 60.0)


if __name__ == "__main__":
    unittest.main()
