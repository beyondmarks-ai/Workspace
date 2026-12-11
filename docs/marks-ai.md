# Marks Academy AI

Marks answers Academy questions using the pricing catalogue, published support and refund policies, explanations of Workspace, Atlas, Alter and Workshop, and the course syllabus. Keep these facts in their shared sources. The index version changes when those sources change.

## Configure

Set server-only values from the Azure deployment. The provider key and database stay outside the site’s public files.

| Variable | Value |
| --- | --- |
| `MARKS_AZURE_ENDPOINT`, `MARKS_AZURE_KEY` | An Azure OpenAI resource and its server key. |
| `MARKS_CHAT_DEPLOYMENT` | The chat deployment. Defaults to `gpt-4.1-nano`. The existing GPT-5 nano deployment had too little capacity for the help chat. |
| `MARKS_EMBEDDING_DEPLOYMENT` | The embedding deployment. Defaults to `text-embedding-3-small`. It must support 256-dimensional output and have enough capacity to embed the corpus once. |
| `MARKS_EMBEDDING_ENDPOINT`, `MARKS_EMBEDDING_KEY` | Set both if embeddings use a different Azure resource. |
| `MARKS_DATA_DIR` | Private writable directory for the SQLite vector and usage database. Use persistent storage on the server. |

The local preview uses the existing GPT‑4.1 nano deployment and the higher-capacity `notes-embedding` Azure deployment. It uses a separate SQLite database and indexes only approved public Academy content. The two services share a deployment for embedding throughput but do not share content or vector tables.

## How requests are handled

- Marks embeds Academy material once per index version, stores the vectors in SQLite, and searches them with cosine similarity and keyword matching. No external vector service is needed for this corpus.
- A request sends the current question and at most two recent questions. The model gets the six most relevant entries and returns a concise answer with source IDs. The server keeps only known source links and rejects numeric claims that do not appear in the cited entries.
- Per visitor and site allowances cap calls at 12 in ten minutes and 500 in 24 hours on the instance sharing that SQLite file. The database stores an opaque visitor hash and time for allowances. Visitors never spend Academy credits in this chat.
- Known private details are screened before the model call. Questions and answers are not written to the database. Provider requests disable response storage. Do not enter passwords, OTPs, or payment details.
- If the provider is unconfigured, over quota, unavailable, or returns unsupported claims, the Academy help guide still replies. Account-specific issues go to support.

Verify with `node --test backend/test/marks-help.test.mjs backend/test/marks-rag.test.mjs`. On a configured server, `POST /api/marks` responds with `mode: "ai"` for a grounded model answer or `mode: "guide"` for the fallback.
