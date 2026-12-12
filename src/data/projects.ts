import type { Project } from "@/types/project";

export const projects: Project[] = [
  {
    slug: "lifeops-ai",
    index: "01",
    title: "LifeOps AI",
    eyebrow: "Agentic AI · Life Administration",
    summary:
      "An agentic personal-life administration system that connects RAG, Google Calendar, Gmail intelligence and action-taking workflows.",
    description:
      "LifeOps AI is designed as a practical agentic assistant: it understands user intent, retrieves personal knowledge, reasons over tasks and can execute supported actions through connected services.",
    year: "2026",
    featured: true,
    image: "/projects/lifeops-ai.svg",
    stack: [
      "LangGraph",
      "FastAPI",
      "PostgreSQL",
      "pgvector",
      "React",
      "TypeScript",
      "Auth0",
      "Google APIs",
      "Docker",
    ],
    links: [
      {
        label: "GitHub",
        href: "https://github.com/Touqeer3417/life-ops-",
        type: "github",
      },
    ],
    problem:
      "Life-admin tasks are scattered across calendars, email and notes. Normal chatbots can answer questions, but they cannot reliably retrieve context and complete multi-step actions.",
    solution:
      "Built an agentic architecture with structured tools, RAG retrieval, OAuth-backed Google integrations, persistent application data and workflow routing for calendar and Gmail operations.",
    outcome:
      "A single conversational interface that can move from understanding a request to retrieving context and executing supported life-admin actions with explicit tool boundaries.",
    architecture: [
      "User request",
      "Intent + tool routing",
      "RAG / personal context",
      "LangGraph workflow",
      "Calendar / Gmail tools",
      "FastAPI services",
      "PostgreSQL + pgvector",
      "Structured response",
    ],
    highlights: [
      "Calendar event creation, update and deletion workflows",
      "Gmail intelligence and email metadata layer",
      "Parent-child chunking, retrieval and reranking pipeline",
      "Auth0 authentication and encrypted OAuth token handling",
    ],
    metrics: [
      { label: "Core agents", value: "Calendar + Gmail" },
      { label: "Architecture", value: "Agentic RAG" },
      { label: "Backend", value: "FastAPI" },
    ],
  },

  {
    slug: "corrective-rag",
    index: "02",
    title: "Corrective RAG",
    eyebrow: "RAG · Retrieval Reliability",
    summary:
      "A corrective retrieval pipeline that detects weak context, rewrites queries, searches again and reranks evidence before answering.",
    description:
      "A production-oriented RAG experiment focused on the failure mode that matters most: what happens when first-pass retrieval is irrelevant or incomplete.",
    year: "2026",
    featured: true,
    image: "/projects/corrective-rag.svg",
    stack: [
      "LangGraph",
      "LangChain",
      "Qdrant",
      "BM25",
      "Reranking",
      "FastAPI",
      "React",
      "Docker",
    ],
    
links: [
  {
    label: "Live Demo",
    href: "https://corrective-rag-plum.vercel.app/",
    type: "live",
  },
  {
    label: "GitHub",
    href: "https://github.com/Touqeer3417/corrective-rag-",
    type: "github",
  },
],
    problem:
      "Conventional RAG can produce confident but poorly grounded answers when retrieval returns irrelevant documents or misses the right evidence.",
    solution:
      "Combined dense + BM25 hybrid retrieval with document grading, conditional routing, query transformation, optional web search, reranking and a corrective retry loop.",
    outcome:
      "A more resilient answering pipeline that explicitly checks retrieval quality before generation and returns grounded answers with citations when evidence is available.",
    architecture: [
      "Query",
      "Hybrid retrieval",
      "Document grading",
      "Relevant?",
      "Query rewrite",
      "Corrective retrieval",
      "Reranking",
      "Grounded answer",
    ],
    highlights: [
      "Dense + lexical hybrid search",
      "Conditional LangGraph correction loop",
      "Query rewrite when evidence is weak",
      "Reranking and citation-aware response generation",
    ],
    metrics: [
      { label: "Retrieval", value: "Hybrid" },
      { label: "Control flow", value: "LangGraph" },
      { label: "Vector DB", value: "Qdrant" },
    ],
  },

  {
    slug: "document-search-rag",
    index: "03",
    title: "Document Search RAG",
    eyebrow: "Corrective RAG · Document Intelligence",
    summary:
      "A document question-answering app that retrieves context, grades its relevance with an LLM, rewrites weak queries and falls back to web search before streaming a grounded answer.",
    description:
      "A Corrective RAG application that searches indexed documents, checks whether the retrieved information is relevant, and uses Tavily web search when the local context is insufficient.",
    year: "2026",
    featured: true,
    image: "/projects/document-rag.svg",

    stack: [
      "Python",
      "LangChain",
      "LangGraph",
      "ChromaDB",
      "OpenAI",
      "Tavily",
      "Streamlit",
    ],

    links: [
      {
        label: "Live Demo",
        href: "https://agentic-rag-knowledge-assistant.streamlit.app/",
        type: "live",
      },
      {
        label: "GitHub",
        href: "https://github.com/Touqeer3417/End-to-End-Rag-Docuemnt-Search-Project",
        type: "github",
      },
    ],

    problem:
      "Traditional document search often depends on exact keywords, while basic RAG systems may answer confidently even when retrieved context is incomplete or irrelevant.",

    solution:
      "Built a LangGraph workflow that retrieves from a ChromaDB vector store, grades each document for relevance with an LLM, rewrites the query when context is weak, falls back to Tavily web search and streams a grounded answer.",

    outcome:
      "The workflow checks retrieval quality before it answers instead of generating blindly, and uses web search when the indexed documents do not contain what the user asked for.",

    architecture: [
      "User question",
      "Retriever",
      "Grade documents",
      "Transform query",
      "Web search",
      "Grounded response",
      "Streamed answer",
    ],

    highlights: [
      "Dense semantic retrieval over ChromaDB",
      "LLM-based document relevance grading",
      "Query transformation when context is weak",
      "Tavily web-search fallback",
      "LangGraph-orchestrated corrective workflow",
      "Streamed answers in a Streamlit interface",
    ],

    metrics: [
      {
        label: "Retrieval",
        value: "Dense semantic",
      },
      {
        label: "Orchestration",
        value: "LangGraph",
      },
      {
        label: "Vector DB",
        value: "ChromaDB",
      },
    ],

    caseStudy: {
      eyebrow: "AI Engineering · Corrective RAG · Document Intelligence",
      heroDescription:
        "A deployed document-intelligence application that searches indexed documents, checks retrieval quality and falls back to web search before generating a context-grounded answer.",
      deployed: true,
      whyHeading: "Search less.\nFind evidence faster.",
      challengeHeading:
        "Finding the right answer inside long documents is still work.",
      solutionHeading: "Retrieve, grade, correct, then generate.",
      architectureHeading: "How a question becomes a grounded answer.",
      architectureIntro:
        "Each node in the LangGraph workflow has one job: retrieve context, judge it, correct weak searches and generate the final response.",
      architectureDetails: {
        "User question": "A natural-language question is entered in the Streamlit app.",
        Retriever: "Dense semantic search returns the most relevant chunks from ChromaDB.",
        "Grade documents": "The language model judges whether each retrieved document is relevant.",
        "Transform query": "When context is weak, the query is rewritten before searching again.",
        "Web search": "Tavily supplies external results when the local documents are insufficient.",
        "Grounded response": "The answer is generated from the retrieved context.",
        "Streamed answer": "The response appears token by token in the interface.",
      },
      highlightsIntro:
        "The value is in the workflow around the model: retrieval, relevance grading, query correction, web fallback and a usable interface.",
      highlightDetails: {
        "Dense semantic retrieval over ChromaDB":
          "Chunks are embedded with OpenAI text-embedding-3-small and stored in a local persistent ChromaDB collection.",
        "LLM-based document relevance grading":
          "The grading node asks the language model whether each retrieved document is relevant to the question.",
        "Query transformation when context is weak":
          "Weak retrieval triggers a query rewrite, with a limit on transformations to avoid retry loops.",
        "Tavily web-search fallback":
          "When the documents do not contain the answer, Tavily results feed the corrective path.",
        "LangGraph-orchestrated corrective workflow":
          "Retriever, grader, query transformer, web search and responder are separate graph nodes.",
        "Streamed answers in a Streamlit interface":
          "Answers stream token by token in a usable application rather than a notebook.",
      },
      techHeading: "A focused stack for document intelligence.",
      techGroups: [
        { title: "AI / Orchestration", items: ["OpenAI", "LangChain", "LangGraph"] },
        { title: "Retrieval", items: ["ChromaDB"] },
        { title: "Web search", items: ["Tavily"] },
        { title: "Application", items: ["Python", "Streamlit"] },
      ],
      outcomeHeading: "A corrective retrieval-to-generation workflow.",
      outcomePoints: [
        "Documents become searchable knowledge.",
        "Weak retrieval is graded and corrected.",
        "Web search covers gaps in the documents.",
      ],
      capabilities: [
        {
          title: "RAG architecture",
          text: "Designing a corrective retrieval-to-generation workflow rather than a single LLM prompt.",
        },
        {
          title: "Retrieval systems",
          text: "Working with chunking, OpenAI embeddings, ChromaDB and semantic search.",
        },
        {
          title: "Workflow orchestration",
          text: "Modelling retrieval, grading, query rewriting and web fallback as LangGraph nodes.",
        },
        {
          title: "Product delivery",
          text: "Turning the pipeline into a deployed Streamlit interface that people can test.",
        },
      ],
      screenshots: [
        {
          src: "/projects/document-search-rag/search-workspace.jpg",
          alt: "Document Search RAG search workspace",
          label: "Search workspace",
        },
        {
          src: "/projects/document-search-rag/generated-answer.jpg",
          alt: "Document Search RAG generated answer",
          label: "Generated answer",
        },
        {
          src: "/projects/document-search-rag/structured-answer.jpg",
          alt: "Document Search RAG answer rendered as a table",
          label: "Structured answer",
        },
      ],
      liveCardSubtitle: "Try the deployed document-search experience",
      ctaHeading: "Have documents your team should be able to query?",
      ctaText:
        "I build RAG systems, knowledge assistants, AI agents, and document-intelligence applications that turn private information into useful AI experiences.",
    },
  },

  {
    slug: "business-ai-agent",
    index: "04",
    title: "Business AI Agent",
    eyebrow: "AI Automation · Customer Experience",
    summary:
      "A reusable blueprint for website chat, business knowledge retrieval, lead capture and workflow automation.",
    description:
      "A client-facing AI assistant concept designed for service businesses that need more than a FAQ bot: answers, qualification and structured handoff.",
    year: "2026",
    featured: false,
    image: "/projects/business-agent.svg",
    stack: [
      "Next.js",
      "FastAPI",
      "LangGraph",
      "RAG",
      "PostgreSQL",
      "Webhooks",
    ],
    links: [],
    problem:
      "Many small businesses lose leads because website visitors cannot quickly get accurate answers or move into a clear booking or inquiry flow.",
    solution:
      "Designed a reusable assistant architecture that indexes business website content, retrieves relevant answers, captures lead details and triggers downstream workflows.",
    outcome:
      "A practical productized-service direction that combines AI chat with measurable business actions instead of stopping at conversation.",
    architecture: [
      "Website visitor",
      "Chat UI",
      "Intent detection",
      "Business RAG",
      "Lead qualification",
      "Workflow trigger",
      "CRM / email handoff",
    ],
    highlights: [
      "Website knowledge ingestion",
      "Lead qualification flow",
      "Human handoff path",
      "Reusable multi-client architecture concept",
    ],
    metrics: [
      {
        label: "Use case",
        value: "Lead + support",
      },
      {
        label: "Frontend",
        value: "Next.js",
      },
      {
        label: "Automation",
        value: "Webhooks",
      },
    ],
  },
];

export function getProject(slug: string) {
  return projects.find(
    (project) => project.slug === slug
  );
}