import { cors } from "@elysiajs/cors";
import { Elysia, t } from "elysia";
import { config } from "./config";
import { recentTranslations, initCache } from "./services/cacheService";
import { engineSummary } from "./services/providers";
import { TranslationError, translate } from "./services/translationService";
import { LANGUAGES } from "./utils/languages";
import { checkRateLimit } from "./utils/rateLimit";

await initCache();

const app = new Elysia()
  .use(
    cors({
      origin:
        config.environment === "development"
          ? true
          : config.corsOrigins.length > 0
            ? config.corsOrigins
            : true,
      methods: ["GET", "POST", "OPTIONS"],
    }),
  )
  .onError(({ code, error, set }) => {
    if (error instanceof TranslationError) {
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
