import 'server-only';
import { tools } from './schema';

export async function selectTool(words: string[], signal: AbortSignal) {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.length < 12 || key === 'MY_GEMINI_API_KEY' || !words.length) return null;
  const { GoogleGenAI, Type } = await import('@google/genai');
  if (signal.aborted) return null;
  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: { timeout: 2200, retryOptions: { attempts: 1 } },
  });
  const response = await ai.models.generateContent({
    model: 'gemini-flash-latest',
    contents: 'Select a public plumbing help tool for the following keywords. ' + words.join(' '),
    config: {
      abortSignal: signal,
      temperature: 0,
      candidateCount: 1,
      maxOutputTokens: 96,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: { tool: { type: Type.STRING, enum: [...tools] } },
        required: ['tool'],
      },
    },
  });
  return JSON.parse(response.text ?? 'null') as unknown;
}
