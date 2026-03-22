import { ConfigManager } from './configManager';
import { AIReview, ParsedError } from './types';

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

export class GeminiService {
  public constructor(private readonly configManager: ConfigManager) {}

  public async reviewError(apiKey: string, parsedError: ParsedError, signal: AbortSignal): Promise<AIReview> {
    const config = this.configManager.getConfig();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const prompt = this.buildPrompt(parsedError);

    const timeoutController = new AbortController();
    const timeoutHandle = setTimeout(() => timeoutController.abort(), config.apiTimeoutMs);
    const relayAbort = () => timeoutController.abort();
    signal.addEventListener('abort', relayAbort, { once: true });

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            topK: 20,
            topP: 0.8,
            maxOutputTokens: 300
          }
        }),
        signal: timeoutController.signal
      });

      if (!response.ok) {
        throw new Error(`Gemini API request failed with status ${response.status}.`);
      }

      const payload = (await response.json()) as GeminiApiResponse;
      const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('\n').trim();
      if (!raw) {
        throw new Error('Gemini API returned an empty response.');
      }

      return this.parseStructuredResponse(raw);
    } catch (error) {
      if (timeoutController.signal.aborted || signal.aborted) {
        throw new Error('Gemini request was cancelled or timed out.');
      }
      throw error;
    } finally {
      clearTimeout(timeoutHandle);
      signal.removeEventListener('abort', relayAbort);
    }
  }

  private buildPrompt(parsedError: ParsedError): string {
    return [
      'You are an expert debugging assistant and coding interview coach.',
      '',
      'The following code line produced an error.',
      '',
      'Return strictly in this format:',
      '',
      'Error Type:',
      'Explanation:',
      'Corrected Line:',
      'Improvement:',
      'Interview Tip:',
      '',
      'Error Message:',
      parsedError.errorMessage,
      '',
      'Code Line:',
      parsedError.codeLine,
      '',
      'Context:',
      parsedError.context
    ].join('\n');
  }

  private parseStructuredResponse(raw: string): AIReview {
    const readSection = (label: string): string => {
      const pattern = new RegExp(`${label}:\\s*([\\s\\S]*?)(?=\\n(?:Error Type|Explanation|Corrected Line|Improvement|Interview Tip):|$)`, 'i');
      const match = pattern.exec(raw);
      return match?.[1]?.trim() || 'Not provided.';
    };

    return {
      raw,
      errorType: readSection('Error Type'),
      explanation: readSection('Explanation'),
      correctedLine: readSection('Corrected Line'),
      improvement: readSection('Improvement'),
      interviewTip: readSection('Interview Tip')
    };
  }
}
