import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";
import { useTheme, ThemeMode, CitrusAccent } from "../context/ThemeContext";
import { translations } from "../utils/translations";

const iosEase = [0.22, 1, 0.36, 1] as const;

type ConfigurationModalProps = {
  open: boolean;
  onClose: () => void;
};

export default function ConfigurationModal({
  open,
  onClose,
}: ConfigurationModalProps) {
  const { language, setLanguage } = useLanguage();
  const { mode, setMode, accent, setAccent } = useTheme();
  const t = translations[language].profile as Record<string, any>;

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error(error);
    }
  };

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
      color: "#D9F99D",
      swatchBg: "linear-gradient(135deg, #BEF264 0%, #D9F99D 100%)",
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          onClick={onClose}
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
                onClick={onClose}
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
  );
}