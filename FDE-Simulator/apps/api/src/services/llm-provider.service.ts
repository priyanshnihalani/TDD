export interface LLMChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMRuntimeStatus {
  ok: boolean;
  rateLimited: boolean;
  statusCode?: number;
  message?: string;
  retryAfterSec?: number;
  updatedAt: string;
}

export class LLMProviderService {
  private lastStatus: LLMRuntimeStatus = {
    ok: true,
    rateLimited: false,
    updatedAt: new Date().toISOString(),
  };

  isConfigured(): boolean {
    return Boolean(process.env.LLM_API_KEY && process.env.LLM_API_KEY.trim().length > 0);
  }

  getLastStatus(): LLMRuntimeStatus {
    return this.lastStatus;
  }

  private recordSuccess(): void {
    this.lastStatus = {
      ok: true,
      rateLimited: false,
      updatedAt: new Date().toISOString(),
    };
  }

  private recordHttpFailure(statusCode: number, rawBody: string, retryAfterHeader?: string | null): void {
    const rateLimited = statusCode === 429;
    const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined;
    let shortMsg = `LLM API returned HTTP ${statusCode}`;
    if (rateLimited) {
      shortMsg = retryAfterSec
        ? `Rate limit reached (429). Retry after ${retryAfterSec}s — using local simulation fallback.`
        : 'Rate limit reached (429) — using local simulation fallback.';
    } else if (statusCode === 401 || statusCode === 403) {
      shortMsg = `LLM API authentication failed (${statusCode}) — check LLM_API_KEY in apps/api/.env.`;
    } else if (rawBody) {
      shortMsg = `LLM API error (${statusCode}) — using local simulation fallback.`;
    }

    this.lastStatus = {
      ok: false,
      rateLimited,
      statusCode,
      message: shortMsg,
      retryAfterSec,
      updatedAt: new Date().toISOString(),
    };
  }

  async generateText(messages: LLMChatMessage[], temperature = 0.4): Promise<string | null> {
    const apiKey = process.env.LLM_API_KEY?.trim();
    if (!apiKey) return null;

    const provider = (process.env.LLM_PROVIDER || '').toLowerCase();
    const model = process.env.LLM_MODEL || 'gemini-2.5-flash';

    if (provider === 'gemini' || process.env.LLM_BASE_URL?.includes('generativelanguage.googleapis.com')) {
      return this.callGeminiNative(apiKey, model, messages, temperature);
    }

    const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: 1500,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.recordHttpFailure(response.status, errText, response.headers.get('retry-after'));
        return null;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      this.recordSuccess();
      return data.choices?.[0]?.message?.content?.trim() || null;
    } catch (err) {
      this.lastStatus = {
        ok: false,
        rateLimited: false,
        message: err instanceof Error ? `LLM network error: ${err.message}` : 'LLM network error',
        updatedAt: new Date().toISOString(),
      };
      return null;
    }
  }

  private async callGeminiNative(
    apiKey: string,
    model: string,
    messages: LLMChatMessage[],
    temperature: number
  ): Promise<string | null> {
    const systemMsg = messages.find((m) => m.role === 'system')?.content;
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
          contents,
          generationConfig: {
            temperature,
            maxOutputTokens: 1500,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.recordHttpFailure(response.status, errText, response.headers.get('retry-after'));
        return null;
      }
      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      this.recordSuccess();
      return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    } catch (err) {
      this.lastStatus = {
        ok: false,
        rateLimited: false,
        message: err instanceof Error ? `Gemini network error: ${err.message}` : 'Gemini network error',
        updatedAt: new Date().toISOString(),
      };
      return null;
    }
  }

  async transcribeAudio(audioBase64: string, mimeType: string): Promise<{ text: string | null; error?: string }> {
    const apiKey = process.env.LLM_API_KEY?.trim();
    if (!apiKey) {
      return { text: null, error: 'No LLM_API_KEY configured in apps/api/.env for audio transcription.' };
    }
    const model = process.env.LLM_MODEL || 'gemini-2.5-flash';
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: 'Transcribe the user speech accurately as plain text only. No extra commentary.' },
                { inlineData: { mimeType, data: audioBase64 } },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.recordHttpFailure(response.status, errText, response.headers.get('retry-after'));
        return {
          text: null,
          error: this.lastStatus.message || `Audio transcription failed (${response.status}).`,
        };
      }

      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      this.recordSuccess();
      return { text: data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '' };
    } catch (err) {
      return {
        text: null,
        error: err instanceof Error ? err.message : 'Audio transcription network error',
      };
    }
  }
}

export const llmProviderService = new LLMProviderService();
