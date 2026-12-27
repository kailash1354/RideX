// ask Gemini for 3 quick replies
import { auth } from "@/auth";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

const geminiUrl = process.env.GEMINI_API_URL!

// used when Gemini fails, chat still works
// frontend does JSON.parse(data), so send JSON text same as before
const fallback = JSON.stringify({
    suggestions: [
        "Okay, got it",
        "I am on my way",
        "Please wait a minute"
    ]
})

export async function POST(req: NextRequest) {
    // only a logged-in person can ask for suggestions
    const session = await auth()
    if (!session?.user?.email) {
        return NextResponse.json({ message: "unauthorized" }, { status: 401 })
    }
    try {
        // last chat message comes from frontend
        // role from session, partner means driver
        const { lastMessage } = await req.json()
        const role = session.user.role === "partner" ? "driver" : "user"

        // prompt asks Gemini for 3 replies in JSON
        const prompt = `You are an AI reply suggestion system for a vehicle booking chat app.

Generate short, smart, human-like quick reply suggestions based on:
- ROLE (DRIVER or USER)
- RECENT_MESSAGE

Rules:
- Return exactly 3 suggestions
- Keep replies short (3–12 words)
- Match the conversation context and tone
- Driver replies should sound professional and helpful
- User replies should sound natural and realistic
- Avoid repetition
- Return ONLY valid JSON

Output format:
{
  "suggestions": [
    "Reply 1",
    "Reply 2",
    "Reply 3"
  ]
}

Input:
ROLE:${role}
RECENT_MESSAGE: ${String(typeof lastMessage === "string" ? lastMessage : lastMessage?.text || "").slice(0, 500)}`

        // actual call to Gemini api, do not hang forever
        const response = await axios.post(geminiUrl, {
            "contents": [
                {
                    "parts": [
                        { "text": `${prompt}` }
                    ]
                }
            ]
        }, { timeout: 8000 })

        // take only the text from Gemini reply
        // candidates can be empty, guard every step
        const suggestions = response.data?.candidates?.[0]?.content?.parts?.[0]?.text
        if (!suggestions) {
            return NextResponse.json(fallback, { status: 200 })
        }
        // Gemini text must be valid JSON with suggestions
        try {
            const parsed = JSON.parse(suggestions)
            if (!Array.isArray(parsed.suggestions) || parsed.suggestions.length === 0) {
                return NextResponse.json(fallback, { status: 200 })
            }
        } catch (e) {
            return NextResponse.json(fallback, { status: 200 })
        }
        return NextResponse.json(suggestions, { status: 200 })
    } catch (error) {
        // Gemini failed, send fallback replies, not an error
        return NextResponse.json(fallback, { status: 200 })
    }
}
