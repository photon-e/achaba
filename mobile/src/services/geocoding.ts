export type Coordinates = { latitude: number; longitude: number };

const request = async (url: string) => {
  const response = await fetch(url, { headers: { "Accept-Language": "en" } });
  if (!response.ok) throw new Error("Address lookup is unavailable. Try again or choose a point on the map.");
  return response.json();
};

export const geocodeAddress = async (address: string): Promise<{ coordinate: Coordinates; label: string }> => {
  const query = new URLSearchParams({ q: address, format: "jsonv2", limit: "1", countrycodes: "ng" });
  const results = await request(`https://nominatim.openstreetmap.org/search?${query}`);
  if (!results.length) throw new Error("No matching address found. Try a nearby landmark or street.");
  return { coordinate: { latitude: Number(results[0].lat), longitude: Number(results[0].lon) }, label: results[0].display_name };
};

export const reverseGeocode = async (coordinate: Coordinates) => {
  const query = new URLSearchParams({ lat: String(coordinate.latitude), lon: String(coordinate.longitude), format: "jsonv2" });
  const result = await request(`https://nominatim.openstreetmap.org/reverse?${query}`);
  return result.display_name || `${coordinate.latitude.toFixed(5)}, ${coordinate.longitude.toFixed(5)}`;
};
