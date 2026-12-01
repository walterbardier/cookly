import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { Recipe } from "../data/mockData";
import { useAuth } from "./AuthContext";

export type ShoppingItem = {
  id: string;
  name: string;
  amount?: string;
  unit?: string;
  checked: boolean;
  recipeId: string;
  recipeTitle: string;
  recipeImage?: string;
  addedAt: number;
};

type ShoppingListContextType = {
  items: ShoppingItem[];
  uncheckedCount: number;
  isBasketHidden: boolean;
  setIsBasketHidden: (hidden: boolean) => void;
  isShoppingOpen: boolean;
  setIsShoppingOpen: (open: boolean) => void;
  basketBounceKey: number;
  lastAddedRecipeTitle: string | null;
  addRecipeToShoppingList: (recipe: Recipe) => void;
  toggleItem: (id: string) => void;
  removeItem: (id: string) => void;
  clearCheckedItems: () => void;
  clearAllItems: () => void;
};

const ShoppingListContext = createContext<ShoppingListContextType | null>(null);

function normalizeIngredients(recipe: Recipe): Array<{
  name: string;
  amount?: string;
  unit?: string;
}> {
  const rawIngredients = (recipe as any).ingredients;
  if (!Array.isArray(rawIngredients)) return [];

  return rawIngredients
    .map((ing: any) => {
      if (typeof ing === "string") {
        const trimmed = ing.trim();
        return trimmed ? { name: trimmed } : null;
      }
      if (ing && typeof ing === "object") {
        const name = String(ing.name || ing.ingredient || ing.title || "").trim();
        if (!name) return null;
        return {
          name,
          amount:
            ing.amount !== undefined && ing.amount !== null
              ? String(ing.amount)
              : undefined,
          unit: ing.unit ? String(ing.unit) : undefined,
        };
      }
      return null;
    })
    .filter(Boolean) as Array<{ name: string; amount?: string; unit?: string }>;
}

export function ShoppingListProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = `cookly_shopping_list_${user?.id || "guest"}`;
  const hiddenStorageKey = `cookly_basket_hidden_${user?.id || "guest"}`;

  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isBasketHidden, setIsBasketHiddenState] = useState(false);
  const [isShoppingOpen, setIsShoppingOpen] = useState(false);
  const [basketBounceKey, setBasketBounceKey] = useState(0);
  const [lastAddedRecipeTitle, setLastAddedRecipeTitle] = useState<string | null>(
    null
  );

  // Cargar lista y preferencia de visibilidad desde localStorage
  useEffect(() => {
    setHydrated(false);
    try {
      const savedItems = localStorage.getItem(storageKey);
      setItems(savedItems ? JSON.parse(savedItems) : []);
    } catch {
      setItems([]);
    }

    try {
      const savedHidden = localStorage.getItem(hiddenStorageKey);
      setIsBasketHiddenState(savedHidden === "true");
    } catch {
      setIsBasketHiddenState(false);
    }

    setHydrated(true);
  }, [storageKey, hiddenStorageKey]);

  // Guardar lista de forma persistente ante cualquier cambio
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [items, hydrated, storageKey]);

  const setIsBasketHidden = useCallback(
    (hidden: boolean) => {
      setIsBasketHiddenState(hidden);
      try {
        localStorage.setItem(hiddenStorageKey, String(hidden));
      } catch {
        // Ignorar errores de almacenamiento
      }
    },
    [hiddenStorageKey]
  );

  const addRecipeToShoppingList = useCallback(
    (recipe: Recipe) => {
      const parsed = normalizeIngredients(recipe);

      setItems((prev) => {
        const next = [...prev];
        const sourceList =
          parsed.length > 0
            ? parsed
            : [{ name: recipe.title, amount: "1", unit: "receta" }];

        for (const ing of sourceList) {
          const keyName = ing.name.toLowerCase();
          const existingIndex = next.findIndex(
            (item) =>
              item.name.toLowerCase() === keyName &&
              (item.unit || "").toLowerCase() ===
                (ing.unit || "").toLowerCase() &&
              !item.checked
          );

          if (existingIndex >= 0) {
            const existing = next[existingIndex];
            const prevNum = parseFloat(existing.amount || "");
            const addNum = parseFloat(ing.amount || "");
            if (!Number.isNaN(prevNum) && !Number.isNaN(addNum)) {
              next[existingIndex] = {
                ...existing,
                amount: String(prevNum + addNum),
              };
            }
          } else {
            next.unshift({
              id: `${recipe.id}_${keyName}_${Date.now()}_${Math.random()
                .toString(36)
                .slice(2, 6)}`,
              name: ing.name,
              amount: ing.amount,
              unit: ing.unit,
              checked: false,
              recipeId: String(recipe.id),
              recipeTitle: recipe.title,
              recipeImage: recipe.image,
              addedAt: Date.now(),
            });
          }
        }

        return next;
      });

      setIsBasketHidden(false);
      setLastAddedRecipeTitle(recipe.title);
      setBasketBounceKey((k) => k + 1);
    },
    [setIsBasketHidden]
  );

  const toggleItem = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCheckedItems = useCallback(() => {
    setItems((prev) => prev.filter((item) => !item.checked));
  }, []);

  const clearAllItems = useCallback(() => {
    setItems([]);
  }, []);

  useEffect(() => {
    const onToggleBasket = (e: Event) => {
      const detail = (e as CustomEvent<{ hidden?: boolean }>).detail;
      if (typeof detail?.hidden === "boolean") {
        setIsBasketHidden(detail.hidden);
      } else {
        setIsBasketHidden(!isBasketHidden);
      }
    };

    const onOpenList = () => setIsShoppingOpen(true);

    window.addEventListener("cookly:toggle-basket", onToggleBasket);
    window.addEventListener("cookly:open-shopping-list", onOpenList);
    return () => {
      window.removeEventListener("cookly:toggle-basket", onToggleBasket);
      window.removeEventListener("cookly:open-shopping-list", onOpenList);
    };
  }, [isBasketHidden, setIsBasketHidden]);

  const uncheckedCount = items.filter((i) => !i.checked).length;

  return (
    <ShoppingListContext.Provider
      value={{
        items,
        uncheckedCount,
        isBasketHidden,
        setIsBasketHidden,
        isShoppingOpen,
        setIsShoppingOpen,
        basketBounceKey,
        lastAddedRecipeTitle,
        addRecipeToShoppingList,
        toggleItem,
        removeItem,
        clearCheckedItems,
        clearAllItems,
      }}
    >
      {children}
    </ShoppingListContext.Provider>
  );
}

export function useShoppingList() {
  const ctx = useContext(ShoppingListContext);
  if (!ctx) {
    throw new Error(
      "useShoppingList debe usarse dentro de ShoppingListProvider"
    );
  }
  return ctx;
}