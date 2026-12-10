// === SECTION: RAZORPAY & GOOGLE APPS SCRIPT FAST-PASS API ===
import { NextResponse } from "next/server";

const SCRIPT_URL = "https://google.com";

export async function POST(req) {
  try {
    const body = await req.json();
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(body),
      redirect: "follow",
      cache: "no-store"
    });
    const text = await res.text();
    return NextResponse.json(JSON.parse(text));
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
