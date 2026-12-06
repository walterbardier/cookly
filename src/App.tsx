import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion";

import { LanguageProvider } from "./context/LanguageContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LikesProvider } from "./context/LikesContext";
import { SavesProvider } from "./context/SavesContext";
import { CollectionsProvider } from "./context/CollectionsContext";
import { RecipesProvider, useRecipes } from "./context/RecipesContext";
import { ShoppingListProvider } from "./context/ShoppingListContext";

import Navbar from "./components/Navbar";
import HomeTab from "./components/HomeTab";
import DiscoverTab from "./components/DiscoverTab";
import AddRecipeTab from "./components/AddRecipeTab";
import FriendsTab from "./components/FriendsTab";
import ProfileTab from "./components/ProfileTab";
import LoginPage from "./components/LoginPage";
import FloatingShoppingBasket from "./components/FloatingShoppingBasket";
import RecipeModal from "./components/RecipeModal";
import UserProfile from "./components/UserProfile";
import type { Recipe } from "./data/mockData";
import {
  parseDeepLink,
  clearDeepLinkFromUrl,
  setTabUrl,
  replaceTabUrl,
  normalizeUsername,
} from "./utils/shareLinks";
import { supabase } from "./lib/supabase";

type Tab = "home" | "discover" | "add" | "friends" | "profile";

const VALID_TABS: Tab[] = ["home", "discover", "add", "friends", "profile"];

function AppContent() {
  const { user, loading } = useAuth();
  const { mode, accent } = useTheme();
  const { reloadRecipes } = useRecipes();

  const [myUsername, setMyUsername] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [homeRefreshKey, setHomeRefreshKey] = useState(0);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);
  const [deepLinkedRecipe, setDeepLinkedRecipe] = useState<Recipe | null>(null);
  const [deepLinkedUserId, setDeepLinkedUserId] = useState<string | null>(null);

  const activeTabRef = useRef<Tab>(activeTab);
  activeTabRef.current = activeTab;

  const myUsernameRef = useRef<string | null>(myUsername);
  myUsernameRef.current = myUsername;

  const scrollPositions = useRef<Record<Tab, number>>({
    home: 0,
    discover: 0,
    add: 0,
    friends: 0,
    profile: 0,
  });

  // 1. Detectar si la URL actual contiene el parámetro de recuperación de Supabase
  const [isRecovery, setIsRecovery] = useState(
    window.location.hash.includes("type=recovery") ||
      window.location.search.includes("type=recovery")
  );

  const [newPassword, setNewPassword] = useState("");
  const [updating, setUpdating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Obtener username del usuario logueado para construir /<username>
  useEffect(() => {
    if (!user?.id) {
      setMyUsername(null);
      return;
    }

    let cancelled = false;
    supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && data?.username) {
          const clean = normalizeUsername(data.username);
          setMyUsername(clean);
          if (activeTabRef.current === "profile") {
            replaceTabUrl("profile", clean);
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Escuchar cambios de username desde ProfileTab
  useEffect(() => {
    const handleUsernameUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ username?: string }>;
      const nextUsername = customEvent.detail?.username
        ? normalizeUsername(customEvent.detail.username)
        : null;
      setMyUsername(nextUsername);
      if (activeTabRef.current === "profile" && nextUsername) {
        replaceTabUrl("profile", nextUsername);
      }
    };

    window.addEventListener("cookly:username-updated", handleUsernameUpdated);
    return () => {
      window.removeEventListener("cookly:username-updated", handleUsernameUpdated);
    };
  }, []);

  const restoreScrollForTab = (tab: Tab) => {
    requestAnimationFrame(() => {
      window.scrollTo({
        top: scrollPositions.current[tab] || 0,
        behavior: "instant" as ScrollBehavior,
      });
    });
  };

  const handleTabChange = useCallback(
    (nextTab: Tab) => {
      if (nextTab === activeTab) {
        setTabUrl(nextTab, myUsernameRef.current);

        if (nextTab === "home") {
          reloadRecipes();
          setHomeRefreshKey((prev) => prev + 1);
          window.dispatchEvent(new CustomEvent("cookly:refresh-home"));
          scrollPositions.current.home = 0;
          window.scrollTo({ top: 0, behavior: "smooth" });
        }

        if (nextTab === "profile") {
          reloadRecipes();
          window.dispatchEvent(new CustomEvent("refresh-profile-tab"));
        }
        return;
      }

      scrollPositions.current[activeTab] = window.scrollY;
      setActiveTab(nextTab);
      setTabUrl(nextTab, myUsernameRef.current);
      restoreScrollForTab(nextTab);
    },
    [activeTab, reloadRecipes]
  );

  const resolvePathnameDeepLink = useCallback(
    (pathname: string, isCancelled?: () => boolean) => {
      const parsed = parseDeepLink(pathname);
      if (!parsed) {
        setDeepLinkedRecipe(null);
        setDeepLinkedUserId(null);
        return;
      }

      if (parsed.type === "tab") {
        setDeepLinkedRecipe(null);
        setDeepLinkedUserId(null);
        setActiveTab(parsed.tab);
        return;
      }

      if (parsed.type === "recipe") {
        supabase
          .from("recipes")
          .select(`
            *,
            author:profiles!recipes_author_id_fkey(id, username, name, avatar)
          `)
          .eq("id", parsed.recipeId)
          .neq("is_public", false)
          .maybeSingle()
          .then(({ data, error }) => {
            if (isCancelled?.()) return;
            if (!error && data) {
              setDeepLinkedUserId(null);
              setDeepLinkedRecipe(data as Recipe);
            } else {
              clearDeepLinkFromUrl(activeTabRef.current, myUsernameRef.current);
              setDeepLinkedRecipe(null);
            }
          });
      }

      if (parsed.type === "profile") {
        // Si la URL es /<username> y coincide con el usuario logueado, abrir pestaña Profile
        if (
          myUsernameRef.current &&
          parsed.username === myUsernameRef.current &&
          !pathname.toLowerCase().startsWith("/profile/")
        ) {
          setDeepLinkedRecipe(null);
          setDeepLinkedUserId(null);
          setActiveTab("profile");
          return;
        }

        supabase
          .from("profiles")
          .select("id")
          .ilike("username", parsed.username)
          .maybeSingle()
          .then(({ data, error }) => {
            if (isCancelled?.()) return;
            if (!error && data?.id) {
              if (user?.id && data.id === user.id) {
                setDeepLinkedRecipe(null);
                setDeepLinkedUserId(null);
                setActiveTab("profile");
                replaceTabUrl("profile", parsed.username);
              } else {
                setDeepLinkedRecipe(null);
                setDeepLinkedUserId(data.id);
              }
            } else {
              clearDeepLinkFromUrl(activeTabRef.current, myUsernameRef.current);
              setDeepLinkedUserId(null);
            }
          });
      }
    },
    [user?.id]
  );

  // Resolver rutas (/discover, /community, /<username>, /recipes/<id>, /profile/<username>)
  useEffect(() => {
    let cancelled = false;
    resolvePathnameDeepLink(window.location.pathname, () => cancelled);

    const handlePopState = () => {
      if (cancelled) return;
      resolvePathnameDeepLink(window.location.pathname, () => cancelled);
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      cancelled = true;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [resolvePathnameDeepLink]);

  // Escuchar si el evento de recuperación ocurre mientras la app está abierta
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecovery(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Escuchar eventos personalizados para cambiar de pestaña
  useEffect(() => {
    const handleNavigateProfile = () => {
      handleTabChange("profile");
    };

    const handleNavigateTab = (event: Event) => {
      const customEvent = event as CustomEvent<{ tab?: string }>;
      const targetTab = customEvent.detail?.tab as Tab | undefined;
      if (targetTab && VALID_TABS.includes(targetTab)) {
        handleTabChange(targetTab);
      }
    };

    window.addEventListener("navigate-to-profile", handleNavigateProfile);
    window.addEventListener("cookly:navigate-tab", handleNavigateTab);

    return () => {
      window.removeEventListener("navigate-to-profile", handleNavigateProfile);
      window.removeEventListener("cookly:navigate-tab", handleNavigateTab);
    };
  }, [handleTabChange]);

  const handleNavigateTabProp = (tab: string) => {
    if (VALID_TABS.includes(tab as Tab)) {
      handleTabChange(tab as Tab);
    }
  };

  const handleAddSuccess = () => {
    reloadRecipes();
    setHomeRefreshKey((prev) => prev + 1);
    setProfileRefreshKey((prev) => prev + 1);
    scrollPositions.current.profile = 0;
    setActiveTab("profile");
    setTabUrl("profile", myUsernameRef.current);
    restoreScrollForTab("profile");
  };

  // Función para guardar la nueva contraseña en Supabase
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      setToastMessage("Por favor ingresa tu nueva contraseña");
      return;
    }

    setUpdating(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      alert("¡Contraseña actualizada con éxito! Ya puedes iniciar sesión.");
      setIsRecovery(false);
      window.location.hash = "";
      window.location.href = window.location.origin;
    } catch (err: any) {
      setToastMessage(err.message || "Ocurrió un error al actualizar");
    } finally {
      setUpdating(false);
    }
  };

  const renderDeepLinkModals = () => (
    <>
      <AnimatePresence>
        {deepLinkedRecipe && (
          <RecipeModal
            recipe={deepLinkedRecipe}
            onClose={() => {
              clearDeepLinkFromUrl(activeTabRef.current, myUsernameRef.current);
              setDeepLinkedRecipe(null);
            }}
            onNavigateToProfile={() => handleTabChange("profile")}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deepLinkedUserId && (
          <UserProfile
            userId={deepLinkedUserId}
            onClose={() => {
              clearDeepLinkFromUrl(activeTabRef.current, myUsernameRef.current);
              setDeepLinkedUserId(null);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );

  if (loading) {
    return (
      <div
        style={{
          backgroundColor: "var(--bg-app)",
          color: "var(--text-muted)",
        }}
        className="flex h-screen select-none items-center justify-center text-sm font-semibold"
      >
        Loading...
      </div>
    );
  }

  // 2. SI ESTÁ EN MODO RECUPERACIÓN: Muestra obligatoriamente esta pantalla de nueva contraseña
  if (isRecovery) {
    return (
      <div
        style={{ backgroundColor: "var(--bg-app)" }}
        className="flex min-h-screen select-none items-center justify-center p-6"
      >
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
          }}
          className="w-full max-w-[380px] rounded-[24px] p-[30px] shadow-[0_10px_40px_rgba(0,0,0,0.08)]"
        >
          <h1 className="mb-2.5 text-[28px] font-extrabold">
            Nueva contraseña 🔑
          </h1>
          <p
            style={{ color: "var(--text-secondary)" }}
            className="mb-6 text-sm"
          >
            Ingresa tu nueva contraseña para actualizar tu cuenta.
          </p>

          {toastMessage && (
            <div className="mb-4 rounded-lg bg-[#ffe5e5] p-2.5 text-[13px] font-medium text-[#d9534f]">
              {toastMessage}
            </div>
          )}

          <form onSubmit={handleUpdatePassword}>
            <input
              type="password"
              placeholder="Nueva contraseña"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mb-5 w-full rounded-[14px] border border-[#ddd] p-3.5 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
              required
            />
            <button
              type="submit"
              disabled={updating}
              style={{
                background: "var(--accent-gradient)",
                color: "var(--accent-on-primary)",
              }}
              className="w-full cursor-pointer rounded-[14px] border-none p-4 font-bold transition-opacity disabled:cursor-not-allowed disabled:bg-[#ccc]"
            >
              {updating ? "Guardando..." : "Guardar contraseña"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage />
        {renderDeepLinkModals()}
      </>
    );
  }

  return (
    <div
      data-theme={mode}
      data-accent={accent}
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
      className="relative min-h-screen w-full select-none transition-colors duration-300"
    >
      <div className={activeTab === "home" ? "block" : "hidden"}>
        <HomeTab
          key={homeRefreshKey}
          onNavigateTab={handleNavigateTabProp}
        />
      </div>

      <div className={activeTab === "discover" ? "block" : "hidden"}>
        <DiscoverTab />
      </div>

      <div className={activeTab === "add" ? "block" : "hidden"}>
        <AddRecipeTab onSuccess={handleAddSuccess} />
      </div>

      <div className={activeTab === "friends" ? "block" : "hidden"}>
        <FriendsTab />
      </div>

      <div className={activeTab === "profile" ? "block" : "hidden"}>
        <ProfileTab key={profileRefreshKey} />
      </div>

      <FloatingShoppingBasket />
      <Navbar activeTab={activeTab} onTabChange={handleTabChange} />
      {renderDeepLinkModals()}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <RecipesProvider>
            <LikesProvider>
              <SavesProvider>
                <CollectionsProvider>
                  <ShoppingListProvider>
                    <AppContent />
                  </ShoppingListProvider>
                </CollectionsProvider>
              </SavesProvider>
            </LikesProvider>
          </RecipesProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}