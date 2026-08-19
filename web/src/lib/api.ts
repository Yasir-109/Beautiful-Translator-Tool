import type { Language, TranslationResult } from "./types";

const BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(
      "Could not reach the translation server. Check that it is running on " + BASE + ".",
      0,
    );
  }

  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) {
    throw new ApiError(body?.message ?? `Request failed with status ${response.status}.`, response.status);
  }
  return body as T;
}

export const translate = (text: string, target: string, signal?: AbortSignal) =>
  request<TranslationResult>("/translate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, target }),
    signal,
  });

export const fetchLanguages = () =>
  request<{ languages: Language[]; defaultTarget: string }>("/languages");
