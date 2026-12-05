import { motion, AnimatePresence } from 'framer-motion';
import { JSX } from 'react/jsx-runtime';
import { useTheme } from '../context/ThemeContext';

type Tab = 'home' | 'discover' | 'add' | 'friends' | 'profile';

type NavbarProps = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
};

const iosSpring = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.85,
};

const iconSpring = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 26,
};

const HomeIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill={active ? 'var(--accent-text)' : 'none'}
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    <polyline points="9,22 9,12 15,12 15,22" />
  </svg>
);

const DiscoverIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const FriendsIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 00-3-3.87" />
    <path d="M16 3.13a4 4 0 010 7.75" />
  </svg>
);

const ProfileIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const NAV_ITEMS: Array<{
  tab: Exclude<Tab, 'add'>;
  label: string;
  renderIcon: (active: boolean, inactiveStroke: string) => JSX.Element;
}> = [
  {
    tab: 'home',
    label: 'Home',
    renderIcon: (active, inactiveStroke) => (
      <HomeIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'discover',
    label: 'Discover',
    renderIcon: (active, inactiveStroke) => (
      <DiscoverIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'friends',
    label: 'Friends',
    renderIcon: (active, inactiveStroke) => (
      <FriendsIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'profile',
    label: 'Profile',
    renderIcon: (active, inactiveStroke) => (
      <ProfileIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
];

export default function Navbar({ activeTab, onTabChange }: NavbarProps) {
  const { mode } = useTheme();
  const inactiveStroke = mode === 'dark' ? '#A1A1AA' : '#343434';
  const isAddActive = activeTab === 'add';

  const renderTabButton = (item: (typeof NAV_ITEMS)[number]) => {
    const isActive = activeTab === item.tab;

    return (
      <motion.button
        key={item.tab}
        type="button"
        aria-label={item.label}
        onClick={() => onTabChange(item.tab)}
        whileTap={{ scale: 0.9 }}
        transition={iconSpring}
        className="relative z-[2] flex h-full flex-1 cursor-pointer select-none flex-col items-center justify-center rounded-full border-none bg-transparent"
      >
        {isActive && (
          <motion.span
            layoutId="ios26-active-tab-pill"
            transition={iosSpring}
            style={{
              position: 'absolute',
              inset: '2px 4px',
              borderRadius: '9999px',
              background:
                mode === 'dark'
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.62)',
              border: 'none',
              zIndex: 1,
            }}
          />
        )}

        <motion.span
          animate={{
            scale: isActive ? 1.07 : 1,
            y: isActive ? -0.5 : 0,
          }}
          transition={iconSpring}
          className="relative z-[2] flex items-center justify-center"
        >
          {item.renderIcon(isActive, inactiveStroke)}
        </motion.span>
      </motion.button>
    );
  };

  return (
    <nav
      style={{
        background:
          mode === 'dark'
            ? 'rgba(24, 24, 30, 0.78)'
            : 'rgba(255, 255, 255, 0.75)',
        backdropFilter: 'blur(25px) saturate(180%)',
        WebkitBackdropFilter: 'blur(25px) saturate(180%)',
        border:
          mode === 'dark'
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1px solid rgba(255, 255, 255, 0.46)',
        boxShadow: isAddActive
          ? '0 14px 36px rgba(0, 0, 0, 0.22)'
          : '0 12px 32px rgba(0, 0, 0, 0.20)',
      }}
      className="fixed bottom-[24px] left-1/2 z-50 h-[70px] w-[calc(100%-50px)] max-w-[420px] -translate-x-1/2 select-none rounded-full px-[7px] py-[8px] transition-shadow duration-300 lg:bottom-7 lg:max-w-[460px]"
    >
      <div className="relative flex h-full w-full items-center justify-between gap-1">
        {renderTabButton(NAV_ITEMS[0])}
        {renderTabButton(NAV_ITEMS[1])}

        {/* Add — center floating button con aura iOS 26 cuando AddRecipeTab está activo */}
        <div className="relative z-[10] flex flex-1 justify-center">
          <div className="relative flex h-[52px] w-[52px] items-center justify-center">
            <AnimatePresence>
              {isAddActive && (
                <>
                  <motion.span
                    key="ios26-add-halo-outer"
                    layoutId="ios26-add-tab-halo"
                    initial={{ opacity: 0, scale: 0.78 }}
                    animate={{
                      opacity: mode === 'dark' ? [0.42, 0.72, 0.42] : [0.48, 0.82, 0.48],
                      scale: [0.98, 1.12, 0.98],
                    }}
                    exit={{ opacity: 0, scale: 0.82 }}
                    transition={{
                      opacity: {
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      },
                      scale: {
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      },
                      layout: iosSpring,
                    }}
                    style={{
                      background: 'var(--accent-gradient)',
                      boxShadow: '0 0 24px var(--accent-ring)',
                    }}
                    className="pointer-events-none absolute -inset-[8px] z-[6] rounded-full blur-[9px]"
                  />

                  <motion.span
                    key="ios26-add-ring-glass"
                    initial={{ opacity: 0, scale: 0.84 }}
                    animate={{
                      opacity: [0.55, 0.95, 0.55],
                      scale: [1, 1.07, 1],
                    }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      borderColor: 'var(--accent-primary)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                    className="pointer-events-none absolute -inset-[5px] z-[7] rounded-full border backdrop-blur-md"
                  />
                </>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              aria-label="Add"
              onClick={() => onTabChange('add')}
              animate={{
                scale: isAddActive ? 1.02 : 1,
                rotate: isAddActive ? 90 : 0,
              }}
              whileHover={{ scale: isAddActive ? 1.06 : 1.05 }}
              whileTap={{ scale: 0.88 }}
              transition={iconSpring}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: isAddActive
                  ? '0 8px 24px var(--accent-ring)'
                  : '0 6px 16px var(--accent-ring)',
              }}
              className="relative z-[10] flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-full border border-white/30"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </motion.button>
          </div>
        </div>

        {renderTabButton(NAV_ITEMS[2])}
        {renderTabButton(NAV_ITEMS[3])}
      </div>
    </nav>
  );
}