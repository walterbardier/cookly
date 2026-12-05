const PRODUCTION_ORIGIN = "https://cookly-wb.vercel.app";

export type AppTabRoute = "home" | "discover" | "add" | "friends" | "profile";

export type ParsedDeepLink =
  | { type: "recipe"; recipeId: string }
  | { type: "profile"; username: string }
  | {
      type: "tab";
      tab: Exclude<AppTabRoute, "profile">;
      pathname: "/" | "/discover" | "/community";
    };

const RESERVED_SINGLE_SEGMENTS = new Set([
  "",
  "discover",
  "community",
  "friends",
  "recipes",
  "profile",
  "add",
  "login",
  "register",
  "settings",
]);

export function getAppOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return PRODUCTION_ORIGIN;
}

export function normalizeUsername(username: string): string {
  return username.replace(/^@+/, "").trim().toLowerCase();
}

export function isValidIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return /^[a-zA-Z0-9._-]+$/.test(trimmed);
}

export function getTabPath(
  tab: AppTabRoute,
  currentUsername?: string | null
): string {
  if (tab === "discover") return "/discover";
  if (tab === "friends") return "/community";
  if (tab === "profile") {
    const clean = currentUsername ? normalizeUsername(currentUsername) : "";
    return clean && isValidIdentifier(clean)
      ? `/${encodeURIComponent(clean)}`
      : "/";
  }
  return "/";
}

export function setTabUrl(
  tab: AppTabRoute,
  currentUsername?: string | null
): void {
  if (typeof window === "undefined") return;
  const targetPath = getTabPath(tab, currentUsername);
  if (window.location.pathname !== targetPath) {
    window.history.pushState({ type: "tab", tab }, "", targetPath);
  }
}

export function replaceTabUrl(
  tab: AppTabRoute,
  currentUsername?: string | null
): void {
  if (typeof window === "undefined") return;
  const targetPath = getTabPath(tab, currentUsername);
  if (window.location.pathname !== targetPath) {
    window.history.replaceState({ type: "tab", tab }, "", targetPath);
  }
}

export function getRecipeShareUrl(recipe: { id: string | number }): string {
  const safeId = encodeURIComponent(String(recipe.id).trim());
  return `${getAppOrigin()}/recipes/${safeId}`;
}

export function getProfileShareUrl(username: string): string {
  const cleanUsername = normalizeUsername(username);
  return `${getAppOrigin()}/profile/${encodeURIComponent(cleanUsername)}`;
}

export function setRecipeUrl(recipeId: string | number): void {
  if (typeof window === "undefined") return;
  const safeId = encodeURIComponent(String(recipeId).trim());
  if (!isValidIdentifier(String(recipeId).trim())) return;
  const targetPath = `/recipes/${safeId}`;
  if (window.location.pathname !== targetPath) {
    window.history.pushState(
      { type: "recipe", recipeId: String(recipeId) },
      "",
      targetPath
    );
  }
}

export function setProfileUrl(username: string): void {
  if (typeof window === "undefined") return;
  const cleanUsername = normalizeUsername(username);
  if (!isValidIdentifier(cleanUsername)) return;
  const targetPath = `/profile/${encodeURIComponent(cleanUsername)}`;
  if (window.location.pathname !== targetPath) {
    window.history.pushState(
      { type: "profile", username: cleanUsername },
      "",
      targetPath
    );
  }
}

export function parseDeepLink(pathname: string): ParsedDeepLink | null {
  if (!pathname) return null;

  const cleanPath = pathname.replace(/\/+$/, "") || "/";

  if (cleanPath === "/") {
    return { type: "tab", tab: "home", pathname: "/" };
  }

  if (cleanPath.toLowerCase() === "/discover") {
    return { type: "tab", tab: "discover", pathname: "/discover" };
  }

  if (cleanPath.toLowerCase() === "/community") {
    return { type: "tab", tab: "friends", pathname: "/community" };
  }

  const recipeMatch = cleanPath.match(/^\/recipes\/([^/]+)$/i);
  if (recipeMatch) {
    try {
      const recipeId = decodeURIComponent(recipeMatch[1]).trim();
      if (isValidIdentifier(recipeId)) {
        return { type: "recipe", recipeId };
      }
    } catch {
      return null;
    }
  }

  const profileMatch = cleanPath.match(/^\/profile\/@?([^/]+)$/i);
  if (profileMatch) {
    try {
      const username = normalizeUsername(decodeURIComponent(profileMatch[1]));
      if (isValidIdentifier(username)) {
        return { type: "profile", username };
      }
    } catch {
      return null;
    }
  }

  const directUserMatch = cleanPath.match(/^\/@?([^/]+)$/);
  if (directUserMatch) {
    try {
      const candidate = normalizeUsername(
        decodeURIComponent(directUserMatch[1])
      );
      if (
        isValidIdentifier(candidate) &&
        !RESERVED_SINGLE_SEGMENTS.has(candidate)
      ) {
        return { type: "profile", username: candidate };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function clearDeepLinkFromUrl(
  fallbackTab: AppTabRoute = "home",
  currentUsername?: string | null
): void {
  if (typeof window === "undefined") return;
  const targetPath = getTabPath(fallbackTab, currentUsername);
  if (window.location.pathname !== targetPath) {
    window.history.replaceState({ type: "tab", tab: fallbackTab }, "", targetPath);
  }
}