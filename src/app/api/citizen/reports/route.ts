import { NextRequest, NextResponse } from "next/server";

function isGovernmentSession(request: NextRequest) {
  return request.cookies.get("satarka_role")?.value === "government";
}

export async function GET(request: NextRequest) {
  if (!isGovernmentSession(request)) {
    return NextResponse.json({ error: "Government portal access required" }, { status: 403 });
  }
  return NextResponse.json(
    { error: "Citizen review records are available through the Government Reviews workspace." },
    { status: 501 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.tenderId || !body.title || !body.description || !body.category) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Submit reports through the Citizen Portal to save them in this browser." },
      { status: 501 }
    );
  } catch (error) {
    console.error("Unable to process citizen report submission.", error);
    return NextResponse.json({ error: "Invalid report submission" }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isGovernmentSession(request)) {
    return NextResponse.json({ error: "Government portal access required" }, { status: 403 });
  }
  return NextResponse.json(
    { error: "Update reports through the Government Reviews workspace." },
    { status: 501 }
  );
}
