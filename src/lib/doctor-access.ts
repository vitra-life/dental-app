export type PermissionScopes = Record<string, string[] | null>;

export function allowsDoctor(scopes: PermissionScopes, code: string, doctor?: string | null) {
  const scope = scopes[code];
  return scope === null || (!!doctor && !!scope?.includes(doctor));
}

/** All listed permissions must apply to the same associated doctor. */
export function sharesDoctor(scopes: PermissionScopes, codes: string[], doctors: readonly string[]) {
  return (
    codes.every((code) => scopes[code] === null) ||
    doctors.some((id) => codes.every((code) => allowsDoctor(scopes, code, id)))
  );
}
