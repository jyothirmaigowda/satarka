import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { text, voice = "en-IN-NeerjaNeural" } = await request.json();

    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    // Use Microsoft Edge TTS (free, no API key needed)
    // This calls a free edge-tts endpoint or uses browser speech synthesis fallback
    const ttsUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(
      `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en-IN&client=tw-ob`
    )}`;

    // For production, you'd use Azure Cognitive Services TTS or similar
    // For demo, we return a placeholder and use browser fallback
    return NextResponse.json({
      success: true,
      message: "Use browser speech synthesis for demo",
      text,
      voice,
    });
  } catch (error) {
    return NextResponse.json({ error: "TTS failed" }, { status: 500 });
  }
}