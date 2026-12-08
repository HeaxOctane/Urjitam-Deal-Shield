
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const SUPABASE_URL = "https://ffqihfqovtvkhplihurh.supabase.co";
const DEFAULT_OBSERVERS = [
  "info@urjitamgroup.com",
  "tohexaoctan@gmail.com"
];

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function getBearerToken(request) {
  const value = request.headers.get("authorization") || "";
  return value.toLowerCase().startsWith("bearer ")
    ? value.slice(7).trim()
    : "";
}

async function getContext(request, dealId) {
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!secret) {
    throw new Error("Server configuration is missing SUPABASE_SECRET_KEY.");
  }

  const token = getBearerToken(request);

  if (!token) {
    const error = new Error("Please sign in to continue.");
    error.status = 401;
    throw error;
  }

  const db = createClient(SUPABASE_URL, secret, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  });

  const { data: authData, error: authError } =
    await db.auth.getUser(token);

  const email = authData?.user?.email?.toLowerCase().trim();

  if (authError || !email) {
    const error = new Error(
      "Your login session is invalid or expired. Please sign in again."
    );
    error.status = 401;
    throw error;
  }

  if (!dealId) {
    const error = new Error("A deal ID is required.");
    error.status = 400;
    throw error;
  }

  const { data: deal, error: dealError } = await db
    .from("deals")
    .select(
      "id, customer_name, customer_email, party_b_name, party_b_email"
    )
    .eq("id", dealId)
    .maybeSingle();

  if (dealError) throw dealError;

  if (!deal) {
    const error = new Error("Deal room not found.");
    error.status = 404;
    throw error;
  }

  const partyAEmail = (deal.customer_email || "").toLowerCase().trim();
  const partyBEmail = (deal.party_b_email || "").toLowerCase().trim();

  let isObserver = DEFAULT_OBSERVERS.includes(email);

  if (!isObserver) {
    const { data: observer, error: observerError } = await db
      .from("observer_team")
      .select("email")
      .ilike("email", email)
      .maybeSingle();

    if (observerError) throw observerError;
    isObserver = Boolean(observer);
  }

  let myRole = "Participant";

  if (email === partyAEmail) {
    myRole = "Party A";
  } else if (email === partyBEmail) {
    myRole = "Party B";
  } else if (isObserver) {
    myRole = "Observer";
  } else {
    const error = new Error(
      "This email address is not a party or an authorized UDS observer for this deal."
    );
    error.status = 403;
    throw error;
  }

  const { data: terms, error: termsError } = await db
    .from("deal_terms")
    .select(
      "id, deal_id, version_number, terms_text, is_current, created_at"
    )
    .eq("deal_id", dealId)
    .eq("is_current", true)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (termsError) throw termsError;

  if (!terms) {
    const error = new Error(
      "No current UDS Terms & Conditions version is attached to this deal. Please contact UDS support."
    );
    error.status = 409;
    throw error;
  }

  const { data: acceptances, error: acceptanceError } = await db
    .from("deal_terms_acceptances")
    .select(
      "id, deal_id, terms_version_id, party_role, accepted_by_email, accepted_at"
    )
    .eq("deal_id", dealId)
    .eq("terms_version_id", terms.id);

  if (acceptanceError) throw acceptanceError;

  const records = acceptances || [];

  const partyAAccepted = records.some(
    (item) => item.party_role === "Party A"
  );

  const partyBAccepted = records.some(
    (item) => item.party_role === "Party B"
  );

  const myAccepted =
    myRole === "Party A"
      ? partyAAccepted
      : myRole === "Party B"
        ? partyBAccepted
        : false;

  return {
    db,
    deal,
    terms,
    acceptances: records,
    myRole,
    myAccepted,
    partyAAccepted,
    partyBAccepted,
    bothAccepted: partyAAccepted && partyBAccepted
  };
}

function responseData(context) {
  return {
    dealId: context.deal.id,
    terms: context.terms,
    acceptances: context.acceptances,
    myRole: context.myRole,
    myAccepted: context.myAccepted,
    partyAAccepted: context.partyAAccepted,
    partyBAccepted: context.partyBAccepted,
    bothAccepted: context.bothAccepted
  };
}

export async function GET(request) {
  try {
    const dealId = new URL(request.url).searchParams
      .get("dealId")
      ?.trim();

    const context = await getContext(request, dealId);

    return json(responseData(context));
  } catch (error) {
    console.error("UDS terms GET error:", error.message);

    return json(
      { error: error.message || "Unable to load terms." },
      error.status || 500
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const dealId = String(body?.dealId || "").trim();

    const context = await getContext(request, dealId);

    if (
      context.myRole !== "Party A" &&
      context.myRole !== "Party B"
    ) {
      return json(
        {
          error:
            "Only Party A and Party B can personally accept the terms. Observers cannot accept for either party."
        },
        403
      );
    }

    if (!context.myAccepted) {
      const acceptedEmail =
        context.myRole === "Party A"
          ? context.deal.customer_email.toLowerCase().trim()
          : context.deal.party_b_email.toLowerCase().trim();

      const { error: insertError } = await context.db
        .from("deal_terms_acceptances")
        .upsert(
          {
            deal_id: context.deal.id,
            terms_version_id: context.terms.id,
            party_role: context.myRole,
            accepted_by_email: acceptedEmail,
            accepted_at: new Date().toISOString()
          },
          {
            onConflict: "deal_id,terms_version_id,party_role"
          }
        );

      if (insertError) throw insertError;
    }

    const refreshed = await getContext(request, dealId);

    return json(responseData(refreshed));
  } catch (error) {
    console.error("UDS terms POST error:", error.message);

    return json(
      { error: error.message || "Unable to record acceptance." },
      error.status || 500
    );
  }
}
