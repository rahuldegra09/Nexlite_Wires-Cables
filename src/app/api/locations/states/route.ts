import { NextResponse } from "next/server";

type StateResult = {
  error?: boolean;
  data?: { states?: Array<string | { name?: string }> };
};

export async function GET() {
  try {
    const response = await fetch(
      "https://countriesnow.space/api/v0.1/countries/states/q?country=India",
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(10000) },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "The location provider could not load states." },
        { status: 502 },
      );
    }

    const result = (await response.json()) as StateResult;
    const states = result.data?.states
      ?.map((state) => (typeof state === "string" ? state : state.name))
      .filter((state): state is string => Boolean(state));

    if (result.error || !states?.length) {
      return NextResponse.json(
        { error: "The location provider returned no states." },
        { status: 502 },
      );
    }

    return NextResponse.json({ states });
  } catch {
    return NextResponse.json(
      { error: "Unable to load states from the location provider." },
      { status: 502 },
    );
  }
}
