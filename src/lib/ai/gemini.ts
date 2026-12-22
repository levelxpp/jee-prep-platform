import "server-only";
import { GoogleGenAI } from "@google/genai";

export function aiEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | undefined;

export async function generate(prompt: string, json = false): Promise<string> {
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const res = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    contents: prompt,
    config: json ? { responseMimeType: "application/json", temperature: 0.7 } : { temperature: 0.4 },
  });
  return res.text ?? "";
}
