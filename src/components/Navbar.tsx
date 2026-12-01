import { motion } from 'framer-motion';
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
      className="select-none"
      style={{
        position: 'fixed',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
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
        borderRadius: '9999px',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.20)',
        width: 'calc(100% - 50px)',
        maxWidth: '420px',
        padding: '8px 7px',
        height: '70px',
      }}
    >
      <div className="relative flex h-full w-full items-center justify-between gap-1">
        {renderTabButton(NAV_ITEMS[0])}
        {renderTabButton(NAV_ITEMS[1])}

        {/* Add — center floating button por encima del óvalo deslizable */}
        <div className="relative z-[10] flex flex-1 justify-center">
          <motion.button
            type="button"
            aria-label="Add"
            onClick={() => onTabChange('add')}
            animate={{
              scale: activeTab === 'add' ? 0.94 : 1,
            }}
            whileHover={{ scale: activeTab === 'add' ? 0.95 : 1.04 }}
            whileTap={{ scale: 0.88 }}
            transition={iconSpring}
            style={{
              width: 52,
              height: 52,
              borderRadius: '9999px',
              background: 'var(--accent-gradient)',
              color: 'var(--accent-on-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 16px var(--accent-ring)',
              border: 'none',
              cursor: 'pointer',
              position: 'relative',
              zIndex: 10,
            }}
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

        {renderTabButton(NAV_ITEMS[2])}
        {renderTabButton(NAV_ITEMS[3])}
      </div>
    </nav>
  );
}