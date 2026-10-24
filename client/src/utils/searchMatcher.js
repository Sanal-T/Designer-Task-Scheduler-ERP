/**
 * Smart flexible search matcher for employee and workstation accounts.
 * Provides:
 * - Substring matching (case-insensitive)
 * - Whitespace & punctuation agnostic matching (e.g. "ms" matching "M S Arjun", "rks" matching "Rebeesh K S")
 * - Acronym & initials matching (e.g. "MSA", "MS", "RKS", "GT")
 * - Multi-token word-order independent matching (e.g. "arjun ms", "ms arjun", "arjun dev")
 * - Relevance scoring to prioritize exact matches and name prefixes at the top
 */

export function cleanAlphaNum(str) {
  return (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function getInitials(name) {
  if (!name) return '';
  return name
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map(w => w[0].toLowerCase())
    .join('');
}

export function matchAccount(acc, query) {
  if (!query || !query.trim()) return true;
  if (!acc) return false;

  const rawQuery = query.trim().toLowerCase();
  const cleanQuery = cleanAlphaNum(rawQuery);

  const name = (acc.name || '').toLowerCase();
  const role = (acc.role || '').toLowerCase();
  const spec = (acc.specialization || '').toLowerCase();
  const dept = (acc.department || '').toLowerCase();
  const email = (acc.email || '').toLowerCase();

  // 1. Direct substring match on original text
  if (
    name.includes(rawQuery) ||
    role.includes(rawQuery) ||
    spec.includes(rawQuery) ||
    dept.includes(rawQuery) ||
    email.includes(rawQuery)
  ) {
    return true;
  }

  // 2. Whitespace & punctuation stripped match (e.g. "ms" in "m s arjun" -> "msarjun")
  const cleanName = cleanAlphaNum(name);
  const cleanRole = cleanAlphaNum(role);
  const cleanSpec = cleanAlphaNum(spec);
  const cleanDept = cleanAlphaNum(dept);

  if (cleanQuery) {
    if (
      cleanName.includes(cleanQuery) ||
      cleanRole.includes(cleanQuery) ||
      cleanSpec.includes(cleanQuery) ||
      cleanDept.includes(cleanQuery)
    ) {
      return true;
    }
  }

  // 3. Initials match (e.g. "ms" or "msa" -> "M S Arjun", "rks" -> "Rebeesh K S")
  const initials = getInitials(acc.name);
  if (cleanQuery && initials.includes(cleanQuery)) {
    return true;
  }

  // 4. Multi-token order-independent match (e.g. "arjun ms" or "arjun developer")
  const tokens = rawQuery.split(/[\s,.-]+/).filter(Boolean);
  if (tokens.length > 1) {
    const allTokensMatch = tokens.every(token => {
      const cleanToken = cleanAlphaNum(token);
      return (
        name.includes(token) ||
        role.includes(token) ||
        spec.includes(token) ||
        dept.includes(token) ||
        email.includes(token) ||
        (cleanToken && cleanName.includes(cleanToken)) ||
        (cleanToken && cleanRole.includes(cleanToken)) ||
        (cleanToken && cleanSpec.includes(cleanToken)) ||
        (cleanToken && cleanDept.includes(cleanToken)) ||
        (cleanToken && initials.includes(cleanToken))
      );
    });
    if (allTokensMatch) return true;
  }

  return false;
}

export function scoreAccountMatch(acc, query) {
  if (!query || !query.trim() || !acc) return 0;

  const rawQuery = query.trim().toLowerCase();
  const cleanQuery = cleanAlphaNum(rawQuery);

  const name = (acc.name || '').toLowerCase();
  const cleanName = cleanAlphaNum(name);
  const initials = getInitials(acc.name);

  let score = 0;

  // Exact full name match
  if (name === rawQuery || (cleanName && cleanName === cleanQuery)) {
    return 1000;
  }

  // Clean name starts with query (e.g. "ms" at the start of "msarjun")
  if (cleanName.startsWith(cleanQuery)) {
    score += 500;
  } else if (name.startsWith(rawQuery)) {
    score += 450;
  } else if (cleanName.includes(cleanQuery)) {
    score += 300;
  }

  // Initials match (e.g. "msa", "ms" matching M S Arjun)
  if (initials === cleanQuery) {
    score += 400;
  } else if (initials.startsWith(cleanQuery)) {
    score += 350;
  } else if (initials.includes(cleanQuery)) {
    score += 200;
  }

  // Word prefix match inside name (e.g. "arjun" in "M S Arjun")
  const nameWords = name.split(/[\s,.-]+/).filter(Boolean);
  if (nameWords.some(w => w.startsWith(rawQuery) || (cleanQuery && cleanAlphaNum(w).startsWith(cleanQuery)))) {
    score += 250;
  }

  // Specialization or role matches
  const spec = (acc.specialization || '').toLowerCase();
  const role = (acc.role || '').toLowerCase();
  const cleanSpec = cleanAlphaNum(spec);
  const cleanRole = cleanAlphaNum(role);

  if (spec.startsWith(rawQuery) || role.startsWith(rawQuery) || cleanSpec.startsWith(cleanQuery) || cleanRole.startsWith(cleanQuery)) {
    score += 150;
  } else if (spec.includes(rawQuery) || role.includes(rawQuery) || cleanSpec.includes(cleanQuery) || cleanRole.includes(cleanQuery)) {
    score += 100;
  }

  // Department matches
  const dept = (acc.department || '').toLowerCase();
  const cleanDept = cleanAlphaNum(dept);
  if (dept.startsWith(rawQuery) || cleanDept.startsWith(cleanQuery)) {
    score += 80;
  } else if (dept.includes(rawQuery) || cleanDept.includes(cleanQuery)) {
    score += 40;
  }

  return score;
}
