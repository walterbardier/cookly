import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pencil, Check, Trash2, X } from "lucide-react";

import { CATEGORIES, Recipe } from "../data/mockData";
import RecipeModal from "./RecipeModal";
import { useLanguage } from "../context/LanguageContext";
import { translations } from "../utils/translations";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useRecipes } from "../context/RecipesContext";
import { useSaves } from "../context/SavesContext";
import { useTheme, ThemeMode, CitrusAccent } from "../context/ThemeContext";

const iosEase = [0.22, 1, 0.36, 1] as const;
const BIO_MAX_LENGTH = 80;

function getCategoryTagStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode,
  selected = true
) {
  if (!selected) {
    return {
      backgroundColor: "var(--bg-pill)",
      color: "var(--text-muted)",
      borderColor: "transparent",
    };
  }

  if (mode === "dark") {
    return {
      backgroundColor: `${cat.color}26`,
      color: cat.color,
      borderColor: `${cat.color}55`,
    };
  }

  return {
    backgroundColor: cat.bgColor,
    color: cat.color,
    borderColor: `${cat.color}33`,
  };
}

export default function ProfileTab() {
  const { language, setLanguage } = useLanguage();
  const { mode, setMode, accent, setAccent } = useTheme();
  const t = translations[language].profile as Record<string, any>;
  const { user } = useAuth();

  const { recipes } = useRecipes();
  const { savedRecipes } = useSaves();

  const [profile, setProfile] = useState<any>(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  const [interests, setInterests] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"recipes" | "saved">("recipes");

  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [isEditing, setIsEditing] = useState(false);

  const [editData, setEditData] = useState({
    name: "",
    username: "",
    bio: "",
    interests: [] as string[],
  });

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const avatarPreviewUrl = useMemo(() => {
    if (!avatarFile) return null;
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  const bannerPreviewUrl = useMemo(() => {
    if (!bannerFile) return null;
    return URL.createObjectURL(bannerFile);
  }, [bannerFile]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    };
  }, [bannerPreviewUrl]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!user) return;

    const loadData = async () => {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) {
        console.error(profileError);
        return;
      }

      setProfile(profileData);

      const { count: followersTotal, error: followersError } = await supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("following_id", user.id);

      if (!followersError) {
        setFollowersCount(followersTotal || 0);
      }

      const { count: followingTotal, error: followingError } = await supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("follower_id", user.id);

      if (!followingError) {
        setFollowingCount(followingTotal || 0);
      }

      setEditData({
        name: profileData.name || "",
        username: profileData.username || "",
        bio: (profileData.bio || "").slice(0, BIO_MAX_LENGTH),
        interests: profileData.interests || [],
      });

      setInterests(profileData.interests || []);
    };

    loadData();
  }, [user]);

  const myRecipes = recipes.filter((recipe) => recipe.author_id === user?.id);
  const savedList = recipes.filter((recipe) => savedRecipes.has(recipe.id));

  const startEditing = () => {
    setEditData({
      name: profile?.name || "",
      username: profile?.username || "",
      bio: (profile?.bio || "").slice(0, BIO_MAX_LENGTH),
      interests: profile?.interests || [],
    });

    setAvatarFile(null);
    setBannerFile(null);
    setIsEditing(true);
  };

  const cancelEditing = async () => {
    setAvatarFile(null);
    setBannerFile(null);
    setIsEditing(false);

    if (user) {
      const { data: freshProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (freshProfile) {
        setProfile(freshProfile);
        setEditData({
          name: freshProfile.name || "",
          username: freshProfile.username || "",
          bio: (freshProfile.bio || "").slice(0, BIO_MAX_LENGTH),
          interests: freshProfile.interests || [],
        });
      }
    }
  };

  const handleRemoveAvatar = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAvatarFile(null);
    setProfile((prev: any) => ({ ...prev, avatar: null }));
  };

  const handleRemoveBanner = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setBannerFile(null);
    setProfile((prev: any) => ({ ...prev, banner: null }));
  };

  const handleBioChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextBio = e.target.value.slice(0, BIO_MAX_LENGTH);
    setEditData((prev) => ({
      ...prev,
      bio: nextBio,
    }));
  };

  const toggleEditInterest = (catId: string) => {
    setEditData((prev) => {
      const exists = prev.interests.includes(catId);
      return {
        ...prev,
        interests: exists
          ? prev.interests.filter((id) => id !== catId)
          : [...prev.interests, catId],
      };
    });
  };

  const saveProfile = async () => {
    if (!user || !profile) return;

    const cleanedBio = editData.bio.slice(0, BIO_MAX_LENGTH);
    let avatarUrl = profile.avatar;
    let bannerUrl = profile.banner;

    if (avatarFile) {
      const fileName = `${user.id}-avatar-${Date.now()}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, avatarFile);

      if (!uploadError) {
        const { data } = supabase.storage
          .from("avatars")
          .getPublicUrl(fileName);
        avatarUrl = data.publicUrl;
      }
    } else if (profile.avatar === null) {
      avatarUrl = null;
    }

    if (bannerFile) {
      const fileName = `${user.id}-banner-${Date.now()}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, bannerFile);

      if (!uploadError) {
        const { data } = supabase.storage
          .from("avatars")
          .getPublicUrl(fileName);
        bannerUrl = data.publicUrl;
      }
    } else if (profile.banner === null) {
      bannerUrl = null;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        name: editData.name,
        username: editData.username,
        bio: cleanedBio,
        avatar: avatarUrl,
        banner: bannerUrl,
        interests: editData.interests,
      })
      .eq("id", user.id);

    if (error) {
      console.error(error);
      return;
    }

    setProfile({
      ...profile,
      ...editData,
      bio: cleanedBio,
      avatar: avatarUrl,
      banner: bannerUrl,
    });

    setInterests(editData.interests);
    setAvatarFile(null);
    setBannerFile(null);
    setIsEditing(false);

    setToast(t.profileSaved);

    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error(error);
    }
  };

  const displayRecipes = activeTab === "recipes" ? myRecipes : savedList;
  const activeAvatarSrc = avatarPreviewUrl || profile?.avatar || null;
  const activeBannerSrc = bannerPreviewUrl || profile?.banner || null;
  const isBioAtLimit = editData.bio.length >= BIO_MAX_LENGTH;

  const modeOptions: { id: ThemeMode; label: string; icon: string }[] = [
    {
      id: "light",
      label: language === "en" ? "Light" : "Claro",
      icon: "☀️",
    },
    {
      id: "dark",
      label: language === "en" ? "Dark" : "Oscuro",
      icon: "🌙",
    },
  ];

  const accentOptions: {
    id: CitrusAccent;
    label: string;
    tag: string;
    color: string;
    swatchBg: string;
  }[] = [
    {
      id: "orange",
      label: language === "en" ? "Orange" : "Naranja",
      tag: language === "en" ? "Original" : "Original",
      color: "#FF6B35",
      swatchBg: "linear-gradient(135deg, #FF6B35 0%, #FF9A5C 100%)",
    },
    {
      id: "lime",
      label: language === "en" ? "Lime" : "Lima",
      tag: language === "en" ? "Citrus" : "Cítrico",
      color: "#84CC16",
      swatchBg: "linear-gradient(135deg, #84CC16 0%, #A3E635 100%)",
    },
    {
      id: "lemon",
      label: language === "en" ? "Lemon" : "Limón",
      tag: language === "en" ? "Lime-Lemon" : "Limón-Verde",
      color: "#A3E635",
      swatchBg: "linear-gradient(135deg, #BEF264 0%, #D9F99D 100%)",
    },
  ];

  return (
    <div
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
      className="min-h-screen select-none pb-[112px] transition-colors duration-300"
    >
      {/* Toast flotante iOS 26 */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -14, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -14, x: "-50%" }}
            transition={{ duration: 0.25, ease: iosEase }}
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              borderColor: "var(--border-subtle)",
            }}
            className="fixed left-1/2 top-6 z-[9999] flex select-none items-center gap-2 rounded-full border px-5 py-3 text-sm font-extrabold shadow-[0_12px_32px_rgba(0,0,0,0.14)] backdrop-blur-2xl"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#34C759] text-xs text-white">
              ✓
            </span>
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Sticky con degradé suave y glassmorphism iOS 26 */}
      <header
        style={{
          backgroundColor:
            mode === "dark"
              ? "rgba(14, 14, 17, 0.85)"
              : "rgba(242, 242, 247, 0.85)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)",
        }}
        className="sticky top-0 z-30 select-none pb-7 pt-[calc(env(safe-area-inset-top,14px)+18px)] backdrop-blur-2xl backdrop-saturate-[180%] transition-colors duration-300"
      >
        <div className="flex items-center justify-between px-5">
          <motion.h1
            animate={{
              color: isScrolled ? "var(--accent-text)" : "var(--text-primary)",
            }}
            transition={{ duration: 0.25, ease: iosEase }}
            className="m-0 text-[30px] font-black leading-[1.12] tracking-[-0.6px]"
          >
            {t.title}
          </motion.h1>

          <div className="flex items-center gap-2">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  aria-label="Cancel editing"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={cancelEditing}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-colors hover:text-[#FF3B30]"
                >
                  <X size={18} strokeWidth={2.5} />
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Save profile"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={saveProfile}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none bg-[#34C759] text-white shadow-[0_6px_18px_rgba(52,199,89,0.35)] transition-shadow hover:shadow-[0_8px_22px_rgba(52,199,89,0.45)]"
                >
                  <Check size={19} strokeWidth={3} />
                </motion.button>
              </div>
            ) : (
              <>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={startEditing}
                  style={{
                    background: "var(--accent-gradient)",
                    color: "var(--accent-on-primary)",
                    boxShadow: "0 4px 14px var(--accent-ring)",
                  }}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border-none px-4 py-2 text-[13px] font-extrabold transition-shadow"
                >
                  <Pencil size={14} strokeWidth={2.4} />
                  <span>{t.editProfile}</span>
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Settings"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={() => setShowSettings(true)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                  </svg>
                </motion.button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="px-5 pt-1">
        {/* Tarjeta principal de Perfil */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: iosEase }}
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="mb-4 overflow-hidden rounded-[32px] border shadow-[0_8px_28px_rgba(0,0,0,0.05)] transition-colors duration-300"
        >
          {/* Banner / Portada */}
          <div
            style={{
              background: activeBannerSrc
                ? `url(${activeBannerSrc}) center/cover no-repeat`
                : "var(--accent-gradient)",
            }}
            className="group relative h-[132px] w-full"
          >
            {isEditing && activeBannerSrc && (
              <button
                type="button"
                onClick={handleRemoveBanner}
                title={t.removeBanner || t.removePhoto || "Eliminar portada"}
                className="absolute left-3.5 top-3.5 z-[3] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-[#FF3B30]/90 text-white opacity-0 shadow-sm backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#FF3B30] active:scale-95 group-hover:opacity-100"
              >
                <Trash2 size={14} strokeWidth={2.4} />
              </button>
            )}

            {isEditing && (
              <label
                title={t.changeBanner || "Cambiar banner"}
                className="absolute right-3.5 top-3.5 z-[3] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-sm backdrop-blur-md transition-transform duration-200 hover:scale-105 active:scale-95"
              >
                <Pencil size={14} strokeWidth={2.4} />
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                />
              </label>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/15 to-transparent" />
          </div>

          <div className="px-5 pb-6">
            {/* Avatar */}
            <div className="relative z-[2] -mt-[46px] mb-3.5 flex justify-center">
              <div className="group relative inline-block">
                {activeAvatarSrc ? (
                  <img
                    src={activeAvatarSrc}
                    alt={profile?.name}
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    style={{ borderColor: "var(--bg-surface)" }}
                    className="pointer-events-none h-[88px] w-[88px] select-none rounded-full border-4 object-cover shadow-[0_8px_22px_rgba(0,0,0,0.14)]"
                  />
                ) : (
                  <div
                    style={{
                      backgroundColor: "var(--bg-pill)",
                      borderColor: "var(--bg-surface)",
                    }}
                    className="flex h-[88px] w-[88px] items-center justify-center rounded-full border-4 shadow-[0_8px_22px_rgba(0,0,0,0.1)]"
                  >
                    <svg
                      width="34"
                      height="34"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--text-muted)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                )}

                {isEditing && activeAvatarSrc && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30] text-white shadow-md transition-transform hover:scale-105 active:scale-95"
                      title={t.removePhoto || "Eliminar foto"}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}

                {isEditing && (
                  <label
                    style={{
                      borderColor: "var(--bg-surface)",
                      background: "var(--accent-gradient)",
                      color: "var(--accent-on-primary)",
                    }}
                    className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95"
                  >
                    <Pencil size={12} strokeWidth={2.5} />
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) =>
                        setAvatarFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Datos del usuario */}
            <div className="text-center">
              {isEditing ? (
                <input
                  value={editData.name}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      name: e.target.value,
                    })
                  }
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="w-full select-text rounded-[16px] border px-3.5 py-2 text-center text-xl font-black outline-none transition-all focus:border-[var(--accent-primary)]"
                />
              ) : (
                <h2 className="m-0 text-[23px] font-black tracking-[-0.4px]">
                  {profile?.name}
                </h2>
              )}

              {isEditing ? (
                <input
                  value={editData.username}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      username: e.target.value,
                    })
                  }
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-secondary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="mt-2 w-full select-text rounded-[16px] border px-3.5 py-2 text-center text-sm font-bold outline-none transition-all focus:border-[var(--accent-primary)]"
                />
              ) : (
                <p
                  style={{ color: "var(--text-muted)" }}
                  className="m-0 mt-0.5 text-sm font-bold"
                >
                  @{profile?.username}
                </p>
              )}

              {isEditing ? (
                <div className="mt-3 text-left">
                  <div
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: isBioAtLimit ? "#FF3B30" : "var(--border-subtle)",
                      boxShadow: isBioAtLimit
                        ? "0 0 0 2px rgba(255, 59, 48, 0.16)"
                        : undefined,
                    }}
                    className="rounded-[18px] border p-2.5 transition-all duration-200"
                  >
                    <textarea
                      value={editData.bio}
                      onChange={handleBioChange}
                      maxLength={BIO_MAX_LENGTH}
                      style={{
                        color: "var(--text-primary)",
                      }}
                      className="w-full resize-none select-text bg-transparent p-0.5 text-center text-sm font-medium outline-none"
                      rows={3}
                    />
                    <div className="mt-1 flex items-center justify-end px-1">
                      <span
                        style={{
                          color: isBioAtLimit ? "#FF3B30" : "var(--text-muted)",
                        }}
                        className="text-[11px] font-bold transition-colors"
                      >
                        {editData.bio.length}/{BIO_MAX_LENGTH}
                      </span>
                    </div>
                  </div>

                  <AnimatePresence>
                    {isBioAtLimit && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: iosEase }}
                        className="m-0 mt-1.5 px-1 text-center text-[11.5px] font-bold text-[#FF3B30]"
                      >
                        {language === "en"
                          ? `Character limit reached (${BIO_MAX_LENGTH} max)`
                          : `Llegaste al límite de caracteres (${BIO_MAX_LENGTH} máx.)`}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                profile?.bio && (
                  <p
                    style={{ color: "var(--text-secondary)" }}
                    className="mx-auto mt-2.5 max-w-[320px] text-[13.5px] leading-[1.5]"
                  >
                    {profile.bio}
                  </p>
                )
              )}
            </div>

            {/* Contadores */}
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[
                {
                  value: myRecipes.length,
                  label: t.recipesCount,
                },
                {
                  value: followersCount,
                  label: t.followers,
                },
                {
                  value: followingCount,
                  label: t.following,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="rounded-[20px] border px-2 py-3.5 text-center transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="text-[22px] font-black tracking-[-0.3px]">
                    {stat.value}
                  </div>
                  <div
                    style={{ color: "var(--text-muted)" }}
                    className="mt-0.5 text-[11px] font-bold"
                  >
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Intereses */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: iosEase, delay: 0.04 }}
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="mb-4 rounded-[28px] border p-4 shadow-[0_6px_22px_rgba(0,0,0,0.04)] transition-colors duration-300"
        >
          <p
            style={{ color: "var(--text-muted)" }}
            className="mb-3 mt-0 px-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
          >
            {t.interests}
          </p>

          <div className="flex flex-wrap gap-2">
            {isEditing
              ? CATEGORIES.map((cat) => {
                  const isSelected = editData.interests.includes(cat.id);
                  const tagStyle = getCategoryTagStyle(cat, mode, isSelected);
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => toggleEditInterest(cat.id)}
                      style={{
                        backgroundColor: tagStyle.backgroundColor,
                        color: tagStyle.color,
                        borderColor: tagStyle.borderColor,
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200"
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.name[language]}</span>
                    </motion.button>
                  );
                })
              : interests.map((id) => {
                  const cat = CATEGORIES.find((c) => c.id === id);
                  if (!cat) return null;
                  const tagStyle = getCategoryTagStyle(cat, mode, true);
                  return (
                    <div
                      key={cat.id}
                      style={{
                        backgroundColor: tagStyle.backgroundColor,
                        color: tagStyle.color,
                        borderColor: tagStyle.borderColor,
                      }}
                      className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.name[language]}</span>
                    </div>
                  );
                })}

            {!isEditing && interests.length === 0 && (
              <p
                style={{ color: "var(--text-muted)" }}
                className="m-0 px-1 text-xs font-semibold"
              >
                {t.noInterests ||
                  (language === "en"
                    ? "No interests selected yet"
                    : "Sin intereses seleccionados")}
              </p>
            )}
          </div>
        </motion.div>

        {/* Mis Recetas / Guardadas con fade-out smooth estilo Apple al editar */}
        <AnimatePresence mode="wait" initial={false}>
          {!isEditing && (
            <motion.div
              key="profile-recipes-section"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: iosEase }}
            >
              {/* Segmented Control: Mis Recetas / Guardadas */}
              <div
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="mb-4 flex rounded-full border p-1 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
              >
                {(
                  [
                    {
                      key: "recipes" as const,
                      label: t.myRecipes,
                      icon: "👨‍🍳",
                    },
                    {
                      key: "saved" as const,
                      label: t.saved,
                      icon: "🔖",
                    },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      style={{
                        color: isActive
                          ? "var(--accent-on-primary)"
                          : "var(--text-muted)",
                      }}
                      className="relative flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-[13px] font-extrabold transition-colors duration-200"
                    >
                      {isActive && (
                        <motion.div
                          layoutId="profile-active-tab-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 32 }}
                          style={{
                            background: "var(--accent-gradient)",
                            boxShadow: "0 4px 12px var(--accent-ring)",
                          }}
                          className="absolute inset-0 rounded-full"
                        />
                      )}
                      <span className="relative z-[1] flex items-center justify-center gap-1.5">
                        <span>{tab.icon}</span>
                        <span>{tab.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Grilla de Recetas */}
              {displayRecipes.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, ease: iosEase }}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex flex-col items-center justify-center rounded-[28px] border px-6 py-12 text-center shadow-[0_4px_18px_rgba(0,0,0,0.03)]"
                >
                  <div
                    style={{ backgroundColor: "var(--bg-pill)" }}
                    className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full text-[28px]"
                  >
                    {activeTab === "recipes" ? "🍳" : "🔖"}
                  </div>

                  <p className="m-0 text-[15px] font-extrabold">
                    {activeTab === "recipes"
                      ? t.emptyRecipesTitle ||
                        (language === "en" ? "No recipes yet" : "Aún no hay recetas")
                      : t.emptySavedTitle ||
                        (language === "en" ? "No saved recipes" : "Sin guardadas")}
                  </p>

                  <p
                    style={{ color: "var(--text-muted)" }}
                    className="m-0 mt-1 text-xs font-medium"
                  >
                    {activeTab === "recipes"
                      ? t.emptyRecipesSubtitle ||
                        (language === "en"
                          ? "Share your first recipe"
                          : "Comparte tu primera receta")
                      : t.emptySavedSubtitle ||
                        (language === "en"
                          ? "Save recipes you like"
                          : "Guarda recetas que te gusten")}
                  </p>
                </motion.div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {displayRecipes.map((recipe, index) => (
                    <motion.button
                      key={recipe.id}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.25,
                        ease: iosEase,
                        delay: Math.min(index * 0.03, 0.16),
                      }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setOpenRecipe(recipe)}
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="group relative aspect-square cursor-pointer overflow-hidden rounded-[20px] border p-0 shadow-[0_3px_12px_rgba(0,0,0,0.04)]"
                    >
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        draggable={false}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                      <p className="pointer-events-none absolute inset-x-2.5 bottom-2.5 m-0 line-clamp-2 text-left text-[11px] font-extrabold leading-[1.25] text-white">
                        {recipe.title}
                      </p>
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal de Ajustes estilo iOS 26 */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: iosEase }}
            onClick={() => setShowSettings(false)}
            className="fixed inset-0 z-[100] flex select-none items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ y: "100%", scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: "100%", scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-primary)",
              }}
              className="w-full max-w-[460px] rounded-t-[34px] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:rounded-[34px]"
            >
              <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-black/15 sm:hidden" />

              <div className="mb-5 flex items-center justify-between">
                <h3 className="m-0 text-[20px] font-black tracking-[-0.35px]">
                  {t.settings}
                </h3>

                <motion.button
                  type="button"
                  aria-label="Close settings"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowSettings(false)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border text-xs font-extrabold shadow-2xs transition-colors"
                >
                  ✕
                </motion.button>
              </div>

              <div className="flex flex-col gap-3 pb-2">
                {/* 1. Modo Claro / Oscuro + 2. Colores Cítricos (Naranja / Lima / Limón) */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="rounded-[22px] border p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                >
                  {/* Fila superior: Modo Claro / Oscuro */}
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        style={{ backgroundColor: "var(--bg-pill)" }}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
                      >
                        🎨
                      </span>
                      <div>
                        <span className="block text-sm font-extrabold">
                          {t.theme || (language === "en" ? "Theme" : "Tema")}
                        </span>
                        <span
                          style={{ color: "var(--text-muted)" }}
                          className="block text-[11px] font-semibold"
                        >
                          {language === "en"
                            ? "Light or dark appearance"
                            : "Apariencia clara u oscura"}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: "var(--bg-pill)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="relative flex rounded-full border p-1"
                    >
                      {modeOptions.map((m) => {
                        const isSelected = mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMode(m.id)}
                            style={{
                              color: isSelected
                                ? "var(--text-primary)"
                                : "var(--text-muted)",
                            }}
                            className="relative z-[1] flex cursor-pointer items-center gap-1 rounded-full border-none bg-transparent px-3 py-1.5 text-xs font-extrabold transition-colors duration-200"
                          >
                            {isSelected && (
                              <motion.div
                                layoutId="ios26-theme-mode-thumb"
                                transition={{
                                  type: "spring",
                                  stiffness: 520,
                                  damping: 32,
                                }}
                                style={{ backgroundColor: "var(--bg-surface)" }}
                                className="absolute inset-0 -z-[1] rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.1)]"
                              />
                            )}
                            <span>{m.icon}</span>
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fila inferior: 3 Opciones Cítricas (Naranja / Lima / Limón) */}
                  <div
                    style={{ borderColor: "var(--border-subtle)" }}
                    className="border-t pt-3.5"
                  >
                    <span
                      style={{ color: "var(--text-muted)" }}
                      className="mb-2.5 block text-[11px] font-extrabold uppercase tracking-[0.05em]"
                    >
                      {language === "en" ? "Citrus color" : "Color cítrico"}
                    </span>

                    <div className="grid grid-cols-3 gap-2">
                      {accentOptions.map((opt) => {
                        const active = accent === opt.id;
                        return (
                          <motion.button
                            key={opt.id}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => setAccent(opt.id)}
                            style={{
                              backgroundColor: active
                                ? "var(--accent-soft)"
                                : "var(--bg-subtle)",
                              borderColor: active
                                ? opt.color
                                : "var(--border-subtle)",
                            }}
                            className="flex cursor-pointer flex-col items-start gap-1.5 rounded-[18px] border p-2.5 text-left transition-all"
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                style={{ background: opt.swatchBg }}
                                className="h-4 w-4 rounded-full shadow-2xs"
                              />
                              {active && (
                                <span
                                  style={{ color: "var(--accent-text)" }}
                                  className="text-[11px] font-black"
                                >
                                  ✓
                                </span>
                              )}
                            </div>

                            <span className="text-xs font-extrabold">
                              {opt.label}
                            </span>
                            <span
                              style={{ color: "var(--text-muted)" }}
                              className="text-[10px] font-bold"
                            >
                              {opt.tag}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Switch de Idioma */}
                <div
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex items-center justify-between rounded-[22px] border p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                >
                  <div className="flex items-center gap-3">
                    <span
                      style={{ backgroundColor: "var(--bg-pill)" }}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
                    >
                      🌐
                    </span>
                    <span className="text-sm font-extrabold">{t.language}</span>
                  </div>

                  <div
                    style={{
                      backgroundColor: "var(--bg-pill)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="relative flex rounded-full border p-1"
                  >
                    {(["es", "en"] as const).map((langOption) => {
                      const isSelected = language === langOption;
                      return (
                        <button
                          key={langOption}
                          type="button"
                          onClick={() => setLanguage(langOption)}
                          style={{
                            color: isSelected
                              ? "var(--text-primary)"
                              : "var(--text-muted)",
                          }}
                          className="relative z-[1] cursor-pointer rounded-full border-none bg-transparent px-3.5 py-1.5 text-xs font-extrabold uppercase transition-colors duration-200"
                        >
                          {isSelected && (
                            <motion.div
                              layoutId="ios26-language-switch-thumb"
                              transition={{
                                type: "spring",
                                stiffness: 520,
                                damping: 32,
                              }}
                              style={{ backgroundColor: "var(--bg-surface)" }}
                              className="absolute inset-0 -z-[1] rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.1)]"
                            />
                          )}
                          {langOption.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cerrar sesión */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={handleLogout}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[22px] border px-4 py-4 text-sm font-extrabold text-[#FF3B30] shadow-[0_2px_10px_rgba(0,0,0,0.025)] transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF3B30]/10 text-base">
                      🚪
                    </span>
                    <span>{t.logout}</span>
                  </span>
                  <span style={{ color: "var(--text-muted)" }}>→</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openRecipe && (
          <RecipeModal
            recipe={openRecipe}
            onClose={() => setOpenRecipe(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}