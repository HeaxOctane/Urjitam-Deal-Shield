import { NextResponse } from "next/server";

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzCx59IoROBg2kkfZO37D-Cb6BGy2SuLq_CDbQsMhR4eajH45lNoVMHgsDveQFYISPWAA/exec";

export async function POST(req) {
  try {
    const body = await req.json();
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(body),
      redirect: "follow"
    });
    const text = await res.text();
    return NextResponse.json(JSON.parse(text));
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
