"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, MapPin, Search, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { hasMapbox, searchAddress, tileLayerProps, type AddressResult } from "@/lib/maps";
import { cn } from "@/lib/utils";

const DefaultIcon = L.icon({
  iconUrl: "/leaflet/marker-icon.png",
  shadowUrl: "/leaflet/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

/** Lagos, used to centre the map before a pin is set. */
const DEFAULT_CENTER: [number, number] = [6.5244, 3.3792];

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  /** Where to look first when searching (e.g. the chosen campus). */
  near?: { lat: number; lng: number };
  /** The city and state already entered (e.g. "Akoka, Lagos"), added to searches so results stay local. */
  areaHint?: string;
  /** Highlights the map after someone tried to continue without a pin. */
  showError?: boolean;
  zoom?: number;
}

function MapClicks({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/** Moves the map only when the target itself changes, not on every render. */
function FlyTo({ lat, lng, zoom }: { lat: number; lng: number; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], zoom);
  }, [lat, lng, zoom, map]);
  return null;
}

export default function LocationPickerMap({ lat, lng, onChange, near, areaHint, showError, zoom = 16 }: LocationPickerMapProps) {
  const { toast } = useToast();
  const hasPin = Boolean(lat && lng);
  const [target, setTarget] = useState<{ lat: number; lng: number; zoom: number }>(
    hasPin ? { lat, lng, zoom } : { lat: near?.lat ?? DEFAULT_CENTER[0], lng: near?.lng ?? DEFAULT_CENTER[1], zoom: near ? 14 : 12 },
  );
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  // Follow coordinates typed into the form (adjusted during render).
  const [synced, setSynced] = useState({ lat, lng });
  if ((synced.lat !== lat || synced.lng !== lng) && lat && lng) {
    setSynced({ lat, lng });
    setTarget((t) => ({ lat, lng, zoom: Math.max(t.zoom, 15) }));
  }
  // Before a pin is set, move to the campus once it is chosen (it may be far from Lagos).
  const [syncedNear, setSyncedNear] = useState(near);
  if (near !== syncedNear) {
    setSyncedNear(near);
    if (near && !hasPin) setTarget({ lat: near.lat, lng: near.lng, zoom: 14 });
  }

  const pick = (newLat: number, newLng: number, recenter = false) => {
    onChange(newLat, newLng);
    if (recenter) setTarget({ lat: newLat, lng: newLng, zoom: 17 });
  };

  // Address search (Mapbox).
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // The address last picked: putting it in the box must not start a new search
  // (that reopened the list over the map).
  const chosenRef = useRef<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const closeResults = () => {
    abortRef.current?.abort();
    setResults([]);
  };
  useEffect(() => {
    if (!hasMapbox() || query.trim().length < 3 || query === chosenRef.current) return;
    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearching(true);
      const hint = areaHint?.trim();
      const q = hint && !query.toLowerCase().includes(hint.split(",")[0].trim().toLowerCase()) ? `${query}, ${hint}` : query;
      searchAddress(q, { near, signal: controller.signal })
        // Areas such as Choba or Alakahia often aren't filed under the city
        // typed in the form, so try the words on their own too.
        .then((found) => (found.length || q === query ? found : searchAddress(query, { near, signal: controller.signal })))
        .then((found) => {
          setResults(found);
          setSearchFailed(false);
        })
        .catch((error) => {
          if (error?.name !== "AbortError") setSearchFailed(true);
        })
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [query, near, areaHint]);

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast({ variant: "destructive", title: "Your browser can't share your location", description: "Search the address or tap the map instead." });
      return;
    }
    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        pick(latitude, longitude, true);
        setIsGettingLocation(false);
        toast({ title: "Pin set to where you are", description: `Accurate to about ${Math.round(accuracy)} m. Drag the pin if it's slightly off.` });
      },
      () => {
        setIsGettingLocation(false);
        toast({
          variant: "destructive",
          title: "Couldn't get your location",
          description: "Allow location access, or search the address or tap the map instead.",
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  return (
    <div id="location-map" className="space-y-3">
      {hasMapbox() && (
        <div
          className="relative z-10"
          onBlur={(e) => {
            // Close the list when focus leaves the search box and its results.
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeResults();
          }}
        >
          <label htmlFor="address-search" className="mb-1.5 block text-sm font-medium">
            Search the address
          </label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="address-search"
              type="search"
              autoComplete="off"
              placeholder="e.g. 12 University Road, Akoka"
              value={query}
              onChange={(e) => {
                chosenRef.current = null;
                setChosen(null);
                setQuery(e.target.value);
                if (e.target.value.trim().length < 3) setResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && results.length) {
                  e.preventDefault();
                  closeResults();
                }
              }}
              className="h-11 rounded-xl pl-9"
              aria-describedby="address-search-hint"
            />
            {searching && <Loader2 aria-hidden className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>
          {results.length > 0 && (
            <ul role="listbox" aria-label="Matching addresses" className="absolute left-0 right-0 mt-1 overflow-hidden rounded-xl border bg-popover shadow-lg">
              {results.map((r) => (
                <li key={r.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                    onClick={() => {
                      const label = r.detail ? `${r.name}, ${r.detail}` : r.name;
                      chosenRef.current = label;
                      setChosen(label);
                      pick(r.lat, r.lng, true);
                      setQuery(label);
                      closeResults();
                    }}
                  >
                    <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="block font-medium">{r.name}</span>
                      {r.detail && <span className="block text-xs text-muted-foreground">{r.detail}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p id="address-search-hint" className="mt-1.5 text-xs text-muted-foreground">
            {searchFailed
              ? "Address search isn't working right now. Zoom the map to the area and tap where the house is instead."
              : chosen && query === chosen
                ? "Pin dropped there. Drag it to the exact gate if needed."
                : query.trim().length >= 3 && !searching && results.length === 0
                  ? "No match. That's fine: the address you typed is kept. Zoom the map to the area and tap where the house is."
                  : "Search finds the area; you can also just zoom the map and tap where the house is."}
          </p>
        </div>
      )}

      <div
        className={cn(
          "relative z-0 h-[300px] w-full overflow-hidden rounded-3xl border shadow-sm md:h-[400px]",
          showError && !hasPin ? "border-destructive ring-2 ring-destructive/30" : "border-foreground/5",
        )}
      >
        <MapContainer center={[target.lat, target.lng]} zoom={target.zoom} scrollWheelZoom className="h-full w-full">
          <FlyTo lat={target.lat} lng={target.lng} zoom={target.zoom} />
          <TileLayer {...tileLayerProps()} />
          <MapClicks onPick={(a, b) => pick(a, b)} />
          {hasPin && (
            <Marker
              position={[lat, lng]}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = (e.target as L.Marker).getLatLng();
                  pick(p.lat, p.lng);
                },
              }}
            />
          )}
        </MapContainer>

        <div className="absolute right-3 top-3 z-[1000]">
          <Button
            type="button"
            size="sm"
            onClick={handleGetCurrentLocation}
            disabled={isGettingLocation}
            className="flex h-10 gap-2 rounded-xl border bg-card px-4 text-xs font-semibold text-foreground shadow-sm hover:bg-card/90"
          >
            {isGettingLocation ? <Loader2 className="h-3 w-3 animate-spin" /> : <Target className="h-3 w-3" />}
            {isGettingLocation ? "Finding you…" : "I'm at the property"}
          </Button>
        </div>

      </div>

      {showError && !hasPin ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          Set the pin so students can see where the home is: search the address or tap the map.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {hasPin ? "Pin set. Drag it or tap elsewhere on the map to move it." : "Tap the map where the house is to drop the pin."}
        </p>
      )}
    </div>
  );
}
