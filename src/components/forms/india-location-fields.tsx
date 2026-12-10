"use client";

import { useEffect, useId, useState } from "react";

let statesRequest: Promise<string[]> | null = null;
const cityRequests = new Map<string, Promise<string[]>>();

function fetchStates() {
  statesRequest ??= fetch("/api/locations/states")
    .then(async (response) => {
      const result = (await response.json()) as {
        states?: string[];
        error?: string;
      };
      if (!response.ok || !result.states) {
        throw new Error(result.error || "Unable to load states.");
      }
      return result.states;
    })
    .catch((error: unknown) => {
      statesRequest = null;
      throw error;
    });
  return statesRequest;
}

function fetchCities(state: string) {
  let request = cityRequests.get(state);
  if (!request) {
    request = fetch(`/api/locations/cities?state=${encodeURIComponent(state)}`)
      .then(async (response) => {
        const result = (await response.json()) as {
          cities?: string[];
          error?: string;
        };
        if (!response.ok || !result.cities) {
          throw new Error(result.error || "Unable to load cities.");
        }
        return result.cities;
      })
      .catch((error: unknown) => {
        cityRequests.delete(state);
        throw error;
      });
    cityRequests.set(state, request);
  }
  return request;
}

export default function IndiaLocationFields({
  cityName = "city",
  stateName = "state",
  cityLabel = "City",
  stateLabel = "State",
  defaultCity = "",
  defaultState = "",
  required = false,
  onStateChange,
  onCityChange,
}: {
  cityName?: string;
  stateName?: string;
  cityLabel?: string;
  stateLabel?: string;
  defaultCity?: string | null;
  defaultState?: string | null;
  required?: boolean;
  onStateChange?: (state: string) => void;
  onCityChange?: (city: string) => void;
}) {
  const id = useId();
  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [citiesForState, setCitiesForState] = useState("");
  const [state, setState] = useState(defaultState ?? "");
  const [city, setCity] = useState(defaultCity ?? "");
  const [loadingStates, setLoadingStates] = useState(true);
  const canonicalState = states.find(
    (option) => option.toLowerCase() === state.toLowerCase(),
  );
  const selectedState = canonicalState ?? state;
  const unsupportedState = Boolean(
    !loadingStates && states.length > 0 && state && !canonicalState,
  );
  const loadingCities = Boolean(
    state && !unsupportedState && citiesForState !== state,
  );
  const [error, setError] = useState("");
  const locationError =
    error ||
    (unsupportedState
      ? "Choose a valid state from the list to load cities."
      : "");

  useEffect(() => {
    let active = true;
    fetchStates()
      .then((result) => {
        if (active) setStates(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : "Unable to load states.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingStates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loadingStates || !state || !canonicalState) return;

    let active = true;
    fetchCities(canonicalState)
      .then((result) => {
        if (active) {
          setCities(result);
          setCitiesForState(state);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setCities([]);
          setCitiesForState(state);
          setError(
            reason instanceof Error ? reason.message : "Unable to load cities.",
          );
        }
      })
    return () => {
      active = false;
    };
  }, [canonicalState, loadingStates, state]);

  return (
    <>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        {stateLabel}
        <select
          id={`${id}-state`}
          name={stateName}
          value={selectedState}
          required={required}
          disabled={loadingStates}
          onChange={(event) => {
            setState(event.target.value);
            setCities([]);
            setCitiesForState("");
            setCity("");
            setError("");
            onStateChange?.(event.target.value);
          }}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-wait disabled:bg-slate-100"
        >
          <option value="">
            {loadingStates ? "Loading states…" : "Select state"}
          </option>
          {state &&
            !states.some(
              (option) => option.toLowerCase() === state.toLowerCase(),
            ) && (
            <option value={state}>{state}</option>
            )}
          {states.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        {cityLabel}
        <select
          id={`${id}-city`}
          name={cityName}
          value={city}
          required={required}
          disabled={!state || loadingCities || unsupportedState}
          onChange={(event) => {
            setCity(event.target.value);
            onCityChange?.(event.target.value);
          }}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
        >
          <option value="">
            {!state
              ? "Select a state first"
              : loadingCities
                ? "Loading cities…"
                : "Select city"}
          </option>
          {city && !cities.includes(city) && (
            <option value={city}>{city}</option>
          )}
          {cities.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      {locationError && (
        <p role="alert" className="text-xs text-rose-600 sm:col-span-2">
          {locationError}
        </p>
      )}
    </>
  );
}
