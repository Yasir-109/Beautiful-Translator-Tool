const env = (key: string, fallback = "") => process.env[key]?.trim() || fallback;

export const config = {
  port: Number(env("PORT", "3000")),
  environment: env("ENVIRONMENT", "development"),
  maxChars: Number(env("MAX_CHARS", "500")),

  /** Comma-separated provider order. Unavailable providers are skipped. */
  providerOrder: env("PROVIDER_ORDER", "llm,libretranslate,mymemory")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean),

  /**
   * Any OpenAI-compatible chat-completions endpoint: OpenRouter, OpenAI,
   * Groq, Together, or a local Ollama/llama.cpp server. Leave the key empty
   * and the app runs entirely on free providers.
   */
  llm: {
    baseUrl: env("LLM_BASE_URL", "https://openrouter.ai/api/v1"),
    apiKey: env("LLM_API_KEY"),
    model: env("LLM_MODEL", "google/gemini-2.0-flash-001"),
    timeoutMs: Number(env("LLM_TIMEOUT_MS", "20000")),
    /** OpenRouter attribution headers; harmless elsewhere. */
    referer: env("LLM_REFERER", "http://localhost:5173"),
    title: env("LLM_TITLE", "Beautiful Translator"),
  },

  libretranslate: {
    url: env("LIBRETRANSLATE_URL"),
    apiKey: env("LIBRETRANSLATE_API_KEY"),
  },

  mymemory: {
    url: "https://api.mymemory.translated.net/get",
    /** MyMemory raises the anonymous daily quota when an email is supplied. */
    email: env("MYMEMORY_EMAIL"),
  },

  database: {
    url: env("DATABASE_URL", "file:./data/translations.db"),
    authToken: env("DATABASE_AUTH_TOKEN"),
  },

  rateLimit: {
    windowMs: Number(env("RATE_LIMIT_WINDOW_MS", "60000")),
    max: Number(env("RATE_LIMIT_MAX", "20")),
  },

  corsOrigins: env(
    "CORS_ORIGINS",
    "http://localhost:5173,http://localhost:5174,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:5174",
  )
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
};

export const hasLlm = () => Boolean(config.llm.apiKey || config.llm.baseUrl.includes("localhost"));
