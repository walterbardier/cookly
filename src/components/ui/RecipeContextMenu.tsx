import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  HeartOff,
  ShoppingCart,
  Check,
  ChefHat,
  Repeat2,
  Bookmark,
  BookmarkOff,
  Trash2,
  X,
  ArrowUp,
} from 'lucide-react';
import type { Recipe } from '../../data/mockData';
import { CATEGORIES } from '../../data/mockData';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLikes } from '../../context/LikesContext';
import { useSaves } from '../../context/SavesContext';
import { useCollections } from '../../context/CollectionsContext';
import { useShoppingList } from '../../context/ShoppingListContext';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { getRecipeShareUrl } from '../../utils/shareLinks';
import CookingModeModal from '../CookingModeModal';
import CollectionPickerSheet from '../CollectionPickerSheet';

const iosMenuSpring = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.78,
};

const iosSpring = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 32,
  mass: 0.85,
};

const iosMenuEase = [0.22, 1, 0.36, 1] as const;

const LONG_PRESS_MS = 450;
const QUOTE_MAX_CHARS = 180;

export type RecipeContextMenuAnchor = {
  x: number;
  y: number;
  width?: number;
  height?: number;
};

export type RecipeContextMenuProps = {
  open: boolean;
  onClose: () => void;
  recipe?: Recipe | null;
  anchor?: RecipeContextMenuAnchor | null;
  isLiked?: boolean;
  isSaved?: boolean;
  isReposted?: boolean;
  isOwner?: boolean;
  onLike?: (recipe?: Recipe) => void;
  onAddToBasket?: (recipe?: Recipe) => void;
  onCook?: (recipe?: Recipe) => void;
  onShare?: (recipe?: Recipe) => void;
  onRepost?: (recipe?: Recipe) => void;
  onToggleSave?: (recipe?: Recipe) => void;
  onDelete?: (recipe?: Recipe) => void;
  labels?: {
    like?: string;
    liked?: string;
    dislike?: string;
    basket?: string;
    addedBasket?: string;
    cook?: string;
    share?: string;
    repost?: string;
    reposted?: string;
    save?: string;
    saved?: string;
    unsave?: string;
    delete?: string;
  };
  className?: string;
  enableHaptics?: boolean;
  enableSound?: boolean;
};

function triggerHapticFeedback(
  pattern: number | number[] = 12,
  style: 'LIGHT' | 'MEDIUM' = 'MEDIUM'
) {
  if (typeof window === 'undefined') return;
  try {
    const winAny = window as any;
    if (typeof winAny?.Capacitor?.Plugins?.Haptics?.impact === 'function') {
      winAny.Capacitor.Plugins.Haptics.impact({ style });
      return;
    }
    if (typeof winAny?.webkit?.messageHandlers?.haptic?.postMessage === 'function') {
      winAny.webkit.messageHandlers.haptic.postMessage(style.toLowerCase());
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignorar errores de plataforma
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

// Tap discreto tipo iOS (un poco más presente para mobile)
async function playAppleHoldTapSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1240, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.02);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.028);
  } catch {
    // ignorar si el navegador bloquea el audio
  }
}

// Sonido de transición fluido (~180 ms) estilo iOS para entrar a Cocinar
async function playIosCookingTransitionSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const now = ctx.currentTime;
    const duration = 0.18;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + duration * 0.75);
    filter.Q.setValueAtTime(1.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  } catch {
    // ignorar si el navegador bloquea el audio
  }
}

function RepostOffIcon({
  size = 17,
  strokeWidth = 2.1,
  className = '',
  style,
}: {
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={`relative inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <Repeat2 size={size} strokeWidth={strokeWidth} />
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        className="pointer-events-none absolute inset-0"
      >
        <line x1="4" y1="4" x2="20" y2="20" />
      </svg>
    </span>
  );
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function getRecipeIngredientNames(recipe?: Recipe | null): string[] {
  if (!recipe) return [];
  const raw = (recipe as any).ingredients;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((ing: any) => {
      if (typeof ing === 'string') return ing.trim().toLowerCase();
      if (ing && typeof ing === 'object') {
        return String(ing.name || ing.ingredient || ing.title || '')
          .trim()
          .toLowerCase();
      }
      return '';
    })
    .filter(Boolean);
}

export default function RecipeContextMenu({
  open,
  onClose,
  recipe,
  anchor = null,
  isLiked,
  isSaved,
  isReposted,
  isOwner,
  onLike,
  onAddToBasket,
  onCook,
  onShare,
  onRepost,
  onToggleSave,
  onDelete,
  labels,
  className = '',
  enableHaptics = true,
  enableSound = true,
}: RecipeContextMenuProps) {
  const { user } = useAuth();
  const { mode } = useTheme();
  const { language } = useLanguage();
  const { isLiked: isLikedInContext, toggleLike } = useLikes();
  const { isSaved: isSavedInContext, toggleSaved } = useSaves();
  const { getCollectionsForRecipe } = useCollections();
  const { items, addRecipeToShoppingList } = useShoppingList();
  const isDark = mode === 'dark';

  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [reposted, setReposted] = useState<boolean>(Boolean(isReposted));
  const [reposting, setReposting] = useState(false);
  const [dbUsername, setDbUsername] = useState<string | null>(null);

  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteText, setQuoteText] = useState('');

  const [showCollectionSheet, setShowCollectionSheet] = useState(false);
  const [pickerCollectionIds, setPickerCollectionIds] = useState<string[]>([]);

  const [cookingRecipe, setCookingRecipe] = useState<Recipe | null>(null);
  const [toast, setToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const repostLongPressTimerRef = useRef<number | null>(null);
  const repostLongPressTriggeredRef = useRef(false);

  const saveLongPressTimerRef = useRef<number | null>(null);
  const saveLongPressTriggeredRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setHoveredItemId(null);
      return;
    }
    if (enableHaptics) {
      triggerHapticFeedback(10, 'LIGHT');
    }
    if (enableSound) {
      void playAppleHoldTapSound();
    }
  }, [open, enableHaptics, enableSound]);

  useEffect(() => {
    let active = true;

    if (!recipe?.id) {
      setReposted(Boolean(isReposted));
      return;
    }

    setReposted(Boolean(isReposted));

    async function checkRepost() {
      const targetId = String(recipe!.id);

      if (!user?.id) {
        try {
          const cached = JSON.parse(
            localStorage.getItem('cookly_reposts_guest') || '[]'
          );
          if (active && Array.isArray(cached)) {
            setReposted(
              cached.some((item: any) => String(item.recipe_id) === targetId)
            );
          }
        } catch {}
        return;
      }

      try {
        const { data } = await supabase
          .from('recipe_reposts')
          .select('id')
          .eq('user_id', user.id)
          .eq('recipe_id', recipe!.id)
          .limit(1);

        if (active) {
          setReposted(Boolean(data && data.length > 0));
        }
      } catch {
        try {
          const cached = JSON.parse(
            localStorage.getItem(`cookly_reposts_${user.id}`) || '[]'
          );
          if (active && Array.isArray(cached)) {
            setReposted(
              cached.some((item: any) => String(item.recipe_id) === targetId)
            );
          }
        } catch {}
      }
    }

    void checkRepost();
    return () => {
      active = false;
    };
  }, [user?.id, recipe?.id, open, isReposted]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    supabase
      .from('profiles')
      .select('username')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (active && !error && data?.username) {
          setDbUsername(`@${String(data.username).replace(/^@/, '')}`);
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    return () => {
      if (repostLongPressTimerRef.current) {
        window.clearTimeout(repostLongPressTimerRef.current);
      }
      if (saveLongPressTimerRef.current) {
        window.clearTimeout(saveLongPressTimerRef.current);
      }
    };
  }, []);

  const showTemporaryToast = useCallback((message: string) => {
    setToastMessage(message);
    setToast(true);
    window.setTimeout(() => setToast(false), 1800);
  }, []);

  const fetchCurrentUsername = useCallback(async (): Promise<string> => {
    if (!user?.id) {
      return language === 'en' ? 'You' : 'Vos';
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .single();

      if (!error && data?.username) {
        const clean = `@${String(data.username).replace(/^@/, '')}`;
        setDbUsername(clean);
        return clean;
      }
    } catch {}

    if (dbUsername) return dbUsername;
    return (
      (user as any)?.user_metadata?.username ||
      user?.email?.split('@')[0] ||
      (language === 'en' ? 'You' : 'Vos')
    );
  }, [dbUsername, language, user]);

  const resolvedLiked = recipe?.id
    ? isLikedInContext(recipe.id)
    : Boolean(isLiked);
  const resolvedSaved = recipe?.id
    ? isSavedInContext(recipe.id)
    : Boolean(isSaved);
  const resolvedReposted = reposted;
  const resolvedIsOwner =
    typeof isOwner === 'boolean'
      ? isOwner
      : Boolean(user?.id && recipe?.author_id && user.id === recipe.author_id);

  const recipeIngredientNames = getRecipeIngredientNames(recipe);
  const recipeBasketItems = recipe?.id
    ? items.filter((item) => String(item.recipeId) === String(recipe.id))
    : [];
  const basketNamesSet = new Set(
    recipeBasketItems.map((item) => item.name.trim().toLowerCase())
  );
  const isAllIngredientsInBasket = recipe?.id
    ? recipeIngredientNames.length > 0
      ? recipeIngredientNames.every((name) => basketNamesSet.has(name))
      : recipeBasketItems.length > 0
    : false;

  const text = {
    like: labels?.like ?? 'Like',
    dislike: labels?.dislike ?? labels?.liked ?? 'Dislike',
    basket:
      labels?.basket ?? (language === 'en' ? 'Basket' : 'Canasto'),
    addedBasket:
      labels?.addedBasket ?? (language === 'en' ? 'Added' : 'Agregado'),
    cook:
      labels?.cook ?? (language === 'en' ? 'Cook' : 'Cocinar'),
    share:
      labels?.share ?? (language === 'en' ? 'Share' : 'Compartir'),
    repost:
      labels?.repost ?? (language === 'en' ? 'Repost' : 'Repostear'),
    reposted:
      labels?.reposted ??
      (language === 'en' ? 'Remove repost' : 'Quitar repost'),
    save:
      labels?.save ?? (language === 'en' ? 'Save' : 'Guardar'),
    saved:
      labels?.saved ??
      labels?.unsave ??
      (language === 'en' ? 'Remove from saved' : 'Borrar de guardados'),
    delete:
      labels?.delete ?? (language === 'en' ? 'Delete' : 'Eliminar'),
  };

  const haptic = useCallback(
    (ms = 12, style: 'LIGHT' | 'MEDIUM' = 'MEDIUM') => {
      if (enableHaptics) {
        triggerHapticFeedback(ms, style);
      }
    },
    [enableHaptics]
  );

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const closeMenuClean = useCallback(() => {
    haptic(10, 'LIGHT');
    setHoveredItemId(null);
    onClose();
  }, [haptic, onClose]);

  const handleLikeTap = async () => {
    if (!recipe) return;
    const targetRecipe = recipe;
    const nextLiked = !resolvedLiked;
    closeMenuClean();
    await toggleLike(targetRecipe.id);
    window.dispatchEvent(
      new CustomEvent('cookly:like-updated', {
        detail: { recipe_id: targetRecipe.id, liked: nextLiked },
      })
    );
    onLike?.(targetRecipe);
  };

  const handleBasketTap = () => {
    if (!recipe) return;
    const targetRecipe = recipe;
    closeMenuClean();
    addRecipeToShoppingList(targetRecipe);
    showTemporaryToast(
      language === 'en' ? 'Added to shopping list' : 'Agregado al canasto'
    );
    onAddToBasket?.(targetRecipe);
  };

  const handleCookTap = () => {
    if (!recipe) return;
    const targetRecipe = recipe;
    if (enableSound) {
      void playIosCookingTransitionSound();
    }
    closeMenuClean();
    setCookingRecipe(targetRecipe);
    window.dispatchEvent(
      new CustomEvent('cookly:open-cooking-mode', {
        detail: { recipe: targetRecipe },
      })
    );
    onCook?.(targetRecipe);
  };

  const handleShareTap = async () => {
    if (!recipe) return;
    const targetRecipe = recipe;
    closeMenuClean();
    const shareUrl = getRecipeShareUrl(targetRecipe);
    const shareText =
      targetRecipe.description ||
      (language === 'en'
        ? `Check out this recipe: ${targetRecipe.title}`
        : `Mirá esta receta: ${targetRecipe.title}`);

    try {
      if (isIosDevice() && typeof navigator.share === 'function') {
        await navigator.share({
          title: targetRecipe.title,
          text: shareText,
          url: shareUrl,
        });
        onShare?.(targetRecipe);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Link copied' : 'Enlace copiado'
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Link copied' : 'Enlace copiado'
        );
      }
    }
    onShare?.(targetRecipe);
  };

  const removeRepost = useCallback(
    async (targetRecipe: Recipe) => {
      if (reposting) return;
      setReposting(true);
      try {
        if (user?.id) {
          const { error } = await supabase
            .from('recipe_reposts')
            .delete()
            .eq('user_id', user.id)
            .eq('recipe_id', targetRecipe.id);

          if (error) throw error;
        }

        const storageKey = `cookly_reposts_${user?.id || 'guest'}`;
        try {
          const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
          if (Array.isArray(existing)) {
            const filtered = existing.filter(
              (item: any) =>
                String(item.recipe_id) !== String(targetRecipe.id)
            );
            localStorage.setItem(storageKey, JSON.stringify(filtered));
          }
        } catch {}

        setReposted(false);
        window.dispatchEvent(
          new CustomEvent('cookly:repost-removed', {
            detail: { recipe_id: targetRecipe.id, user_id: user?.id || null },
          })
        );

        showTemporaryToast(
          language === 'en' ? 'Repost removed' : 'Reposteo eliminado'
        );
      } catch (err) {
        console.error('Error al quitar reposteo:', err);
        showTemporaryToast(
          language === 'en'
            ? 'Could not remove repost'
            : 'No se pudo quitar el reposteo'
        );
      } finally {
        setReposting(false);
      }
    },
    [language, reposting, showTemporaryToast, user?.id]
  );

  const persistRepost = useCallback(
    async (targetRecipe: Recipe, quote: string | null) => {
      if (reposting) return;
      setReposting(true);
      const trimmedQuote = quote?.trim().slice(0, QUOTE_MAX_CHARS) || null;
      const actorHandle = await fetchCurrentUsername();

      const newEntry = {
        id: `repost-${Date.now()}`,
        user_id: user?.id || 'local-user',
        recipe_id: targetRecipe.id,
        quote_text: trimmedQuote,
        created_at: new Date().toISOString(),
        actor_username: actorHandle.replace(/^@/, ''),
        recipe: targetRecipe,
      };

      try {
        if (user?.id) {
          const { data, error } = await supabase
            .from('recipe_reposts')
            .insert({
              user_id: user.id,
              recipe_id: targetRecipe.id,
              quote_text: trimmedQuote,
            })
            .select()
            .single();

          if (error) throw error;
          if (data) {
            newEntry.id = data.id;
          }
        }

        const storageKey = `cookly_reposts_${user?.id || 'guest'}`;
        try {
          const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
          const nextList = [
            newEntry,
            ...(Array.isArray(existing) ? existing : []),
          ];
          localStorage.setItem(storageKey, JSON.stringify(nextList));
        } catch {}

        setReposted(true);
        window.dispatchEvent(
          new CustomEvent('cookly:repost-created', { detail: newEntry })
        );

        showTemporaryToast(
          trimmedQuote
            ? language === 'en'
              ? `${actorHandle} quoted "${targetRecipe.title}"`
              : `${actorHandle} citó "${targetRecipe.title}"`
            : language === 'en'
            ? `${actorHandle} reposted "${targetRecipe.title}"`
            : `${actorHandle} reposteó "${targetRecipe.title}"`
        );
      } catch (err) {
        console.error('Error al repostear:', err);
        showTemporaryToast(
          language === 'en' ? 'Could not repost' : 'No se pudo repostear'
        );
      } finally {
        setReposting(false);
      }
    },
    [fetchCurrentUsername, language, reposting, showTemporaryToast, user?.id]
  );

  const handleRepostPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!recipe) return;
    repostLongPressTriggeredRef.current = false;
    if (repostLongPressTimerRef.current) {
      window.clearTimeout(repostLongPressTimerRef.current);
    }
    repostLongPressTimerRef.current = window.setTimeout(() => {
      repostLongPressTriggeredRef.current = true;
      triggerHapticFeedback(22, 'MEDIUM');
      setHoveredItemId(null);
      onClose();
      setQuoteText('');
      setShowQuoteModal(true);
    }, LONG_PRESS_MS);
  };

  const handleRepostPointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (repostLongPressTimerRef.current) {
      window.clearTimeout(repostLongPressTimerRef.current);
      repostLongPressTimerRef.current = null;
    }
    if (!repostLongPressTriggeredRef.current && recipe) {
      const targetRecipe = recipe;
      const wasReposted = resolvedReposted;
      closeMenuClean();
      if (wasReposted) {
        await removeRepost(targetRecipe);
      } else {
        await persistRepost(targetRecipe, null);
      }
      onRepost?.(targetRecipe);
    }
  };

  const handleRepostPointerLeave = () => {
    if (repostLongPressTimerRef.current) {
      window.clearTimeout(repostLongPressTimerRef.current);
      repostLongPressTimerRef.current = null;
    }
  };

  const handleSubmitQuoteRepost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !quoteText.trim() || reposting) return;
    const targetRecipe = recipe;
    await persistRepost(targetRecipe, quoteText);
    setShowQuoteModal(false);
    setQuoteText('');
    onRepost?.(targetRecipe);
  };

  const openCollectionPicker = useCallback(() => {
    if (!recipe) return;
    const currentIds = getCollectionsForRecipe(recipe.id).map((c) => c.id);
    setPickerCollectionIds(currentIds);
    setShowCollectionSheet(true);
  }, [getCollectionsForRecipe, recipe]);

  const handleSavePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!recipe) return;
    saveLongPressTriggeredRef.current = false;
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
    }
    saveLongPressTimerRef.current = window.setTimeout(() => {
      saveLongPressTriggeredRef.current = true;
      triggerHapticFeedback(18, 'MEDIUM');
      setHoveredItemId(null);
      onClose();
      openCollectionPicker();
    }, LONG_PRESS_MS);
  };

  const handleSavePointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
      saveLongPressTimerRef.current = null;
    }
    if (!saveLongPressTriggeredRef.current && recipe) {
      const targetRecipe = recipe;
      const nextSaved = !resolvedSaved;
      closeMenuClean();
      await toggleSaved(targetRecipe.id);
      window.dispatchEvent(
        new CustomEvent('cookly:save-updated', {
          detail: { recipe_id: targetRecipe.id, saved: nextSaved },
        })
      );
      onToggleSave?.(targetRecipe);
    }
  };

  const handleSavePointerLeave = () => {
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
      saveLongPressTimerRef.current = null;
    }
  };

  const handleCollectionSaved = useCallback(
    (selectedIds: string[]) => {
      if (selectedIds.length > 0) {
        showTemporaryToast(
          language === 'en'
            ? `Added to ${selectedIds.length} ${
                selectedIds.length === 1 ? 'collection' : 'collections'
              }`
            : `Guardado en ${selectedIds.length} ${
                selectedIds.length === 1 ? 'carpeta' : 'carpetas'
              }`
        );
      } else {
        showTemporaryToast(
          language === 'en' ? 'Updated collections' : 'Carpetas actualizadas'
        );
      }
    },
    [language, showTemporaryToast]
  );

  const handleDeleteTap = () => {
    const targetRecipe = recipe ?? undefined;
    closeMenuClean();
    onDelete?.(targetRecipe);
  };

  const menuWidth = 268;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 390;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 844;

  const computedLeft = anchor
    ? Math.max(
        16,
        Math.min(viewportW - menuWidth - 16, anchor.x - menuWidth * 0.5)
      )
    : Math.max(16, (viewportW - menuWidth) * 0.5);

  const estimatedHeight = resolvedIsOwner ? 336 : 284;
  const computedTop = anchor
    ? Math.max(
        24,
        Math.min(viewportH - estimatedHeight - 24, anchor.y + 10)
      )
    : Math.max(24, (viewportH - estimatedHeight) * 0.45);

  const surfaceBg = isDark
    ? 'rgba(32, 32, 38, 0.78)'
    : 'rgba(255, 255, 255, 0.82)';
  const surfaceBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.72)';
  const dividerColor = isDark
    ? 'rgba(255, 255, 255, 0.09)'
    : 'rgba(15, 23, 42, 0.08)';
  const hoverHighlightBg = isDark
    ? 'rgba(255, 255, 255, 0.13)'
    : 'rgba(15, 23, 42, 0.07)';
  const deleteHoverHighlightBg = isDark
    ? 'rgba(255, 69, 58, 0.16)'
    : 'rgba(239, 68, 68, 0.09)';

  const likedActiveColor = '#FF2D55';
  const likedActiveBg = 'rgba(255, 45, 85, 0.15)';

  const isHovered = (id: string) => hoveredItemId === id;

  const currentCategory = recipe
    ? CATEGORIES.find((c) => c.id === recipe.category)
    : undefined;
  const recipeAny = recipe as any;
  const rawUsername =
    recipe?.author?.username ||
    recipeAny?.profiles?.username ||
    recipe?.author?.name ||
    recipeAny?.profiles?.name ||
    '';
  const formattedUsername = rawUsername ? `@${rawUsername.replace(/^@/, '')}` : '';
  const minutesLabel = language === 'en' ? 'min' : 'min';

  const quoteLength = quoteText.length;
  const quoteRemaining = QUOTE_MAX_CHARS - quoteLength;
  const quoteProgress = Math.min(quoteLength / QUOTE_MAX_CHARS, 1);
  const ringRadius = 9;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - quoteProgress);
  const isNearLimit = quoteRemaining <= 25 && quoteRemaining > 0;
  const isAtLimit = quoteRemaining <= 0;
  const canSendQuote = quoteText.trim().length > 0 && !isAtLimit && !reposting;

  const ringStrokeColor = isAtLimit
    ? '#FF3B30'
    : isNearLimit
    ? '#FF9500'
    : 'var(--accent-primary)';

  return (
    <>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.94, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -12, scale: 0.94, filter: 'blur(6px)' }}
            transition={{ duration: 0.24, ease: iosMenuEase }}
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="fixed left-1/2 top-12 z-[99999] -translate-x-1/2 rounded-full border px-5 py-3 text-xs font-extrabold shadow-[0_12px_30px_rgba(0,0,0,0.16)] backdrop-blur-2xl"
          >
            ✨ {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            key="recipe-context-menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: iosMenuEase }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="fixed inset-0 z-[140] select-none bg-black/25 backdrop-blur-[3px]"
          >
            <motion.div
              key="recipe-context-menu-popover"
              role="menu"
              aria-label="Opciones de receta"
              initial={{
                opacity: 0,
                scale: 0.84,
                y: -8,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                scale: 0.88,
                y: -6,
              }}
              transition={iosMenuSpring}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onPointerLeave={() => setHoveredItemId(null)}
              style={{
                left: computedLeft,
                top: computedTop,
                width: menuWidth,
                transformOrigin: 'top center',
                backgroundColor: surfaceBg,
                borderColor: surfaceBorder,
                boxShadow: isDark
                  ? '0 22px 48px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
                  : '0 22px 48px rgba(15, 23, 42, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
              }}
              className={`fixed z-[141] overflow-hidden rounded-[22px] border backdrop-blur-2xl backdrop-saturate-[180%] ${className}`}
            >
              <div
                style={{ borderBottomColor: dividerColor }}
                className="grid grid-cols-3 gap-1 border-b p-1.5"
              >
                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.94 }}
                  transition={{ duration: 0.14, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('like')}
                  onPointerLeave={() =>
                    setHoveredItemId((prev) => (prev === 'like' ? null : prev))
                  }
                  onClick={handleLikeTap}
                  style={{
                    backgroundColor: resolvedLiked
                      ? likedActiveBg
                      : isHovered('like')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: resolvedLiked
                      ? likedActiveColor
                      : 'var(--text-primary)',
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px] border-none px-2 py-2.5 text-[11px] font-bold transition-colors duration-150"
                >
                  {resolvedLiked ? (
                    <HeartOff size={20} strokeWidth={2.2} />
                  ) : (
                    <Heart size={20} strokeWidth={2.1} />
                  )}
                  <span className="leading-tight">
                    {resolvedLiked ? text.dislike : text.like}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.94 }}
                  transition={{ duration: 0.14, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('basket')}
                  onPointerLeave={() =>
                    setHoveredItemId((prev) => (prev === 'basket' ? null : prev))
                  }
                  onClick={handleBasketTap}
                  style={{
                    backgroundColor: isAllIngredientsInBasket
                      ? 'var(--accent-soft)'
                      : isHovered('basket')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: isAllIngredientsInBasket
                      ? 'var(--accent-text)'
                      : 'var(--text-primary)',
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px] border-none px-2 py-2.5 text-[11px] font-bold transition-colors duration-150"
                >
                  {isAllIngredientsInBasket ? (
                    <Check size={20} strokeWidth={2.6} />
                  ) : (
                    <ShoppingCart size={20} strokeWidth={2.1} />
                  )}
                  <span className="leading-tight">
                    {isAllIngredientsInBasket ? text.addedBasket : text.basket}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.94 }}
                  transition={{ duration: 0.14, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('cook')}
                  onPointerLeave={() =>
                    setHoveredItemId((prev) => (prev === 'cook' ? null : prev))
                  }
                  onClick={handleCookTap}
                  style={{
                    backgroundColor: isHovered('cook')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px] border-none bg-transparent px-2 py-2.5 text-[11px] font-bold transition-colors duration-150"
                >
                  <ChefHat size={20} strokeWidth={2.1} />
                  <span className="leading-tight">{text.cook}</span>
                </motion.button>
              </div>

              <div className="flex flex-col gap-0.5 p-1.5">
                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.12, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('share')}
                  onPointerLeave={() =>
                    setHoveredItemId((prev) => (prev === 'share' ? null : prev))
                  }
                  onClick={handleShareTap}
                  style={{
                    backgroundColor: isHovered('share')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[14px] border-none px-3.5 py-2.5 text-left text-[14px] font-semibold transition-colors duration-150"
                >
                  <span>{text.share}</span>
                  <svg
                    className="h-[17px] w-[17px] shrink-0"
                    style={{ color: 'var(--text-secondary)' }}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                </motion.button>

                <div
                  style={{ backgroundColor: dividerColor }}
                  className="mx-3.5 h-[1px]"
                />

                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.12, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('repost')}
                  onPointerLeave={() => {
                    setHoveredItemId((prev) => (prev === 'repost' ? null : prev));
                    handleRepostPointerLeave();
                  }}
                  onPointerDown={handleRepostPointerDown}
                  onPointerUp={handleRepostPointerUp}
                  onPointerCancel={handleRepostPointerLeave}
                  style={{
                    backgroundColor: isHovered('repost')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[14px] border-none px-3.5 py-2.5 text-left text-[14px] font-semibold transition-colors duration-150"
                >
                  <span>{resolvedReposted ? text.reposted : text.repost}</span>
                  {resolvedReposted ? (
                    <RepostOffIcon
                      size={17}
                      strokeWidth={2.1}
                      style={{ color: 'var(--text-secondary)' }}
                    />
                  ) : (
                    <Repeat2
                      size={17}
                      strokeWidth={2.1}
                      style={{ color: 'var(--text-secondary)' }}
                    />
                  )}
                </motion.button>

                <div
                  style={{ backgroundColor: dividerColor }}
                  className="mx-3.5 h-[1px]"
                />

                <motion.button
                  type="button"
                  role="menuitem"
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.12, ease: iosMenuEase }}
                  onPointerEnter={() => setHoveredItemId('save')}
                  onPointerLeave={() => {
                    setHoveredItemId((prev) => (prev === 'save' ? null : prev));
                    handleSavePointerLeave();
                  }}
                  onPointerDown={handleSavePointerDown}
                  onPointerUp={handleSavePointerUp}
                  onPointerCancel={handleSavePointerLeave}
                  style={{
                    backgroundColor: isHovered('save')
                      ? hoverHighlightBg
                      : 'transparent',
                    color: 'var(--text-primary)',
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[14px] border-none px-3.5 py-2.5 text-left text-[14px] font-semibold transition-colors duration-150"
                >
                  <span>{resolvedSaved ? text.saved : text.save}</span>
                  {resolvedSaved ? (
                    <BookmarkOff
                      size={17}
                      strokeWidth={2.1}
                      style={{ color: 'var(--text-secondary)' }}
                    />
                  ) : (
                    <Bookmark
                      size={17}
                      strokeWidth={2.1}
                      style={{ color: 'var(--text-secondary)' }}
                    />
                  )}
                </motion.button>

                {resolvedIsOwner && (
                  <>
                    <div
                      style={{ backgroundColor: dividerColor }}
                      className="mx-3.5 h-[1px]"
                    />
                    <motion.button
                      type="button"
                      role="menuitem"
                      whileTap={{ scale: 0.985 }}
                      transition={{ duration: 0.12, ease: iosMenuEase }}
                      onPointerEnter={() => setHoveredItemId('delete')}
                      onPointerLeave={() =>
                        setHoveredItemId((prev) =>
                          prev === 'delete' ? null : prev
                        )
                      }
                      onClick={handleDeleteTap}
                      style={{
                        backgroundColor: isHovered('delete')
                          ? deleteHoverHighlightBg
                          : 'transparent',
                        color: '#FF453A',
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-[14px] border-none px-3.5 py-2.5 text-left text-[14px] font-bold transition-colors duration-150"
                    >
                      <span>{text.delete}</span>
                      <Trash2 size={17} strokeWidth={2.1} />
                    </motion.button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {recipe && (
        <CollectionPickerSheet
          isOpen={showCollectionSheet}
          recipe={recipe}
          initialSelectedIds={pickerCollectionIds}
          onClose={() => setShowCollectionSheet(false)}
          onSaved={handleCollectionSaved}
        />
      )}

      <AnimatePresence>
        {showQuoteModal && recipe && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: iosMenuEase }}
            onClick={() => setShowQuoteModal(false)}
            className="fixed inset-0 z-[9999] flex touch-none items-center justify-center overscroll-none bg-black/60 p-4 backdrop-blur-md"
          >
            <motion.form
              onSubmit={handleSubmitQuoteRepost}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.95 }}
              transition={iosSpring}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="w-full max-w-[388px] overflow-hidden rounded-[30px] border p-4 shadow-[0_24px_64px_rgba(0,0,0,0.36)] backdrop-blur-2xl"
            >
              <div className="mb-3 flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#34C759]/16 text-[#34C759]">
                    <Repeat2 size={15} strokeWidth={2.5} />
                  </span>
                  <span className="text-[14px] font-black tracking-[-0.2px]">
                    {language === 'en' ? 'Quote recipe' : 'Citar receta'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={language === 'en' ? 'Close' : 'Cerrar'}
                  onClick={() => setShowQuoteModal(false)}
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--text-secondary)',
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none transition-opacity hover:opacity-80"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="mb-3.5 overflow-hidden rounded-[22px] border shadow-[0_6px_18px_rgba(0,0,0,0.06)]"
              >
                <div className="relative h-32 w-full overflow-hidden bg-zinc-900">
                  {recipe.image ? (
                    <img
                      src={recipe.image}
                      alt={recipe.title}
                      draggable={false}
                      className="pointer-events-none h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      style={{ background: 'var(--accent-gradient)' }}
                      className="flex h-full w-full items-center justify-center text-3xl"
                    >
                      🍽
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                  <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                    {currentCategory && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                        <span>{currentCategory.emoji}</span>
                        <span>{currentCategory.name[language]}</span>
                      </span>
                    )}

                    {recipe.duration ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                        <span>⏱</span>
                        <span>
                          {recipe.duration} {minutesLabel}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[14px] font-black leading-tight text-white drop-shadow-xs">
                        {recipe.title}
                      </p>
                      {formattedUsername && (
                        <p className="m-0 mt-0.5 truncate text-[11px] font-bold text-white/85">
                          {formattedUsername}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: isAtLimit ? '#FF3B30' : 'var(--border-subtle)',
                }}
                className="flex items-end gap-2 rounded-[22px] border p-2 pl-3.5 transition-colors focus-within:border-[var(--accent-primary)]"
              >
                <textarea
                  value={quoteText}
                  onChange={(e) =>
                    setQuoteText(e.target.value.slice(0, QUOTE_MAX_CHARS))
                  }
                  rows={2}
                  maxLength={QUOTE_MAX_CHARS}
                  autoFocus
                  placeholder={
                    language === 'en'
                      ? 'Add your thought...'
                      : 'Escribí tu comentario...'
                  }
                  style={{ color: 'var(--text-primary)' }}
                  className="max-h-24 min-h-[42px] flex-1 resize-none border-none bg-transparent py-1 text-[13px] font-medium leading-[1.45] outline-none placeholder:text-[var(--text-muted)]"
                />

                <div className="flex shrink-0 items-center gap-1.5 pb-0.5">
                  <div className="relative flex h-6 w-6 items-center justify-center">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 22 22"
                      className="-rotate-90"
                    >
                      <circle
                        cx="11"
                        cy="11"
                        r={ringRadius}
                        fill="none"
                        stroke="var(--bg-pill)"
                        strokeWidth="2.2"
                      />
                      <circle
                        cx="11"
                        cy="11"
                        r={ringRadius}
                        fill="none"
                        stroke={ringStrokeColor}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-all duration-150"
                      />
                    </svg>
                    {isNearLimit && (
                      <span
                        style={{ color: isAtLimit ? '#FF3B30' : '#FF9500' }}
                        className="absolute text-[8px] font-black tabular-nums"
                      >
                        {quoteRemaining}
                      </span>
                    )}
                  </div>

                  <motion.button
                    type="submit"
                    disabled={!canSendQuote}
                    aria-label={language === 'en' ? 'Send quote' : 'Enviar cita'}
                    whileTap={canSendQuote ? { scale: 0.9 } : undefined}
                    style={
                      canSendQuote
                        ? {
                            background: 'var(--accent-gradient)',
                            color: 'var(--accent-on-primary)',
                            boxShadow: '0 4px 12px var(--accent-ring)',
                          }
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-muted)',
                          }
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-none transition-all duration-150 ${
                      canSendQuote ? 'cursor-pointer' : 'cursor-default opacity-60'
                    }`}
                  >
                    <ArrowUp size={16} strokeWidth={2.75} />
                  </motion.button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cookingRecipe && (
          <CookingModeModal
            recipe={cookingRecipe}
            onClose={() => setCookingRecipe(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}