import { cors } from "@elysiajs/cors";
import { Elysia, t } from "elysia";
import { config } from "./config";
import { initDatabase } from "./db";
import { recentTranslations } from "./services/cacheService";
import {
  LibraryError,
  forgetTranslation,
  forgetWord,
  getTranslation,
  keepTranslation,
  keepWord,
  listTranslations,
  listWords,
} from "./services/libraryService";
import { engineSummary } from "./services/providers";
import { TranslationError, translate } from "./services/translationService";
import { warmAligner } from "./services/embeddingAlign";
import { LANGUAGES } from "./utils/languages";
import { checkRateLimit } from "./utils/rateLimit";

await initDatabase();
// Loads the local alignment model in the background so the first /translate
// request for de<->en doesn't pay the one-time model-load cost.
warmAligner();

const app = new Elysia()
  .use(
    cors({
      origin:
        config.environment === "development"
          ? true
          : config.corsOrigins.length > 0
            ? config.corsOrigins
            : true,
      methods: ["GET", "POST", "DELETE", "OPTIONS"],
    }),
  )
  .onError(({ code, error, set }) => {
    if (error instanceof TranslationError || error instanceof LibraryError) {
      set.status = error.status;
      return { status: "error", message: error.message };
    }
    if (code === "VALIDATION") {
      set.status = 400;
      return { status: "error", message: "That request was not shaped correctly." };
    }
    set.status = 500;
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[error]", message);
    return {
      status: "error",
      message:
        config.environment === "development"
          ? message
          : "The translation engines are unreachable right now. Try again in a moment.",
    };
  })

  .get("/", () => ({
    name: "Beautiful Translator API",
    status: "ok",
    engines: engineSummary(),
    maxChars: config.maxChars,
  }))

  .get("/languages", () => ({
    status: "success",
    languages: LANGUAGES,
    defaultTarget: "en",
  }))

  .get("/cache", async ({ query }) => ({
    status: "success",
    entries: await recentTranslations(Number(query.limit ?? 12)),
  }))

  .get("/library/translations", async ({ query }) => ({
    status: "success",
    entries: await listTranslations(query.q, query.lang),
  }))

  .get("/library/translations/:id", async ({ params, set }) => {
    const entry = await getTranslation(params.id);
    if (!entry) {
      set.status = 404;
      return { status: "error", message: "That line is not in the library." };
    }
    return { status: "success", entry };
  })

  .post(
    "/library/translations",
    async ({ body }) => {
      const { entry, created } = await keepTranslation(body.result);
      return { status: "success", created, entry };
    },
    {
      body: t.Object({
        result: t.Any(),
      }),
    },
  )

  .delete("/library/translations/:id", async ({ params, set }) => {
    const gone = await forgetTranslation(params.id);
    if (!gone) {
      set.status = 404;
      return { status: "error", message: "That line is not in the library." };
    }
    return { status: "success" };
  })

  .get("/library/words", async ({ query }) => ({
    status: "success",
    entries: await listWords(query.q, query.lang),
  }))

  .post(
    "/library/words",
    async ({ body }) => {
      const { entry, created } = await keepWord(body);
      return { status: "success", created, entry };
    },
    {
      body: t.Object({
        kind: t.Union([
          t.Literal("word"),
          t.Literal("phrase"),
          t.Literal("idiom"),
          t.Literal("slang"),
          t.Literal("proverb"),
          t.Literal("colloquial"),
        ]),
        source: t.String({ minLength: 1, maxLength: 400 }),
        gloss: t.Optional(t.String({ maxLength: 800 })),
        pos: t.Optional(t.String({ maxLength: 32 })),
        tags: t.Optional(t.Array(t.String({ maxLength: 24 }))),
        phonetic: t.Optional(t.String({ maxLength: 200 })),
        sourceLanguage: t.String({ minLength: 2, maxLength: 8 }),
        targetLanguage: t.String({ minLength: 2, maxLength: 8 }),
        span: t.Optional(t.Union([t.Tuple([t.Number(), t.Number()]), t.Null()])),
        parentSentence: t.Optional(t.String({ maxLength: 2000 })),
        parentId: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    },
  )

  .delete("/library/words/:id", async ({ params, set }) => {
    const gone = await forgetWord(params.id);
    if (!gone) {
      set.status = 404;
      return { status: "error", message: "That word is not in the library." };
    }
    return { status: "success" };
  })

  .post(
    "/translate",
    async ({ body, request, set, server }) => {
      const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        server?.requestIP(request)?.address ||
        "local";

      const verdict = checkRateLimit(ip);
      set.headers["x-ratelimit-remaining"] = String(verdict.remaining);

      if (!verdict.allowed) {
        set.status = 429;
        set.headers["retry-after"] = String(verdict.retryAfter);
        return {
          status: "error",
          message: `Rate limit reached. ${verdict.retryAfter}s until the next request is allowed.`,
        };
      }

      return translate(body);
    },
    {
      body: t.Object({
        text: t.String({ minLength: 1, maxLength: 2000 }),
        source: t.Optional(t.String({ maxLength: 8 })),
        target: t.Optional(t.String({ maxLength: 8 })),
      }),
    },
  )

  .listen(config.port);

console.log(
  `Beautiful Translator API on http://localhost:${config.port}\n` +
    `  engines: ${engineSummary().active.map((e) => e.name).join(" -> ") || "none"}\n` +
    `  database: ${config.database.url}`,
);

export type App = typeof app;
