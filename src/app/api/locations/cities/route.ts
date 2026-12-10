import { NextRequest, NextResponse } from "next/server";

type CityResult = {
  error?: boolean;
  data?: string[];
};

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state")?.trim();

  if (!state || state.length > 100) {
    return NextResponse.json(
      { error: "Select a valid state." },
      { status: 400 },
    );
  }

  try {
    const query = new URLSearchParams({ country: "India", state });
    const response = await fetch(
      `https://countriesnow.space/api/v0.1/countries/state/cities/q?${query}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(10000) },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "The location provider could not load cities." },
        { status: 502 },
      );
    }

    const result = (await response.json()) as CityResult;

    if (result.error || !result.data?.length) {
      return NextResponse.json(
        { error: "The location provider returned no cities for this state." },
        { status: 502 },
      );
    }

    return NextResponse.json({ cities: result.data });
  } catch {
    return NextResponse.json(
      { error: "Unable to load cities from the location provider." },
      { status: 502 },
    );
  }
}
