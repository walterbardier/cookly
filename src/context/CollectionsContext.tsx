import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";
import { useSaves } from "./SavesContext";

export type RecipeCollection = {
  id: string;
  name: string;
  emoji: string;
  recipeIds: string[];
  createdAt: string;
};

type CollectionsContextType = {
  collections: RecipeCollection[];
  loading: boolean;
  createCollection: (name: string, emoji?: string) => Promise<RecipeCollection | null>;
  renameCollection: (collectionId: string, name: string, emoji?: string) => Promise<void>;
  deleteCollection: (collectionId: string) => Promise<void>;
  toggleRecipeInCollection: (collectionId: string, recipeId: string) => Promise<void>;
  setRecipeCollections: (recipeId: string, collectionIds: string[]) => Promise<void>;
  getCollectionsForRecipe: (recipeId: string) => RecipeCollection[];
};

const CollectionsContext = createContext<CollectionsContextType | undefined>(
  undefined
);

const DEFAULT_EMOJIS = ["📌", "🍰", "🥗", "🍝", "🔥", "🥑", "☕️", "🍋"];

function pickDefaultEmoji(index: number) {
  return DEFAULT_EMOJIS[index % DEFAULT_EMOJIS.length];
}

export function CollectionsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isSaved, toggleSaved } = useSaves();

  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [loading, setLoading] = useState(false);

  const storageKey = useMemo(
    () => `cookly_collections_${user?.id || "guest"}`,
    [user?.id]
  );

  const persistLocal = useCallback(
    (next: RecipeCollection[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
    },
    [storageKey]
  );

  const loadCollections = useCallback(async () => {
    setLoading(true);
    let localItems: RecipeCollection[] = [];
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(raw)) {
        localItems = raw.map((c: any) => ({
          id: String(c.id),
          name: String(c.name || ""),
          emoji: String(c.emoji || "📌"),
          recipeIds: Array.isArray(c.recipeIds)
            ? Array.from(new Set(c.recipeIds.map(String)))
            : [],
          createdAt: c.createdAt || new Date().toISOString(),
        }));
      }
    } catch {}

    setCollections(localItems);

    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      const { data: colsData, error: colsError } = await supabase
        .from("collections")
        .select("id, name, emoji, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (colsError || !Array.isArray(colsData)) {
        setLoading(false);
        return;
      }

      const colIds = colsData.map((c: any) => c.id);
      let linksByCol = new Map<string, string[]>();

      if (colIds.length > 0) {
        const { data: linksData, error: linksError } = await supabase
          .from("collection_recipes")
          .select("collection_id, recipe_id")
          .in("collection_id", colIds);

        if (!linksError && Array.isArray(linksData)) {
          linksData.forEach((row: any) => {
            const key = String(row.collection_id);
            const list = linksByCol.get(key) || [];
            list.push(String(row.recipe_id));
            linksByCol.set(key, list);
          });
        }
      }

      const merged: RecipeCollection[] = colsData.map((c: any) => {
        const cid = String(c.id);
        const dbRecipes = linksByCol.get(cid) || [];
        const fallbackLocal =
          localItems.find((item) => item.id === cid)?.recipeIds || [];

        return {
          id: cid,
          name: String(c.name || ""),
          emoji: String(c.emoji || "📌"),
          recipeIds: Array.from(
            new Set(dbRecipes.length > 0 ? dbRecipes : fallbackLocal)
          ),
          createdAt: c.created_at || new Date().toISOString(),
        };
      });

      setCollections(merged);
      persistLocal(merged);
    } catch {
      // Mantenemos datos locales si las tablas aún no están creadas en Supabase
    } finally {
      setLoading(false);
    }
  }, [persistLocal, storageKey, user?.id]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const createCollection = useCallback(
    async (rawName: string, emoji?: string): Promise<RecipeCollection | null> => {
      const trimmed = rawName.trim();
      if (!trimmed) return null;

      const chosenEmoji = emoji?.trim() || pickDefaultEmoji(collections.length);
      const tempId = `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      let newCol: RecipeCollection = {
        id: tempId,
        name: trimmed,
        emoji: chosenEmoji,
        recipeIds: [],
        createdAt: new Date().toISOString(),
      };

      if (user?.id) {
        try {
          const { data, error } = await supabase
            .from("collections")
            .insert({
              user_id: user.id,
              name: trimmed,
              emoji: chosenEmoji,
            })
            .select("id, name, emoji, created_at")
            .single();

          if (!error && data) {
            newCol = {
              id: String(data.id),
              name: String(data.name || trimmed),
              emoji: String(data.emoji || chosenEmoji),
              recipeIds: [],
              createdAt: data.created_at || newCol.createdAt,
            };
          }
        } catch {}
      }

      setCollections((prev) => {
        const next = [newCol, ...prev];
        persistLocal(next);
        return next;
      });

      return newCol;
    },
    [collections.length, persistLocal, user?.id]
  );

  const renameCollection = useCallback(
    async (collectionId: string, rawName: string, emoji?: string) => {
      const trimmed = rawName.trim();
      if (!trimmed) return;

      setCollections((prev) => {
        const next = prev.map((c) =>
          c.id === collectionId
            ? {
                ...c,
                name: trimmed,
                emoji: emoji?.trim() || c.emoji,
              }
            : c
        );
        persistLocal(next);
        return next;
      });

      if (user?.id && !collectionId.startsWith("col-")) {
        try {
          const payload: Record<string, string> = { name: trimmed };
          if (emoji?.trim()) payload.emoji = emoji.trim();
          await supabase
            .from("collections")
            .update(payload)
            .eq("id", collectionId)
            .eq("user_id", user.id);
        } catch {}
      }
    },
    [persistLocal, user?.id]
  );

  const deleteCollection = useCallback(
    async (collectionId: string) => {
      setCollections((prev) => {
        const next = prev.filter((c) => c.id !== collectionId);
        persistLocal(next);
        return next;
      });

      if (user?.id && !collectionId.startsWith("col-")) {
        try {
          await supabase
            .from("collection_recipes")
            .delete()
            .eq("collection_id", collectionId);
          await supabase
            .from("collections")
            .delete()
            .eq("id", collectionId)
            .eq("user_id", user.id);
        } catch {}
      }
    },
    [persistLocal, user?.id]
  );

  const ensureRecipeIsSaved = useCallback(
    async (recipeId: string) => {
      if (!isSaved(recipeId)) {
        await toggleSaved(recipeId);
      }
    },
    [isSaved, toggleSaved]
  );

  const toggleRecipeInCollection = useCallback(
    async (collectionId: string, recipeId: string) => {
      const targetId = String(recipeId);
      const currentCol = collections.find((c) => c.id === collectionId);
      if (!currentCol) return;

      const exists = currentCol.recipeIds.includes(targetId);

      setCollections((prev) => {
        const next = prev.map((c) => {
          if (c.id !== collectionId) return c;
          return {
            ...c,
            recipeIds: exists
              ? c.recipeIds.filter((id) => id !== targetId)
              : Array.from(new Set([...c.recipeIds, targetId])),
          };
        });
        persistLocal(next);
        return next;
      });

      if (!exists) {
        await ensureRecipeIsSaved(targetId);
      }

      if (user?.id && !collectionId.startsWith("col-")) {
        try {
          if (exists) {
            await supabase
              .from("collection_recipes")
              .delete()
              .eq("collection_id", collectionId)
              .eq("recipe_id", targetId);
          } else {
            await supabase.from("collection_recipes").insert({
              collection_id: collectionId,
              recipe_id: targetId,
            });
          }
        } catch {}
      }
    },
    [collections, ensureRecipeIsSaved, persistLocal, user?.id]
  );

  const setRecipeCollections = useCallback(
    async (recipeId: string, selectedIds: string[]) => {
      const targetId = String(recipeId);
      const selectedSet = new Set(selectedIds.map(String));

      setCollections((prev) => {
        const next = prev.map((c) => {
          const shouldHave = selectedSet.has(c.id);
          const hasNow = c.recipeIds.includes(targetId);
          if (shouldHave && !hasNow) {
            return { ...c, recipeIds: [...c.recipeIds, targetId] };
          }
          if (!shouldHave && hasNow) {
            return {
              ...c,
              recipeIds: c.recipeIds.filter((id) => id !== targetId),
            };
          }
          return c;
        });
        persistLocal(next);
        return next;
      });

      if (selectedSet.size > 0) {
        await ensureRecipeIsSaved(targetId);
      }

      if (user?.id) {
        for (const col of collections) {
          if (col.id.startsWith("col-")) continue;
          const hadBefore = col.recipeIds.includes(targetId);
          const wantsAfter = selectedSet.has(col.id);
          if (hadBefore === wantsAfter) continue;

          try {
            if (wantsAfter) {
              await supabase.from("collection_recipes").insert({
                collection_id: col.id,
                recipe_id: targetId,
              });
            } else {
              await supabase
                .from("collection_recipes")
                .delete()
                .eq("collection_id", col.id)
                .eq("recipe_id", targetId);
            }
          } catch {}
        }
      }
    },
    [collections, ensureRecipeIsSaved, persistLocal, user?.id]
  );

  const getCollectionsForRecipe = useCallback(
    (recipeId: string) => {
      const targetId = String(recipeId);
      return collections.filter((c) => c.recipeIds.includes(targetId));
    },
    [collections]
  );

  return (
    <CollectionsContext.Provider
      value={{
        collections,
        loading,
        createCollection,
        renameCollection,
        deleteCollection,
        toggleRecipeInCollection,
        setRecipeCollections,
        getCollectionsForRecipe,
      }}
    >
      {children}
    </CollectionsContext.Provider>
  );
}

export function useCollections() {
  const ctx = useContext(CollectionsContext);
  if (!ctx) {
    throw new Error("useCollections must be used within a CollectionsProvider");
  }
  return ctx;
}