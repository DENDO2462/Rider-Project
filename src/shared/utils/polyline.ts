/**
 * Google encoded-polyline decoder.
 *
 * The Directions API returns the route geometry as a Base64-ish ASCII string
 * (Google's "Encoded Polyline Algorithm Format"). We don't want to add a
 * dependency just for this, so we inline the standard reference decoder.
 *
 * Spec: https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 *
 *  - Iterates the encoded string 5 bits at a time.
 *  - Reconstructs deltas, applies them to the running lat/lng, and
 *    converts back to floating-point degrees by dividing by 1e5.
 *
 * Returns a list of `{ latitude, longitude }` objects ready to pass directly
 * to `<Polyline coordinates={...} />`.
 */

export interface LatLng {
  latitude: number;
  longitude: number;
}

/**
 * Decode a Google encoded polyline string into an array of `{ latitude, longitude }`
 * coordinates. Returns an empty array on bad input rather than throwing — the
 * caller usually wants a graceful empty route.
 */
export function decodePolyline(encoded: string | null | undefined): LatLng[] {
  if (!encoded || typeof encoded !== 'string') return [];

  const points: LatLng[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let result = 0;
    let shift = 0;
    let b: number;

    // -- decode latitude delta --
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < len);
    const dLat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    // -- decode longitude delta --
    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < len);
    const dLng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }

  return points;
}
