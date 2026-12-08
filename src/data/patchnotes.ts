export type LocalizedText = {
  es: string;
  en: string;
};

export type PatchNoteArticle = {
  id: string;
  version: string;
  title: LocalizedText;
  date: string;
  summary: LocalizedText;
  sections: {
    heading: LocalizedText;
    paragraphs: LocalizedText[];
  }[];
};

export const PATCH_NOTES: PatchNoteArticle[] = [
  {
    id: "patch-0-7-3",
    version: "0.7.3",
    title: {
      es: "Menú Rápido al Mantener Presionado, Sonidos y Hápticos iOS",
      en: "Long-Press Quick Menu, iOS Sounds & Haptics",
    },
    date: "2026-12-07",
    summary: {
      es: "Mantené presionada cualquier tarjeta de receta para abrir un menú rápido estilo iOS con Like, Canasto, Cocinar, Compartir, Repostear y Guardar, acompañado de sonidos sutiles y vibraciones leves.",
      en: "Press and hold any recipe card to open an iOS-style quick menu with Like, Basket, Cook, Share, Repost, and Save, complete with subtle sounds and light haptics.",
    },
    sections: [
      {
        heading: {
          es: "Menú Rápido al Mantener Presionado",
          en: "Long-Press Quick Menu on Recipes",
        },
        paragraphs: [
          {
            es: "Ahora podés mantener presionada una tarjeta de receta (o hacer clic derecho en escritorio) para acceder al instante a acciones rápidas como Like/Dislike, Canasto, Cocinar, Compartir, Repostear y Guardar sin tener que abrir toda la receta.",
            en: "You can now press and hold any recipe card (or right-click on desktop) to jump straight into quick actions like Like/Dislike, Basket, Cook, Share, Repost, and Save without opening the full recipe.",
          },
          {
            es: "El menú reconoce el estado actual de cada receta —como mostrar Quitar repost o Borrar de guardados cuando corresponda, o marcar Canasto cuando ya sumaste sus ingredientes— para que cada toque sea claro y directo.",
            en: "The menu adapts to each recipe's current state—showing Remove repost or Remove from saved when active, or highlighting Basket once its ingredients are added—so every action feels clear and immediate.",
          },
        ],
      },
      {
        heading: {
          es: "Sensación iOS: Sonidos y Vibraciones Leves",
          en: "iOS Feel: Subtle Sounds & Light Haptics",
        },
        paragraphs: [
          {
            es: "Sumamos un toque sonoro discreto y una vibración suave al abrir el menú contextual para darle ese feedback táctil estilo iOS que acompaña el gesto de mantener presionado.",
            en: "We added a discreet tap sound and a light vibration when opening the context menu to match the iOS tactile feel of a press-and-hold gesture.",
          },
          {
            es: "También incorporamos una transición sonora fluida al tocar Cocinar para hacer más dinámica e inmersiva la experiencia al pasar a cocinar.",
            en: "We also introduced a smooth transition sound when tapping Cook to make jumping into cooking mode feel more dynamic and immersive.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-7-2",
    version: "0.7.2",
    title: {
      es: "Carpetas de Colección, Liquid Glass y Navbar Más Vivo",
      en: "Collection Folders, Liquid Glass & a More Alive Navbar",
    },
    date: "2026-12-06",
    summary: {
      es: "Organizá tus recetas favoritas en carpetas de colección manteniendo presionado el botón Guardar, descubrí botones con estilo Liquid Glass y disfrutá de una barra de navegación más fluida al tocar o deslizar.",
      en: "Organize your favorite recipes into collection folders by holding the Save button, discover Liquid Glass-styled buttons, and enjoy a more fluid navigation bar whether you tap or slide.",
    },
    sections: [
      {
        heading: {
          es: "Carpetas de Colección para Tus Recetas",
          en: "Collection Folders for Your Recipes",
        },
        paragraphs: [
          {
            es: "Ahora podés guardar tus recetas favoritas en carpetas de colección para tener todo mucho más ordenado y encontrar exactamente lo que buscás cuando cocinás.",
            en: "You can now save your favorite recipes into collection folders to keep everything better organized and find what you're looking for whenever you cook.",
          },
          {
            es: "Dentro de cualquier receta, mantené presionado el botón Guardar para elegir en qué carpeta sumarla; si hacés un toque normal, se guarda de forma general como siempre.",
            en: "Inside any recipe, press and hold the Save button to pick which folder to add it to; a normal tap saves it to your general saved recipes just like before.",
          },
        ],
      },
      {
        heading: {
          es: "Estilo Liquid Glass y Navbar Más Vivo",
          en: "Liquid Glass Style & a More Alive Navbar",
        },
        paragraphs: [
          {
            es: "Adaptamos varios botones para adoptar un estilo Liquid Glass y le dimos un aire más ágil y expresivo a la barra inferior, buscando una interfaz más fluida y viva en cada interacción.",
            en: "We adapted several buttons to a Liquid Glass style and gave the bottom bar a livelier, more expressive feel, aiming for a more fluid, alive interface in every interaction.",
          },
          {
            es: "Podés seguir navegando con un toque rápido de siempre o mantener presionado y arrastrar el selector entre pestañas para saltar directo a donde quieras.",
            en: "You can keep navigating with a quick tap as usual, or press and hold to slide the selector across tabs and jump right where you want to go.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-7-1",
    version: "0.7.1",
    title: {
      es: "Feed Social, Reposteos y Comunidad, Rediseño de Vistas y Modo Cocinar Más Inmersivo",
      en: "Social Feed, Reposts & Community, View Redesign & More Immersive Cooking Mode",
    },
    date: "2026-12-05",
    summary: {
      es: "Llegó el Feed para compartir qué estás cocinando y cómo te sentís, repostear recetas e interactuar, publicar desde tu perfil y ver lo que comparten tus amigos en Comunidad, junto con un rediseño visual de varias secciones y un Modo Cocinar más inmersivo.",
      en: "Introduced the Feed to share what you're cooking and how you feel, repost recipes and interact, post from your profile, and see what friends share in Community, alongside a visual redesign across multiple views and a more immersive Cooking Mode.",
    },
    sections: [
      {
        heading: {
          es: "Feed, Reposteos e Interacción",
          en: "Feed, Reposts & Interaction",
        },
        paragraphs: [
          {
            es: "Incorporamos el Feed para que compartas qué estás cocinando en el momento y cómo te sentís, repostees tus recetas favoritas e interactúes con la actividad de la comunidad de forma más cercana.",
            en: "We added the Feed so you can share what you're cooking right now and how you're feeling, repost your favorite recipes, and interact with activity in a closer, more social way.",
          },
          {
            es: "Ahora podés publicar directamente desde tu perfil y seguir en la pestaña de Comunidad lo que van posteando tus amigos y personas a las que seguís.",
            en: "You can now post directly from your profile and check the Community tab to see what your friends and people you follow are sharing.",
          },
        ],
      },
      {
        heading: {
          es: "Rediseño Visual en Múltiples Secciones",
          en: "Visual Redesign Across Multiple Views",
        },
        paragraphs: [
          {
            es: "Renovamos el diseño de varias ventanas y secciones clave de la aplicación para lograr una estética más limpia, jerarquías más claras y transiciones más cuidadas en el día a día.",
            en: "We refreshed the visual design across multiple screens and key sections for a cleaner look, clearer hierarchy, and more polished everyday transitions.",
          },
          {
            es: "Ajustamos espaciados, tarjetas y controles para que cada vista se sienta más coherente y cómoda tanto en celular como en pantallas más amplias.",
            en: "We tuned spacing, cards, and controls so each screen feels more cohesive and comfortable on mobile and wider displays alike.",
          },
        ],
      },
      {
        heading: {
          es: "Modo Cocinar Más Inmersivo",
          en: "More Immersive Cooking Mode",
        },
        paragraphs: [
          {
            es: "Elevamos la experiencia del Modo Cocinar para que te acompañe con mayor inmersión mientras preparás tus recetas, reduciendo distracciones y enfocando la atención en el paso actual.",
            en: "We elevated Cooking Mode to offer a more immersive experience while you prep and cook, cutting distractions and keeping focus on your current step.",
          },
          {
            es: "Mejoramos el diseño visual y las animaciones de la vista para que avanzar entre pasos y consultar cantidades se sienta más natural y fluido.",
            en: "We improved the layout and animations so moving between steps and checking quantities feels more natural and fluid.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-7-0",
    version: "0.7.0",
    title: {
      es: "Modo Cocinar Guiado y Escalado de Ingredientes, Diseño Adaptable en Escritorio, Rutas Generales y Mayor Fluidez",
      en: "Guided Cooking Mode & Ingredient Scaling, Desktop-Adaptive Layout, App-Wide Routing & Smoother Flow",
    },
    date: "2026-12-05",
    summary: {
      es: "Incorporamos el Modo Cocinar con una experiencia fluida paso a paso y escalado de ingredientes (2x, 3x y más), junto con el diseño adaptable en escritorio, el sistema general de rutas, enlaces personalizados de perfil y mejoras de fluidez y corrección de errores.",
      en: "Introduced Cooking Mode with a smooth guided flow and ingredient scaling (2x, 3x, and more), alongside desktop-adaptive layout, app-wide routing, custom profile share links, and smoothness improvements and bug fixes.",
    },
    sections: [
      {
        heading: {
          es: "Modo Cocinar Fluido y Escalado de Ingredientes",
          en: "Smooth Cooking Mode & Ingredient Scaling",
        },
        paragraphs: [
          {
            es: "Sumamos el Modo Cocinar para acompañarte mientras cocinás con una lectura clara, dividida por etapas y pasos bien espaciados, animaciones discretas y controles amplios para moverte sin interrupciones.",
            en: "We added Cooking Mode to guide you while you cook with clean, spaced-out sections and steps, subtle animations, and spacious controls for a seamless flow.",
          },
          {
            es: "También incorporamos el escalado de ingredientes (0.5x, 1x, 2x, 3x, 4x) para ajustar las cantidades al instante según las porciones que quieras preparar y tildar ingredientes o pasos a medida que avanzás.",
            en: "We also added ingredient scaling (0.5x, 1x, 2x, 3x, 4x) so you can adjust quantities right away for the servings you need and check off ingredients or steps as you go.",
          },
        ],
      },
      {
        heading: {
          es: "Diseño Adaptable para Escritorio",
          en: "Desktop-Adaptive Layout",
        },
        paragraphs: [
          {
            es: "Adaptamos distintas pantallas de la app —como el perfil y las vistas principales— para que aprovechen mejor el espacio en escritorio y computadoras con columnas y proporciones cómodas, sin perder la estética limpia del celular.",
            en: "We adapted core app screens—including Profile and main views—to take better advantage of desktop and computer screens with balanced columns and proportions while keeping the clean mobile feel.",
          },
          {
            es: "Las tarjetas, grillas y controles se reorganizan de forma natural según el ancho de pantalla para que navegar desde PC o tablet se sienta pensado para ese tamaño.",
            en: "Cards, grids, and controls reflow naturally to fit wider screens so browsing from a computer or tablet feels tailored to the display.",
          },
        ],
      },
      {
        heading: {
          es: "Sistema General de Rutas de la App",
          en: "App-Wide Routing System",
        },
        paragraphs: [
          {
            es: "Implementamos un sistema general de rutas en toda la aplicación para sincronizar la navegación con la URL del navegador, permitir abrir secciones y vistas directas y moverte hacia atrás o adelante con naturalidad.",
            en: "We put an app-wide routing system in place to sync navigation with the browser URL, support direct views, and let you move back and forth through history smoothly.",
          },
          {
            es: "Al cambiar de vista o actualizar datos de perfil, la dirección del navegador se mantiene alineada con lo que estás viendo.",
            en: "When switching views or updating profile details, the browser address stays aligned with what you're viewing.",
          },
        ],
      },
      {
        heading: {
          es: "Enlaces Personalizados para Compartir Perfiles",
          en: "Custom Profile Share Links",
        },
        paragraphs: [
          {
            es: "Agregamos el botón de compartir en tu perfil con enlaces directos por usuario: en iPhone abre el menú nativo para compartir y en computadora copia el enlace al instante con notificación.",
            en: "We added a share button on your profile with direct username links: on iPhone it opens the native share sheet, and on desktop it copies the link right away with a toast notification.",
          },
          {
            es: "También configuramos las previsualizaciones del enlace para que, al pegarlo en mensajería o redes, se muestre la foto del perfil si tiene —o el logo de la app si no tiene— junto con su nombre y descripción.",
            en: "We also tuned link previews so pasting a profile link shows the user's photo if they have one—or the app logo if they don't—alongside their name and bio.",
          },
        ],
      },
      {
        heading: {
          es: "Corrección de Bugs y Fluidez General",
          en: "Bug Fixes & Overall Smoothness",
        },
        paragraphs: [
          {
            es: "Corregimos distintos errores detectados en la navegación, el guardado de cambios y las transiciones entre vistas para reducir cortes y mejorar la respuesta general.",
            en: "We fixed several bugs across navigation, saving changes, and view transitions to cut hiccups and improve overall responsiveness.",
          },
          {
            es: "Ajustamos detalles de interacción y estado para que toda la app se sienta más estable y fluida en el uso diario.",
            en: "We refined interaction and state details so the entire app feels steadier and smoother day to day.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-6-1",
    version: "0.6.1",
    title: {
      es: "Publicación Instantánea, Actualización al Tocar Home y Perfil, Pantallas de Carga y Bug Fixes",
      en: "Instant Recipe Publishing, Tap-to-Refresh on Home & Profile, Loading Screens & Bug Fixes",
    },
    date: "2026-12-04",
    summary: {
      es: "Corregimos la actualización de recetas al publicar para que aparezcan al instante en tu perfil y en el feed, sumamos refresco al tocar Home o Perfil, agregamos un skeleton de carga en el perfil, mejoramos el desplazamiento en novedades y misiones y resolvimos fallos visuales en el modal de receta.",
      en: "Fixed recipe updates on publish so new recipes appear right away on your profile and feed, added refresh when tapping Home or Profile, introduced a loading skeleton on Profile, smoothed scrolling in news and missions, and resolved visual glitches in the recipe modal.",
    },
    sections: [
      {
        heading: {
          es: "Recetas Listas al Instante al Publicar",
          en: "Recipes Ready Right Away After Publishing",
        },
        paragraphs: [
          {
            es: "Ahora, al publicar una receta, se sincroniza con el estado global y se recargan las recetas de inmediato para que la veas reflejada en tu perfil sin tener que recargar la app.",
            en: "Publishing a recipe now syncs with global state and reloads recipes immediately so it shows up on your profile without reloading the app.",
          },
        ],
      },
      {
        heading: {
          es: "Actualización al Apretar en Home y Perfil",
          en: "Refresh When Tapping Home & Profile",
        },
        paragraphs: [
          {
            es: "Al tocar las pestañas de Home o Perfil desde la barra de navegación, ahora se disparan la recarga de recetas y la actualización de los datos de la vista activa.",
            en: "Tapping the Home or Profile tabs in the navigation bar now triggers a recipe reload and refreshes the active view's data.",
          },
        ],
      },
      {
        heading: {
          es: "Pantalla de Carga en el Perfil",
          en: "Profile Loading Screen",
        },
        paragraphs: [
          {
            es: "Mientras se cargan los datos del perfil desde la base de datos, ahora se muestra un skeleton visual en lugar de datos incompletos o vacíos.",
            en: "While profile data loads from the database, a skeleton placeholder is now displayed instead of incomplete or empty fields.",
          },
        ],
      },
      {
        heading: {
          es: "Desplazamiento Más Cuidado en Novedades y Misiones",
          en: "Smoother Scrolling in News & Missions",
        },
        paragraphs: [
          {
            es: "Ajustamos el desplazamiento en el celular dentro de Novedades, Misiones e Insignias para que la pantalla no se pase de largo ni deje espacios vacíos arriba o abajo al llegar al final.",
            en: "We refined mobile scrolling inside News, Missions, and Badges so the view doesn't pull past the edges or leave empty gaps at the top or bottom.",
          },
        ],
      },
      {
        heading: {
          es: "Progreso Semanal e Insignias a un Toque",
          en: "Weekly Progress & Badges at a Tap",
        },
        paragraphs: [
          {
            es: "En la pestaña de misiones semanales podés ver de un vistazo cuántos puntos llevás, cuándo se reinicia la semana y abrir la ventana de metas e insignias para reclamar las que ya alcanzaste.",
            en: "In the weekly missions tab, you can see your points at a glance, check when the week resets, and open the milestones & badges window to claim the ones you've reached.",
          },
        ],
      },
      {
        heading: {
          es: "Bug fixes",
          en: "Bug fixes",
        },
        paragraphs: [
          {
            es: "Corregimos un error en el modal de receta donde se veía una franja negra o la pantalla inferior recortada al abrirlo o cerrarlo, además de evitar que la página de atrás saltara o volviera al inicio de forma brusca.",
            en: "Fixed a bug in the recipe modal where a black area or clipped background screen appeared when opening or closing it, and stopped the underlying page from jumping or snapping back to the top.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-6-0",
    version: "0.6.0",
    title: {
      es: "Novedades Renovadas, Desafíos Semanales, Insignias y Marcos que Te Representan",
      en: "Refreshed News Hub, Weekly Challenges, Badges & Frames That Represent You",
    },
    date: "2026-12-03",
    summary: {
      es: "Lanzamos una nueva pestaña de novedades con misiones, desafíos semanales con puntos y recompensas, retos para lucir tu lado chef con insignias y títulos, y perfiles y notificaciones listos para mostrar lo que desbloqueás.",
      en: "We launched a refreshed news hub with missions, weekly challenges with points and rewards, chef milestones with badges and titles, and updated profiles and notifications to showcase everything you unlock.",
    },
    sections: [
      {
        heading: {
          es: "¿Por Qué Esta Actualización?",
          en: "Why This Update?",
        },
        paragraphs: [
          {
            es: "Queremos darte motivos nuevos para animarte a probar recetas, experimentar en la cocina y descubrir sabores distintos, con retos divertidos y recompensas pensadas para que cada cocinero sienta que su perfil realmente lo representa.",
            en: "We want to give you fresh ways to spark your curiosity in the kitchen, try new dishes, and enjoy challenges and rewards designed so your profile truly feels like you.",
          },
        ],
      },
      {
        heading: {
          es: "Novedades Rediseñadas y Nueva Sección de Misiones",
          en: "Redesigned News Hub & New Missions Section",
        },
        paragraphs: [
          {
            es: "Renovamos la pestaña de novedades para que sea más clara y visual, sumando una sección de misiones donde podés seguir tus avances y reclamar recompensas sin vueltas.",
            en: "We redesigned the news tab to make it cleaner and easier to browse, adding a dedicated missions section where you can track progress and claim rewards effortlessly.",
          },
        ],
      },
      {
        heading: {
          es: "Desafíos Semanales y Puntos para Recompensas",
          en: "Weekly Challenges & Points Toward Rewards",
        },
        paragraphs: [
          {
            es: "Sumamos un sistema de desafíos semanales para que vayas acumulando puntos semana a semana y desbloquees recompensas increíbles para personalizar tu perfil.",
            en: "We introduced weekly challenges so you can rack up points week after week and unlock awesome rewards for your profile.",
          },
        ],
      },
      {
        heading: {
          es: "Demostrá Tu Pasión por la Cocina: Insignias y Títulos",
          en: "Show Your Love for Cooking: Badges & Titles",
        },
        paragraphs: [
          {
            es: "Agregamos nuevos retos pensados para celebrar tu habilidad como cocinero y tus ganas de seguir aprendiendo: cumplilos para sumar insignias y títulos que podés coleccionar y lucir en tu perfil.",
            en: "We added new challenges celebrating your cooking skills and dedication to the craft—complete them to collect badges and titles that show off your style on your profile.",
          },
        ],
      },
      {
        heading: {
          es: "Notificaciones, Perfiles y Una App Más Fluida",
          en: "Notifications, Profiles & Smoother Motion",
        },
        paragraphs: [
          {
            es: "Actualizamos las notificaciones para avisarte cuando desbloquees un nuevo marco o insignia, y preparamos tanto tu perfil como el de otros usuarios para lucir marcos e insignias de forma clara.",
            en: "We updated notifications to alert you whenever you unlock a new frame or badge, and updated both your profile and other users' profiles so frames and badges shine.",
          },
          {
            es: "También pulimos detalles visuales, mejoramos el rendimiento y suavizamos las animaciones en distintas pantallas para que moverte por la app se sienta súper cómodo.",
            en: "We also polished the interface, boosted performance, and smoothed animations across views so navigating the app feels seamless.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-5-2",
    version: "0.5.2",
    title: {
      es: "Enlaces Directos, Compartir Recetas y Perfiles, y Nuevo Estilo en Comentarios",
      en: "Direct Links, Recipe & Profile Sharing, and Refreshed Comments UI",
    },
    date: "2026-12-02",
    summary: {
      es: "Sumamos URLs en vivo en el navegador para recetas y perfiles, compartir adaptado a iOS y PC, y un rediseño de comentarios con píldora de receta y animaciones más fluidas.",
      en: "We added live browser URLs for recipes and profiles, iOS- and desktop-aware sharing, and a refreshed comments experience with a recipe pill and smoother animations.",
    },
    sections: [
      {
        heading: {
          es: "Enlaces Directos y Compartir Recetas y Perfiles",
          en: "Direct Links & Sharing Recipes and Profiles",
        },
        paragraphs: [
          {
            es: "Ahora abrir una receta o visitar un perfil actualiza la dirección del navegador en tiempo real a /recipes/<id> o /profile/<username>, permitiendo entrar directo desde enlaces compartidos y navegar con el historial sin perder el hilo.",
            en: "Opening a recipe or viewing a profile now updates the browser URL live to /recipes/<id> or /profile/<username>, letting you jump straight in from shared links and navigate browser history smoothly.",
          },
          {
            es: "Agregamos la opción de compartir tanto en recetas como en perfiles: en iOS abre el menú nativo de compartir y en PC copia el enlace listo para enviar.",
            en: "We added sharing on both recipes and profiles: on iOS it opens the native share sheet, while on desktop it copies the link straight to your clipboard.",
          },
        ],
      },
      {
        heading: {
          es: "Comentarios con Píldora de Receta y Nueva UI",
          en: "Comments Recipe Pill & Refreshed UI",
        },
        paragraphs: [
          {
            es: "Renovamos la interfaz de comentarios incorporando una píldora de receta más clara y compacta para ubicar en todo momento de qué plato se está conversando.",
            en: "We refreshed the comments interface with a cleaner, more compact recipe pill so you always see which dish the thread belongs to.",
          },
          {
            es: "La nueva distribución visual hace que leer respuestas y participar en la conversación sea más cómodo y ordenado.",
            en: "The updated layout makes reading replies and joining the conversation cleaner and easier to follow.",
          },
        ],
      },
      {
        heading: {
          es: "Mayor Fluidez y Animaciones",
          en: "Smoother Motion & Animations",
        },
        paragraphs: [
          {
            es: "Ajustamos las transiciones y animaciones en modales y vistas para que abrir, cerrar y desplazarte por la app se sienta más ágil y natural.",
            en: "We tuned transitions and animations across modals and views so opening, closing, and scrolling feels more responsive and natural.",
          },
        ],
      },
      {
        heading: {
          es: "Notificaciones Más Cuidadas y Scroll Preciso",
          en: "Polished Notifications & Tighter Scroll",
        },
        paragraphs: [
          {
            es: "Actualizamos el cierre de notificaciones con un botón más cómodo al estilo iOS 26, alineado con el resto de la interfaz de la app.",
            en: "We updated the notifications close control with a cleaner iOS 26 button that matches the rest of the app's design language.",
          },
          {
            es: "También ajustamos el desplazamiento táctil en celular para que al llegar al tope superior no se pase del límite ni arrastre de más.",
            en: "We also refined mobile touch scrolling so pulling at the top edge stays right within the modal bounds without over-scrolling.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-5-1",
    version: "0.5.1",
    title: {
      es: "Nuevos Marcos y Misiones, Rendimiento y Pulido de UI",
      en: "New Frames & Missions, Performance & UI Polish",
    },
    date: "2026-12-02",
    summary: {
      es: "Sumamos más misiones y marcos con estilo propio, sincronización en tiempo real al abrir novedades y misiones, y mejoras de rendimiento y transiciones en perfiles.",
      en: "We added more missions and distinctive frames, live sync when opening News & Missions, and performance and transition upgrades across profiles.",
    },
    sections: [
      {
        heading: {
          es: "Nuevas Misiones y Marcos",
          en: "New Missions & Frames",
        },
        paragraphs: [
          {
            es: "Ampliamos las misiones activas con nuevos objetivos de comunidad y colección, acompañados de marcos con brillos y detalles ornamentales como coronas y hojas.",
            en: "We expanded active missions with fresh community and collection goals, paired with frames featuring glows and ornaments like crowns and leaves.",
          },
          {
            es: "Ahora el componente de avatar con marco se comparte entre tu perfil y el perfil de otros usuarios, evitando repeticiones y manteniendo la misma calidad visual en todas partes.",
            en: "The framed avatar component is now shared across your profile and other users' profiles, keeping visuals consistent while cutting duplication.",
          },
        ],
      },
      {
        heading: {
          es: "Sincronización al Abrir y Mejoras de Rendimiento",
          en: "Open-Time Sync & Performance Gains",
        },
        paragraphs: [
          {
            es: "Cada vez que abrís el modal de Novedades y Misiones se consultan nuevamente tus métricas y el estado real de tus recompensas reclamadas.",
            en: "Every time you open the News & Missions modal, your metrics and actual claimed reward status are refreshed.",
          },
          {
            es: "Optimizamos las cargas y consultas para que revisar misiones, editar tu perfil o visitar el perfil de otro usuario sea más ágil.",
            en: "We streamlined data fetching so checking missions, editing your profile, or viewing another user's profile feels snappier.",
          },
        ],
      },
      {
        heading: {
          es: "Mejoras de UI y Transiciones",
          en: "UI & Transition Polish",
        },
        paragraphs: [
          {
            es: "Incorporamos un estado de carga tipo skeleton en los perfiles de otros usuarios con un fade-in suave, evitando parpadeos con la vista anterior.",
            en: "We added a skeleton loading view for other users' profiles with a smooth fade-in, preventing brief flashes of the underlying screen.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-5-0",
    version: "0.5.0",
    title: {
      es: "Eventos, Misiones, Marcos Coleccionables y Mejoras de UI",
      en: "Events, Missions, Collectible Frames & UI Polish",
    },
    date: "2026-12-01",
    summary: {
      es: "Sumamos eventos y misiones por metas, marcos desbloqueables en el perfil, novedades más claras y ajustes de interfaz para que cada interacción se sienta más fluida.",
      en: "We added goal-based events and missions, unlockable profile frames, clearer patch notes, and UI refinements for a smoother everyday experience.",
    },
    sections: [
      {
        heading: {
          es: "Eventos y Misiones",
          en: "Events & Missions",
        },
        paragraphs: [
          {
            es: "Completá objetivos en distintas áreas de la app —como publicar recetas públicas, dar me gusta y seguir a otras personas— para avanzar en tus misiones.",
            en: "Complete goals across different areas of the app—such as publishing public recipes, giving likes, and following others—to progress through your missions.",
          },
          {
            es: "Cada vez que abrís el modal de Novedades y Misiones se actualiza tu progreso y se verifica qué recompensas ya tenés reclamadas.",
            en: "Whenever you open News & Missions, your progress refreshes and checks which rewards you have already claimed.",
          },
        ],
      },
      {
        heading: {
          es: "Marcos Desbloqueables y Coleccionables",
          en: "Unlockable & Collectible Frames",
        },
        paragraphs: [
          {
            es: "Reclamá marcos exclusivos al cumplir misiones y equipalos desde el modo de edición de tu perfil para darle estilo a tu avatar.",
            en: "Claim exclusive frames by completing missions and equip them in profile edit mode to give your avatar a signature look.",
          },
          {
            es: "En la edición de perfil podés ver todos los marcos: los desbloqueados aparecen listos para elegir y los que aún te faltan se muestran bloqueados.",
            en: "In profile edit mode, you can see all frames: unlocked ones are ready to select while remaining ones stay locked until earned.",
          },
        ],
      },
      {
        heading: {
          es: "Sección de Novedades y Perfil Más Personalizable",
          en: "News Hub & Deeper Profile Customization",
        },
        paragraphs: [
          {
            es: "Organizamos las notas del parche con artículos detallados y soporte bilingüe para que siempre leas las novedades en tu idioma.",
            en: "We organized patch notes into clear articles with bilingual support so you can always read updates in your chosen language.",
          },
          {
            es: "Tu perfil sigue sumando opciones para reflejar tu estilo culinario de forma clara y rápida.",
            en: "Your profile continues expanding with options to showcase your culinary identity clearly and effortlessly.",
          },
        ],
      },
      {
        heading: {
          es: "Ajustes de UI para Mejor Experiencia",
          en: "UI Refinements for a Smoother Experience",
        },
        paragraphs: [
          {
            es: "Perfeccionamos las transiciones, los encabezados con degradé y blur, y las alturas del modal para que navegar entre novedades, misiones y artículos sea más cómodo.",
            en: "We refined transitions, blur-fade headers, and modal sizing so moving between news, missions, and articles feels seamless.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-4-0",
    version: "0.4.0",
    title: {
      es: "Modo Oscuro, Temas Cítricos y Lista de Compras",
      en: "Dark Mode, Citrus Themes & Shopping Basket",
    },
    date: "2026-11-30",
    summary: {
      es: "Cuidá tu vista con el nuevo modo oscuro, personalizá la app con temas cítricos y organizá tus ingredientes con la nueva lista de compras inteligente.",
      en: "Ease eye strain with dark mode, customize the app with citrus themes, and organize ingredients with the smart shopping basket.",
    },
    sections: [
      {
        heading: {
          es: "Modo Oscuro",
          en: "Dark Mode",
        },
        paragraphs: [
          {
            es: "Ya podés cambiar entre apariencia clara y oscura en cualquier momento desde Configuración.",
            en: "Switch between light and dark appearance anytime from Settings.",
          },
          {
            es: "Es ideal para cocinar o revisar recetas con poca luz sin encandilarte y manteniendo todo legible.",
            en: "Great for cooking or checking recipes in low light without glare while keeping everything easy to read.",
          },
        ],
      },
      {
        heading: {
          es: "Temas Cítricos",
          en: "Citrus Themes",
        },
        paragraphs: [
          {
            es: "Al clásico Naranja original se suman dos nuevos estilos cítricos (Lima y Limón) que podés elegir en Configuración.",
            en: "Alongside the classic Original Orange, two new citrus styles (Lime and Lemon) are now available in Settings.",
          },
          {
            es: "Cada tema adapta los acentos visuales de la interfaz para que la app se sienta fresca y a tu gusto.",
            en: "Each theme adapts interface accents so the app feels fresh and tailored to your style.",
          },
        ],
      },
      {
        heading: {
          es: "Lista de Compras Inteligente",
          en: "Smart Shopping Basket",
        },
        paragraphs: [
          {
            es: "Pensamos la lista de compras para que ir al supermercado sea mucho más rápido y ordenado.",
            en: "We designed the shopping basket to make grocery runs faster and better organized.",
          },
          {
            es: "Podés sumar ingredientes de tus recetas o agregar ítems manuales, tildar lo que ya cargaste al carrito y tener siempre claro qué te falta sin anotar en papeles sueltos.",
            en: "Add ingredients from your recipes or type custom items, check off what you put in your cart, and keep track of what is left without loose notes.",
          },
        ],
      },
    ],
  },
  {
    id: "patch-0-3-0",
    version: "0.3.0",
    title: {
      es: "Rediseño de Interfaz, Banner, Intereses y Recetas Privadas",
      en: "UI Redesign, Banner, Interests & Private Recipes",
    },
    date: "2026-11-20",
    summary: {
      es: "Renovamos toda la experiencia visual de la app y sumamos más control sobre tu perfil y tus recetas: banner, intereses culinarios y visibilidad pública o privada.",
      en: "We refreshed the app's visual experience and added more control over your profile and recipes: banner, food interests, and public or private visibility.",
    },
    sections: [
      {
        heading: {
          es: "Rediseño de Interfaz y Home Más Dinámico",
          en: "UI Redesign & More Dynamic Home",
        },
        paragraphs: [
          {
            es: "Actualizamos el aspecto general de toda la app con transiciones más suaves, tarjetas más limpias y una navegación más intuitiva.",
            en: "We updated the overall look of the app with smoother transitions, cleaner cards, and more intuitive navigation.",
          },
          {
            es: "También renovamos el Home para que sea más intuitivo y muestre distintas propuestas más variadas y dinámicas al entrar.",
            en: "We also refreshed the Home screen to make it more intuitive and show varied, dynamic content as you browse.",
          },
        ],
      },
      {
        heading: {
          es: "Banner en el Perfil",
          en: "Profile Banner",
        },
        paragraphs: [
          {
            es: "Ahora podés subir una imagen de portada en tu perfil para darle tu propia identidad visual.",
            en: "You can now upload a cover banner to your profile to give it your own visual identity.",
          },
          {
            es: "Entrá a editar tu perfil, elegí una foto para el banner y guardá los cambios al instante.",
            en: "Open profile edit mode, pick an image for your banner, and save changes right away.",
          },
        ],
      },
      {
        heading: {
          es: "Intereses Culinarios",
          en: "Food Interests",
        },
        paragraphs: [
          {
            es: "Seleccioná tus categorías o comidas favoritas en tu perfil para contarle a la comunidad qué te gusta cocinar y comer.",
            en: "Pick your favorite categories or dishes on your profile to show the community what you love cooking and eating.",
          },
          {
            es: "Así tus amigos y seguidores pueden conocer tus gustos de un vistazo cuando visitan tu perfil.",
            en: "That way friends and followers can see your tastes at a glance when visiting your profile.",
          },
        ],
      },
      {
        heading: {
          es: "Recetas Públicas y Privadas",
          en: "Public & Private Recipes",
        },
        paragraphs: [
          {
            es: "Al crear una receta ahora podés decidir si querés compartirla de forma pública o guardarla como privada para vos.",
            en: "When creating a recipe, you can now choose whether to share it publicly or keep it private for yourself.",
          },
          {
            es: "¿Cambiaste de opinión más adelante? Podés modificar su visibilidad en cualquier momento incluso después de haberla publicado.",
            en: "Changed your mind later? You can update its visibility anytime even after publishing.",
          },
        ],
      },
    ],
  },
];