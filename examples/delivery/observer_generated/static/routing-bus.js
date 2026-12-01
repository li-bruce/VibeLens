/** Group compatible routes without merging their facts or runtime identities. */
export function busGroups(edges, fallback) {
  const incident = new Map();
  const keys = (e) => {
    const pair = JSON.stringify([
      e.type,
      e.fromLayer,
      e.toLayer,
      e.a.level,
      e.b.level,
      Math.sign(e.b.x - e.a.x),
    ]);
    return [pair + ":from:" + e.from, pair + ":to:" + e.to];
  };
  for (const edge of edges)
    for (const key of keys(edge)) {
      if (!incident.has(key)) incident.set(key, []);
      incident.get(key).push(edge);
    }
  const groups = new Map();
  for (const edge of edges) {
    // Prefer actual fan-out/fan-in over spatial cells. Opposite directions,
    // relation types and semantic layer pairs must never share a bus.
    const candidates = keys(edge).sort((a, b) => incident.get(b).length - incident.get(a).length);
    const key = incident.get(candidates[0]).length > 1 ? candidates[0] : fallback(edge);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(edge);
  }
  return groups;
}
