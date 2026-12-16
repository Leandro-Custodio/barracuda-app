export function getGoogleMapsUrl(
  latitude: number | string,
  longitude: number | string,
  label?: string
): string {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const query = label ? `${lat},${lon} (${label})` : `${lat},${lon}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

export function getWazeUrl(
  latitude: number | string,
  longitude: number | string
): string {
  const lat = Number(latitude);
  const lon = Number(longitude);
  return `https://waze.com/ul?ll=${lat},${lon}&navigate=yes`;
}