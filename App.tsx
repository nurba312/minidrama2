
import {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { SyntheticEvent } from 'react';
import { supabase } from './supabase';
import AdminEpisodes from './AdminEpisodes';
import PosterPicker, { preparePosterFile, posterCopy } from './PosterPicker';
import { parseIntroTiming, getIntroSkipTarget, getAutomaticIntroTarget } from './introTiming';
import type { IntroTiming } from './introTiming';
import {
  Home,
  Compass,
  Bookmark,
  User,
  Search,
  Play,
  Shuffle,
  Clock3,
  X,
  Globe2,
  ShieldCheck,
  Shield,
  Film,
  Users,
  Settings,
  ArrowLeft,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  Save,
  Megaphone,
  Volume2,
  ChevronDown,
  Maximize,
  RotateCcw,
  RotateCw,
  Check,
  Wallet
} from 'lucide-react';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: any;
    };
    Adsgram?: {
      init: (options: { blockId: string; debug?: boolean }) => {
        show: () => Promise<{ done: boolean; description: string; state: string; error: boolean }>;
        addEventListener: (event: string, callback: () => void) => void;
        removeEventListener: (event: string, callback: () => void) => void;
      };
    };
  }
}

const API_URL = 'https://minidrama2-1yfr.vercel.app';

type AppLanguage = 'ky' | 'ru' | 'en' | 'fr' | 'es';

const supportedLanguages: Array<{ code: AppLanguage; label: string; nativeName: string }> = [
  { code: 'ky', label: 'Кыргызча', nativeName: 'Кыргызча' },
  { code: 'ru', label: 'Русский', nativeName: 'Русский' },
  { code: 'en', label: 'English', nativeName: 'English' },
  { code: 'fr', label: 'Français', nativeName: 'Français' },
  { code: 'es', label: 'Español', nativeName: 'Español' }
];

const translations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    filterCountry: 'Өлкө',
    allCountries: 'Бардык өлкөлөр',
    filterYear: 'Жыл',
    allYears: 'Бардык жылдар',
    filterAudio: 'Үн тили',
    allAudio: 'Бардык үн тилдери',
    filterSubtitles: 'Субтитрлер',
    allSubtitles: 'Бардык субтитрлер',
    sortBy: 'Иреттөө',
    sortNewest: 'Жаңысы',
    sortRating: 'Жогорку рейтинг',
    sortTitle: 'Аталышы',
    allGenres: 'Баары', genreDrama: 'Драма', genreHorror: 'Коркунуч',
    home: 'Башкы бет', discover: 'Каталог', favorites: 'Тандалгандар', profile: 'Профиль',
    language: 'Тиркеме тили', guest: 'Конок көрүүчү', personalSpace: 'Сиздин жеке драма мейкиндигиңиз',
    verified: 'Telegram аккаунту ырасталды', verifying: 'Telegram аккаунту текшерилүүдө...',
    verifyFailed: 'Telegram текшерүүсү ишке ашкан жок. ANIKYRA тиркемесин Telegram аркылуу кайра ачыңыз.',
    premium: 'ANIKYRA Premium', premiumDescription: 'Бардык эпизоддорду ачып, окуяларды үзгүлтүксүз көрүңүз.',
    explore: 'Көрүү', adminPanel: 'Администратор панели', ownerAccess: 'Ээсинин мүмкүнчүлүгү',
    administratorAccess: 'Администратор мүмкүнчүлүгү', open: 'Ачуу', trending: 'Азыр популярдуу',
    watchlist: 'Көрүү тизмеңиз', search: 'Аниме издөө', loadingSeries: 'Сериалдар жүктөлүүдө...',
    unableLoad: 'Сериалдарды жүктөө мүмкүн болгон жок.', emptyWatchlist: 'Көрүү тизмеңиз бош.',
    noFavorites: 'Шартка туура келген тандалгандар жок.', noSeries: 'Сериалдар табылган жок.',
    episodes: 'эпизод', announcements: 'Жаңылыктар', featured: 'СУНУШТАЛГАН СЕРИАЛ · ЖАҢЫ',
    heroTitle: 'Көрүүнү улантууга шыктандырган окуялар.', heroDescription: 'Дүйнө жүзүндөгү кыска драмаларды көрүңүз.',
    startWatching: 'Көрө баштоо', removeFavorite: 'Тандалгандардан алып салуу',
    saveFavorite: 'Тандалгандарга кошуу', audio: 'Үн', subtitles: 'Субтитрлер',
    episode: 'Эпизод', freePreview: 'Акысыз көрүү', premiumSeries: 'Премиум сериал',
    loadingEpisode: 'Эпизод жүктөлүүдө...', unlockEpisode: 'Эпизодду ачуу',
    continueWatching: 'Көрүүнү улантуу', playEpisode: 'Эпизодду ойнотуу',
    maintenance: 'Техникалык тейлөө', backLater: 'Сураныч, кийинчерээк келиңиз. Түшүнгөнүңүз үчүн рахмат.'
  },
  ru: {
    filterCountry: 'Страна',
    allCountries: 'Все страны',
    filterYear: 'Год',
    allYears: 'Все годы',
    filterAudio: 'Язык озвучки',
    allAudio: 'Любая озвучка',
    filterSubtitles: 'Язык субтитров',
    allSubtitles: 'Любые субтитры',
    sortBy: 'Сортировка',
    sortNewest: 'Сначала новые',
    sortRating: 'По рейтингу',
    sortTitle: 'По названию',
    allGenres: 'Все', genreDrama: 'Драма', genreHorror: 'Ужасы',
    home: 'Главная', discover: 'Каталог', favorites: 'Избранное', profile: 'Профиль',
    language: 'Язык приложения', guest: 'Гость', personalSpace: 'Ваше личное пространство ANIKYRA',
    verified: 'Аккаунт Telegram подтверждён', verifying: 'Проверяем аккаунт Telegram...',
    verifyFailed: 'Не удалось проверить Telegram. Откройте ANIKYRA повторно через Telegram.',
    premium: 'ANIKYRA Premium', premiumDescription: 'Откройте все эпизоды и смотрите истории без ограничений.',
    explore: 'Подробнее', adminPanel: 'Панель администратора', ownerAccess: 'Доступ владельца',
    administratorAccess: 'Доступ администратора', open: 'Открыть', trending: 'Сейчас популярно',
    watchlist: 'Ваш список', search: 'Поиск аниме', loadingSeries: 'Загружаем сериалы...',
    unableLoad: 'Не удалось загрузить сериалы.', emptyWatchlist: 'Ваш список пока пуст.',
    noFavorites: 'Подходящих избранных сериалов нет.', noSeries: 'Сериалы не найдены.',
    episodes: 'эпизодов', announcements: 'Объявления', featured: 'РЕКОМЕНДУЕМ · НОВИНКА',
    heroTitle: 'Истории, от которых невозможно оторваться.', heroDescription: 'Откройте короткие драмы со всего мира.',
    startWatching: 'Начать просмотр', removeFavorite: 'Убрать из избранного',
    saveFavorite: 'Добавить в избранное', audio: 'Озвучка', subtitles: 'Субтитры',
    episode: 'Эпизод', freePreview: 'Бесплатный просмотр', premiumSeries: 'Премиум-сериал',
    loadingEpisode: 'Загрузка эпизода...', unlockEpisode: 'Открыть эпизод',
    continueWatching: 'Продолжить просмотр', playEpisode: 'Смотреть эпизод',
    maintenance: 'Техническое обслуживание', backLater: 'Пожалуйста, вернитесь позже. Спасибо за понимание.'
  },
  en: {
    filterCountry: 'Country',
    allCountries: 'All countries',
    filterYear: 'Year',
    allYears: 'All years',
    filterAudio: 'Audio language',
    allAudio: 'Any audio',
    filterSubtitles: 'Subtitle language',
    allSubtitles: 'Any subtitles',
    sortBy: 'Sort by',
    sortNewest: 'Newest first',
    sortRating: 'Top rated',
    sortTitle: 'Title',
    allGenres: 'All', genreDrama: 'Drama', genreHorror: 'Horror',
    home: 'Home', discover: 'Catalog', favorites: 'Favorites', profile: 'Profile',
    language: 'App language', guest: 'Guest viewer', personalSpace: 'Your personal drama space',
    verified: 'Telegram account verified', verifying: 'Verifying Telegram account...',
    verifyFailed: 'Telegram verification failed. Reopen ANIKYRA through Telegram.',
    premium: 'ANIKYRA Premium', premiumDescription: 'Unlock every episode and enjoy uninterrupted stories.',
    explore: 'Explore', adminPanel: 'Admin Panel', ownerAccess: 'Owner access',
    administratorAccess: 'Administrator access', open: 'Open', trending: 'Trending now',
    watchlist: 'Your watchlist', search: 'Search anime', loadingSeries: 'Loading series...',
    unableLoad: 'Unable to load series.', emptyWatchlist: 'Your watchlist is empty.',
    noFavorites: 'No matching favorites found.', noSeries: 'No series found.',
    episodes: 'episodes', announcements: 'Announcements', featured: 'FEATURED SERIES · NEW',
    heroTitle: 'Stories that keep you watching.', heroDescription: 'Discover bite-sized dramas from around the world.',
    startWatching: 'Start watching', removeFavorite: 'Remove from favorites',
    saveFavorite: 'Save to favorites', audio: 'Audio', subtitles: 'Subtitles',
    episode: 'Episode', freePreview: 'Free viewing', premiumSeries: 'Premium series',
    loadingEpisode: 'Loading episode...', unlockEpisode: 'Unlock episode',
    continueWatching: 'Continue watching', playEpisode: 'Play episode',
    maintenance: 'Under maintenance', backLater: 'Please come back later. Thank you for understanding.'
  },
  fr: {
    filterCountry: 'Pays',
    allCountries: 'Tous les pays',
    filterYear: 'Année',
    allYears: 'Toutes les années',
    filterAudio: 'Langue audio',
    allAudio: 'Toutes les langues audio',
    filterSubtitles: 'Langue des sous-titres',
    allSubtitles: 'Toutes les langues',
    sortBy: 'Trier par',
    sortNewest: 'Plus récentes',
    sortRating: 'Meilleure note',
    sortTitle: 'Titre',
    allGenres: 'Tout', genreDrama: 'Drame', genreHorror: 'Horreur',
    home: 'Accueil', discover: 'Catalogue', favorites: 'Favoris', profile: 'Profil',
    language: 'Langue de l’application', guest: 'Visiteur', personalSpace: 'Votre espace drama personnel',
    verified: 'Compte Telegram vérifié', verifying: 'Vérification du compte Telegram...',
    verifyFailed: 'Échec de la vérification Telegram. Rouvrez ANIKYRA depuis Telegram.',
    premium: 'ANIKYRA Premium', premiumDescription: 'Débloquez tous les épisodes et profitez des histoires sans interruption.',
    explore: 'Découvrir', adminPanel: 'Panneau administrateur', ownerAccess: 'Accès propriétaire',
    administratorAccess: 'Accès administrateur', open: 'Ouvrir', trending: 'Tendances',
    watchlist: 'Votre liste', search: 'Rechercher un anime', loadingSeries: 'Chargement des séries...',
    unableLoad: 'Impossible de charger les séries.', emptyWatchlist: 'Votre liste est vide.',
    noFavorites: 'Aucun favori correspondant.', noSeries: 'Aucune série trouvée.',
    episodes: 'épisodes', announcements: 'Annonces', featured: 'SÉRIE À LA UNE · NOUVEAU',
    heroTitle: 'Des histoires captivantes.', heroDescription: 'Découvrez des mini-dramas du monde entier.',
    startWatching: 'Regarder', removeFavorite: 'Retirer des favoris',
    saveFavorite: 'Ajouter aux favoris', audio: 'Audio', subtitles: 'Sous-titres',
    episode: 'Épisode', freePreview: 'Visionnage gratuit', premiumSeries: 'Série Premium',
    loadingEpisode: 'Chargement de l’épisode...', unlockEpisode: 'Débloquer l’épisode',
    continueWatching: 'Continuer', playEpisode: 'Lire l’épisode',
    maintenance: 'Maintenance', backLater: 'Veuillez revenir plus tard. Merci de votre compréhension.'
  },
  es: {
    filterCountry: 'País',
    allCountries: 'Todos los países',
    filterYear: 'Año',
    allYears: 'Todos los años',
    filterAudio: 'Idioma de audio',
    allAudio: 'Cualquier audio',
    filterSubtitles: 'Idioma de subtítulos',
    allSubtitles: 'Todos los subtítulos',
    sortBy: 'Ordenar por',
    sortNewest: 'Más recientes',
    sortRating: 'Mejor valoración',
    sortTitle: 'Título',
    allGenres: 'Todos', genreDrama: 'Drama', genreHorror: 'Terror',
    home: 'Inicio', discover: 'Catálogo', favorites: 'Favoritos', profile: 'Perfil',
    language: 'Idioma de la aplicación', guest: 'Usuario invitado', personalSpace: 'Tu espacio personal de dramas',
    verified: 'Cuenta de Telegram verificada', verifying: 'Verificando cuenta de Telegram...',
    verifyFailed: 'No se pudo verificar Telegram. Vuelve a abrir ANIKYRA desde Telegram.',
    premium: 'ANIKYRA Premium', premiumDescription: 'Desbloquea todos los episodios y disfruta de historias sin interrupciones.',
    explore: 'Explorar', adminPanel: 'Panel de administración', ownerAccess: 'Acceso del propietario',
    administratorAccess: 'Acceso de administrador', open: 'Abrir', trending: 'Tendencias',
    watchlist: 'Tu lista', search: 'Buscar anime', loadingSeries: 'Cargando series...',
    unableLoad: 'No se pudieron cargar las series.', emptyWatchlist: 'Tu lista está vacía.',
    noFavorites: 'No hay favoritos que coincidan.', noSeries: 'No se encontraron series.',
    episodes: 'episodios', announcements: 'Anuncios', featured: 'SERIE DESTACADA · NUEVA',
    heroTitle: 'Historias que te atrapan.', heroDescription: 'Descubre minidramas de todo el mundo.',
    startWatching: 'Ver ahora', removeFavorite: 'Quitar de favoritos',
    saveFavorite: 'Guardar en favoritos', audio: 'Audio', subtitles: 'Subtítulos',
    episode: 'Episodio', freePreview: 'Visualización gratuita', premiumSeries: 'Serie Premium',
    loadingEpisode: 'Cargando episodio...', unlockEpisode: 'Desbloquear episodio',
    continueWatching: 'Seguir viendo', playEpisode: 'Reproducir episodio',
    maintenance: 'Mantenimiento', backLater: 'Vuelve más tarde. Gracias por tu comprensión.'
  }
};


const extraTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    guest: 'Конок көрүүчү', adminPanel: 'Администратор панели', ownerAccess: 'Ээсинин мүмкүнчүлүгү',
    administratorAccess: 'Администратор мүмкүнчүлүгү', checkingAdmin: 'Администратор мүмкүнчүлүгү текшерилүүдө...',
    checkingPlatform: 'Платформанын абалы текшерилүүдө...', announcements: 'Жаңылыктар',
    news: 'Жаңылыктар', newEpisodes: 'Жаңы эпизоддор', maintenanceCategory: 'Техникалык тейлөө',
    management: 'Башкаруу', series: 'Сериалдар', contentManagement: 'Контентти башкаруу',
    openSection: 'Бөлүмдү ачуу', episodesLabel: 'Эпизоддор', videoSubtitles: 'Видео жана субтитрлер',
    statistics: 'Статистика', viewerActivity: 'Көрүүчүлөр жана контент активдүүлүгү',
    openStatistics: 'Статистиканы ачуу', administrators: 'Администраторлор',
    accessManagement: 'Мүмкүнчүлүктөрдү башкаруу', systemSettings: 'Системанын жөндөөлөрү',
    platformOverview: 'Платформанын абалы жана активдүүлүк', openSettings: 'Жөндөөлөрдү ачуу',
    yourPermissions: 'Сиздин укуктарыңыз', ownerFullAccess: 'Ээсинин толук мүмкүнчүлүгү. Сиз платформаны, администраторлорду жана системанын жөндөөлөрүн башкара аласыз.',
    checking: 'Текшерилүүдө...', refreshAccess: 'Мүмкүнчүлүктү жаңылоо',
    start: 'Башталышы', end: 'Аякташы', notSpecified: 'Көрсөтүлгөн эмес'
  },
  ru: {
    checkingAdmin: 'Проверяем права администратора...', checkingPlatform: 'Проверяем состояние платформы...',
    news: 'Новости', newEpisodes: 'Новые эпизоды', maintenanceCategory: 'Техобслуживание',
    management: 'Управление', series: 'Сериалы', contentManagement: 'Управление контентом',
    openSection: 'Открыть раздел', episodesLabel: 'Эпизоды', videoSubtitles: 'Видео и субтитры',
    statistics: 'Статистика', viewerActivity: 'Зрители и активность контента',
    openStatistics: 'Открыть статистику', administrators: 'Администраторы',
    accessManagement: 'Управление доступом', systemSettings: 'Настройки системы',
    platformOverview: 'Обзор платформы и активность', openSettings: 'Открыть настройки',
    yourPermissions: 'Ваши права', ownerFullAccess: 'Полный доступ владельца. Вы можете управлять платформой, администраторами и настройками системы.',
    checking: 'Проверка...', refreshAccess: 'Обновить доступ',
    start: 'Начало', end: 'Окончание', notSpecified: 'Не указано'
  },
  en: {
    checkingAdmin: 'Checking administrator access...', checkingPlatform: 'Checking platform status...',
    news: 'News', newEpisodes: 'New episodes', maintenanceCategory: 'Maintenance',
    management: 'Management', series: 'Series', contentManagement: 'Content management',
    openSection: 'Open section', episodesLabel: 'Episodes', videoSubtitles: 'Videos and subtitles',
    statistics: 'Statistics', viewerActivity: 'Viewers and content activity',
    openStatistics: 'Open statistics', administrators: 'Administrators',
    accessManagement: 'Access management', systemSettings: 'System settings',
    platformOverview: 'Platform overview and activity', openSettings: 'Open settings',
    yourPermissions: 'Your permissions', ownerFullAccess: 'Full owner access. You can manage the platform, administrators, and system settings.',
    checking: 'Checking...', refreshAccess: 'Refresh access',
    start: 'Start', end: 'End', notSpecified: 'Not specified'
  },
  fr: {
    checkingAdmin: 'Vérification des droits administrateur...', checkingPlatform: 'Vérification de l’état de la plateforme...',
    news: 'Actualités', newEpisodes: 'Nouveaux épisodes', maintenanceCategory: 'Maintenance',
    management: 'Gestion', series: 'Séries', contentManagement: 'Gestion du contenu',
    openSection: 'Ouvrir la section', episodesLabel: 'Épisodes', videoSubtitles: 'Vidéos et sous-titres',
    statistics: 'Statistiques', viewerActivity: 'Audience et activité du contenu',
    openStatistics: 'Ouvrir les statistiques', administrators: 'Administrateurs',
    accessManagement: 'Gestion des accès', systemSettings: 'Paramètres système',
    platformOverview: 'Vue d’ensemble et activité', openSettings: 'Ouvrir les paramètres',
    yourPermissions: 'Vos autorisations', ownerFullAccess: 'Accès complet du propriétaire. Vous pouvez gérer la plateforme, les administrateurs et les paramètres système.',
    checking: 'Vérification...', refreshAccess: 'Actualiser les accès',
    start: 'Début', end: 'Fin', notSpecified: 'Non indiqué'
  },
  es: {
    checkingAdmin: 'Comprobando los permisos de administrador...', checkingPlatform: 'Comprobando el estado de la plataforma...',
    news: 'Noticias', newEpisodes: 'Nuevos episodios', maintenanceCategory: 'Mantenimiento',
    management: 'Administración', series: 'Series', contentManagement: 'Gestión de contenido',
    openSection: 'Abrir sección', episodesLabel: 'Episodios', videoSubtitles: 'Vídeos y subtítulos',
    statistics: 'Estadísticas', viewerActivity: 'Audiencia y actividad del contenido',
    openStatistics: 'Abrir estadísticas', administrators: 'Administradores',
    accessManagement: 'Gestión de acceso', systemSettings: 'Configuración del sistema',
    platformOverview: 'Resumen y actividad de la plataforma', openSettings: 'Abrir configuración',
    yourPermissions: 'Tus permisos', ownerFullAccess: 'Acceso completo del propietario. Puedes administrar la plataforma, los administradores y la configuración del sistema.',
    checking: 'Comprobando...', refreshAccess: 'Actualizar acceso',
    start: 'Inicio', end: 'Fin', notSpecified: 'No especificado'
  }
};


const homeProfileTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    watchedEpisodes: 'Көрүлгөн эпизоддор жана аккаунт жөндөөлөрү бул жерде көрсөтүлөт.',
    announcementsTitle: 'Жаңылыктар', announcementAudience: 'Жаңылыктар жана көрүүчүлөр үчүн билдирүүлөр',
    premiumTag: 'ПРЕМИУМ', removeFavoriteLabel: 'Тандалгандардан алып салуу', saveFavoriteLabel: 'Тандалгандарга кошуу',
    adminError: 'Администратор катасы', paymentsLater: 'Premium жазылуусун Telegram Stars аркылуу сатып алсаңыз болот.',
    premiumCheckout: 'Premium сатып алуу үчүн Профиль бөлүмүн ачып, жазылуу мөөнөтүн тандаңыз.',
    selectedForYou: 'СИЗ ҮЧҮН ТАНДАЛДЫ', allSeries: 'Бардык сериалдар', selectedEpisodes: 'ЭПИЗОД',
    topRatedShelf: 'ЭҢ ЖОГОРКУ РЕЙТИНГ',
    newReleasesShelf: 'ЖАҢЫ СЕРИАЛДАР',
    popularNowShelf: 'АЗЫР ПОПУЛЯРДУУ',
    topRatedTitle: 'Жогорку рейтинг',
    newReleasesTitle: 'Жаңы сериалдар',
    myLibrary: 'Менин китепканам',
    favoriteSeries: 'Тандалган сериалдар',
    watchHistory: 'Көрүү тарыхы',
    continueWatching: 'Көрүүнү улантуу',
    episodeLabel: 'Эпизод',
    browseCatalog: 'Каталогду ачуу',
    emptyHistory: 'Көрүү тарыхыңыз азырынча бош.',
    yourFavorites: 'Сакталган сериалдарыңыз ушул жерде.',
    profileHint: 'Сүйүктүү сериалдарыңызды сактап, көрүүнү каалаган жериңизден улантыңыз.',
  },
  ru: {
    watchedEpisodes: 'Просмотренные эпизоды и настройки аккаунта будут отображаться здесь.',
    announcementsTitle: 'Объявления', announcementAudience: 'Новости и сообщения для зрителей',
    premiumTag: 'ПРЕМИУМ', removeFavoriteLabel: 'Убрать из избранного', saveFavoriteLabel: 'Добавить в избранное',
    adminError: 'Ошибка администратора', paymentsLater: 'Подписку Premium можно оформить через Telegram Stars.',
    premiumCheckout: 'Чтобы оформить Premium, откройте раздел «Профиль» и выберите срок подписки.',
    selectedForYou: 'ПОДОБРАНО ДЛЯ ВАС', allSeries: 'Все сериалы', selectedEpisodes: 'ЭПИЗОДОВ',
    topRatedShelf: 'ВЫСОКИЙ РЕЙТИНГ',
    newReleasesShelf: 'СВЕЖИЕ ПРЕМЬЕРЫ',
    popularNowShelf: 'СЕЙЧАС СМОТРЯТ',
    topRatedTitle: 'Высокий рейтинг',
    newReleasesTitle: 'Новинки',
    myLibrary: 'Моя библиотека',
    favoriteSeries: 'Избранные сериалы',
    watchHistory: 'История просмотров',
    continueWatching: 'Продолжить просмотр',
    episodeLabel: 'Эпизод',
    browseCatalog: 'Открыть каталог',
    emptyHistory: 'История просмотров пока пуста.',
    yourFavorites: 'Здесь будут ваши сохранённые сериалы.',
    profileHint: 'Сохраняйте любимые сериалы и продолжайте просмотр с того места, где остановились.',
  },
  en: {
    watchedEpisodes: 'Watched episodes and account settings will appear here.',
    announcementsTitle: 'Announcements', announcementAudience: 'News and messages for viewers',
    premiumTag: 'PREMIUM', removeFavoriteLabel: 'Remove from favorites', saveFavoriteLabel: 'Save to favorites',
    adminError: 'Admin error', paymentsLater: 'Premium subscriptions can be purchased with Telegram Stars.',
    premiumCheckout: 'To get Premium, open Profile and choose a subscription period.',
    selectedForYou: 'HANDPICKED FOR YOU', allSeries: 'All series', selectedEpisodes: 'EPISODES',
    topRatedShelf: 'TOP RATED',
    newReleasesShelf: 'FRESH RELEASES',
    popularNowShelf: 'TRENDING NOW',
    topRatedTitle: 'Top rated',
    newReleasesTitle: 'New releases',
    myLibrary: 'My library',
    favoriteSeries: 'Favorite series',
    watchHistory: 'Watch history',
    continueWatching: 'Continue watching',
    episodeLabel: 'Episode',
    browseCatalog: 'Browse catalog',
    emptyHistory: 'Your watch history is empty for now.',
    yourFavorites: 'Your saved series will appear here.',
    profileHint: 'Save your favorite series and pick up where you left off.',
  },
  fr: {
    watchedEpisodes: 'Les épisodes regardés et les paramètres du compte apparaîtront ici.',
    announcementsTitle: 'Annonces', announcementAudience: 'Actualités et messages destinés aux spectateurs',
    premiumTag: 'PREMIUM', removeFavoriteLabel: 'Retirer des favoris', saveFavoriteLabel: 'Ajouter aux favoris',
    adminError: 'Erreur administrateur', paymentsLater: 'Les abonnements Premium peuvent être achetés avec Telegram Stars.',
    premiumCheckout: 'Pour obtenir Premium, ouvrez Profil et choisissez une durée d’abonnement.',
    selectedForYou: 'SÉLECTIONNÉ POUR VOUS', allSeries: 'Toutes les séries', selectedEpisodes: 'ÉPISODES',
    topRatedShelf: 'LES MIEUX NOTÉES',
    newReleasesShelf: 'NOUVEAUTÉS',
    popularNowShelf: 'TENDANCE',
    topRatedTitle: 'Les mieux notées',
    newReleasesTitle: 'Nouveautés',
    myLibrary: 'Ma bibliothèque',
    favoriteSeries: 'Séries favorites',
    watchHistory: 'Historique',
    continueWatching: 'Reprendre le visionnage',
    episodeLabel: 'Épisode',
    browseCatalog: 'Ouvrir le catalogue',
    emptyHistory: 'Votre historique est encore vide.',
    yourFavorites: 'Vos séries enregistrées apparaîtront ici.',
    profileHint: 'Enregistrez vos séries préférées et reprenez là où vous en étiez.',
  },
  es: {
    watchedEpisodes: 'Los episodios vistos y la configuración de la cuenta aparecerán aquí.',
    announcementsTitle: 'Anuncios', announcementAudience: 'Noticias y mensajes para los espectadores',
    premiumTag: 'PREMIUM', removeFavoriteLabel: 'Quitar de favoritos', saveFavoriteLabel: 'Guardar en favoritos',
    adminError: 'Error de administrador', paymentsLater: 'Las suscripciones Premium se pueden comprar con Telegram Stars.',
    premiumCheckout: 'Para obtener Premium, abre Perfil y elige la duración de la suscripción.',
    selectedForYou: 'SELECCIONADO PARA TI', allSeries: 'Todas las series', selectedEpisodes: 'EPISODIOS'
  }
};


const adminTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    back: 'Артка', addAdministrator: 'Администратор кошуу', displayName: 'Көрсөтүлүүчү аты',
    enterTelegramId: 'Telegram ID киргизиңиз', enterAdminName: 'Администратордун атын киргизиңиз',
    adding: 'Кошулууда...', currentAdministrators: 'Учурдагы администраторлор',
    loadingAdministrators: 'Администраторлор жүктөлүүдө...', noAdministrators: 'Администраторлор табылган жок.',
    added: 'Кошулган:', unknown: 'Белгисиз', onlyOwnerAdmins: 'Администраторлорду ээси гана кошо же өчүрө алат. Ээсинин аккаунтун бул жерден өчүрүүгө болбойт.',
    seriesManagement: 'Анимени башкаруу', addManageContent: 'ANIKYRA контентин кошуу жана башкаруу',
    editSeries: 'Анимени түзөтүү', addSeries: 'Аниме кошуу', seriesTitle: 'Анименин аталышы',
    description: 'Сүрөттөмө', posterLink: 'Постердин шилтемеси', episodeCount: 'Эпизоддордун саны',
    genre: 'Жанр', languageLabel: 'Тил', audioLanguage: 'Үн тили', subtitleLanguage: 'Субтитр тили',
    releaseYear: 'Чыккан жылы', rating: 'Рейтинг (0–10)', status: 'Статус', published: 'Жарыяланган',
    draft: 'Долбоор', comingSoon: 'Жакында', completed: 'Аяктаган', country: 'Өлкө',
    ageRating: 'Жаш курак рейтинги', premiumSeriesLabel: 'Премиум сериал', saving: 'Сакталууда...',
    saveChanges: 'Өзгөртүүлөрдү сактоо', createSeries: 'Аниме түзүү', cancelEditing: 'Түзөтүүнү токтотуу',
    existingSeries: 'Учурдагы сериалдар', loadingSeriesAdmin: 'Сериалдар жүктөлүүдө...',
    noSeriesAdmin: 'Сериалдар табылган жок.', episodesWord: 'эпизод', onlyAdminsEdit: 'Администраторлор сериалдарды түзүп жана түзөтө алышат. Сериалдарды ээси гана өчүрө алат.',
    adminRequired: 'Администратор мүмкүнчүлүгү талап кылынат', noAdminRights: 'Telegram аккаунтуңузда администратор укуктары жок.',
    ownerManagement: 'ЭЭСИНИН БАШКАРУУСУ', systemSettingsTitle: 'Системанын жөндөөлөрү',
    systemOverview: 'ANIKYRA платформасынын абалы жана акыркы аракеттер', loadingSystem: 'Система маалыматы жүктөлүүдө...',
    systemStatus: 'Системанын абалы', working: 'Иштеп жатат', notWorking: 'Иштебей жатат',
    connected: 'Туташкан', error: 'Ката', videoStorage: 'Видео сактагыч',
    maintenanceMode: 'Техникалык тейлөө режими', maintenanceDescription: 'Көрүүчүлөр тейлөө барагын көрүшөт. Ээлер жана администраторлор панелге жана видео жүктөөгө кире алышат.',
    loadingSettings: 'Жөндөөлөр жүктөлүүдө...', enableMaintenance: 'Техникалык тейлөөнү күйгүзүү',
    viewerMessage: 'Көрүүчүлөр үчүн билдирүү', maintenanceStart: 'Тейлөөнүн башталышы',
    maintenanceEnd: 'Тейлөөнүн аякташы', totalSeries: 'Жалпы сериалдар', totalEpisodes: 'Жалпы эпизоддор',
    latestActions: 'Акыркы аракеттер', noActions: 'Азырынча аракеттер жок.',
    ownerOnlyRead: 'Бул бөлүм платформа ээсине гана жеткиликтүү. Маалымат көрүү үчүн гана.',
    savingMaintenance: 'Сакталууда...', saveMaintenance: 'Тейлөө режимин сактоо',
    analyticsOwner: 'ЭЭСИНИН АНАЛИТИКАСЫ', statisticsTitle: 'Статистика',
    viewingActivity: 'Көрүүлөр боюнча платформанын активдүүлүгү', loadingStatistics: 'Статистика жүктөлүүдө...',
    knownViewers: 'Белгилүү көрүүчүлөр', active7: 'Акыркы 7 күндөгү активдүү көрүүчүлөр',
    active30: 'Акыркы 30 күндөгү активдүү көрүүчүлөр', savedPositions: 'Сакталган көрүү позициялары',
    favoritesCount: 'Тандалгандар', totalVideoStarts: 'Видео баштоолордун жалпы саны',
    uniqueViewers: 'Уникалдуу көрүүчүлөр', viewingDynamics: 'Көрүүлөрдүн динамикасы',
    days7: '7 күн', days30: '30 күн', videoStarts7: 'Акыркы 7 күндөгү видео баштоолордун саны.',
    dailyVideoStarts30: 'Акыркы 30 күндөгү күнүмдүк видео баштоолор.',
    episodeViews: 'Эпизоддордун көрүүлөрү', noVideoStarts: 'Азырынча видео баштоолор жок.',
    episodePopularity: 'Эпизоддордун популярдуулугу', starts: 'Баштоолор',
    episodeChart: 'Эпизоддордун баштоолор диаграммасы', episodeChartNote: 'Ар бир тилкенин астында эпизод номери көрсөтүлгөн. Эң көп көрүлгөн 8 эпизодго чейин көрсөтүлөт.',
    seriesPopularity: 'Сериалдардын популярдуулугу', noSeriesViews: 'Сериал көрүүлөрү боюнча маалымат азырынча жок.',
    viewersBySeries: 'Сериалдар боюнча көрүүчүлөр', viewers: 'Көрүүчүлөр',
    seriesChart: 'Сериалдар боюнча көрүүчүлөр диаграммасы', viewerShort: 'көрүүчү',
    playTrackingNote: 'Кирген көрүүчү эпизодду көрө баштаганда эсептелет. Бир ачык сессиядагы кайталап баштоо бир жолу эсептелет.',
    backAdmin: 'Администратор панелине кайтуу', contentManagementTitle: 'КОНТЕНТТИ БАШКАРУУ',
    announcementsManagement: 'ANIKYRA жарыяларын түзүү, жарыялоо жана башкаруу',
    editAnnouncement: 'Жарыяны түзөтүү', newAnnouncement: 'Жаңы жарыя', announcementTitle: 'Аталышы',
    announcementExample: 'Мисалы: Жаңы сериал жеткиликтүү', announcementText: 'Жарыянын тексти',
    writeViewerMessage: 'Көрүүчүлөр үчүн билдирүү жазыңыз...', category: 'Категория',
    announcementStatus: 'Статус', startDisplay: 'Көрсөтүүнүн башталышы (милдеттүү эмес)',
    endDisplay: 'Көрсөтүүнүн аякташы (милдеттүү эмес)', cancelEdit: 'Түзөтүүнү жокко чыгаруу',
    allAnnouncements: 'Бардык жарыялар', refresh: 'Жаңылоо', loadingAnnouncements: 'Жарыялар жүктөлүүдө...',
    noAnnouncements: 'Азырынча жарыялар жок.', publishedStatus: 'ЖАРЫЯЛАНДЫ', draftStatus: 'ДОЛБООР',
    edit: 'Түзөтүү', deleting: 'Өчүрүлүүдө...', delete: 'Өчүрүү',
    announcementPermissions: 'Ээлер жана кадимки администраторлор жарыяларды башкарууда бирдей укуктарга ээ.',
    accountAccess: 'Аккаунтка кирүү', name: 'Аты', role: 'Ролу', confirmed: 'Ырасталды',
    openSection: 'Бөлүмдү ачуу', remove: 'Өчүрүү', refreshSystem: 'Системанын маалыматын жаңылоо',
    refreshSeries: 'Сериалдарды жаңылоо', refreshAdministrators: 'Администраторлорду жаңылоо',
    topRatedShelf: 'MEJOR VALORADAS',
    newReleasesShelf: 'ESTRENOS RECIENTES',
    popularNowShelf: 'TENDENCIAS',
    topRatedTitle: 'Mejor valoradas',
    newReleasesTitle: 'Novedades',
    myLibrary: 'Mi biblioteca',
    favoriteSeries: 'Series favoritas',
    watchHistory: 'Historial',
    continueWatching: 'Seguir viendo',
    episodeLabel: 'Episodio',
    browseCatalog: 'Abrir catálogo',
    emptyHistory: 'Tu historial está vacío por ahora.',
    yourFavorites: 'Aquí aparecerán tus series guardadas.',
    profileHint: 'Guarda tus series favoritas y continúa donde lo dejaste.',
  },
  ru: {
    back: 'Назад', addAdministrator: 'Добавить администратора', displayName: 'Отображаемое имя',
    enterTelegramId: 'Введите Telegram ID', enterAdminName: 'Введите имя администратора',
    adding: 'Добавление...', currentAdministrators: 'Текущие администраторы',
    loadingAdministrators: 'Загрузка администраторов...', noAdministrators: 'Администраторы не найдены.',
    added: 'Добавлен:', unknown: 'Неизвестно', onlyOwnerAdmins: 'Только владелец может добавлять и удалять администраторов. Аккаунт владельца нельзя удалить здесь.',
    seriesManagement: 'Управление аниме', addManageContent: 'Добавление и управление контентом ANIKYRA',
    editSeries: 'Редактировать аниме', addSeries: 'Добавить аниме', seriesTitle: 'Название аниме',
    description: 'Описание', posterLink: 'Ссылка на постер', episodeCount: 'Количество эпизодов',
    genre: 'Жанр', languageLabel: 'Язык', audioLanguage: 'Язык озвучки', subtitleLanguage: 'Язык субтитров',
    releaseYear: 'Год выпуска', rating: 'Рейтинг (0–10)', status: 'Статус', published: 'Опубликован',
    draft: 'Черновик', comingSoon: 'Скоро', completed: 'Завершён', country: 'Страна',
    ageRating: 'Возрастной рейтинг', premiumSeriesLabel: 'Премиум-сериал', saving: 'Saving...',
    saveChanges: 'Сохранить изменения', createSeries: 'Создать аниме', cancelEditing: 'Отменить редактирование',
    existingSeries: 'Существующие сериалы', loadingSeriesAdmin: 'Загрузка сериалов...',
    noSeriesAdmin: 'Сериалы не найдены.', episodesWord: 'эпизодов', onlyAdminsEdit: 'Администраторы могут создавать и редактировать сериалы. Удалять сериалы может только владелец.',
    adminRequired: 'Требуется доступ администратора', noAdminRights: 'У вашей учётной записи Telegram нет прав администратора.',
    ownerManagement: 'Управление владельца', systemSettingsTitle: 'Настройки системы',
    systemOverview: 'Обзор платформы ANIKYRA и последние действия', loadingSystem: 'Загрузка системы...',
    systemStatus: 'Состояние системы', working: 'Работает', notWorking: 'Не работает',
    connected: 'Подключено', error: 'Ошибка', videoStorage: 'Видеохранилище',
    maintenanceMode: 'Режим технического обслуживания', maintenanceDescription: 'Временно ограничить доступ к приложению для технических работ',
    loadingSettings: 'Загрузка настроек...', enableMaintenance: 'Включить техобслуживание',
    viewerMessage: 'Сообщение для зрителей', maintenanceStart: 'Начало обслуживания',
    maintenanceEnd: 'Окончание обслуживания', totalSeries: 'Всего сериалов', totalEpisodes: 'Всего эпизодов',
    latestActions: 'Последние действия', noActions: 'Действий пока нет.',
    ownerOnlyRead: 'Этот раздел доступен только владельцу.',
    savingMaintenance: 'Сохранение...', saveMaintenance: 'Сохранить настройки обслуживания',
    analyticsOwner: 'Аналитика владельца', statisticsTitle: 'Статистика',
    viewingActivity: 'Активность платформы по данным просмотров', loadingStatistics: 'Загрузка статистики...',
    knownViewers: 'Известные зрители', active7: 'Активные зрители · 7 дней',
    active30: 'Активные зрители · 30 дней', savedPositions: 'Сохранённые позиции просмотра',
    favoritesCount: 'Избранное', totalVideoStarts: 'Всего запусков видео',
    uniqueViewers: 'Уникальные зрители', viewingDynamics: 'Динамика просмотров',
    days7: '7 дней', days30: '30 дней', videoStarts7: 'Запуски видео за 7 дней',
    dailyVideoStarts30: 'Ежедневные запуски видео за 30 дней',
    episodeViews: 'Просмотры эпизодов', noVideoStarts: 'Запусков видео пока нет.',
    episodePopularity: 'Популярность эпизодов', starts: 'Запуски',
    episodeChart: 'Столбчатая диаграмма запусков эпизодов', episodeChartNote: 'Количество запусков по эпизодам',
    seriesPopularity: 'Популярность сериалов', noSeriesViews: 'Данных о просмотрах сериалов пока нет.',
    viewersBySeries: 'Зрители по сериалам', viewers: 'Зрители',
    seriesChart: 'Столбчатая диаграмма зрителей по сериалам', viewerShort: 'зр.',
    playTrackingNote: 'Данные основаны на зарегистрированных запусках видео.',
    backAdmin: 'Назад в панель администратора', contentManagementTitle: 'УПРАВЛЕНИЕ КОНТЕНТОМ',
    announcementsManagement: 'Управление объявлениями',
    editAnnouncement: 'Редактировать объявление', newAnnouncement: 'Новое объявление', announcementTitle: 'Заголовок',
    announcementExample: 'Например: Новый сериал уже доступен', announcementText: 'Текст объявления',
    writeViewerMessage: 'Напишите сообщение для зрителей...', category: 'Категория',
    announcementStatus: 'Статус', startDisplay: 'Начало показа (необязательно)',
    endDisplay: 'Окончание показа (необязательно)', cancelEdit: 'Отменить редактирование',
    allAnnouncements: 'Все объявления', refresh: 'Обновить', loadingAnnouncements: 'Загрузка объявлений...',
    noAnnouncements: 'Объявлений пока нет.', publishedStatus: 'ОПУБЛИКОВАНО', draftStatus: 'ЧЕРНОВИК',
    edit: 'Изменить', deleting: 'Удаление...', delete: 'Удалить',
    announcementPermissions: 'Управление объявлениями доступно администраторам.',
    accountAccess: 'Доступ к аккаунту', name: 'Имя', role: 'Роль', confirmed: 'Подтверждён',
    openSection: 'Открыть раздел', remove: 'Удалить', refreshSystem: 'Обновить сведения о системе',
    refreshSeries: 'Обновить сериалы', refreshAdministrators: 'Обновить администраторов'
  },
  en: {
    back: 'Back', addAdministrator: 'Add administrator', displayName: 'Display name',
    enterTelegramId: 'Enter Telegram ID', enterAdminName: 'Enter administrator name',
    adding: 'Adding...', currentAdministrators: 'Current administrators',
    loadingAdministrators: 'Loading administrators...', noAdministrators: 'No administrators found.',
    added: 'Added:', unknown: 'Unknown', onlyOwnerAdmins: 'Only the owner can add or remove administrators. The owner account cannot be removed here.',
    seriesManagement: 'Anime management', addManageContent: 'Add and manage ANIKYRA content',
    editSeries: 'Edit anime', addSeries: 'Add anime', seriesTitle: 'Anime title',
    description: 'Description', posterLink: 'Poster URL', episodeCount: 'Number of episodes',
    genre: 'Genre', languageLabel: 'Language', audioLanguage: 'Audio language', subtitleLanguage: 'Subtitle language',
    releaseYear: 'Release year', rating: 'Rating (0–10)', status: 'Status', published: 'Published',
    draft: 'Draft', comingSoon: 'Coming soon', completed: 'Completed', country: 'Country',
    ageRating: 'Age rating', premiumSeriesLabel: 'Premium series', saving: 'Saving...',
    saveChanges: 'Save changes', createSeries: 'Create anime', cancelEditing: 'Cancel editing',
    existingSeries: 'Existing series', loadingSeriesAdmin: 'Loading series...',
    noSeriesAdmin: 'No series found.', episodesWord: 'episodes', onlyAdminsEdit: 'Administrators can create and edit series. Only the owner can delete series.',
    adminRequired: 'Administrator access required', noAdminRights: 'Your Telegram account does not have administrator permissions.',
    ownerManagement: 'OWNER MANAGEMENT', systemSettingsTitle: 'System settings',
    systemOverview: 'ANIKYRA platform overview and recent activity', loadingSystem: 'Loading system information...',
    systemStatus: 'System status', working: 'Online', notWorking: 'Offline',
    connected: 'Connected', error: 'Error', videoStorage: 'Video storage',
    maintenanceMode: 'Maintenance mode', maintenanceDescription: 'Viewers will see the maintenance page. Owners and administrators will retain access to the panel and video uploads.',
    loadingSettings: 'Loading settings...', enableMaintenance: 'Enable maintenance',
    viewerMessage: 'Message for viewers', maintenanceStart: 'Maintenance start',
    maintenanceEnd: 'Maintenance end', totalSeries: 'Total series', totalEpisodes: 'Total episodes',
    latestActions: 'Recent activity', noActions: 'No activity yet.',
    ownerOnlyRead: 'This section is available only to the platform owner. Information is read-only.',
    savingMaintenance: 'Saving...', saveMaintenance: 'Save maintenance settings',
    analyticsOwner: 'OWNER ANALYTICS', statisticsTitle: 'Statistics',
    viewingActivity: 'Platform activity based on viewing data', loadingStatistics: 'Loading statistics...',
    knownViewers: 'Known viewers', active7: 'Active viewers · 7 days',
    active30: 'Active viewers · 30 days', savedPositions: 'Saved watch positions',
    favoritesCount: 'Favorites', totalVideoStarts: 'Total video starts',
    uniqueViewers: 'Unique viewers', viewingDynamics: 'Viewing activity',
    days7: '7 days', days30: '30 days', videoStarts7: 'Video starts over the last 7 days.',
    dailyVideoStarts30: 'Daily video starts over the last 30 days.',
    episodeViews: 'Episode views', noVideoStarts: 'No video starts yet.',
    episodePopularity: 'Episode popularity', starts: 'Starts',
    episodeChart: 'Episode starts bar chart', episodeChartNote: 'Episode numbers are shown below each bar. Up to 8 most-viewed episodes are displayed.',
    seriesPopularity: 'Series popularity', noSeriesViews: 'No series viewing data yet.',
    viewersBySeries: 'Viewers by series', viewers: 'Viewers',
    seriesChart: 'Viewers by series bar chart', viewerShort: 'viewers',
    playTrackingNote: 'A play is counted when an authenticated viewer starts an episode. Repeated starts within one open session count once.',
    backAdmin: 'Admin Panel', contentManagementTitle: 'CONTENT MANAGEMENT',
    announcementsManagement: 'Create, publish, and manage ANIKYRA announcements',
    editAnnouncement: 'Edit announcement', newAnnouncement: 'New announcement', announcementTitle: 'Title',
    announcementExample: 'For example: A new series is now available', announcementText: 'Announcement text',
    writeViewerMessage: 'Write a message for viewers...', category: 'Category',
    announcementStatus: 'Status', startDisplay: 'Display starts (optional)',
    endDisplay: 'Display ends (optional)', cancelEdit: 'Cancel editing',
    allAnnouncements: 'All announcements', refresh: 'Refresh', loadingAnnouncements: 'Loading announcements...',
    noAnnouncements: 'No announcements yet.', publishedStatus: 'PUBLISHED', draftStatus: 'DRAFT',
    edit: 'Edit', deleting: 'Deleting...', delete: 'Delete',
    announcementPermissions: 'Owners and regular administrators have the same announcement permissions.',
    accountAccess: 'Account access', name: 'Name', role: 'Role', confirmed: 'Verified',
    openSection: 'Open section', remove: 'Remove', refreshSystem: 'Refresh system overview',
    refreshSeries: 'Refresh series', refreshAdministrators: 'Refresh administrators'
  },
  fr: {
    back: 'Retour', addAdministrator: 'Ajouter un administrateur', displayName: 'Nom affiché',
    enterTelegramId: 'Saisissez l’identifiant Telegram', enterAdminName: 'Saisissez le nom de l’administrateur',
    adding: 'Ajout...', currentAdministrators: 'Administrateurs actuels',
    loadingAdministrators: 'Chargement des administrateurs...', noAdministrators: 'Aucun administrateur trouvé.',
    added: 'Ajouté :', unknown: 'Inconnu', onlyOwnerAdmins: 'Seul le propriétaire peut ajouter ou supprimer des administrateurs. Le compte propriétaire ne peut pas être supprimé ici.',
    seriesManagement: 'Gestion des animés', addManageContent: 'Ajouter et gérer le contenu ANIKYRA',
    editSeries: 'Modifier l’anime', addSeries: 'Ajouter un anime', seriesTitle: 'Titre de l’anime',
    description: 'Description', posterLink: 'URL de l’affiche', episodeCount: 'Nombre d’épisodes',
    genre: 'Genre', languageLabel: 'Langue', audioLanguage: 'Langue audio', subtitleLanguage: 'Langue des sous-titres',
    releaseYear: 'Année de sortie', rating: 'Note (0–10)', status: 'Statut', published: 'Publié',
    draft: 'Brouillon', comingSoon: 'Bientôt', completed: 'Terminé', country: 'Pays',
    ageRating: 'Classification par âge', premiumSeriesLabel: 'Série Premium', saving: 'Enregistrement...',
    saveChanges: 'Enregistrer les modifications', createSeries: 'Créer un anime', cancelEditing: 'Annuler la modification',
    existingSeries: 'Séries existantes', loadingSeriesAdmin: 'Chargement des séries...',
    noSeriesAdmin: 'Aucune série trouvée.', episodesWord: 'épisodes', onlyAdminsEdit: 'Les administrateurs peuvent créer et modifier les séries. Seul le propriétaire peut les supprimer.',
    adminRequired: 'Accès administrateur requis', noAdminRights: 'Votre compte Telegram ne dispose pas des droits administrateur.',
    ownerManagement: 'GESTION DU PROPRIÉTAIRE', systemSettingsTitle: 'Paramètres système',
    systemOverview: 'Vue d’ensemble de ANIKYRA et activité récente', loadingSystem: 'Chargement des informations système...',
    systemStatus: 'État du système', working: 'En ligne', notWorking: 'Hors ligne',
    connected: 'Connecté', error: 'Erreur', videoStorage: 'Stockage vidéo',
    maintenanceMode: 'Mode maintenance', maintenanceDescription: 'Les spectateurs verront la page de maintenance. Les propriétaires et administrateurs conserveront l’accès au panneau et aux vidéos.',
    loadingSettings: 'Chargement des paramètres...', enableMaintenance: 'Activer la maintenance',
    viewerMessage: 'Message pour les spectateurs', maintenanceStart: 'Début de maintenance',
    maintenanceEnd: 'Fin de maintenance', totalSeries: 'Nombre total de séries', totalEpisodes: 'Nombre total d’épisodes',
    latestActions: 'Activité récente', noActions: 'Aucune activité pour le moment.',
    ownerOnlyRead: 'Cette section est réservée au propriétaire de la plateforme. Informations en lecture seule.',
    savingMaintenance: 'Enregistrement...', saveMaintenance: 'Enregistrer les paramètres de maintenance',
    analyticsOwner: 'ANALYTIQUE DU PROPRIÉTAIRE', statisticsTitle: 'Statistiques',
    viewingActivity: 'Activité de la plateforme selon les données de visionnage', loadingStatistics: 'Chargement des statistiques...',
    knownViewers: 'Spectateurs connus', active7: 'Spectateurs actifs · 7 jours',
    active30: 'Spectateurs actifs · 30 jours', savedPositions: 'Positions de lecture enregistrées',
    favoritesCount: 'Favoris', totalVideoStarts: 'Démarrages vidéo au total',
    uniqueViewers: 'Spectateurs uniques', viewingDynamics: 'Dynamique des visionnages',
    days7: '7 jours', days30: '30 jours', videoStarts7: 'Démarrages vidéo au cours des 7 derniers jours.',
    dailyVideoStarts30: 'Démarrages vidéo quotidiens au cours des 30 derniers jours.',
    episodeViews: 'Vues des épisodes', noVideoStarts: 'Aucun démarrage vidéo pour le moment.',
    episodePopularity: 'Popularité des épisodes', starts: 'Démarrages',
    episodeChart: 'Graphique des démarrages par épisode', episodeChartNote: 'Le numéro de chaque épisode apparaît sous la barre. Jusqu’à 8 épisodes les plus regardés sont affichés.',
    seriesPopularity: 'Popularité des séries', noSeriesViews: 'Aucune donnée de visionnage des séries.',
    viewersBySeries: 'Spectateurs par série', viewers: 'Spectateurs',
    seriesChart: 'Graphique des spectateurs par série', viewerShort: 'spect.',
    playTrackingNote: 'Un démarrage est compté lorsqu’un spectateur connecté lance un épisode. Les redémarrages dans une même session sont comptés une seule fois.',
    backAdmin: 'Retour au panneau administrateur', contentManagementTitle: 'GESTION DU CONTENU',
    announcementsManagement: 'Créer, publier et gérer les annonces ANIKYRA',
    editAnnouncement: 'Modifier l’annonce', newAnnouncement: 'Nouvelle annonce', announcementTitle: 'Titre',
    announcementExample: 'Exemple : Une nouvelle série est disponible', announcementText: 'Texte de l’annonce',
    writeViewerMessage: 'Écrivez un message pour les spectateurs...', category: 'Catégorie',
    announcementStatus: 'Statut', startDisplay: 'Début de diffusion (facultatif)',
    endDisplay: 'Fin de diffusion (facultatif)', cancelEdit: 'Annuler la modification',
    allAnnouncements: 'Toutes les annonces', refresh: 'Actualiser', loadingAnnouncements: 'Chargement des annonces...',
    noAnnouncements: 'Aucune annonce pour le moment.', publishedStatus: 'PUBLIÉ', draftStatus: 'BROUILLON',
    edit: 'Modifier', deleting: 'Suppression...', delete: 'Supprimer',
    announcementPermissions: 'Les propriétaires et les administrateurs ont les mêmes droits sur les annonces.',
    accountAccess: 'Accès au compte', name: 'Nom', role: 'Rôle', confirmed: 'Vérifié',
    openSection: 'Ouvrir la section', remove: 'Supprimer', refreshSystem: 'Actualiser l’état du système',
    refreshSeries: 'Actualiser les séries', refreshAdministrators: 'Actualiser les administrateurs'
  },
  es: {
    back: 'Volver', addAdministrator: 'Añadir administrador', displayName: 'Nombre visible',
    enterTelegramId: 'Introduce el ID de Telegram', enterAdminName: 'Introduce el nombre del administrador',
    adding: 'Añadiendo...', currentAdministrators: 'Administradores actuales',
    loadingAdministrators: 'Cargando administradores...', noAdministrators: 'No se encontraron administradores.',
    added: 'Añadido:', unknown: 'Desconocido', onlyOwnerAdmins: 'Solo el propietario puede añadir o eliminar administradores. La cuenta del propietario no se puede eliminar aquí.',
    seriesManagement: 'Gestión de anime', addManageContent: 'Añadir y administrar contenido de ANIKYRA',
    editSeries: 'Editar anime', addSeries: 'Añadir anime', seriesTitle: 'Título del anime',
    description: 'Descripción', posterLink: 'URL del póster', episodeCount: 'Número de episodios',
    genre: 'Género', languageLabel: 'Idioma', audioLanguage: 'Idioma del audio', subtitleLanguage: 'Idioma de los subtítulos',
    releaseYear: 'Año de estreno', rating: 'Calificación (0–10)', status: 'Estado', published: 'Publicado',
    draft: 'Borrador', comingSoon: 'Próximamente', completed: 'Completado', country: 'País',
    ageRating: 'Clasificación por edad', premiumSeriesLabel: 'Serie Premium', saving: 'Guardando...',
    saveChanges: 'Guardar cambios', createSeries: 'Crear anime', cancelEditing: 'Cancelar edición',
    existingSeries: 'Series existentes', loadingSeriesAdmin: 'Cargando series...',
    noSeriesAdmin: 'No se encontraron series.', episodesWord: 'episodios', onlyAdminsEdit: 'Los administradores pueden crear y editar series. Solo el propietario puede eliminar series.',
    adminRequired: 'Se requiere acceso de administrador', noAdminRights: 'Tu cuenta de Telegram no tiene permisos de administrador.',
    ownerManagement: 'GESTIÓN DEL PROPIETARIO', systemSettingsTitle: 'Configuración del sistema',
    systemOverview: 'Resumen de ANIKYRA y actividad reciente', loadingSystem: 'Cargando información del sistema...',
    systemStatus: 'Estado del sistema', working: 'En línea', notWorking: 'Sin conexión',
    connected: 'Conectado', error: 'Error', videoStorage: 'Almacenamiento de vídeo',
    maintenanceMode: 'Modo de mantenimiento', maintenanceDescription: 'Los espectadores verán la página de mantenimiento. Los propietarios y administradores conservarán el acceso al panel y a la carga de vídeos.',
    loadingSettings: 'Cargando configuración...', enableMaintenance: 'Activar mantenimiento',
    viewerMessage: 'Mensaje para los espectadores', maintenanceStart: 'Inicio del mantenimiento',
    maintenanceEnd: 'Fin del mantenimiento', totalSeries: 'Total de series', totalEpisodes: 'Total de episodios',
    latestActions: 'Actividad reciente', noActions: 'Todavía no hay actividad.',
    ownerOnlyRead: 'Esta sección solo está disponible para el propietario. La información es de solo lectura.',
    savingMaintenance: 'Guardando...', saveMaintenance: 'Guardar configuración de mantenimiento',
    analyticsOwner: 'ANÁLISIS DEL PROPIETARIO', statisticsTitle: 'Estadísticas',
    viewingActivity: 'Actividad de la plataforma según los datos de visualización', loadingStatistics: 'Cargando estadísticas...',
    knownViewers: 'Espectadores conocidos', active7: 'Espectadores activos · 7 días',
    active30: 'Espectadores activos · 30 días', savedPositions: 'Posiciones de reproducción guardadas',
    favoritesCount: 'Favoritos', totalVideoStarts: 'Reproducciones iniciadas en total',
    uniqueViewers: 'Espectadores únicos', viewingDynamics: 'Actividad de visualización',
    days7: '7 días', days30: '30 días', videoStarts7: 'Inicios de vídeo durante los últimos 7 días.',
    dailyVideoStarts30: 'Inicios diarios de vídeo durante los últimos 30 días.',
    episodeViews: 'Vistas de episodios', noVideoStarts: 'Todavía no hay reproducciones iniciadas.',
    episodePopularity: 'Popularidad de episodios', starts: 'Inicios',
    episodeChart: 'Gráfico de inicios por episodio', episodeChartNote: 'El número del episodio aparece debajo de cada barra. Se muestran hasta 8 episodios más vistos.',
    seriesPopularity: 'Popularidad de series', noSeriesViews: 'Todavía no hay datos de visualización de series.',
    viewersBySeries: 'Espectadores por serie', viewers: 'Espectadores',
    seriesChart: 'Gráfico de espectadores por serie', viewerShort: 'espect.',
    playTrackingNote: 'Se cuenta un inicio cuando un espectador autenticado comienza un episodio. Los inicios repetidos en una sesión abierta cuentan una sola vez.',
    backAdmin: 'Volver al panel de administración', contentManagementTitle: 'GESTIÓN DE CONTENIDO',
    announcementsManagement: 'Crear, publicar y administrar anuncios de ANIKYRA',
    editAnnouncement: 'Editar anuncio', newAnnouncement: 'Nuevo anuncio', announcementTitle: 'Título',
    announcementExample: 'Por ejemplo: Ya está disponible una nueva serie', announcementText: 'Texto del anuncio',
    writeViewerMessage: 'Escribe un mensaje para los espectadores...', category: 'Categoría',
    announcementStatus: 'Estado', startDisplay: 'Inicio de publicación (opcional)',
    endDisplay: 'Fin de publicación (opcional)', cancelEdit: 'Cancelar edición',
    allAnnouncements: 'Todos los anuncios', refresh: 'Actualizar', loadingAnnouncements: 'Cargando anuncios...',
    noAnnouncements: 'Todavía no hay anuncios.', publishedStatus: 'PUBLICADO', draftStatus: 'BORRADOR',
    edit: 'Editar', deleting: 'Eliminando...', delete: 'Eliminar',
    announcementPermissions: 'Los propietarios y administradores habituales tienen los mismos permisos para los anuncios.',
    accountAccess: 'Acceso a la cuenta', name: 'Nombre', role: 'Rol', confirmed: 'Verificado',
    openSection: 'Abrir sección', remove: 'Eliminar', refreshSystem: 'Actualizar información del sistema',
    refreshSeries: 'Actualizar series', refreshAdministrators: 'Actualizar administradores'
  }
};

const adminUiTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    backProfile: 'Профилге кайтуу', ownerPanel: 'Ээсинин башкаруу панели', adminWorkPanel: 'Администратордун иш панели',
    ownerRole: 'ЭЭСИ', adminRole: 'АДМИНИСТРАТОР', statusLabel: 'Статус', openSection: 'Бөлүмдү ачуу',
    premiumManagement: 'Premium башкаруу', premiumSubtitle: 'Жазылуулар жана Stars төлөмдөрү',
    adManagement: 'Жарнама', adSubtitle: 'Жарнамалык видеолор жана көрүү статистикасы',
    announcementIntro: 'ANIKYRA жарыяларын түзүү, жарыялоо жана башкаруу',
    categoryNews: 'Жаңылыктар', categoryNewEpisodes: 'Жаңы эпизоддор', categoryMaintenance: 'Техникалык тейлөө',
    draftOption: 'Долбоор', publishedOption: 'Жарыяланды', saving: 'Сакталууда...',
    saveChanges: 'Өзгөртүүлөрдү сактоо', createAnnouncement: 'Жарыя түзүү', cancelEditing: 'Түзөтүүнү жокко чыгаруу',
    loadingAnnouncements: 'Жарыялар жүктөлүүдө...', noAnnouncements: 'Азырынча жарыялар жок.',
    announcementDeleted: 'Жарыя өчүрүлдү.', sameAnnouncementRights: 'Ээси жана администраторлор жарыяларды башкарууда бирдей укуктарга ээ.',
    premiumPage: 'Жазылуучулар, мөөнөттөр жана Telegram Stars төлөмдөрүнүн тарыхы',
    loadingPremium: 'Premium маалыматы жүктөлүүдө...', regionalPremiumPrices: 'Premium үчүн аймактык баалар',
    setStarPrices: 'Аймакты тандап, үч тарифтин баасын Telegram Stars менен белгилеңиз.',
    grantPremium: 'Premium берүү же мөөнөтүн узартуу', activeSubscribers: 'Активдүү жазылуучулар',
    subscriptionRecords: 'Жазылуу жазуулары', paymentHistory: 'Төлөмдөр тарыхы', subscriptions: 'Жазылуулар',
    recentPayments: 'Акыркы төлөмдөр', noSubscriptions: 'Азырынча жазылуулар жок.', noPayments: 'Азырынча төлөмдөр жок.',
    revokePremium: 'Premium укугун алуу', adsPage: 'ANIKYRA жарнамасы', loadingAds: 'Жарнама маалыматы жүктөлүүдө...',
    adSettings: 'Жарнама көрсөтүү жөндөөлөрү', adEnabled: 'Жарнама күйгүзүлгөн', saveSettings: 'Жөндөөлөрдү сактоо',
    addAdVideo: 'Жарнамалык видео кошуу', campaignName: 'Кампаниянын аталышы', videoUrl: 'Видео шилтемеси',
    clickUrl: 'Баскандагы шилтеме (милдеттүү эмес)', priority: 'Артыкчылык', addDraft: 'Долбоор кошуу',
    adAnalytics: 'Жарнама аналитикасы', adVideos: 'Жарнамалык видеолор', refresh: 'Жаңылоо',
    noAdVideos: 'Жарнамалык видеолор азырынча кошула элек.', activate: 'Күйгүзүү', pause: 'Токтотуу',
    delete: 'Өчүрүү', campaignsOwnerOnly: 'Кампанияларды ээси гана башкарат.',
    announcementCategory: 'Категория', announcementStatus: 'Статус'
  },
  ru: {
    backProfile: 'Назад в профиль', ownerPanel: 'Панель управления владельца', adminWorkPanel: 'Рабочая панель администратора',
    ownerRole: 'ВЛАДЕЛЕЦ', adminRole: 'АДМИНИСТРАТОР', statusLabel: 'Статус', openSection: 'Открыть раздел',
    premiumManagement: 'Управление Premium', premiumSubtitle: 'Подписки и платежи Stars',
    adManagement: 'Реклама', adSubtitle: 'Ролики и статистика показов',
    announcementIntro: 'Создание, публикация и управление объявлениями ANIKYRA',
    categoryNews: 'Новости', categoryNewEpisodes: 'Новые эпизоды', categoryMaintenance: 'Техобслуживание',
    draftOption: 'Черновик', publishedOption: 'Опубликовано', saving: 'Сохранение...',
    saveChanges: 'Сохранить изменения', createAnnouncement: 'Создать объявление', cancelEditing: 'Отменить редактирование',
    loadingAnnouncements: 'Загрузка объявлений...', noAnnouncements: 'Объявлений пока нет.',
    announcementDeleted: 'Объявление удалено.', sameAnnouncementRights: 'Владелец и обычные администраторы имеют одинаковые права на объявления.',
    premiumPage: 'Подписчики, сроки действия и история платежей Telegram Stars',
    loadingPremium: 'Загрузка данных Premium...', regionalPremiumPrices: 'Региональные цены Premium',
    setStarPrices: 'Выберите регион и установите стоимость трёх тарифов в Telegram Stars.',
    grantPremium: 'Выдать или продлить Premium', activeSubscribers: 'Активных подписчиков',
    subscriptionRecords: 'Записей о подписках', paymentHistory: 'Платежей в истории', subscriptions: 'Подписки',
    recentPayments: 'Последние платежи', noSubscriptions: 'Подписок пока нет.', noPayments: 'Платежей пока нет.',
    revokePremium: 'Отозвать Premium', adsPage: 'Реклама ANIKYRA', loadingAds: 'Загрузка рекламных данных...',
    adSettings: 'Настройки рекламных показов', adEnabled: 'Реклама включена', saveSettings: 'Сохранить настройки',
    addAdVideo: 'Добавить рекламный ролик', campaignName: 'Название кампании', videoUrl: 'Ссылка на видео',
    clickUrl: 'Ссылка при нажатии (необязательно)', priority: 'Приоритет', addDraft: 'Добавить черновик',
    adAnalytics: 'Аналитика рекламы', adVideos: 'Рекламные ролики', refresh: 'Обновить',
    noAdVideos: 'Рекламные ролики пока не добавлены.', activate: 'Активировать', pause: 'Приостановить',
    delete: 'Удалить', campaignsOwnerOnly: 'Управление кампаниями доступно владельцу.',
    announcementCategory: 'Категория', announcementStatus: 'Статус'
  },
  en: {
    backProfile: 'Back to profile', ownerPanel: 'Owner control panel', adminWorkPanel: 'Administrator workspace',
    ownerRole: 'OWNER', adminRole: 'ADMINISTRATOR', statusLabel: 'Status', openSection: 'Open section',
    premiumManagement: 'Premium management', premiumSubtitle: 'Subscriptions and Stars payments',
    adManagement: 'Advertising', adSubtitle: 'Ad videos and impression analytics',
    announcementIntro: 'Create, publish, and manage ANIKYRA announcements',
    categoryNews: 'News', categoryNewEpisodes: 'New episodes', categoryMaintenance: 'Maintenance',
    draftOption: 'Draft', publishedOption: 'Published', saving: 'Saving...',
    saveChanges: 'Save changes', createAnnouncement: 'Create announcement', cancelEditing: 'Cancel editing',
    loadingAnnouncements: 'Loading announcements...', noAnnouncements: 'No announcements yet.',
    announcementDeleted: 'Announcement deleted.', sameAnnouncementRights: 'Owners and regular administrators have equal announcement permissions.',
    premiumPage: 'Subscribers, expiration dates, and Telegram Stars payment history',
    loadingPremium: 'Loading Premium data...', regionalPremiumPrices: 'Regional Premium prices',
    setStarPrices: 'Choose a region and set all three prices in Telegram Stars.',
    grantPremium: 'Grant or extend Premium', activeSubscribers: 'Active subscribers',
    subscriptionRecords: 'Subscription records', paymentHistory: 'Payments in history', subscriptions: 'Subscriptions',
    recentPayments: 'Recent payments', noSubscriptions: 'No subscriptions yet.', noPayments: 'No payments yet.',
    revokePremium: 'Revoke Premium', adsPage: 'ANIKYRA advertising', loadingAds: 'Loading advertising data...',
    adSettings: 'Ad display settings', adEnabled: 'Advertising enabled', saveSettings: 'Save settings',
    addAdVideo: 'Add an ad video', campaignName: 'Campaign name', videoUrl: 'Video URL',
    clickUrl: 'Click-through URL (optional)', priority: 'Priority', addDraft: 'Add draft',
    adAnalytics: 'Advertising analytics', adVideos: 'Ad videos', refresh: 'Refresh',
    noAdVideos: 'No ad videos have been added yet.', activate: 'Activate', pause: 'Pause',
    delete: 'Delete', campaignsOwnerOnly: 'Only the owner can manage campaigns.',
    announcementCategory: 'Category', announcementStatus: 'Status'
  },
  fr: {
    backProfile: 'Retour au profil', ownerPanel: 'Panneau du propriétaire', adminWorkPanel: 'Espace administrateur',
    ownerRole: 'PROPRIÉTAIRE', adminRole: 'ADMINISTRATEUR', statusLabel: 'Statut', openSection: 'Ouvrir la section',
    premiumManagement: 'Gestion Premium', premiumSubtitle: 'Abonnements et paiements Stars',
    adManagement: 'Publicité', adSubtitle: 'Vidéos publicitaires et statistiques',
    announcementIntro: 'Créer, publier et gérer les annonces ANIKYRA',
    categoryNews: 'Actualités', categoryNewEpisodes: 'Nouveaux épisodes', categoryMaintenance: 'Maintenance',
    draftOption: 'Brouillon', publishedOption: 'Publié', saving: 'Enregistrement...',
    saveChanges: 'Enregistrer les modifications', createAnnouncement: 'Créer une annonce', cancelEditing: 'Annuler la modification',
    loadingAnnouncements: 'Chargement des annonces...', noAnnouncements: 'Aucune annonce pour le moment.',
    announcementDeleted: 'Annonce supprimée.', sameAnnouncementRights: 'Le propriétaire et les administrateurs ont les mêmes droits sur les annonces.',
    premiumPage: 'Abonnés, dates d’expiration et historique des paiements Telegram Stars',
    loadingPremium: 'Chargement des données Premium...', regionalPremiumPrices: 'Tarifs Premium régionaux',
    setStarPrices: 'Choisissez une région et définissez les trois tarifs en Telegram Stars.',
    grantPremium: 'Accorder ou prolonger Premium', activeSubscribers: 'Abonnés actifs',
    subscriptionRecords: 'Enregistrements d’abonnement', paymentHistory: 'Paiements enregistrés', subscriptions: 'Abonnements',
    recentPayments: 'Derniers paiements', noSubscriptions: 'Aucun abonnement pour le moment.', noPayments: 'Aucun paiement pour le moment.',
    revokePremium: 'Révoquer Premium', adsPage: 'Publicité ANIKYRA', loadingAds: 'Chargement des données publicitaires...',
    adSettings: 'Paramètres publicitaires', adEnabled: 'Publicité activée', saveSettings: 'Enregistrer les paramètres',
    addAdVideo: 'Ajouter une vidéo publicitaire', campaignName: 'Nom de la campagne', videoUrl: 'Lien vidéo',
    clickUrl: 'Lien au clic (facultatif)', priority: 'Priorité', addDraft: 'Ajouter un brouillon',
    adAnalytics: 'Statistiques publicitaires', adVideos: 'Vidéos publicitaires', refresh: 'Actualiser',
    noAdVideos: 'Aucune vidéo publicitaire ajoutée.', activate: 'Activer', pause: 'Mettre en pause',
    delete: 'Supprimer', campaignsOwnerOnly: 'Seul le propriétaire peut gérer les campagnes.',
    announcementCategory: 'Catégorie', announcementStatus: 'Statut'
  },
  es: {
    backProfile: 'Volver al perfil', ownerPanel: 'Panel del propietario', adminWorkPanel: 'Espacio del administrador',
    ownerRole: 'PROPIETARIO', adminRole: 'ADMINISTRADOR', statusLabel: 'Estado', openSection: 'Abrir sección',
    premiumManagement: 'Gestión de Premium', premiumSubtitle: 'Suscripciones y pagos Stars',
    adManagement: 'Publicidad', adSubtitle: 'Vídeos publicitarios y estadísticas',
    announcementIntro: 'Crear, publicar y administrar anuncios de ANIKYRA',
    categoryNews: 'Noticias', categoryNewEpisodes: 'Nuevos episodios', categoryMaintenance: 'Mantenimiento',
    draftOption: 'Borrador', publishedOption: 'Publicado', saving: 'Guardando...',
    saveChanges: 'Guardar cambios', createAnnouncement: 'Crear anuncio', cancelEditing: 'Cancelar edición',
    loadingAnnouncements: 'Cargando anuncios...', noAnnouncements: 'Todavía no hay anuncios.',
    announcementDeleted: 'Anuncio eliminado.', sameAnnouncementRights: 'El propietario y los administradores tienen los mismos permisos para los anuncios.',
    premiumPage: 'Suscriptores, fechas de vencimiento e historial de pagos de Telegram Stars',
    loadingPremium: 'Cargando datos de Premium...', regionalPremiumPrices: 'Precios regionales de Premium',
    setStarPrices: 'Elige una región y establece los tres precios en Telegram Stars.',
    grantPremium: 'Conceder o ampliar Premium', activeSubscribers: 'Suscriptores activos',
    subscriptionRecords: 'Registros de suscripción', paymentHistory: 'Pagos registrados', subscriptions: 'Suscripciones',
    recentPayments: 'Pagos recientes', noSubscriptions: 'Todavía no hay suscripciones.', noPayments: 'Todavía no hay pagos.',
    revokePremium: 'Revocar Premium', adsPage: 'Publicidad de ANIKYRA', loadingAds: 'Cargando datos publicitarios...',
    adSettings: 'Configuración de anuncios', adEnabled: 'Publicidad activada', saveSettings: 'Guardar configuración',
    addAdVideo: 'Añadir vídeo publicitario', campaignName: 'Nombre de la campaña', videoUrl: 'Enlace del vídeo',
    clickUrl: 'Enlace al hacer clic (opcional)', priority: 'Prioridad', addDraft: 'Añadir borrador',
    adAnalytics: 'Analítica publicitaria', adVideos: 'Vídeos publicitarios', refresh: 'Actualizar',
    noAdVideos: 'Todavía no se han añadido vídeos publicitarios.', activate: 'Activar', pause: 'Pausar',
    delete: 'Eliminar', campaignsOwnerOnly: 'Solo el propietario puede administrar campañas.',
    announcementCategory: 'Categoría', announcementStatus: 'Estado'
  }
};

const adminDetailTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    announcementUpdated: 'Жарыя жаңыртылды.', announcementCreated: 'Жарыя түзүлдү.', announcementDeleted: 'Жарыя өчүрүлдү.',
    confirmDeleteAnnouncement: 'Жарыяны өчүрөсүзбү? Бул аракетти кайтаруу мүмкүн эмес.',
    adsEyebrow: 'МОНЕТИЗАЦИЯНЫ БАШКАРУУ', adEnabledLabel: 'Жарнама күйгүзүлгөн',
    freeAdUsers: 'Акысыз колдонуучуларга жарнама көрсөтүү', adFrequency: 'Ар бир канча эпизоддон кийин жарнама көрсөтүлөт',
    dailyAdLimit: 'Бир колдонуучуга күнүмдүк жарнама чеги', regionalAdRates: 'Аймактык жарнама тарифтери',
    region: 'Аймак', pricingModel: 'Төлөм модели', currency: 'Валюта', pricePerThousand: '1000 көрсөтүү үчүн баа',
    campaignPrice: 'Кампаниянын баасы', saveAdRate: 'Жарнама тарифин сактоо', countryRate: 'Өлкө үчүн өзүнчө тариф',
    countryRateHint: 'Өлкөнүн тарифи аймактык тарифтен жогору турат.', addCampaign: 'Жарнамалык кампания кошуу',
    adName: 'Кампаниянын аталышы', clickLink: 'Баскандагы шилтеме', targetRegions: 'Максаттуу аймактар',
    targetCountries: 'Максаттуу өлкөлөр', enabled: 'Күйгүзүлгөн', disabled: 'Өчүрүлгөн',
    adDelivery: 'Жарнама көрсөтүү', episodesBetweenAds: 'Жарнамалардын ортосундагы эпизоддор',
    dailyImpressions: 'Күнүмдүк көрсөтүүлөрдүн чеги', recentImpressions: 'Акыркы көрсөтүүлөр',
    adSummary: 'Акыркы көрсөтүүлөр боюнча жыйынтык', impressions: 'Көрсөтүүлөр',
    uniqueAdViewers: 'Уникалдуу көрүүчүлөр', cpmEstimate: 'CPM боюнча киреше баасы',
    noEstimate: 'Алгачкы жарнама көрсөтүүлөрдөн жана CPM тарифтерин орноткондон кийин баа чыгат.',
    fixedRates: 'Белгиленген тарифтер (маалымат үчүн)', byCampaign: 'Кампаниялар боюнча',
    byCountry: 'Өлкөлөр боюнча', byDay: 'Күндөр боюнча', noImpressions: 'Азырынча көрсөтүүлөр жок.',
    adCampaigns: 'Жарнамалык кампаниялар', noAdCreatives: 'Жарнамалык видеолор азырынча кошула элек.',
    activateAd: 'Күйгүзүү', pauseAd: 'Токтотуу', deleteAd: 'Өчүрүү',
    adminStatsLoading: 'Статистика жүктөлүүдө...', playsLast7: 'Акыркы 7 күндөгү видео баштоолор.',
    playsLast30: 'Акыркы 30 күндөгү күнүмдүк видео баштоолор.',
    episodeChartHelp: 'Ар бир тилкенин астында эпизод номери көрсөтүлгөн. Эң көп көрүлгөн 8 эпизод көрсөтүлөт.'
  },
  ru: {
    announcementUpdated: 'Объявление обновлено.', announcementCreated: 'Объявление создано.', announcementDeleted: 'Объявление удалено.',
    confirmDeleteAnnouncement: 'Удалить объявление? Это действие нельзя отменить.',
    adsEyebrow: 'УПРАВЛЕНИЕ МОНЕТИЗАЦИЕЙ', adEnabledLabel: 'Реклама включена',
    freeAdUsers: 'Показывать рекламу бесплатным пользователям', adFrequency: 'Показывать рекламу каждые N эпизодов',
    dailyAdLimit: 'Максимум показов на пользователя в сутки', regionalAdRates: 'Региональные тарифы рекламы',
    region: 'Регион', pricingModel: 'Модель оплаты', currency: 'Валюта', pricePerThousand: 'Цена за 1000 показов',
    campaignPrice: 'Цена кампании', saveAdRate: 'Сохранить рекламный тариф', countryRate: 'Индивидуальный тариф страны',
    countryRateHint: 'Тариф страны имеет приоритет над региональным тарифом.', addCampaign: 'Добавить рекламную кампанию',
    adName: 'Название кампании', clickLink: 'Ссылка при нажатии', targetRegions: 'Целевые регионы',
    targetCountries: 'Целевые страны', enabled: 'Включена', disabled: 'Выключена',
    adDelivery: 'Подача рекламы', episodesBetweenAds: 'Эпизодов между показами',
    dailyImpressions: 'Максимум показов в сутки', recentImpressions: 'Последних показов',
    adSummary: 'Сводка по последним показам', impressions: 'Показов',
    uniqueAdViewers: 'Уникальных зрителей', cpmEstimate: 'Оценка дохода по CPM',
    noEstimate: 'Фактический доход и статистика по странам доступны в кабинете AdsGram.',
    fixedRates: 'Фиксированные тарифы (справочно)', byCampaign: 'По рекламным кампаниям',
    byCountry: 'По странам', byDay: 'По дням', noImpressions: 'Пока нет показов.',
    adCampaigns: 'Рекламные кампании', noAdCreatives: 'Рекламные ролики пока не добавлены.',
    activateAd: 'Активировать', pauseAd: 'Приостановить', deleteAd: 'Удалить',
    adminStatsLoading: 'Загрузка статистики...', playsLast7: 'Запуски видео за последние 7 дней.',
    playsLast30: 'Ежедневные запуски видео за последние 30 дней.',
    episodeChartHelp: 'Номер эпизода указан под каждым столбцом. Показаны до 8 самых просматриваемых эпизодов.'
  },
  en: {
    announcementUpdated: 'Announcement updated.', announcementCreated: 'Announcement created.', announcementDeleted: 'Announcement deleted.',
    confirmDeleteAnnouncement: 'Delete this announcement? This action cannot be undone.',
    adsEyebrow: 'MONETIZATION MANAGEMENT', adEnabledLabel: 'Advertising enabled',
    freeAdUsers: 'Show ads to free users', adFrequency: 'Show an ad every N episodes',
    dailyAdLimit: 'Maximum ad impressions per user per day', regionalAdRates: 'Regional advertising rates',
    region: 'Region', pricingModel: 'Pricing model', currency: 'Currency', pricePerThousand: 'Price per 1,000 impressions',
    campaignPrice: 'Campaign price', saveAdRate: 'Save advertising rate', countryRate: 'Country-specific rate',
    countryRateHint: 'The country rate takes priority over the regional rate.', addCampaign: 'Add an ad campaign',
    adName: 'Campaign name', clickLink: 'Click-through URL', targetRegions: 'Target regions',
    targetCountries: 'Target countries', enabled: 'Enabled', disabled: 'Disabled',
    adDelivery: 'Ad delivery', episodesBetweenAds: 'Episodes between ads',
    dailyImpressions: 'Daily impression limit', recentImpressions: 'Recent impressions',
    adSummary: 'Recent impressions summary', impressions: 'Impressions',
    uniqueAdViewers: 'Unique viewers', cpmEstimate: 'Estimated CPM revenue',
    noEstimate: 'An estimate will appear after the first ad impressions and CPM rate setup.',
    fixedRates: 'Fixed rates (reference)', byCampaign: 'By campaign',
    byCountry: 'By country', byDay: 'By day', noImpressions: 'No impressions yet.',
    adCampaigns: 'Ad campaigns', noAdCreatives: 'No ad videos have been added yet.',
    activateAd: 'Activate', pauseAd: 'Pause', deleteAd: 'Delete',
    adminStatsLoading: 'Loading statistics...', playsLast7: 'Video starts over the last 7 days.',
    playsLast30: 'Daily video starts over the last 30 days.',
    episodeChartHelp: 'Episode numbers appear below each bar. Up to 8 most-viewed episodes are shown.'
  },
  fr: {
    announcementUpdated: 'Annonce mise à jour.', announcementCreated: 'Annonce créée.', announcementDeleted: 'Annonce supprimée.',
    confirmDeleteAnnouncement: 'Supprimer cette annonce ? Cette action est irréversible.',
    adsEyebrow: 'GESTION DE LA MONÉTISATION', adEnabledLabel: 'Publicité activée',
    freeAdUsers: 'Afficher des publicités aux utilisateurs gratuits', adFrequency: 'Afficher une publicité tous les N épisodes',
    dailyAdLimit: 'Nombre maximal d’impressions par utilisateur et par jour', regionalAdRates: 'Tarifs publicitaires régionaux',
    region: 'Région', pricingModel: 'Modèle tarifaire', currency: 'Devise', pricePerThousand: 'Prix pour 1 000 impressions',
    campaignPrice: 'Prix de la campagne', saveAdRate: 'Enregistrer le tarif publicitaire', countryRate: 'Tarif spécifique au pays',
    countryRateHint: 'Le tarif du pays est prioritaire sur le tarif régional.', addCampaign: 'Ajouter une campagne publicitaire',
    adName: 'Nom de la campagne', clickLink: 'Lien au clic', targetRegions: 'Régions ciblées',
    targetCountries: 'Pays ciblés', enabled: 'Activée', disabled: 'Désactivée',
    adDelivery: 'Diffusion publicitaire', episodesBetweenAds: 'Épisodes entre les publicités',
    dailyImpressions: 'Limite quotidienne d’impressions', recentImpressions: 'Impressions récentes',
    adSummary: 'Résumé des impressions récentes', impressions: 'Impressions',
    uniqueAdViewers: 'Spectateurs uniques', cpmEstimate: 'Estimation des revenus CPM',
    noEstimate: 'Une estimation apparaîtra après les premières impressions et la configuration du CPM.',
    fixedRates: 'Tarifs fixes (référence)', byCampaign: 'Par campagne',
    byCountry: 'Par pays', byDay: 'Par jour', noImpressions: 'Aucune impression pour le moment.',
    adCampaigns: 'Campagnes publicitaires', noAdCreatives: 'Aucune vidéo publicitaire ajoutée.',
    activateAd: 'Activer', pauseAd: 'Mettre en pause', deleteAd: 'Supprimer',
    adminStatsLoading: 'Chargement des statistiques...', playsLast7: 'Lancements vidéo des 7 derniers jours.',
    playsLast30: 'Lancements vidéo quotidiens des 30 derniers jours.',
    episodeChartHelp: 'Le numéro de chaque épisode apparaît sous la barre. Jusqu’à 8 épisodes les plus vus sont affichés.'
  },
  es: {
    announcementUpdated: 'Anuncio actualizado.', announcementCreated: 'Anuncio creado.', announcementDeleted: 'Anuncio eliminado.',
    confirmDeleteAnnouncement: '¿Eliminar este anuncio? Esta acción no se puede deshacer.',
    adsEyebrow: 'GESTIÓN DE MONETIZACIÓN', adEnabledLabel: 'Publicidad activada',
    freeAdUsers: 'Mostrar anuncios a usuarios gratuitos', adFrequency: 'Mostrar un anuncio cada N episodios',
    dailyAdLimit: 'Máximo de impresiones por usuario al día', regionalAdRates: 'Tarifas publicitarias regionales',
    region: 'Región', pricingModel: 'Modelo de precios', currency: 'Moneda', pricePerThousand: 'Precio por 1.000 impresiones',
    campaignPrice: 'Precio de la campaña', saveAdRate: 'Guardar tarifa publicitaria', countryRate: 'Tarifa específica del país',
    countryRateHint: 'La tarifa del país tiene prioridad sobre la regional.', addCampaign: 'Añadir campaña publicitaria',
    adName: 'Nombre de la campaña', clickLink: 'Enlace al hacer clic', targetRegions: 'Regiones objetivo',
    targetCountries: 'Países objetivo', enabled: 'Activada', disabled: 'Desactivada',
    adDelivery: 'Difusión de anuncios', episodesBetweenAds: 'Episodios entre anuncios',
    dailyImpressions: 'Límite diario de impresiones', recentImpressions: 'Impresiones recientes',
    adSummary: 'Resumen de impresiones recientes', impressions: 'Impresiones',
    uniqueAdViewers: 'Espectadores únicos', cpmEstimate: 'Ingresos estimados por CPM',
    noEstimate: 'La estimación aparecerá después de las primeras impresiones y de configurar el CPM.',
    fixedRates: 'Tarifas fijas (referencia)', byCampaign: 'Por campaña',
    byCountry: 'Por país', byDay: 'Por día', noImpressions: 'Todavía no hay impresiones.',
    adCampaigns: 'Campañas publicitarias', noAdCreatives: 'Todavía no se han añadido vídeos publicitarios.',
    activateAd: 'Activar', pauseAd: 'Pausar', deleteAd: 'Eliminar',
    adminStatsLoading: 'Cargando estadísticas...', playsLast7: 'Inicios de vídeo de los últimos 7 días.',
    playsLast30: 'Inicios diarios de vídeo de los últimos 30 días.',
    episodeChartHelp: 'El número de episodio aparece debajo de cada barra. Se muestran hasta 8 episodios más vistos.'
  }
};

const adminAdsExtraTranslations: Record<AppLanguage, Record<string, string>> = {
  ky: {
    adFrequencyLabel: 'Жарнаманы ар бир N эпизоддон кийин көрсөтүү', saveAdSettings: 'Жарнама жөндөөлөрүн сактоо',
    regionalAdDescription: 'Ар бир аймак үчүн жарнаманын болжолдуу баасын белгилеңиз. CPM — 1000 көрсөтүүнүн баасы. Бул маалыматтык тарифтер, жарнама берүүчүлөргө эсеп автоматтык түрдө коюлбайт.',
    paymentModel: 'Төлөм модели', cpmThousand: 'CPM · 1000 көрсөтүү үчүн', fixedCampaign: 'Кампаниянын белгиленген баасы',
    priceThousand: '1000 көрсөтүүнүн баасы', campaignCost: 'Кампаниянын баасы', saveCountryRate: 'Өлкө тарифин сактоо',
    countryRatePriority: 'Өлкөнүн тарифи аймактык тарифтен жогору турат. Эгер өзүнчө тариф жок болсо, тандалган аймактын тарифи колдонулат.',
    campaignTitle: 'Кампаниянын аталышы', targetRegionCodes: 'Максаттуу аймактар (үтүр менен бөлүңүз, бош болсо — бардык аймактар)',
    targetCountryCodes: 'Максаттуу өлкөлөр (ISO коддору, үтүр менен бөлүңүз, бош болсо — бардык өлкөлөр)',
    priorityLabel: 'Артыкчылык', addDraft: 'Долбоор кошуу', adServing: 'Жарнама көрсөтүү',
    episodesBetween: 'Жарнамалардын ортосундагы эпизоддор', maxDaily: 'Күнүнө эң көп көрсөтүү', latestImpressions: 'Акыркы көрсөтүүлөрдүн саны',
    adAnalytics: 'Жарнама аналитикасы', recentSummary: 'Акыркы {count} көрсөтүүнүн жыйынтыгы.',
    sampleImpressions: 'Тандалган көрсөтүүлөр', uniqueViewers: 'Уникалдуу көрүүчүлөр',
    fixedRateInfo: 'Кампаниянын белгиленген тарифтери өзүнчө көрсөтүлөт жана автоматтык түрдө киреше болуп эсептелбейт. Бул тарифтер боюнча эсептик баа, тастыкталган төлөм эмес.',
    campaign: 'Кампания', impressionsCount: 'көрсөтүү', allRegions: 'Бардык аймактар', allCountries: 'Бардык өлкөлөр',
    noCampaigns: 'Азырынча кампаниялар жок.', noData: 'Маалыматтар алгачкы жарнама көрсөтүүлөрдөн кийин пайда болот.',
    deleteCampaign: 'Өчүрүү'
  },
  ru: {
    adFrequencyLabel: 'Показывать рекламу каждые N эпизодов', saveAdSettings: 'Сохранить настройки рекламы',
    regionalAdDescription: 'Задайте ориентировочную стоимость рекламы для каждого региона. CPM означает цену за 1000 показов. Тарифы информационные, автоматическое выставление счетов рекламодателям не включено.',
    paymentModel: 'Модель оплаты', cpmThousand: 'CPM · за 1000 показов', fixedCampaign: 'Фиксированная цена кампании',
    priceThousand: 'Цена за 1000 показов', campaignCost: 'Цена кампании', saveCountryRate: 'Сохранить тариф страны',
    countryRatePriority: 'Тариф страны имеет приоритет над региональным. Если отдельный тариф не задан, применяется тариф выбранного региона.',
    campaignTitle: 'Название кампании', targetRegionCodes: 'Целевые регионы (через запятую, пусто означает все регионы)',
    targetCountryCodes: 'Целевые страны (коды ISO через запятую, пусто означает все страны)',
    priorityLabel: 'Приоритет', addDraft: 'Добавить черновик', adServing: 'Подача рекламы',
    episodesBetween: 'Эпизодов между показами', maxDaily: 'Максимум показов в сутки', latestImpressions: 'Последних показов',
    adAnalytics: 'Аналитика рекламы', recentSummary: 'Сводка по последним {count} показам.',
    sampleImpressions: 'Показов в выборке', uniqueViewers: 'Уникальных зрителей',
    fixedRateInfo: 'Фиксированные тарифы кампаний отображаются отдельно и не считаются заработанными деньгами автоматически. Это расчётная оценка, а не подтверждённая выплата.',
    campaign: 'Кампания', impressionsCount: 'показов', allRegions: 'Все регионы', allCountries: 'Все страны',
    noCampaigns: 'Пока нет кампаний.', noData: 'Данные появятся после первых рекламных показов.',
    deleteCampaign: 'Удалить'
  },
  en: {
    adFrequencyLabel: 'Show an ad every N episodes', saveAdSettings: 'Save advertising settings',
    regionalAdDescription: 'Set an estimated ad price for each region. CPM is the price per 1,000 impressions. These rates are informational; advertiser billing is not automated.',
    paymentModel: 'Pricing model', cpmThousand: 'CPM · per 1,000 impressions', fixedCampaign: 'Fixed campaign price',
    priceThousand: 'Price per 1,000 impressions', campaignCost: 'Campaign price', saveCountryRate: 'Save country rate',
    countryRatePriority: 'The country rate takes priority over the regional rate. If no country rate is set, the selected region rate applies.',
    campaignTitle: 'Campaign name', targetRegionCodes: 'Target regions (comma-separated codes, blank = all regions)',
    targetCountryCodes: 'Target countries (comma-separated ISO codes, blank = all countries)',
    priorityLabel: 'Priority', addDraft: 'Add draft', adServing: 'Ad delivery',
    episodesBetween: 'Episodes between ads', maxDaily: 'Maximum daily impressions', latestImpressions: 'Recent impressions',
    adAnalytics: 'Advertising analytics', recentSummary: 'Summary of the latest {count} impressions.',
    sampleImpressions: 'Impressions in sample', uniqueViewers: 'Unique viewers',
    fixedRateInfo: 'Fixed campaign rates are shown separately and are not automatically counted as earned revenue. This is an estimate, not a confirmed payout.',
    campaign: 'Campaign', impressionsCount: 'impressions', allRegions: 'All regions', allCountries: 'All countries',
    noCampaigns: 'No campaigns yet.', noData: 'Data will appear after the first ad impressions.',
    deleteCampaign: 'Delete'
  },
  fr: {
    adFrequencyLabel: 'Afficher une publicité tous les N épisodes', saveAdSettings: 'Enregistrer les paramètres publicitaires',
    regionalAdDescription: 'Définissez un prix publicitaire estimé pour chaque région. Le CPM correspond au prix pour 1 000 impressions. Ces tarifs sont indicatifs ; la facturation des annonceurs n’est pas automatisée.',
    paymentModel: 'Modèle tarifaire', cpmThousand: 'CPM · pour 1 000 impressions', fixedCampaign: 'Prix fixe de la campagne',
    priceThousand: 'Prix pour 1 000 impressions', campaignCost: 'Prix de la campagne', saveCountryRate: 'Enregistrer le tarif du pays',
    countryRatePriority: 'Le tarif du pays est prioritaire sur le tarif régional. À défaut, le tarif de la région sélectionnée s’applique.',
    campaignTitle: 'Nom de la campagne', targetRegionCodes: 'Régions ciblées (codes séparés par des virgules, vide = toutes)',
    targetCountryCodes: 'Pays ciblés (codes ISO séparés par des virgules, vide = tous)',
    priorityLabel: 'Priorité', addDraft: 'Ajouter un brouillon', adServing: 'Diffusion publicitaire',
    episodesBetween: 'Épisodes entre les publicités', maxDaily: 'Limite quotidienne d’impressions', latestImpressions: 'Impressions récentes',
    adAnalytics: 'Statistiques publicitaires', recentSummary: 'Résumé des {count} dernières impressions.',
    sampleImpressions: 'Impressions de l’échantillon', uniqueViewers: 'Spectateurs uniques',
    fixedRateInfo: 'Les tarifs fixes sont affichés séparément et ne sont pas automatiquement considérés comme des revenus acquis. Il s’agit d’une estimation, pas d’un paiement confirmé.',
    campaign: 'Campagne', impressionsCount: 'impressions', allRegions: 'Toutes les régions', allCountries: 'Tous les pays',
    noCampaigns: 'Aucune campagne pour le moment.', noData: 'Les données apparaîtront après les premières impressions.',
    deleteCampaign: 'Supprimer'
  },
  es: {
    adFrequencyLabel: 'Mostrar un anuncio cada N episodios', saveAdSettings: 'Guardar configuración publicitaria',
    regionalAdDescription: 'Establece un precio publicitario estimado para cada región. CPM es el precio por 1.000 impresiones. Estas tarifas son informativas; la facturación a anunciantes no está automatizada.',
    paymentModel: 'Modelo de precios', cpmThousand: 'CPM · por 1.000 impresiones', fixedCampaign: 'Precio fijo de campaña',
    priceThousand: 'Precio por 1.000 impresiones', campaignCost: 'Precio de campaña', saveCountryRate: 'Guardar tarifa del país',
    countryRatePriority: 'La tarifa del país tiene prioridad sobre la regional. Si no existe una tarifa propia, se aplica la de la región seleccionada.',
    campaignTitle: 'Nombre de la campaña', targetRegionCodes: 'Regiones objetivo (códigos separados por comas, vacío = todas)',
    targetCountryCodes: 'Países objetivo (códigos ISO separados por comas, vacío = todos)',
    priorityLabel: 'Prioridad', addDraft: 'Añadir borrador', adServing: 'Difusión de anuncios',
    episodesBetween: 'Episodios entre anuncios', maxDaily: 'Máximo diario de impresiones', latestImpressions: 'Impresiones recientes',
    adAnalytics: 'Analítica publicitaria', recentSummary: 'Resumen de las últimas {count} impresiones.',
    sampleImpressions: 'Impresiones de la muestra', uniqueViewers: 'Espectadores únicos',
    fixedRateInfo: 'Las tarifas fijas se muestran por separado y no se cuentan automáticamente como ingresos obtenidos. Es una estimación, no un pago confirmado.',
    campaign: 'Campaña', impressionsCount: 'impresiones', allRegions: 'Todas las regiones', allCountries: 'Todos los países',
    noCampaigns: 'Todavía no hay campañas.', noData: 'Los datos aparecerán después de las primeras impresiones.',
    deleteCampaign: 'Eliminar'
  }
};

const episodeTranslations: Record<AppLanguage, Record<string, string>> = {"ky":{"episodesManagement":"Эпизоддорду башкаруу","selectSeries":"Сериалды тандаңыз","episodeNumber":"Эпизоддун номери","episodeTitle":"Эпизоддун аталышы","videoLink":"Видео шилтемеси","subtitleLink":"Субтитр шилтемеси","durationSeconds":"Узактыгы (секунд)","episodesList":"Эпизоддор","uploadVideo":"Видео жүктөө","saveEpisode":"Эпизодду сактоо","editEpisode":"Эпизодду түзөтүү","deleteEpisode":"Эпизодду өчүрүү","episodeIntro":"Видеолорду, субтитрлерди кошуп, эпизоддорду башкарыңыз","loadingSeriesShort":"Сериалдар жүктөлүүдө...","noSeriesCreate":"Сериалдар жок. Адегенде сериал түзүңүз.","editEpisodeLabel":"Эпизодду түзөтүү","addEpisodeLabel":"Эпизод кошуу","videoFile":"Видео файл (MP4, MOV, M4V, WEBM)","uploading":"Жүктөлүүдө...","uploadVideoLabel":"Видеону жүктөө","savingEpisode":"Сакталууда...","saveEpisodeChanges":"Өзгөртүүлөрдү сактоо","createEpisode":"Эпизод түзүү","cancelEditingEpisode":"Түзөтүүнү жокко чыгаруу","loadingEpisodes":"Эпизоддор жүктөлүүдө...","noEpisodes":"Эпизоддор жок. Биринчи эпизодду жогорудан кошуңуз.","durationMissing":"Узактыгы көрсөтүлгөн эмес","videoAdded":"Видео кошулду","videoMissing":"Видео жок","subtitlesAdded":"Субтитрлер кошулду","noSubtitles":"Субтитрлер жок","episodePermissions":"Администраторлор эпизоддорду кошуп жана түзөтө алышат. Эпизоддорду ээси гана өчүрө алат."},"ru":{"episodesManagement":"Управление эпизодами","selectSeries":"Выберите сериал","episodeNumber":"Номер эпизода","episodeTitle":"Название эпизода","videoLink":"Ссылка на видео","subtitleLink":"Ссылка на субтитры","durationSeconds":"Длительность (секунды)","episodesList":"Эпизоды","uploadVideo":"Загрузить видео","saveEpisode":"Сохранить эпизод","editEpisode":"Редактировать эпизод","deleteEpisode":"Удалить эпизод","episodeIntro":"Загружайте видео и субтитры, управляйте эпизодами","loadingSeriesShort":"Загрузка сериалов...","noSeriesCreate":"Сериалов нет. Сначала создайте сериал.","editEpisodeLabel":"Редактировать эпизод","addEpisodeLabel":"Добавить эпизод","videoFile":"Видеофайл (MP4, MOV, M4V, WEBM)","uploading":"Загрузка...","uploadVideoLabel":"Загрузить видео","savingEpisode":"Сохранение...","saveEpisodeChanges":"Сохранить изменения","createEpisode":"Создать эпизод","cancelEditingEpisode":"Отменить редактирование","loadingEpisodes":"Загрузка эпизодов...","noEpisodes":"Эпизодов пока нет. Добавьте первый эпизод выше.","durationMissing":"Длительность не указана","videoAdded":"Видео добавлено","videoMissing":"Видео отсутствует","subtitlesAdded":"Субтитры добавлены","noSubtitles":"Субтитров нет","episodePermissions":"Администраторы могут добавлять и редактировать эпизоды. Удалять эпизоды может только владелец."},"en":{"episodesManagement":"Episode management","selectSeries":"Select a series","episodeNumber":"Episode number","episodeTitle":"Episode title","videoLink":"Video URL","subtitleLink":"Subtitle URL","durationSeconds":"Duration (seconds)","episodesList":"Episodes","uploadVideo":"Upload video","saveEpisode":"Save episode","editEpisode":"Edit episode","deleteEpisode":"Delete episode","episodeIntro":"Upload videos and subtitles, and manage episodes","loadingSeriesShort":"Loading series...","noSeriesCreate":"No series found. Create a series first.","editEpisodeLabel":"Edit episode","addEpisodeLabel":"Add episode","videoFile":"Video file (MP4, MOV, M4V, WEBM)","uploading":"Uploading...","uploadVideoLabel":"Upload video","savingEpisode":"Saving...","saveEpisodeChanges":"Save changes","createEpisode":"Create episode","cancelEditingEpisode":"Cancel editing","loadingEpisodes":"Loading episodes...","noEpisodes":"No episodes yet. Add the first episode above.","durationMissing":"Duration not specified","videoAdded":"Video added","videoMissing":"Video missing","subtitlesAdded":"Subtitles added","noSubtitles":"No subtitles","episodePermissions":"Administrators can add and edit episodes. Only the owner can delete episodes."},"fr":{"episodesManagement":"Gestion des épisodes","selectSeries":"Choisir une série","episodeNumber":"Numéro de l’épisode","episodeTitle":"Titre de l’épisode","videoLink":"Lien vidéo","subtitleLink":"Lien des sous-titres","durationSeconds":"Durée (secondes)","episodesList":"Épisodes","uploadVideo":"Téléverser la vidéo","saveEpisode":"Enregistrer l’épisode","editEpisode":"Modifier l’épisode","deleteEpisode":"Supprimer l’épisode","episodeIntro":"Téléversez des vidéos et des sous-titres, et gérez les épisodes","loadingSeriesShort":"Chargement des séries...","noSeriesCreate":"Aucune série. Créez d’abord une série.","editEpisodeLabel":"Modifier l’épisode","addEpisodeLabel":"Ajouter un épisode","videoFile":"Fichier vidéo (MP4, MOV, M4V, WEBM)","uploading":"Téléversement...","uploadVideoLabel":"Téléverser la vidéo","savingEpisode":"Enregistrement...","saveEpisodeChanges":"Enregistrer les modifications","createEpisode":"Créer un épisode","cancelEditingEpisode":"Annuler la modification","loadingEpisodes":"Chargement des épisodes...","noEpisodes":"Aucun épisode. Ajoutez le premier épisode ci-dessus.","durationMissing":"Durée non indiquée","videoAdded":"Vidéo ajoutée","videoMissing":"Vidéo absente","subtitlesAdded":"Sous-titres ajoutés","noSubtitles":"Aucun sous-titre","episodePermissions":"Les administrateurs peuvent ajouter et modifier les épisodes. Seul le propriétaire peut les supprimer."},"es":{"episodesManagement":"Gestión de episodios","selectSeries":"Seleccionar una serie","episodeNumber":"Número del episodio","episodeTitle":"Título del episodio","videoLink":"Enlace del vídeo","subtitleLink":"Enlace de subtítulos","durationSeconds":"Duración (segundos)","episodesList":"Episodios","uploadVideo":"Subir vídeo","saveEpisode":"Guardar episodio","editEpisode":"Editar episodio","deleteEpisode":"Eliminar episodio","episodeIntro":"Sube vídeos y subtítulos, y administra los episodios","loadingSeriesShort":"Cargando series...","noSeriesCreate":"No hay series. Primero crea una serie.","editEpisodeLabel":"Editar episodio","addEpisodeLabel":"Añadir episodio","videoFile":"Archivo de vídeo (MP4, MOV, M4V, WEBM)","uploading":"Subiendo...","uploadVideoLabel":"Subir vídeo","savingEpisode":"Guardando...","saveEpisodeChanges":"Guardar cambios","createEpisode":"Crear episodio","cancelEditingEpisode":"Cancelar edición","loadingEpisodes":"Cargando episodios...","noEpisodes":"Todavía no hay episodios. Añade el primero arriba.","durationMissing":"Duración no especificada","videoAdded":"Vídeo añadido","videoMissing":"Vídeo no disponible","subtitlesAdded":"Subtítulos añadidos","noSubtitles":"Sin subtítulos","episodePermissions":"Los administradores pueden añadir y editar episodios. Solo el propietario puede eliminarlos."}};

function detectAppLanguage(): AppLanguage {
  try {
    const saved = window.localStorage.getItem('minidrama-language');
    if (saved && supportedLanguages.some(language => language.code === saved)) return saved as AppLanguage;
    const telegramLanguage = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || navigator.language || 'ru').toLowerCase();
    if (telegramLanguage.startsWith('ky')) return 'ky';
    if (telegramLanguage.startsWith('fr')) return 'fr';
    if (telegramLanguage.startsWith('es')) return 'es';
    if (telegramLanguage.startsWith('en')) return 'en';
  } catch {
    return 'ru';
  }
  return 'ru';
}


type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

type AdminInfo = {
  id: string;
  name: string;
  role: 'owner' | 'admin';
  permissions: string[];
};

type Administrator = {
  id: number;
  telegram_id: string;
  display_name: string;
  role: string;
  created_at: string;
  created_by: string;
};

type PartnerMemberAdmin = {
  telegram_user_id: string;
  role: 'owner' | 'manager' | 'editor' | 'analyst';
  status: 'active' | 'invited' | 'disabled';
};

type PartnerAdmin = {
  id: string;
  display_name: string;
  partner_type: 'creator' | 'studio' | 'official_partner' | string;
  status: 'pending' | 'active' | 'paused' | 'blocked' | 'rejected' | string;
  legal_name?: string | null;
  contact_email?: string | null;
  country_code?: string | null;
  created_at: string;
  members: PartnerMemberAdmin[];
};

type PartnerInvitation = {
  partner: {
    id: string;
    display_name: string;
    partner_type: string;
    status: string;
  };
  membership: {
    role: string;
    status: string;
  };
};

type ActivePartner = PartnerInvitation;

type Series = {
  id: string;
  title: string;
  genre: string;
  episodes: number;
  minutes: string;
  rating: string;
  description: string;
  poster: string;
  premium: boolean;
  audioLanguage: string;
  subtitleLanguage: string;
  releaseYear: number | null;
  status: string;
  country: string;
  ageRating: string;
  createdAt: string;
};

type CatalogEpisode = Partial<IntroTiming> & {
  id: number; episode_number: number; season_number?: number | null; season_episode_number?: number | null; title: string | null; duration_seconds: number | null;
};
type EpisodeSeasonMetadata = { episode_number: number; season_number?: number | null; season_episode_number?: number | null };
const episodeSeason = (item: EpisodeSeasonMetadata) => item.season_number || 1;
const episodeLocalNumber = (item: EpisodeSeasonMetadata) => item.season_episode_number || item.episode_number;
const sortEpisodesBySeason = (a: EpisodeSeasonMetadata,b: EpisodeSeasonMetadata) => episodeSeason(a)-episodeSeason(b) || episodeLocalNumber(a)-episodeLocalNumber(b) || a.episode_number-b.episode_number;
const nextSeasonEpisode = (items: EpisodeSeasonMetadata[], season:number) => {
  const used = new Set(items.filter(item => episodeSeason(item) === season).map(episodeLocalNumber));
  let number = 1; while (used.has(number)) number++; return number;
};

type EpisodeIndexState = {
  seriesId: string; status: 'loading' | 'ready' | 'error'; items: CatalogEpisode[];
};

type SeriesForm = {
  title: string;
  description: string;
  poster_url: string;
  episodes_count: string;
  language: string;
  genre: string;
  audio_language: string;
  subtitle_language: string;
  release_year: string;
  rating: string;
  status: string;
  country: string;
  age_rating: string;
  is_premium: boolean;
};

type SystemOverview = {
  totals: {
    series: number;
    episodes: number;
    administrators: number;
  };
  system_status: {
    api: 'online' | 'offline';
    supabase: 'connected' | 'error';
    storage: 'connected' | 'error';
  };
  recent_activity: Array<{
    id: number;
    actor_telegram_id: string;
    action: string;
    target_telegram_id?: string | null;
    details?: Record<string, unknown> | null;
    created_at: string;
  }>;
};

type PlatformStatistics = {
  known_viewers: number;
  active_viewers_7d: number;
  active_viewers_30d: number;
  saved_watch_positions: number;
  favorites: number;
  total_play_events: number;
  unique_play_viewers: number;
  top_series: Array<{ series_id: string; title: string; viewer_count: number; saved_positions: number; play_count: number }>;
  top_episodes: Array<{ series_id: string; title: string; episode_number: number; play_count: number }>;
  daily_plays_7d: Array<{ date: string; count: number }>;
  daily_plays_30d: Array<{ date: string; count: number }>;
};

type CommentItem = {
  id: number;
  series_id: string | null;
  episode_id: number | null;
  telegram_user_id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  body: string;
  parent_id: number | null;
  like_count: number;
  created_at: string;
  author_role?: 'owner' | 'admin' | null;
};

type AuthStatus = 'checking' | 'verified' | 'guest' | 'error';

type Announcement = {
  id: number;
  title: string;
  message: string;
  category: 'news' | 'new_episodes' | 'maintenance';
  status: 'draft' | 'published';
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  published_at: string | null;
};
type AnnouncementForm = {
  title: string;
  message: string;
  category: Announcement['category'];
  status: Announcement['status'];
  starts_at: string;
  ends_at: string;
};

const emptySeriesForm: SeriesForm = {
  title: '',
  description: '',
  poster_url: '',
  episodes_count: '1',
  language: 'Japanese',
  genre: '',
  audio_language: 'Russian',
  subtitle_language: 'English',
  release_year: '',
  rating: '',
  status: 'draft',
  country: '',
  age_rating: '',
  is_premium: false
};

function toLocalDateTimeInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

const animeGenreLabels: Record<string, Record<AppLanguage, string>> = {
  Action: { en: 'Action', ru: 'Экшен', ky: 'Экшен', fr: 'Action', es: 'Acción' },
  Adventure: { en: 'Adventure', ru: 'Приключения', ky: 'Укмуштуу окуялар', fr: 'Aventure', es: 'Aventura' },
  Comedy: { en: 'Comedy', ru: 'Комедия', ky: 'Комедия', fr: 'Comédie', es: 'Comedia' },
  Drama: { en: 'Drama', ru: 'Драма', ky: 'Драма', fr: 'Drame', es: 'Drama' },
  Fantasy: { en: 'Fantasy', ru: 'Фэнтези', ky: 'Фэнтези', fr: 'Fantasy', es: 'Fantasía' },
  Horror: { en: 'Horror', ru: 'Ужасы', ky: 'Коркунуч', fr: 'Horreur', es: 'Terror' },
  Isekai: { en: 'Isekai', ru: 'Исекай', ky: 'Исекай', fr: 'Isekai', es: 'Isekai' },
  Mystery: { en: 'Mystery', ru: 'Детектив', ky: 'Детектив', fr: 'Mystère', es: 'Misterio' },
  Romance: { en: 'Romance', ru: 'Романтика', ky: 'Романтика', fr: 'Romance', es: 'Romance' },
  'Sci-Fi': { en: 'Sci-Fi', ru: 'Фантастика', ky: 'Фантастика', fr: 'Science-fiction', es: 'Ciencia ficción' },
  'Slice of Life': { en: 'Slice of Life', ru: 'Повседневность', ky: 'Күнүмдүк жашоо', fr: 'Tranche de vie', es: 'Vida cotidiana' },
  Sports: { en: 'Sports', ru: 'Спорт', ky: 'Спорт', fr: 'Sports', es: 'Deportes' },
  Supernatural: { en: 'Supernatural', ru: 'Сверхъестественное', ky: 'Табияттан тыш', fr: 'Surnaturel', es: 'Sobrenatural' },
  Thriller: { en: 'Thriller', ru: 'Триллер', ky: 'Триллер', fr: 'Thriller', es: 'Suspense' },
  "Mecha": {"en":"Mecha","ru":"Меха","ky":"Меха","fr":"Mecha","es":"Mecha"},
  "Magical Girl": {"en":"Magical Girl","ru":"Махо-сёдзё","ky":"Сыйкырдуу кыздар","fr":"Magical girl","es":"Chicas mágicas"},
  "School": {"en":"School","ru":"Школьная жизнь","ky":"Мектеп жашоосу","fr":"Vie scolaire","es":"Vida escolar"},
  "Martial Arts": {"en":"Martial Arts","ru":"Боевые искусства","ky":"Мушташ өнөрү","fr":"Arts martiaux","es":"Artes marciales"},
  "Psychological": {"en":"Psychological","ru":"Психологическое","ky":"Психологиялык","fr":"Psychologique","es":"Psicológico"},
  "Historical": {"en":"Historical","ru":"Историческое","ky":"Тарыхый","fr":"Historique","es":"Histórico"},
  "Music": {"en":"Music","ru":"Музыкальное","ky":"Музыкалык","fr":"Musique","es":"Música"},
  "Military": {"en":"Military","ru":"Военное","ky":"Аскердик","fr":"Militaire","es":"Militar"},
  "Magic": {"en":"Magic","ru":"Магия","ky":"Сыйкыр","fr":"Magie","es":"Magia"},
  "Super Power": {"en":"Super Power","ru":"Сверхспособности","ky":"Өзгөчө күчтөр","fr":"Super-pouvoirs","es":"Superpoderes"},
  "Survival": {"en":"Survival","ru":"Выживание","ky":"Аман калуу","fr":"Survie","es":"Supervivencia"},
  "Gourmet": {"en":"Gourmet","ru":"Кулинария","ky":"Ашпозчулук","fr":"Cuisine","es":"Gastronomía"},
  "Time Travel": {"en":"Time Travel","ru":"Путешествия во времени","ky":"Убакыт саякаты","fr":"Voyage temporel","es":"Viajes en el tiempo"},
  "Idol": {"en":"Idol","ru":"Айдолы","ky":"Айдолдор","fr":"Idoles","es":"Ídolos"},
  "Harem": {"en":"Harem","ru":"Гарем","ky":"Гарем","fr":"Harem","es":"Harén"},
  "Reverse Harem": {"en":"Reverse Harem","ru":"Обратный гарем","ky":"Тескери гарем","fr":"Harem inversé","es":"Harén inverso"}
};
const animeAudienceLabels: Record<string, Record<AppLanguage, string>> = {
  "Shonen": {"en":"Shonen","ru":"Сёнэн","ky":"Сёнэн","fr":"Shōnen","es":"Shōnen"},
  "Shojo": {"en":"Shojo","ru":"Сёдзё","ky":"Сёдзё","fr":"Shōjo","es":"Shōjo"},
  "Seinen": {"en":"Seinen","ru":"Сэйнэн","ky":"Сэйнэн","fr":"Seinen","es":"Seinen"},
  "Josei": {"en":"Josei","ru":"Дзёсэй","ky":"Дзёсэй","fr":"Josei","es":"Josei"},
  "Kodomo": {"en":"Kids / Kodomo","ru":"Кодомо (детское)","ky":"Кодомо (балдар үчүн)","fr":"Kodomo (enfants)","es":"Kodomo (infantil)"}
};
const animeGenreOptions = Object.keys(animeGenreLabels);
const animeAudienceOptions = Object.keys(animeAudienceLabels);
const animeTagLabels = { ...animeGenreLabels, ...animeAudienceLabels };
const animeTagOptions = [...animeGenreOptions, ...animeAudienceOptions];
const isAnimeAudience = (tag: string) => animeAudienceOptions.includes(tag);
const normalizeAnimeTag = (value: string) => value.trim().toLowerCase().replace(/ō/g, 'o').replace(/ū/g, 'u');
const animeTagAliases: Record<string, string> = {
  shounen: 'Shonen', shoujo: 'Shojo', 'сенен': 'Shonen', 'сёнен': 'Shonen',
  'седзе': 'Shojo', 'сейнен': 'Seinen', 'сэйнен': 'Seinen', 'дзесей': 'Josei',
  kids: 'Kodomo', 'детское': 'Kodomo', 'кодомо': 'Kodomo',
  'mahou shoujo': 'Magical Girl', 'mahou shojo': 'Magical Girl', 'махо-седзе': 'Magical Girl',
  'magical girls': 'Magical Girl', 'school life': 'School', 'super powers': 'Super Power', superpower: 'Super Power',
  'music anime': 'Music', food: 'Gourmet', 'science fiction': 'Sci-Fi', 'sci fi': 'Sci-Fi'
};

function splitAnimeGenres(value: string | null | undefined): string[] {
  const unique = new Map<string, string>();
  for (const raw of String(value || '').split(/[,;|]+/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeAnimeTag(trimmed);
    const alias = Object.prototype.hasOwnProperty.call(animeTagAliases, key) ? animeTagAliases[key] : undefined;
    const canonical = alias || animeTagOptions.find(option => normalizeAnimeTag(option) === key ||
      Object.values(animeTagLabels[option]).some(label => normalizeAnimeTag(label) === key)) || trimmed;
    const normalized = canonical.toLowerCase();
    if (normalized !== 'all' && !unique.has(normalized)) unique.set(normalized, canonical);
  }
  return [...unique.values()];
}
function toggleAnimeGenre(value: string, choice: string): string {
  const tags = splitAnimeGenres(value);
  const match = tags.some(tag => tag.toLowerCase() === choice.toLowerCase());
  return (match ? tags.filter(tag => tag.toLowerCase() !== choice.toLowerCase()) : [...tags, choice]).join(', ');
}
function mapSeries(item: any): Series {
  return {
    id: item.id,
    title: item.title || 'Untitled',
    genre: splitAnimeGenres(item.genre).join(', '),
    episodes: item.episodes_count || 1,
    minutes: '',
    rating: item.rating != null ? String(item.rating) : 'New',
    description: item.description || '',
    poster: item.poster_url || '',
    premium: false,
    audioLanguage: item.audio_language || 'Russian',
    subtitleLanguage: item.subtitle_language || 'English',
    releaseYear: item.release_year ?? null,
    status: item.status || 'Неизвестно',
    country: item.country || '',
    ageRating: item.age_rating || '',
    createdAt: item.created_at || ''
  };
}

const notificationTranslations: Record<AppLanguage, Record<string,string>> = {
  "ru": {
    "episodeNotifications": "Уведомления о новых сериях",
    "episodeNotificationsHint": "Telegram сообщит о новых сериях аниме из избранного.",
    "episodeNotificationsGuest": "Откройте приложение через Telegram, чтобы включить уведомления.",
    "episodeNotificationsUnavailable": "Уведомления временно недоступны.",
    "episodeNotificationsDenied": "Разрешите боту ANIKYRA отправлять вам сообщения.",
    "episodeNotificationsSaveError": "Не удалось сохранить настройку.",
    "episodeNotificationsRetry": "Повторить"
  },
  "ky": {
    "episodeNotifications": "Жаңы эпизоддор жөнүндө билдирмелер",
    "episodeNotificationsHint": "Тандалган анимелердин жаңы эпизоддору тууралуу Telegram билдирет.",
    "episodeNotificationsGuest": "Билдирмелерди иштетүү үчүн Telegram аркылуу ачыңыз.",
    "episodeNotificationsUnavailable": "Билдирмелер убактылуу жеткиликсиз.",
    "episodeNotificationsDenied": "ANIKYRA ботуна билдирүү жөнөтүүгө уруксат бериңиз.",
    "episodeNotificationsSaveError": "Жөндөөнү сактоо мүмкүн болгон жок.",
    "episodeNotificationsRetry": "Кайталоо"
  },
  "en": {
    "episodeNotifications": "New episode notifications",
    "episodeNotificationsHint": "Get Telegram messages about new episodes of anime in your favorites.",
    "episodeNotificationsGuest": "Open in Telegram to enable notifications.",
    "episodeNotificationsUnavailable": "Notifications are temporarily unavailable.",
    "episodeNotificationsDenied": "Allow the ANIKYRA bot to send you messages.",
    "episodeNotificationsSaveError": "Could not save notification preference.",
    "episodeNotificationsRetry": "Retry"
  },
  "fr": {
    "episodeNotifications": "Notifications de nouveaux épisodes",
    "episodeNotificationsHint": "Recevez un message Telegram pour les nouveaux épisodes de vos favoris.",
    "episodeNotificationsGuest": "Ouvrez l’application dans Telegram pour activer les notifications.",
    "episodeNotificationsUnavailable": "Notifications temporairement indisponibles.",
    "episodeNotificationsDenied": "Autorisez le bot ANIKYRA à vous envoyer des messages.",
    "episodeNotificationsSaveError": "Impossible d’enregistrer le réglage.",
    "episodeNotificationsRetry": "Réessayer"
  },
  "es": {
    "episodeNotifications": "Avisos de nuevos episodios",
    "episodeNotificationsHint": "Recibe mensajes de Telegram sobre los nuevos episodios de tus favoritos.",
    "episodeNotificationsGuest": "Abre la aplicación desde Telegram para activar los avisos.",
    "episodeNotificationsUnavailable": "Avisos temporalmente no disponibles.",
    "episodeNotificationsDenied": "Permite al bot ANIKYRA enviarte mensajes.",
    "episodeNotificationsSaveError": "No se pudo guardar el ajuste.",
    "episodeNotificationsRetry": "Reintentar"
  }
};

const introTranslations: Record<AppLanguage, Record<string,string>> = {
  ru:{"autoSkipIntro":"Автопропуск опенинга","autoSkipIntroHint":"Пропускать заставку автоматически, если для серии указано время опенинга.","skipIntro":"Пропустить опенинг","introStart":"Начало опенинга (сек.)","introEnd":"Конец опенинга (сек.)","introHint":"Необязательно. Оставьте оба поля пустыми, если опенинга нет.","introError":"Укажите начало и конец опенинга в секундах: конец должен быть позже начала и раньше конца видео."},
  ky:{"autoSkipIntro":"Опенингди автоматтык өткөрүү","autoSkipIntroHint":"Эпизоддун опенинг убактысы көрсөтүлсө, аны автоматтык өткөрүп жиберүү.","skipIntro":"Опенингди өткөрүп жиберүү","introStart":"Опенингдин башы (сек.)","introEnd":"Опенингдин аягы (сек.)","introHint":"Милдеттүү эмес. Опенинг жок болсо, талааларды бош калтырыңыз.","introError":"Опенингдин башын жана аягын туура көрсөтүңүз."},
  en:{"autoSkipIntro":"Auto-skip intro","autoSkipIntroHint":"Automatically skip the intro when the episode has intro timing.","skipIntro":"Skip intro","introStart":"Intro start (seconds)","introEnd":"Intro end (seconds)","introHint":"Optional. Leave both fields empty if there is no intro.","introError":"Enter a valid intro start and end before the end of the video."},
  fr:{"autoSkipIntro":"Passer automatiquement le générique","autoSkipIntroHint":"Passe automatiquement le générique si ses horaires sont renseignés.","skipIntro":"Passer le générique","introStart":"Début du générique (s)","introEnd":"Fin du générique (s)","introHint":"Facultatif. Laissez les deux champs vides sans générique.","introError":"Indiquez un début et une fin valides avant la fin de la vidéo."},
  es:{"autoSkipIntro":"Saltar intro automáticamente","autoSkipIntroHint":"Omite automáticamente la intro cuando se ha definido su duración.","skipIntro":"Saltar introducción","introStart":"Inicio de intro (seg.)","introEnd":"Fin de intro (seg.)","introHint":"Opcional. Deja ambos campos vacíos si no hay introducción.","introError":"Indica un inicio y un fin válidos antes del final del vídeo."}
};

const seasonTranslations: Record<AppLanguage, Record<string,string>> = {
  ru:{seasonLabel:'Сезон',seasonEpisodeNumber:'Номер серии в сезоне',seasonUnavailable:"Поддержка сезонов на сервере ещё не активирована."},
  ky:{seasonLabel:'Сезон',seasonEpisodeNumber:'Сезондогу эпизоддун номери',seasonUnavailable:"Серверде сезондор азырынча иштетиле элек."},
  en:{seasonLabel:'Season',seasonEpisodeNumber:'Episode number in season',seasonUnavailable:"Season support is not active on the server yet."},
  fr:{seasonLabel:'Saison',seasonEpisodeNumber:'Numéro d’épisode dans la saison',seasonUnavailable:"Les saisons ne sont pas encore activées sur le serveur."},
  es:{seasonLabel:'Temporada',seasonEpisodeNumber:'Número de episodio en la temporada',seasonUnavailable:"Las temporadas aún no están activadas en el servidor."}
};

const playerSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const PLAYER_SPEED_STORAGE = 'anikyra_playback_speed';
const AUTO_SKIP_INTRO_STORAGE = 'anikyra_auto_skip_intro';
function getPreferredAutoSkipIntro(): boolean {
  try { return localStorage.getItem(AUTO_SKIP_INTRO_STORAGE) === 'true'; }
  catch { return false; }
}
function getPreferredPlaybackSpeed(): number {
  try {
    const saved = Number(localStorage.getItem(PLAYER_SPEED_STORAGE));
    return playerSpeeds.includes(saved) ? saved : 1;
  } catch { return 1; }
}
function getSeekTarget(current: number, duration: number, delta: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(delta)) return null;
  return Math.max(0, Math.min(duration, current + delta));
}

export default function App() {
  const [tab, setTab] = useState('Home');
  const [appLanguage, setAppLanguage] = useState<AppLanguage>(detectAppLanguage);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const displayGenre = (value: string) => {
    if (value.trim().toLowerCase() === 'all') return t('allGenres');
    return splitAnimeGenres(value).map(tag => animeTagLabels[tag]?.[appLanguage] || tag).join(' · ');
  };
  const t = (key: string) => notificationTranslations[appLanguage][key] || introTranslations[appLanguage][key] || seasonTranslations[appLanguage][key] || translations[appLanguage][key] || extraTranslations[appLanguage][key] || homeProfileTranslations[appLanguage][key] || adminTranslations[appLanguage][key] || adminUiTranslations[appLanguage][key] || adminDetailTranslations[appLanguage][key] || adminAdsExtraTranslations[appLanguage][key] || episodeTranslations[appLanguage][key] || translations.en[key] || extraTranslations.en[key] || homeProfileTranslations.en[key] || adminTranslations.en[key] || adminUiTranslations.en[key] || adminDetailTranslations.en[key] || adminAdsExtraTranslations.en[key] || episodeTranslations.en[key] || key;
  const changeAppLanguage = (language: AppLanguage) => {
    setAppLanguage(language);
    window.localStorage.setItem('minidrama-language', language);
    setLanguageMenuOpen(false);
  };
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');
  const [audienceFilter, setAudienceFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [audioFilter, setAudioFilter] = useState('All');
  const [subtitleFilter, setSubtitleFilter] = useState('All');
  const [catalogSort, setCatalogSort] = useState('newest');

  const [selected, setSelected] = useState<Series | null>(null);
  const [episodeIndex, setEpisodeIndex] = useState<EpisodeIndexState | null>(null);
  const [episodeIndexRetry, setEpisodeIndexRetry] = useState(0);
  const [displayedSeason, setDisplayedSeason] = useState(1);
  const [episodeLoadError, setEpisodeLoadError] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteBusy, setFavoriteBusy] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState('');

  const [episode, setEpisode] = useState(1);
  const [currentEpisodeId, setCurrentEpisodeId] = useState<number | null>(null);
  const [commentScope, setCommentScope] = useState<'series' | 'episode'>('series');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [series, setSeries] = useState<Series[]>([]);
  const [popularSeriesCounts, setPopularSeriesCounts] = useState<Array<{ series_id: string; play_count: number }>>([]);
  const [watchHistoryItems, setWatchHistoryItems] = useState<Array<{ series_id: string; episode_number: number; season_number?:number|null; season_episode_number?:number|null; progress_seconds: number; created_at: string }>>([]);
  const [watchHistoryLoading, setWatchHistoryLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const [videoUrl, setVideoUrl] = useState('');
  const [subtitleUrl, setSubtitleUrl] = useState('');
  const [episodeLoading, setEpisodeLoading] = useState(false);
  const [audioTracks, setAudioTracks] = useState<Array<{ id: number; episode_id: number; language_code: string; video_url: string; subtitle_url?: string | null; is_default: boolean }>>([]);
  const [selectedAudioLanguage, setSelectedAudioLanguage] = useState('');
  const [preferredAudioLanguage, setPreferredAudioLanguage] = useState(() => {
    try { return localStorage.getItem('minidrama_preferred_audio_language') || ''; }
    catch { return ''; }
  });
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const pendingAudioSeek = useRef<number | null>(null);

  // VIDEO RESUME

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(getPreferredPlaybackSpeed);
  const [playerReady, setPlayerReady] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);
  const [autoSkipIntro, setAutoSkipIntro] = useState(getPreferredAutoSkipIntro);
  const introSkippedThisSession = useRef(false);
  const changeAutoSkipIntro = (enabled: boolean) => {
    setAutoSkipIntro(enabled);
    try { localStorage.setItem(AUTO_SKIP_INTRO_STORAGE, String(enabled)); } catch {}
  };
  const [playbackError, setPlaybackError] = useState(false);
  const [episodeEnded, setEpisodeEnded] = useState(false);
  const [playerNotice, setPlayerNotice] = useState('');
  const [transitionPending, setTransitionPending] = useState(false);
  const [resumePosition, setResumePosition] = useState(0);
  const [resumeReady, setResumeReady] = useState(false);
  const lastSavedProgress = useRef(0);
  const savingProgress = useRef(false);
  const countedPlaySession = useRef('');
  const completedEpisodeForAd = useRef(false);
  const episodeAdTransitionBusy = useRef(false);
  const adsgramController = useRef<ReturnType<NonNullable<Window['Adsgram']>['init']> | null>(null);

  // TELEGRAM AUTH

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');
  const [notificationPreference, setNotificationPreference] = useState<{available:boolean;enabled:boolean} | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [notificationRetry, setNotificationRetry] = useState(0);

  // ADMIN ACCESS

  const [adminInfo, setAdminInfo] =
    useState<AdminInfo | null>(null);

  const [adminChecking, setAdminChecking] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [webhookStatus, setWebhookStatus] = useState<any>(null);
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [webhookMessage, setWebhookMessage] = useState('');
  const [webhookError, setWebhookError] = useState('');

  // ADMINISTRATOR MANAGEMENT

  const [adminSection, setAdminSection] = useState<
    'main' | 'administrators' | 'series' | 'episodes' | 'announcements' | 'ads' | 'partners' | 'system' | 'statistics'
  >('main');

  const [partnerAdminItems, setPartnerAdminItems] = useState<PartnerAdmin[]>([]);
  const [partnerAdminLoading, setPartnerAdminLoading] = useState(false);
  const [partnerAdminError, setPartnerAdminError] = useState('');
  const [partnerAdminMessage, setPartnerAdminMessage] = useState('');
  const [partnerBusyId, setPartnerBusyId] = useState('');
  const [partnerMemberDrafts, setPartnerMemberDrafts] = useState<Record<string, { telegram_user_id: string; role: string }>>({});
  const [partnerMemberBusyId, setPartnerMemberBusyId] = useState('');
  const [adminPartnerPayouts, setAdminPartnerPayouts] = useState<any[]>([]);
  const [adminPartnerPayoutsLoading, setAdminPartnerPayoutsLoading] = useState(false);
  const [adminPartnerPayoutError, setAdminPartnerPayoutError] = useState('');
  const [adminPartnerPayoutBusyId, setAdminPartnerPayoutBusyId] = useState<number | null>(null);
  const [partnerRevenueDrafts, setPartnerRevenueDrafts] = useState<Record<string,{advertising:string}>>({});
  const [partnerRevenueBusyId, setPartnerRevenueBusyId] = useState('');
  const [partnerRevenueMessage, setPartnerRevenueMessage] = useState('');
  const [partnerInvitations, setPartnerInvitations] = useState<PartnerInvitation[]>([]);
  const [activePartners, setActivePartners] = useState<ActivePartner[]>([]);
  const [partnerInvitationsLoading, setPartnerInvitationsLoading] = useState(false);
  const [partnerInvitationBusyId, setPartnerInvitationBusyId] = useState('');
  const [partnerInvitationError, setPartnerInvitationError] = useState('');
  const [partnerInvitationMessage, setPartnerInvitationMessage] = useState('');
  const [partnerTeamById, setPartnerTeamById] = useState<Record<string, PartnerMemberAdmin[]>>({});
  const [partnerAuditById, setPartnerAuditById] = useState<Record<string, any[]>>({});
  const [partnerAuditLoadingId, setPartnerAuditLoadingId] = useState('');
  const [partnerAuditError, setPartnerAuditError] = useState('');

  const [partnerTeamLoadingId, setPartnerTeamLoadingId] = useState('');
  const [partnerTeamBusyId, setPartnerTeamBusyId] = useState('');
  const [partnerTeamError, setPartnerTeamError] = useState('');
  const [partnerTeamMessage, setPartnerTeamMessage] = useState('');
  const [partnerTeamDrafts, setPartnerTeamDrafts] = useState<Record<string, { telegram_user_id: string; role: string }>>({});
  const [partnerSeriesById, setPartnerSeriesById] = useState<Record<string, any[]>>({});
  const [partnerSeriesLoading, setPartnerSeriesLoading] = useState(false);
  const [partnerSeriesError, setPartnerSeriesError] = useState('');
  const [partnerSeriesFormPartnerId, setPartnerSeriesFormPartnerId] = useState('');
  const [partnerSeriesEditingId, setPartnerSeriesEditingId] = useState('');
  const [partnerSeriesBusyId, setPartnerSeriesBusyId] = useState('');
  const [partnerSeriesFormMessage, setPartnerSeriesFormMessage] = useState('');
  const [partnerSeriesDraft, setPartnerSeriesDraft] = useState({
    title: '', description: '', poster_url: '', genre: 'Drama', episodes_count: '1',
    language: 'Drama', audio_language: 'Russian', subtitle_language: 'English',
    release_year: '', country: '', age_rating: ''
  });
  const [partnerSeriesDrafts, setPartnerSeriesDrafts] = useState<Record<string, { title: string; description: string; genre: string; audio_language: string; subtitle_language: string; episodes_count: string }>>({});
  const [partnerSeriesSavingId, setPartnerSeriesSavingId] = useState('');
  const [partnerSeriesActionError, setPartnerSeriesActionError] = useState('');
  const [partnerSeriesActionMessage, setPartnerSeriesActionMessage] = useState('');
  const [partnerEpisodeSeries, setPartnerEpisodeSeries] = useState<{partnerId:string; series:any} | null>(null);
  const [partnerEpisodes, setPartnerEpisodes] = useState<any[]>([]);
  const [partnerEpisodesLoading, setPartnerEpisodesLoading] = useState(false);
  const [partnerSeasonSupport, setPartnerSeasonSupport] = useState(false);
  const [partnerIntroSupport, setPartnerIntroSupport] = useState(false);
  const [partnerEpisodeSaving, setPartnerEpisodeSaving] = useState(false);
  const [partnerEpisodeUploading, setPartnerEpisodeUploading] = useState(false);
  const [partnerEpisodeFile, setPartnerEpisodeFile] = useState<File | null>(null);
  const [partnerEpisodeEditingId, setPartnerEpisodeEditingId] = useState<number | null>(null);
  const [partnerEpisodeError, setPartnerEpisodeError] = useState('');
  const [partnerEpisodeMessage, setPartnerEpisodeMessage] = useState('');
  const [partnerEpisodeDraft, setPartnerEpisodeDraft] = useState({episode_number:'1', season_number:'1', season_episode_number:'1', title:'', video_url:'', subtitle_url:'', duration_seconds:'', intro_start_seconds:'', intro_end_seconds:''});
  const [partnerAudioTracks, setPartnerAudioTracks] = useState<any[]>([]);
  const [partnerAudioLoading, setPartnerAudioLoading] = useState(false);
  const [partnerAudioSaving, setPartnerAudioSaving] = useState(false);
  const [partnerAudioUploading, setPartnerAudioUploading] = useState(false);
  const [partnerAudioFile, setPartnerAudioFile] = useState<File | null>(null);
  const [partnerAudioDraft, setPartnerAudioDraft] = useState({language_code:'en',video_url:'',subtitle_url:'',is_default:false});
  const [partnerAudioError, setPartnerAudioError] = useState('');
  const [partnerAudioMessage, setPartnerAudioMessage] = useState('');
  const [partnerAnalyticsById, setPartnerAnalyticsById] = useState<Record<string,any>>({});
  const [partnerAnalyticsLoading, setPartnerAnalyticsLoading] = useState(false);
  const [partnerAnalyticsError, setPartnerAnalyticsError] = useState('');
  const [partnerFinanceById, setPartnerFinanceById] = useState<Record<string,any>>({});
  const [partnerFinanceLoading, setPartnerFinanceLoading] = useState(false);
  const [partnerFinanceError, setPartnerFinanceError] = useState('');
  const [partnerPayoutDrafts, setPartnerPayoutDrafts] = useState<Record<string,{amount:string;method:string;recipient:string;account:string}>>({});
  const [partnerPayoutBusyId, setPartnerPayoutBusyId] = useState('');
  const [partnerPayoutMessage, setPartnerPayoutMessage] = useState('');

  const [administrators, setAdministrators] =
    useState<Administrator[]>([]);

  const [administratorsLoading, setAdministratorsLoading] =
    useState(false);

  const [administratorError, setAdministratorError] =
    useState('');

  const [newAdminId, setNewAdminId] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const [addingAdmin, setAddingAdmin] = useState(false);
  const [removingAdminId, setRemovingAdminId] = useState('');

  const [adminFormMessage, setAdminFormMessage] = useState('');

  const [userRegion, setUserRegion] = useState<any>(null);
  const [countrySelection, setCountrySelection] = useState('');
  const [countrySaving, setCountrySaving] = useState(false);
  const [countryMessage, setCountryMessage] = useState('');
  const [regionalAdminData, setRegionalAdminData] = useState<any>(null);
  const [regionalSelectedCode, setRegionalSelectedCode] = useState('cis_ex_ru');
  const [regionalAdForm, setRegionalAdForm] = useState({ pricing_model: 'cpm', rate_per_1000_impressions: '0', fixed_campaign_rate: '0', currency: 'USD' });
  const [countryAdForm, setCountryAdForm] = useState({ pricing_model: 'cpm', rate_per_1000_impressions: '0', fixed_campaign_rate: '0', currency: 'USD' });
  const [regionalAdSaving, setRegionalAdSaving] = useState(false);
  const [regionalAdMessage, setRegionalAdMessage] = useState('');
  const [countryAdSelectedCode, setCountryAdSelectedCode] = useState('KG');


  // AD MANAGEMENT (OWNER ONLY)
  const [adAdminData, setAdAdminData] = useState<any>(null);
  const [adAdminLoading, setAdAdminLoading] = useState(false);
  const [adAdminError, setAdAdminError] = useState('');
  const [adEnabled, setAdEnabled] = useState(false);
  const [adFrequency, setAdFrequency] = useState('1');
  const [adDailyLimit, setAdDailyLimit] = useState('100');
  const [adSettingsSaving, setAdSettingsSaving] = useState(false);
  const [adCreativeForm, setAdCreativeForm] = useState({ title: '', video_url: '', poster_url: '', click_url: '', priority: '0', target_region_codes: '', target_country_codes: '' });
  const [adCreativeSaving, setAdCreativeSaving] = useState(false);
  const [adVideoMode, setAdVideoMode] = useState<'gallery' | 'url'>('gallery');
  const [adVideoFile, setAdVideoFile] = useState<File | null>(null);
  const [adPosterFile, setAdPosterFile] = useState<File | null>(null);
  const [adVideoPreview, setAdVideoPreview] = useState('');
  const [adUploadStage, setAdUploadStage] = useState('');
  const adCreativeLock = useRef(false);
  useEffect(() => {
    if (!adVideoFile) { setAdVideoPreview(''); return; }
    const url = URL.createObjectURL(adVideoFile);
    setAdVideoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [adVideoFile]);
  const [adCreativeMessage, setAdCreativeMessage] = useState('');
  const [adTestBusy, setAdTestBusy] = useState(false);
  const [adTestMessage, setAdTestMessage] = useState('');
  const adTestSession = useRef(false);
  const adTestLock = useRef(false);
  const adTestController = useRef<ReturnType<NonNullable<Window['Adsgram']>['init']> | null>(null);
  const [adCreativeAction, setAdCreativeAction] = useState<number | null>(null);
  // SYSTEM SETTINGS OVERVIEW (OWNER ONLY)

  const [systemOverview, setSystemOverview] =
    useState<SystemOverview | null>(null);
  const [systemOverviewLoading, setSystemOverviewLoading] = useState(false);
  const [systemOverviewError, setSystemOverviewError] = useState('');
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('ANIKYRA временно на техобслуживании.');
  const [maintenanceStartsAt, setMaintenanceStartsAt] = useState('');
  const [maintenanceEndsAt, setMaintenanceEndsAt] = useState('');
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);
  const [maintenanceLoading, setMaintenanceLoading] = useState(true);
  const [maintenanceError, setMaintenanceError] = useState('');
  const [maintenancePublic, setMaintenancePublic] = useState<{ enabled: boolean; message: string; starts_at: string | null; ends_at: string | null } | null>(null);

  const [platformStatistics, setPlatformStatistics] =
    useState<PlatformStatistics | null>(null);
  const [statisticsLoading, setStatisticsLoading] = useState(false);
  const [statisticsError, setStatisticsError] = useState('');
  const [statisticsPeriod, setStatisticsPeriod] = useState<'7' | '30'>('7');

  // SERIES MANAGEMENT

  const [managedSeries, setManagedSeries] = useState<any[]>([]);
  const [managedSeriesLoading, setManagedSeriesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState('');
  const [seriesMessage, setSeriesMessage] = useState('');
  const [seriesSaving, setSeriesSaving] = useState(false);
  const [seriesPosterFile, setSeriesPosterFile] = useState<File | null>(null);
  const [deletingSeriesId, setDeletingSeriesId] = useState('');
  const [editingSeriesId, setEditingSeriesId] = useState('');
  const [seriesForm, setSeriesForm] =
    useState<SeriesForm>({ ...emptySeriesForm });

  // ANNOUNCEMENTS
  const emptyAnnouncementForm: AnnouncementForm = { title: '', message: '', category: 'news', status: 'draft', starts_at: '', ends_at: '' };
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [announcementDeleting, setAnnouncementDeleting] = useState<number | null>(null);
  const [announcementEditingId, setAnnouncementEditingId] = useState<number | null>(null);
  const [announcementForm, setAnnouncementForm] = useState<AnnouncementForm>({ ...emptyAnnouncementForm });
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [publicAnnouncements, setPublicAnnouncements] = useState<Announcement[]>([]);

  // API HELPER

  const getTelegramHeaders = () => {
    const initData = window.Telegram?.WebApp?.initData;

    if (!initData) {
      throw new Error('Telegram session missing. Reopen ANIKYRA.');
    }

    return {
      Authorization: `tma ${initData}`,
      'Content-Type': 'application/json'
    };
  };

  const apiRequest = async (path: string, options: RequestInit = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...getTelegramHeaders(),
        ...(options.headers || {})
      }
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(result.detail || 'Request failed');
    }

    return result;
  };

  // A verified Telegram session is the sole identity for the stored preference.
  const changeEpisodeNotifications = async (enabled: boolean) => {
    if (authStatus !== 'verified' || !notificationPreference?.available || notificationBusy) return;
    setNotificationBusy(true);
    setNotificationError('');
    try {
      if (enabled) {
        const tg = window.Telegram?.WebApp;
        const alreadyAllowed = tg?.initDataUnsafe?.user?.allows_write_to_pm === true;
        if (!alreadyAllowed) {
          if (typeof tg?.requestWriteAccess !== 'function' || (typeof tg.isVersionAtLeast === 'function' && !tg.isVersionAtLeast('6.9'))) {
            setNotificationError('episodeNotificationsDenied');
            return;
          }
          const allowed = await new Promise<boolean>(resolve => {
            tg.requestWriteAccess((accepted: boolean) => resolve(accepted === true));
          });
          if (!allowed) { setNotificationError('episodeNotificationsDenied'); return; }
        }
      }
      const result = await apiRequest('/notifications/preferences', {
        method:'PUT', body:JSON.stringify({enabled, language:appLanguage})
      });
      if (result.enabled !== enabled || result.available !== true) throw new Error('Notification preference unavailable');
      setNotificationPreference({available:true,enabled});
    } catch { setNotificationError('episodeNotificationsSaveError'); }
    finally { setNotificationBusy(false); }
  };

  const loadPartnerInvitations = async () => {
    if (authStatus !== 'verified') return;
    setPartnerInvitationsLoading(true);
    setPartnerInvitationError('');
    try {
      const result = await apiRequest('/partner/me');
      setPartnerInvitations(Array.isArray(result.invitations) ? result.invitations : []);
      setActivePartners(Array.isArray(result.partners) ? result.partners : []);
    } catch (error: any) {
      setPartnerInvitationError(error.message || 'Не удалось загрузить приглашения.');
    } finally {
      setPartnerInvitationsLoading(false);
    }
  };

  const loadPartnerFinance = async (partnerId: string) => {
    setPartnerFinanceLoading(true);
    setPartnerFinanceError('');
    try {
      const result = await apiRequest(`/partner/finance?partner_id=${encodeURIComponent(partnerId)}`);
      setPartnerFinanceById(current => ({...current,[partnerId]:result}));
    } catch(error:any) {
      setPartnerFinanceError(error.message || 'Не удалось загрузить финансовую информацию.');
    } finally { setPartnerFinanceLoading(false); }
  };

  const requestPartnerPayout = async (partnerId:string) => {
    const draft=partnerPayoutDrafts[partnerId] || {amount:'',method:'wise',recipient:'',account:''};
    const amount=Number(draft.amount);
    if(!Number.isFinite(amount)||amount<=0) {setPartnerFinanceError('Укажите корректную сумму выплаты.');return;}
    if(!draft.recipient.trim() || !draft.account.trim()) {setPartnerFinanceError('Заполните данные получателя и платёжного аккаунта.');return;}
    setPartnerPayoutBusyId(partnerId);setPartnerFinanceError('');setPartnerPayoutMessage('');
    try {
      await apiRequest(`/partner/payouts?partner_id=${encodeURIComponent(partnerId)}`,{
        method:'POST',
        body:JSON.stringify({
          amount,currency:'USD',payout_method:draft.method,
          payout_details:{recipient:draft.recipient.trim(),account:draft.account.trim()}
        })
      });
      await loadPartnerFinance(partnerId);
      setPartnerPayoutDrafts(current=>({...current,[partnerId]:{...draft,amount:''}}));
      setPartnerPayoutMessage('Заявка на выплату отправлена. Перевод будет выполнен после ручной проверки.');
    } catch(error:any) {setPartnerFinanceError(error.message || 'Не удалось отправить заявку.');}
    finally {setPartnerPayoutBusyId('');}
  };

  const loadPartnerAnalytics = async (partnerId: string) => {
    setPartnerAnalyticsLoading(true);
    setPartnerAnalyticsError('');
    try {
      const result = await apiRequest(`/partner/analytics?partner_id=${encodeURIComponent(partnerId)}`);
      setPartnerAnalyticsById(current => ({...current,[partnerId]:result}));
    } catch(error:any) {
      setPartnerAnalyticsError(error.message || 'Не удалось загрузить статистику партнёра.');
    } finally {
      setPartnerAnalyticsLoading(false);
    }
  };

  const loadPartnerSeries = async (partnerId: string) => {
    setPartnerSeriesLoading(true);
    setPartnerSeriesError('');
    try {
      const result = await apiRequest(`/partner/series?partner_id=${encodeURIComponent(partnerId)}`);
      setPartnerSeriesById(current => ({ ...current, [partnerId]: Array.isArray(result.series) ? result.series : [] }));
    } catch (error: any) {
      setPartnerSeriesError(error.message || 'Не удалось загрузить сериалы партнёра.');
    } finally {
      setPartnerSeriesLoading(false);
    }
  };


  const updatePartnerSeriesDraft = (partnerId: string, field: string, value: string) => {
    setPartnerSeriesDrafts(current => ({
      ...current,
      [partnerId]: {
        ...(current[partnerId] ?? {
          title: '',
          description: '',
          genre: '',
          audio_language: 'Russian',
          subtitle_language: 'English',
          episodes_count: '1'
        }),
        [field]: value
      }
    }));
  };

  const createPartnerSeries = async (partnerId: string) => {
    const draft = partnerSeriesDrafts[partnerId] || {
      title: '', description: '', genre: 'Drama',
      audio_language: 'Russian', subtitle_language: 'English', episodes_count: '1'
    };
    if (!draft.title.trim()) {
      setPartnerSeriesActionError('Укажите название сериала.');
      return;
    }
    setPartnerSeriesSavingId(partnerId);
    setPartnerSeriesActionError('');
    setPartnerSeriesActionMessage('');
    try {
      await apiRequest(`/partner/series?partner_id=${encodeURIComponent(partnerId)}`, {
        method: 'POST',
        body: JSON.stringify({
          title: draft.title.trim(),
          description: draft.description,
          genre: draft.genre,
          audio_language: draft.audio_language,
          subtitle_language: draft.subtitle_language,
          episodes_count: Math.max(1, Number(draft.episodes_count) || 1)
        })
      });
      await loadPartnerSeries(partnerId);
      setPartnerSeriesDrafts(current => ({ ...current, [partnerId]: {
        title: '', description: '', genre: 'Drama',
        audio_language: 'Russian', subtitle_language: 'English', episodes_count: '1'
      }}));
      setPartnerSeriesActionMessage('Сериал добавлен как черновик. После проверки его можно будет опубликовать.');
    } catch (error: any) {
      setPartnerSeriesActionError(error.message || 'Не удалось добавить сериал.');
    } finally {
      setPartnerSeriesSavingId('');
    }
  };

  const editPartnerSeries = async (partnerId: string, seriesItem: any) => {
    const nextTitle = window.prompt('Название сериала', seriesItem.title || '');
    if (nextTitle === null || !nextTitle.trim()) return;
    const nextDescription = window.prompt('Описание сериала', seriesItem.description || '');
    if (nextDescription === null) return;
    setPartnerSeriesSavingId(seriesItem.id);
    setPartnerSeriesActionError('');
    setPartnerSeriesActionMessage('');
    try {
      await apiRequest(`/partner/series/${encodeURIComponent(seriesItem.id)}?partner_id=${encodeURIComponent(partnerId)}`, {
        method: 'PUT',
        body: JSON.stringify({ title: nextTitle.trim(), description: nextDescription })
      });
      await loadPartnerSeries(partnerId);
      setPartnerSeriesActionMessage('Информация о сериале обновлена.');
    } catch (error: any) {
      setPartnerSeriesActionError(error.message || 'Не удалось изменить сериал.');
    } finally {
      setPartnerSeriesSavingId('');
    }
  };

  const startPartnerSeriesForm = (partnerId: string, seriesItem?: any) => {
    setPartnerSeriesFormPartnerId(partnerId);
    setPartnerSeriesEditingId(seriesItem?.id || '');
    setPartnerSeriesFormMessage('');
    setPartnerSeriesDraft({
      title: seriesItem?.title || '', description: seriesItem?.description || '',
      poster_url: seriesItem?.poster_url || '', genre: seriesItem?.genre || 'Drama',
      episodes_count: String(seriesItem?.episodes_count || 1), language: seriesItem?.language || 'Drama',
      audio_language: seriesItem?.audio_language || 'Russian', subtitle_language: seriesItem?.subtitle_language || 'English',
      release_year: seriesItem?.release_year ? String(seriesItem.release_year) : '',
      country: seriesItem?.country || '', age_rating: seriesItem?.age_rating || ''
    });
  };
  const savePartnerSeries = async (partnerId: string) => {
    if (!partnerSeriesDraft.title.trim()) { setPartnerSeriesFormMessage('Укажите название сериала.'); return; }
    setPartnerSeriesBusyId(partnerId);
    const payload = { ...partnerSeriesDraft, genre: splitAnimeGenres(partnerSeriesDraft.genre).join(', '), episodes_count: Math.max(1, Number(partnerSeriesDraft.episodes_count) || 1), release_year: partnerSeriesDraft.release_year ? Number(partnerSeriesDraft.release_year) : null };
    try {
      const editing = Boolean(partnerSeriesEditingId);
      await apiRequest(editing ? `/partner/series/${encodeURIComponent(partnerSeriesEditingId)}?partner_id=${encodeURIComponent(partnerId)}` : `/partner/series?partner_id=${encodeURIComponent(partnerId)}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setPartnerSeriesFormPartnerId('');
      setPartnerSeriesEditingId('');
      await loadPartnerSeries(partnerId);
      setPartnerSeriesFormMessage(editing ? 'Изменения сохранены.' : 'Сериал добавлен как черновик.');
    } catch (error: any) { setPartnerSeriesFormMessage(error.message || 'Не удалось сохранить сериал.'); }
    finally { setPartnerSeriesBusyId(''); }
  };
  const deletePartnerSeries = async (partnerId: string, seriesId: string) => {
    if (!window.confirm('Удалить этот сериал? Сначала потребуется удалить его эпизоды.')) return;
    setPartnerSeriesBusyId(seriesId);
    try {
      await apiRequest(`/partner/series/${encodeURIComponent(seriesId)}?partner_id=${encodeURIComponent(partnerId)}`, { method: 'DELETE' });
      await loadPartnerSeries(partnerId);
    } catch (error: any) { setPartnerSeriesError(error.message || 'Не удалось удалить сериал.'); }
    finally { setPartnerSeriesBusyId(''); }
  };


  const loadPartnerEpisodes = async (partnerId: string, seriesItem: any) => {
    setPartnerEpisodeSeries({partnerId, series:seriesItem});
    setPartnerEpisodesLoading(true);
    setPartnerSeasonSupport(false);
    setPartnerIntroSupport(false);
    setPartnerEpisodeError('');
    setPartnerEpisodeMessage('');
    setPartnerEpisodeEditingId(null);
    setPartnerEpisodeDraft({episode_number:'1', season_number:'1', season_episode_number:'1', title:'', video_url:'', subtitle_url:'', duration_seconds:'', intro_start_seconds:'', intro_end_seconds:''});
    try {
      const result = await apiRequest(`/partner/series/${encodeURIComponent(seriesItem.id)}/episodes?partner_id=${encodeURIComponent(partnerId)}`);
      const items = Array.isArray(result.episodes) ? result.episodes : [];
      setPartnerEpisodes(items);
      setPartnerSeasonSupport(result.season_support === true);
      setPartnerIntroSupport(result.intro_support === true);
      const next = Math.max(0,...items.map((episode:any) => Number(episode.episode_number) || 0)) + 1;
      setPartnerEpisodeDraft(current => ({...current, episode_number:String(next), season_episode_number:String(nextSeasonEpisode(items,1))}));
    } catch (error:any) {
      setPartnerEpisodeError(error.message || 'Не удалось загрузить эпизоды.');
      setPartnerEpisodes([]);
    } finally {
      setPartnerEpisodesLoading(false);
    }
  };


  const loadPartnerAudioTracks = async (episodeId:number) => {
    setPartnerAudioLoading(true);setPartnerAudioError('');setPartnerAudioMessage('');
    try {
      const result=await apiRequest(`/episodes/${episodeId}/audio-tracks`);
      setPartnerAudioTracks(Array.isArray(result.audio_tracks)?result.audio_tracks:[]);
    } catch(error:any) {
      setPartnerAudioError(error.message || 'Не удалось загрузить аудиодорожки.');
      setPartnerAudioTracks([]);
    } finally {setPartnerAudioLoading(false);}
  };

  const uploadPartnerAudioFile = async () => {
    if(!partnerEpisodeSeries || !partnerEpisodeEditingId || !partnerAudioFile) {
      setPartnerAudioError('Сначала сохраните эпизод, затем выберите файл озвучки.');
      return;
    }
    const file=partnerAudioFile;
    const ext=file.name.split('.').pop()?.toLowerCase() || '';
    const mime:Record<string,string>={mp4:'video/mp4',mov:'video/quicktime',m4v:'video/x-m4v',webm:'video/webm'};
    if(!mime[ext]) {setPartnerAudioError('Поддерживаются MP4, MOV, M4V и WEBM.');return;}
    setPartnerAudioUploading(true);setPartnerAudioError('');setPartnerAudioMessage('');
    try {
      const signed=await apiRequest(`/partner/uploads/sign?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{
        method:'POST',
        body:JSON.stringify({
          series_id:partnerEpisodeSeries.series.id,
          episode_number:Number(partnerEpisodeDraft.episode_number),
          file_name:file.name,
          content_type:mime[ext]
        })
      });
      const {error}=await supabase.storage.from(signed.bucket).uploadToSignedUrl(signed.path,signed.token,file,{contentType:mime[ext],upsert:true});
      if(error) throw error;
      const {data}=supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
      if(!data?.publicUrl) throw new Error('Не удалось получить ссылку на озвучку.');
      setPartnerAudioDraft(v=>({...v,video_url:data.publicUrl}));
      setPartnerAudioFile(null);
      setPartnerAudioMessage('Файл озвучки загружен. Нажмите «Сохранить дорожку».');
    } catch(error:any) {setPartnerAudioError(error.message || 'Не удалось загрузить озвучку.');}
    finally {setPartnerAudioUploading(false);}
  };

  const savePartnerAudioTrack = async () => {
    if(!partnerEpisodeSeries || !partnerEpisodeEditingId) {
      setPartnerAudioError('Сначала сохраните эпизод.');
      return;
    }
    if(!partnerAudioDraft.video_url.trim()) {setPartnerAudioError('Загрузите файл или укажите ссылку на озвучку.');return;}
    setPartnerAudioSaving(true);setPartnerAudioError('');setPartnerAudioMessage('');
    try {
      await apiRequest(`/partner/episodes/${partnerEpisodeEditingId}/audio-tracks?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{
        method:'POST',
        body:JSON.stringify({...partnerAudioDraft,video_url:partnerAudioDraft.video_url.trim(),subtitle_url:partnerAudioDraft.subtitle_url.trim()})
      });
      await loadPartnerAudioTracks(partnerEpisodeEditingId);
      setPartnerAudioDraft({language_code:'en',video_url:'',subtitle_url:'',is_default:false});
      setPartnerAudioFile(null);
      setPartnerAudioMessage('Аудиодорожка сохранена.');
    } catch(error:any) {setPartnerAudioError(error.message || 'Не удалось сохранить аудиодорожку.');}
    finally {setPartnerAudioSaving(false);}
  };

  const deletePartnerAudioTrack = async (track:any) => {
    if(!partnerEpisodeSeries || !partnerEpisodeEditingId || !window.confirm('Удалить эту аудиодорожку?')) return;
    setPartnerAudioSaving(true);setPartnerAudioError('');setPartnerAudioMessage('');
    try {
      await apiRequest(`/partner/episodes/${partnerEpisodeEditingId}/audio-tracks/${encodeURIComponent(track.language_code)}?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{method:'DELETE'});
      await loadPartnerAudioTracks(partnerEpisodeEditingId);
      setPartnerAudioMessage('Аудиодорожка удалена.');
    } catch(error:any) {setPartnerAudioError(error.message || 'Не удалось удалить дорожку.');}
    finally {setPartnerAudioSaving(false);}
  };

  const uploadPartnerEpisodeVideo = async () => {
    if (!partnerSeasonSupport) { setPartnerEpisodeError(t('seasonUnavailable')); return; }
    if (!partnerEpisodeSeries || !partnerEpisodeFile) {
      setPartnerEpisodeError('Сначала выберите видеофайл.');
      return;
    }
    const file = partnerEpisodeFile;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const mime:Record<string,string> = {mp4:'video/mp4',mov:'video/quicktime',m4v:'video/x-m4v',webm:'video/webm'};
    if (!mime[ext]) {
      setPartnerEpisodeError('Поддерживаются MP4, MOV, M4V и WEBM.');
      return;
    }
    const episodeNumber = Number(partnerEpisodeDraft.episode_number);
    if (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 10000) {
      setPartnerEpisodeError('Укажите корректный номер эпизода перед загрузкой.');
      return;
    }
    setPartnerEpisodeUploading(true);
    setPartnerEpisodeError('');
    setPartnerEpisodeMessage('');
    try {
      const signed = await apiRequest(`/partner/uploads/sign?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`, {
        method:'POST',
        body:JSON.stringify({
          series_id:partnerEpisodeSeries.series.id,
          episode_number:episodeNumber,
          file_name:file.name,
          content_type:mime[ext]
        })
      });
      const {error:uploadError} = await supabase.storage.from(signed.bucket).uploadToSignedUrl(
        signed.path, signed.token, file, {contentType:mime[ext], upsert:true}
      );
      if (uploadError) throw uploadError;
      const {data} = supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
      if (!data?.publicUrl) throw new Error('Не удалось получить ссылку на загруженное видео.');
      setPartnerEpisodeDraft(current => ({...current, video_url:data.publicUrl}));
      setPartnerEpisodeFile(null);
      setPartnerEpisodeMessage('Видео загружено. Теперь сохраните эпизод.');
    } catch (error:any) {
      setPartnerEpisodeError(error.message || 'Не удалось загрузить видео.');
    } finally {
      setPartnerEpisodeUploading(false);
    }
  };

  const savePartnerEpisode = async () => {
    if (!partnerEpisodeSeries) return;
    if (!partnerSeasonSupport) { setPartnerEpisodeError(t('seasonUnavailable')); return; }
    const number = Number(partnerEpisodeDraft.episode_number);
    const seasonNumber = Number(partnerEpisodeDraft.season_number);
    const localNumber = Number(partnerEpisodeDraft.season_episode_number);
    const duration = partnerEpisodeDraft.duration_seconds.trim() ? Number(partnerEpisodeDraft.duration_seconds) : null;
    if (!Number.isInteger(number) || number < 1 || number > 10000) {setPartnerEpisodeError('Номер эпизода должен быть от 1 до 10000.');return;}
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1 || seasonNumber > 10000 || !Number.isInteger(localNumber) || localNumber < 1 || localNumber > 10000) {setPartnerEpisodeError('Проверьте номер сезона и серии.');return;}
    if (partnerEpisodes.some(item => episodeSeason(item) === seasonNumber && episodeLocalNumber(item) === localNumber && Number(item.id) !== partnerEpisodeEditingId)) {setPartnerEpisodeError('Эта серия в сезоне уже существует.');return;}
    if (!partnerEpisodeDraft.title.trim() || !partnerEpisodeDraft.video_url.trim()) {setPartnerEpisodeError('Укажите название и загрузите видео или вставьте ссылку.');return;}
    if (duration !== null && (!Number.isInteger(duration) || duration < 0 || duration > 86400)) {setPartnerEpisodeError('Проверьте длительность эпизода.');return;}
    const intro = parseIntroTiming(partnerEpisodeDraft.intro_start_seconds, partnerEpisodeDraft.intro_end_seconds, duration);
    if (partnerIntroSupport && intro === null) {setPartnerEpisodeError(t('introError'));return;}
    setPartnerEpisodeSaving(true); setPartnerEpisodeError(''); setPartnerEpisodeMessage('');
    const payload = {episode_number:number,season_number:seasonNumber,season_episode_number:localNumber,title:partnerEpisodeDraft.title.trim(),video_url:partnerEpisodeDraft.video_url.trim(),subtitle_url:partnerEpisodeDraft.subtitle_url.trim(),duration_seconds:duration,...(partnerIntroSupport && intro ? intro : {})};
    try {
      if (partnerEpisodeEditingId !== null) {
        await apiRequest(`/partner/episodes/${partnerEpisodeEditingId}?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{method:'PUT',body:JSON.stringify(payload)});
      } else {
        await apiRequest(`/partner/episodes?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{method:'POST',body:JSON.stringify({...payload,series_id:partnerEpisodeSeries.series.id})});
      }
      await loadPartnerEpisodes(partnerEpisodeSeries.partnerId,partnerEpisodeSeries.series);
      setPartnerEpisodeMessage(partnerEpisodeEditingId !== null ? 'Эпизод обновлён.' : 'Эпизод добавлен.');
    } catch (error:any) {
      setPartnerEpisodeError(error.message || 'Не удалось сохранить эпизод.');
    } finally {setPartnerEpisodeSaving(false);}
  };

  const editPartnerEpisode = (episode:any) => {
    void loadPartnerAudioTracks(Number(episode.id));
    setPartnerAudioDraft({language_code:'en',video_url:'',subtitle_url:'',is_default:false});
    setPartnerAudioFile(null);

    setPartnerEpisodeEditingId(Number(episode.id));
    setPartnerEpisodeDraft({
      episode_number:String(episode.episode_number || 1),season_number:String(episodeSeason(episode)),season_episode_number:String(episodeLocalNumber(episode)),title:episode.title || '',
      video_url:episode.video_url || '',subtitle_url:episode.subtitle_url || '',
      duration_seconds:episode.duration_seconds == null ? '' : String(episode.duration_seconds),
       intro_start_seconds:episode.intro_start_seconds == null ? '' : String(episode.intro_start_seconds),
       intro_end_seconds:episode.intro_end_seconds == null ? '' : String(episode.intro_end_seconds)
    });
    setPartnerEpisodeFile(null);
    setPartnerEpisodeError('');setPartnerEpisodeMessage('');
  };

  const deletePartnerEpisode = async (episode:any) => {
    if (!partnerEpisodeSeries || !window.confirm(`Удалить сезон ${episodeSeason(episode)}, эпизод ${episodeLocalNumber(episode)}: «${episode.title}»?`)) return;
    setPartnerEpisodeSaving(true);setPartnerEpisodeError('');setPartnerEpisodeMessage('');
    try {
      await apiRequest(`/partner/episodes/${episode.id}?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`,{method:'DELETE'});
      await loadPartnerEpisodes(partnerEpisodeSeries.partnerId,partnerEpisodeSeries.series);
      setPartnerEpisodeMessage('Эпизод удалён.');
    } catch (error:any) {setPartnerEpisodeError(error.message || 'Не удалось удалить эпизод.');}
    finally {setPartnerEpisodeSaving(false);}
  };

  const loadPartnerAuditLog = async (partnerId: string) => {
    setPartnerAuditLoadingId(partnerId);
    setPartnerAuditError('');
    try {
      const result = await apiRequest(`/partner/${encodeURIComponent(partnerId)}/audit-log`);
      setPartnerAuditById(current => ({ ...current, [partnerId]: Array.isArray(result.events) ? result.events : [] }));
    } catch (error: any) {
      setPartnerAuditError(error.message || 'Не удалось загрузить историю действий.');
      setPartnerAuditById(current => ({ ...current, [partnerId]: [] }));
    } finally {
      setPartnerAuditLoadingId('');
    }
  };

  const loadPartnerTeam = async (partnerId: string) => {
    setPartnerTeamLoadingId(partnerId);
    setPartnerTeamError('');
    try {
      const result = await apiRequest(`/partner/${encodeURIComponent(partnerId)}/members`);
      setPartnerTeamById(current => ({ ...current, [partnerId]: Array.isArray(result.members) ? result.members : [] }));
    } catch (error: any) {
      setPartnerTeamError(error.message || 'Не удалось загрузить команду.');
    } finally { setPartnerTeamLoadingId(''); }
  };

  const invitePartnerTeamMember = async (partnerId: string) => {
    const draft = partnerTeamDrafts[partnerId] || { telegram_user_id: '', role: 'editor' };
    const telegram_user_id = draft.telegram_user_id.trim();
    if (!/^\d{1,20}$/.test(telegram_user_id)) { setPartnerTeamError('Введите корректный Telegram ID участника.'); return; }
    setPartnerTeamBusyId(partnerId); setPartnerTeamError(''); setPartnerTeamMessage('');
    try {
      await apiRequest(`/partner/${encodeURIComponent(partnerId)}/members`, { method: 'POST', body: JSON.stringify({ telegram_user_id, member_role: draft.role }) });
      setPartnerTeamDrafts(current => ({ ...current, [partnerId]: { telegram_user_id: '', role: 'editor' } }));
      await loadPartnerTeam(partnerId);
      setPartnerTeamMessage('Приглашение отправлено. Пользователь увидит его в своём профиле ANIKYRA.');
    } catch (error: any) { setPartnerTeamError(error.message || 'Не удалось пригласить участника.'); }
    finally { setPartnerTeamBusyId(''); }
  };

  const updatePartnerTeamMember = async (partnerId: string, telegramUserId: string, updates: { member_role?: string; status?: string }) => {
    setPartnerTeamBusyId(telegramUserId); setPartnerTeamError(''); setPartnerTeamMessage('');
    try {
      await apiRequest(`/partner/${encodeURIComponent(partnerId)}/members/${encodeURIComponent(telegramUserId)}`, { method: 'PATCH', body: JSON.stringify(updates) });
      await loadPartnerTeam(partnerId);
      setPartnerTeamMessage('Доступ участника обновлён.');
    } catch (error: any) { setPartnerTeamError(error.message || 'Не удалось обновить участника.'); }
    finally { setPartnerTeamBusyId(''); }
  };

  const acceptPartnerInvitation = async (partnerId: string) => {
    setPartnerInvitationBusyId(partnerId);
    setPartnerInvitationError('');
    setPartnerInvitationMessage('');
    try {
      await apiRequest(`/partner/invitations/${encodeURIComponent(partnerId)}/accept`, {
        method: 'POST'
      });
      await loadPartnerInvitations();
      setPartnerInvitationMessage('Приглашение принято. Доступ к партнёрству активирован.');
    } catch (error: any) {
      setPartnerInvitationError(error.message || 'Не удалось принять приглашение.');
    } finally {
      setPartnerInvitationBusyId('');
    }
  };

  useEffect(() => {
    if (authStatus === 'verified') {
      void loadPartnerInvitations();
    } else {
      setPartnerInvitations([]);
      setActivePartners([]);
      setPartnerSeriesById({});
    }
  }, [authStatus]);

  useEffect(() => {
    if (tab === 'Partner' && authStatus === 'verified') {
      activePartners.forEach(item => {
        if (!partnerSeriesById[item.partner.id]) void loadPartnerSeries(item.partner.id);
        if (!partnerAnalyticsById[item.partner.id]) void loadPartnerAnalytics(item.partner.id);
        if (!partnerFinanceById[item.partner.id]) void loadPartnerFinance(item.partner.id);
        if (item.membership.role === 'owner' && !partnerTeamById[item.partner.id]) void loadPartnerTeam(item.partner.id);
        if (item.membership.role === 'owner' && !partnerAuditById[item.partner.id]) void loadPartnerAuditLog(item.partner.id);
      });
    }
  }, [tab, authStatus, activePartners]);


  const loadAdminPartnerPayouts = async () => {
    setAdminPartnerPayoutsLoading(true);setAdminPartnerPayoutError('');
    try {
      const result=await apiRequest('/admin/partner-payouts');
      setAdminPartnerPayouts(Array.isArray(result.payouts)?result.payouts:[]);
    } catch(error:any) {setAdminPartnerPayoutError(error.message || 'Не удалось загрузить заявки на выплаты.');}
    finally {setAdminPartnerPayoutsLoading(false);}
  };

  const reviewAdminPartnerPayout = async (payoutId:number,status:string) => {
    const labels:Record<string,string>={under_review:'отправить на проверку',approved:'одобрить',rejected:'отклонить',processing:'отметить как обрабатываемую',paid:'отметить как выплаченную',cancelled:'отменить'};
    if(!window.confirm(`Вы уверены, что хотите ${labels[status] || 'изменить статус'}?`)) return;
    setAdminPartnerPayoutBusyId(payoutId);setAdminPartnerPayoutError('');
    try {
      await apiRequest(`/admin/partner-payouts/${payoutId}`,{method:'PATCH',body:JSON.stringify({status})});
      await loadAdminPartnerPayouts();
    } catch(error:any) {setAdminPartnerPayoutError(error.message || 'Не удалось обновить заявку.');}
    finally {setAdminPartnerPayoutBusyId(null);}
  };


  const loadPartnerRevenueRules = async (partnerId:string) => {
    try {
      const result=await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/revenue-rules`);
      const rules=Array.isArray(result.rules)?result.rules:[];
      const active=rules.filter((rule:any)=>rule.is_active);
      const advertising=active.find((rule:any)=>rule.revenue_type==='advertising');
      setPartnerRevenueDrafts(current=>({
        ...current,
        [partnerId]:{
          advertising:advertising ? String(advertising.share_percent) : ''
        }
      }));
    } catch(error:any) {
      setPartnerAdminError(error.message || 'Не удалось загрузить действующие доли дохода.');
    }
  };

  const savePartnerRevenueRules = async (partnerId:string) => {
    const draft=partnerRevenueDrafts[partnerId] || {advertising:''};
    const payload:any={};
    if(draft.advertising.trim()!=='') payload.advertising_share_percent=Number(draft.advertising);
    if(!Object.keys(payload).length || Object.values(payload).some((value:any)=>!Number.isFinite(value)||value<0||value>100)) {
      setPartnerRevenueMessage('Укажите долю от рекламы от 0 до 100%.');
      return;
    }
    setPartnerRevenueBusyId(partnerId);setPartnerRevenueMessage('');
    try {
      await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/revenue-rules`,{method:'PUT',body:JSON.stringify(payload)});
      setPartnerRevenueMessage('Доля от рекламы сохранена.');
    } catch(error:any) {setPartnerRevenueMessage(error.message || 'Не удалось сохранить долю рекламы.');}
    finally {setPartnerRevenueBusyId('');}
  };

  const loadPartnerAdmin = async () => {
    if (adminInfo?.role !== 'owner') return;
    setPartnerAdminLoading(true);
    setPartnerAdminError('');
    try {
      const result = await apiRequest('/admin/partners');
      const partners = Array.isArray(result.partners) ? result.partners : [];
      setPartnerAdminItems(partners);
      partners.forEach((partner:any) => void loadPartnerRevenueRules(partner.id));
    } catch (error: any) {
      setPartnerAdminError(error.message || 'Не удалось загрузить партнёров.');
    } finally {
      setPartnerAdminLoading(false);
    }
  };

  const openPartnerAdmin = () => {
    setAdminSection('partners');
    setPartnerAdminMessage('');
    void loadPartnerAdmin();
    void loadAdminPartnerPayouts();
  };

  const updatePartnerStatus = async (partnerId: string, status: string) => {
    const labels: Record<string, string> = {
      active: 'одобрить партнёра',
      paused: 'приостановить партнёра',
      blocked: 'заблокировать партнёра',
      rejected: 'отклонить заявку'
    };
    if (!window.confirm(`Вы уверены, что хотите ${labels[status] || 'изменить статус'}?`)) return;
    setPartnerBusyId(partnerId);
    setPartnerAdminError('');
    setPartnerAdminMessage('');
    try {
      await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      await loadPartnerAdmin();
      setPartnerAdminMessage('Статус партнёра обновлён.');
    } catch (error: any) {
      setPartnerAdminError(error.message || 'Не удалось изменить статус партнёра.');
    } finally {
      setPartnerBusyId('');
    }
  };

  const addPartnerMember = async (partnerId: string) => {
    const draft = partnerMemberDrafts[partnerId] || { telegram_user_id: '', role: 'editor' };
    const telegramId = draft.telegram_user_id.trim();
    if (!/^\\d{1,20}$/.test(telegramId)) {
      setPartnerAdminError('Введите корректный Telegram ID участника.');
      return;
    }
    setPartnerMemberBusyId(partnerId);
    setPartnerAdminError('');
    setPartnerAdminMessage('');
    try {
      await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/members`, {
        method: 'POST',
        body: JSON.stringify({ telegram_user_id: telegramId, member_role: draft.role })
      });
      setPartnerMemberDrafts(current => ({ ...current, [partnerId]: { telegram_user_id: '', role: draft.role } }));
      await loadPartnerAdmin();
      setPartnerAdminMessage('Приглашение участнику создано.');
    } catch (error: any) {
      setPartnerAdminError(error.message || 'Не удалось добавить участника.');
    } finally {
      setPartnerMemberBusyId('');
    }
  };

  const updatePartnerMember = async (partnerId: string, telegramUserId: string, updates: { member_role?: string; status?: string }) => {
    setPartnerMemberBusyId(`${partnerId}:${telegramUserId}`);
    setPartnerAdminError('');
    setPartnerAdminMessage('');
    try {
      await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/members/${encodeURIComponent(telegramUserId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      await loadPartnerAdmin();
      setPartnerAdminMessage('Участник команды обновлён.');
    } catch (error: any) {
      setPartnerAdminError(error.message || 'Не удалось обновить участника.');
    } finally {
      setPartnerMemberBusyId('');
    }
  };

  const loadComments = async (scope: 'series' | 'episode', seriesId: string, episodeId?: number | null) => {
    if (scope === 'episode' && !episodeId) {
      setComments([]);
      return;
    }
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const params = scope === 'series'
        ? `series_id=${encodeURIComponent(seriesId)}`
        : `episode_id=${encodeURIComponent(String(episodeId))}`;
      const response = await fetch(`${API_URL}/comments?${params}`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Не удалось загрузить комментарии.');
      setComments(Array.isArray(result.comments) ? result.comments : []);
    } catch (error: any) {
      setCommentsError(error.message || 'Не удалось загрузить комментарии.');
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  const sendComment = async () => {
    if (!selected || !commentDraft.trim() || commentSending) return;
    setCommentSending(true);
    setCommentsError('');
    try {
      await apiRequest('/comments', {
        method: 'POST',
        body: JSON.stringify({
          series_id: commentScope === 'series' ? selected.id : null,
          episode_id: commentScope === 'episode' ? currentEpisodeId : null,
          body: commentDraft.trim()
        })
      });
      setCommentDraft('');
      await loadComments(commentScope, selected.id, currentEpisodeId);
    } catch (error: any) {
      setCommentsError(error.message || 'Не удалось отправить комментарий.');
    } finally {
      setCommentSending(false);
    }
  };

  const deleteComment = async (commentId: number) => {
    if (!window.confirm('Удалить этот комментарий?')) return;
    try {
      await apiRequest(`/comments/${commentId}`, { method: 'DELETE' });
      if (selected) await loadComments(commentScope, selected.id, currentEpisodeId);
    } catch (error: any) {
      setCommentsError(error.message || 'Не удалось удалить комментарий.');
    }
  };

  const refreshUserRegion = async () => {
    try {
      const result = await apiRequest('/region/me');
      setUserRegion(result);
    } catch (error) { console.error('Region check failed', error); }
  };

  const saveUserCountry = async () => {
    if (!countrySelection) return;
    setCountrySaving(true); setCountryMessage('');
    try {
      const result = await apiRequest('/region/me', { method: 'PUT', body: JSON.stringify({ country_code: countrySelection }) });
      setUserRegion(result); setCountryMessage('Страна сохранена.');
      await refreshUserRegion();
    } catch (error: any) { setCountryMessage(error.message || 'Не удалось сохранить страну.'); }
    finally { setCountrySaving(false); }
  };

  const rateForm = (rate: any) => ({
    pricing_model: rate?.pricing_model || 'cpm',
    rate_per_1000_impressions: String(rate?.rate_per_1000_impressions ?? 0),
    fixed_campaign_rate: String(rate?.fixed_campaign_rate ?? 0),
    currency: rate?.currency || 'USD'
  });

  const applyRegionalPricing = (result: any) => {
    setRegionalAdminData(result);
    const countryCode = result.countries?.some((item: any) => item.country_code === countryAdSelectedCode) ? countryAdSelectedCode : (result.countries?.[0]?.country_code || '');
    setCountryAdSelectedCode(countryCode);
    setCountryAdForm(rateForm((result.country_ad_rates || []).find((item: any) => item.country_code === countryCode)));
    const code = result.regions?.some((r: any) => r.region_code === regionalSelectedCode) ? regionalSelectedCode : (result.regions?.[0]?.region_code || '');
    setRegionalSelectedCode(code);
    setRegionalAdForm(rateForm((result.ad_rates || []).find((item: any) => item.region_code === code)));
  };

  const selectRegionalAdGroup = (code: string) => {
    setRegionalSelectedCode(code);
    setRegionalAdForm(rateForm((regionalAdminData?.ad_rates || []).find((item: any) => item.region_code === code)));
  };

  const selectCountryAdRate = (code: string) => {
    setCountryAdSelectedCode(code);
    setCountryAdForm(rateForm((regionalAdminData?.country_ad_rates || []).find((item: any) => item.country_code === code)));
  };

  const saveAdvertisingRate = async (country: boolean) => {
    const form = country ? countryAdForm : regionalAdForm;
    const code = country ? countryAdSelectedCode : regionalSelectedCode;
    if (!code || regionalAdSaving) return;
    const cpm = Number(form.rate_per_1000_impressions);
    const fixed = Number(form.fixed_campaign_rate);
    if (![cpm, fixed].every(value => Number.isFinite(value) && value >= 0 && value <= 100000000)) {
      setRegionalAdMessage('Укажи корректные неотрицательные суммы.'); return;
    }
    setRegionalAdSaving(true); setRegionalAdMessage('');
    try {
      const result = await apiRequest(country ? '/admin/regional-pricing/ads/country' : '/admin/regional-pricing/ads', {
        method: 'PUT',
        body: JSON.stringify({
          [country ? 'country_code' : 'region_code']: code,
          pricing_model: form.pricing_model,
          rate_per_1000_impressions: cpm,
          fixed_campaign_rate: fixed,
          currency: form.currency
        })
      });
      const key = country ? 'country_ad_rates' : 'ad_rates';
      const codeKey = country ? 'country_code' : 'region_code';
      setRegionalAdminData((previous: any) => previous ? { ...previous, [key]: [...(previous[key] || []).filter((item: any) => item[codeKey] !== code), result.rate] } : previous);
      setRegionalAdMessage(country ? 'Тариф страны сохранён.' : 'Рекламный тариф региона сохранён.');
    } catch (error: any) { setRegionalAdMessage(error.message || 'Не удалось сохранить тариф.'); }
    finally { setRegionalAdSaving(false); }
  };

  const openAdManagement = async () => {
    setAdminSection('ads'); setAdAdminLoading(true); setAdAdminError('');
    try {
      const [settings, creatives, analytics, regions] = await Promise.allSettled([apiRequest('/admin/ads/settings'), apiRequest('/admin/ads/creatives'), apiRequest('/admin/ads/analytics'), apiRequest('/admin/regional-pricing')]);
      const errors: string[] = [];
      if (settings.status === 'fulfilled') {
        const value = settings.value.settings;
        setAdEnabled(Boolean(value?.enabled));
        setAdFrequency(String(value?.frequency_episodes ?? 1));
        setAdDailyLimit(String(value?.daily_limit_per_user ?? 100));
      } else errors.push('Настройки рекламы');
      if (creatives.status === 'rejected') errors.push('Ролики');
      if (analytics.status === 'rejected') errors.push('Статистика');
      if (regions.status === 'fulfilled') applyRegionalPricing(regions.value);
      else { setRegionalAdminData(null); errors.push('Тарифы'); }
      setAdAdminData({
        settings: settings.status === 'fulfilled' ? settings.value.settings : null,
        creatives: creatives.status === 'fulfilled' ? creatives.value.creatives || [] : null,
        impressions: analytics.status === 'fulfilled' ? analytics.value.impressions || [] : null,
        summary: analytics.status === 'fulfilled' ? analytics.value.summary || null : null
      });
      if (errors.length) setAdAdminError('Не удалось загрузить: ' + errors.join(', ') + '. Повтори обновление.');
    } catch (error: any) { setAdAdminError(error.message || 'Не удалось загрузить рекламу'); }
    finally { setAdAdminLoading(false); }
  };

  const runAdTest = async () => {
    if (adTestLock.current || authStatus !== 'verified' || adminInfo?.role !== 'owner') return;
    if (adsgramController.current || episodeAdTransitionBusy.current) {
      setAdTestMessage('Закрой и заново открой Аникиру перед тестом, чтобы не использовать обычный рекламный сеанс.'); return;
    }
    if (!window.Telegram?.WebApp?.initData) { setAdTestMessage('Открой приложение внутри Telegram.'); return; }
    if (!window.Adsgram?.init) { setAdTestMessage('SDK AdsGram не загрузился. Проверь соединение и перезапусти приложение.'); return; }
    adTestLock.current = true; setAdTestBusy(true); setAdTestMessage('Запрашиваю тестовый баннер…');
    // AdsGram caches a controller per block ID. Never reuse a debug controller for production playback.
    adTestSession.current = true;
    let started = false;
    const onStart = () => { started = true; };
    try {
      const controller = adTestController.current ?? window.Adsgram.init({ blockId: 'int-67242', debug: true });
      adTestController.current = controller;
      controller.addEventListener('onStart', onStart);
      try {
        const result = await controller.show();
        setAdTestMessage(started ? 'Тестовый баннер отобразился. Это не оплачиваемый показ.' : 'AdsGram завершил тест без подтверждённого первого кадра: ' + String(result?.description || result?.state || 'неизвестно').slice(0, 240));
      } finally { controller.removeEventListener('onStart', onStart); }
    } catch (error: any) {
      setAdTestMessage((started ? 'Баннер начал показ, затем ошибка: ' : 'Баннер не загрузился: ') + String(error?.description || error?.message || error?.state || 'неизвестная ошибка AdsGram').slice(0, 240));
    } finally { adTestLock.current = false; setAdTestBusy(false); }
  };

  const saveAdSettings = async () => {
    const frequency = Number(adFrequency);
    if (!Number.isInteger(frequency) || frequency < 1 || frequency > 20) {
      setAdCreativeMessage('Частота должна быть от 1 до 20 эпизодов.');
      return;
    }
    const dailyLimit = Number(adDailyLimit);
    if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 100) {
      setAdCreativeMessage('Дневной лимит должен быть от 1 до 100 показов.');
      return;
    }
    setAdSettingsSaving(true); setAdCreativeMessage('');
    try {
      await apiRequest('/admin/ads/settings', {
        method: 'PUT',
        body: JSON.stringify({ enabled: adEnabled, frequency_episodes: frequency, daily_limit_per_user: dailyLimit })
      });
      setAdCreativeMessage('Настройки рекламы сохранены.');
      await openAdManagement();
    } catch (error: any) {
      setAdCreativeMessage(error.message || 'Не удалось сохранить настройки.');
    } finally { setAdSettingsSaving(false); }
  };

  const uploadAdMedia = async (file: Blob, kind: 'video' | 'poster') => {
    const signed = await apiRequest('/admin/ads/media/sign', {
      method: 'POST',
      body: JSON.stringify({ kind, size_bytes: file.size, content_type: kind === 'poster' ? 'image/jpeg' : 'video/mp4' })
    });
    const expectedPath = kind === 'poster' ? /^ads\/posters\/[a-f0-9]{32}\.jpg$/ : /^ads\/videos\/[a-f0-9]{32}\.mp4$/;
    const contentType = kind === 'poster' ? 'image/jpeg' : 'video/mp4';
    if (signed.bucket !== 'minidrama-content' || !expectedPath.test(signed.path) || signed.content_type !== contentType || !signed.token) throw new Error('Не удалось подготовить загрузку.');
    const storage = supabase.storage.from(signed.bucket);
    const { error } = await storage.uploadToSignedUrl(signed.path, signed.token, file, { contentType, upsert: false });
    if (error) throw new Error('Не удалось загрузить ' + (kind === 'video' ? 'видео' : 'постер') + '. Проверь размер файла и соединение.');
    return storage.getPublicUrl(signed.path).data.publicUrl;
  };

  const createAdCreative = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adCreativeLock.current || adminInfo?.role !== 'owner') return;
    if (!adVideoFile && !adPosterFile && !adCreativeForm.video_url.trim() && !adCreativeForm.poster_url.trim()) {
      setAdCreativeMessage('Выбери видео или постер, либо укажи ссылку.'); return;
    }
    if (!adCreativeForm.title.trim()) { setAdCreativeMessage('Введи название кампании.'); return; }
    adCreativeLock.current = true; setAdCreativeSaving(true); setAdCreativeMessage('');
    let videoUrl = adCreativeForm.video_url.trim();
    let posterUrl = adCreativeForm.poster_url.trim();
    try {
      if (adVideoFile) {
        if (!adVideoFile.size || adVideoFile.size > 50 * 1024 * 1024 || !/\.mp4$/i.test(adVideoFile.name) || (adVideoFile.type && adVideoFile.type !== 'video/mp4')) {
          throw new Error('Выбери видео MP4 размером до 50 МБ.');
        }
        setAdUploadStage('Загружаю видео…');
        videoUrl = await uploadAdMedia(adVideoFile, 'video');
        setAdCreativeForm(v => ({ ...v, video_url: videoUrl }));
        setAdVideoFile(null);
      }
      if (adPosterFile) {
        setAdUploadStage('Подготавливаю постер…');
        const prepared = await preparePosterFile(adPosterFile, posterCopy[appLanguage]);
        setAdUploadStage('Загружаю постер…');
        posterUrl = await uploadAdMedia(prepared, 'poster');
        setAdCreativeForm(v => ({ ...v, poster_url: posterUrl }));
        setAdPosterFile(null);
      }
      setAdUploadStage('Сохраняю черновик…');
      await apiRequest('/admin/ads/creatives', {
        method: 'POST',
        body: JSON.stringify({
          ...adCreativeForm,
          video_url: videoUrl || null,
          poster_url: posterUrl || null,
          click_url: adCreativeForm.click_url.trim() || null,
          priority: Number(adCreativeForm.priority) || 0,
          target_region_codes: adCreativeForm.target_region_codes.split(',').map(code => code.trim()).filter(Boolean),
          target_country_codes: adCreativeForm.target_country_codes.split(',').map(code => code.trim().toUpperCase()).filter(Boolean)
        })
      });
      setAdCreativeForm({ title: '', video_url: '', poster_url: '', click_url: '', priority: '0', target_region_codes: '', target_country_codes: '' });
      setAdVideoFile(null); setAdPosterFile(null); setAdVideoMode('gallery');
      setAdCreativeMessage('Рекламная кампания добавлена как черновик.');
      await openAdManagement();
    } catch (error: any) {
      setAdCreativeMessage(error.message || 'Не удалось добавить рекламную кампанию.');
    } finally { adCreativeLock.current = false; setAdCreativeSaving(false); setAdUploadStage(''); }
  };

  const updateAdCreativeStatus = async (id: number, status: 'draft' | 'active' | 'paused') => {
    if (adCreativeAction !== null) return;
    setAdCreativeAction(id); setAdCreativeMessage('');
    try {
      await apiRequest(`/admin/ads/creatives/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      await openAdManagement();
    } catch (error: any) { setAdCreativeMessage(error.message || 'Не удалось изменить статус ролика.'); }
    finally { setAdCreativeAction(null); }
  };

  const deleteAdCreative = async (id: number, title: string) => {
    if (adCreativeAction !== null || !window.confirm(`Удалить рекламный ролик «${title}»?`)) return;
    setAdCreativeAction(id); setAdCreativeMessage('');
    try {
      await apiRequest(`/admin/ads/creatives/${id}`, { method: 'DELETE' });
      setAdCreativeMessage('Рекламный ролик удалён.');
      await openAdManagement();
    } catch (error: any) { setAdCreativeMessage(error.message || 'Не удалось удалить ролик.'); }
    finally { setAdCreativeAction(null); }
  };
  useEffect(() => {
    if (authStatus === 'verified') void refreshUserRegion();
  }, [authStatus]);
  // PUBLIC ANNOUNCEMENTS: load published announcements and refresh scheduled visibility.
  useEffect(() => {
    let active = true;
    const loadPublicAnnouncements = async () => {
      try {
        const response = await fetch(`${API_URL}/announcements`);
        if (!response.ok) throw new Error('Не удалось загрузить объявления');
        const result = await response.json();
        if (active) setPublicAnnouncements(result.announcements || []);
      } catch (error) {
        console.error('Public announcements loading error:', error);
      }
    };
    void loadPublicAnnouncements();
    const intervalId = window.setInterval(() => { void loadPublicAnnouncements(); }, 60000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, []);

  // PUBLIC MAINTENANCE STATUS: refresh periodically so scheduled windows apply without reopening the app.
  useEffect(() => {
    let active = true;
    const checkMaintenance = async () => {
      try {
        const response = await fetch(`${API_URL}/maintenance`);
        if (!response.ok) throw new Error('Не удалось проверить режим обслуживания');
        const result = await response.json();
        if (active) setMaintenancePublic(result.maintenance);
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setMaintenanceLoading(false);
      }
    };
    void checkMaintenance();
    const intervalId = window.setInterval(() => { void checkMaintenance(); }, 60000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const loadMaintenanceSettings = async () => {
    setMaintenanceLoading(true);
    setMaintenanceError('');
    try {
      const result = await apiRequest('/admin/system/maintenance');
      const value = result.maintenance;
      setMaintenanceEnabled(Boolean(value.enabled));
      setMaintenanceMessage(value.message || 'ANIKYRA временно на техобслуживании.');
      setMaintenanceStartsAt(toLocalDateTimeInput(value.starts_at));
      setMaintenanceEndsAt(toLocalDateTimeInput(value.ends_at));
      setMaintenancePublic(value);
    } catch (error) {
      setMaintenanceError(error instanceof Error ? error.message : 'Ошибка загрузки настроек');
    } finally {
      setMaintenanceLoading(false);
    }
  };

  const saveMaintenanceSettings = async () => {
    if (maintenanceStartsAt && maintenanceEndsAt && new Date(maintenanceEndsAt) <= new Date(maintenanceStartsAt)) {
      setMaintenanceError('Время окончания должно быть позже времени начала.');
      return;
    }
    setMaintenanceSaving(true);
    setMaintenanceError('');
    try {
      const result = await apiRequest('/admin/system/maintenance', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: maintenanceEnabled,
          message: maintenanceMessage,
          starts_at: maintenanceStartsAt ? new Date(maintenanceStartsAt).toISOString() : null,
          ends_at: maintenanceEndsAt ? new Date(maintenanceEndsAt).toISOString() : null
        })
      });
      setMaintenancePublic(result.maintenance);
    } catch (error) {
      setMaintenanceError(error instanceof Error ? error.message : 'Не удалось сохранить настройки');
    } finally {
      setMaintenanceSaving(false);
    }
  };

  // TELEGRAM AUTHENTICATION

  useEffect(() => {
    let active = true;

    const initializeTelegram = async () => {
      const tg = window.Telegram?.WebApp;

      try {
        tg?.ready();
        tg?.expand();

        const initData = tg?.initData;

        if (!initData) {
          if (active) setAuthStatus('guest');
          return;
        }

        const response = await fetch(`${API_URL}/me`, {
          headers: { Authorization: `tma ${initData}` }
        });

        if (!response.ok) {
          throw new Error(`Telegram verification failed: ${response.status}`);
        }

        const result = await response.json();

        if (!result.ok || !result.user?.id) {
          throw new Error('Invalid server response');
        }

        if (!active) return;

        setTelegramUser(result.user);
        setAuthStatus('verified');
      } catch (error) {
        console.error('Telegram authentication error:', error);

        if (!active) return;

        setTelegramUser(null);
        setAuthStatus('error');
      }
    };

    initializeTelegram();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== 'verified' || tab !== 'Profile') return;
    let active = true;
    setNotificationPreference(null);
    setNotificationError('');
    apiRequest('/notifications/preferences').then(result => {
      if (active) setNotificationPreference({available:result.available === true,enabled:result.enabled === true});
    }).catch(() => {
      if (active) {
        setNotificationPreference({available:false,enabled:false});
        setNotificationError('episodeNotificationsUnavailable');
      }
    });
    return () => { active = false; };
  }, [authStatus, tab, notificationRetry]);

  useEffect(() => {
    if (authStatus !== 'verified') {
      setWatchHistoryItems([]);
      return;
    }

    let active = true;
    setWatchHistoryLoading(true);
    apiRequest('/watch-history')
      .then(result => {
        if (active) setWatchHistoryItems(Array.isArray(result.items) ? result.items : []);
      })
      .catch(error => console.error('Profile watch history error:', error))
      .finally(() => {
        if (active) setWatchHistoryLoading(false);
      });

    return () => { active = false; };
  }, [authStatus, tab]);

  // CHECK ADMIN ROLE

  useEffect(() => {
    if (authStatus !== 'verified') {
      setAdminInfo(null);
      setAdminError('');
      return;
    }

    let active = true;

    const checkAdmin = async () => {
      setAdminChecking(true);
      setAdminError('');

      try {
        const result = await apiRequest('/admin/me');

        if (
          !result.ok ||
          !result.admin ||
          !['owner', 'admin'].includes(result.admin.role)
        ) {
          throw new Error('Invalid administrator response');
        }

        if (!active) return;

        setAdminInfo(result.admin);
      } catch (error) {
        if (!active) return;

        if (
          error instanceof Error &&
          error.message.toLowerCase().includes('denied')
        ) {
          setAdminInfo(null);
        } else {
          setAdminInfo(null);
          setAdminError(
            error instanceof Error ? error.message : 'Admin verification failed'
          );
        }
      } finally {
        if (active) setAdminChecking(false);
      }
    };

    checkAdmin();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD FAVORITES

  useEffect(() => {
    if (authStatus !== 'verified') return;

    let active = true;

    const loadFavorites = async () => {
      try {
        const result = await apiRequest('/favorites');

        if (!active) return;

        setFavorites(result.favorites || []);
        setFavoriteError('');
      } catch (error) {
        console.error('Favorites loading error:', error);

        if (active) {
          setFavoriteError('Unable to load favorites. Please try again.');
        }
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD SERIES

  const loadSeries = async () => {
    setLoading(true);
    setLoadError('');

    const { data, error } = await supabase
      .from('series')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase series error:', error);
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    setSeries((data || []).filter((item: any) =>
      !['draft', 'archived', 'pending', 'rejected'].includes(String(item.status || '').trim().toLowerCase())
    ).map(mapSeries));
    setLoading(false);
  };

  const loadPopularSeries = async () => {
    try {
      const response = await fetch(`${API_URL}/catalog/popular`);
      if (!response.ok) throw new Error('Catalog popularity is temporarily unavailable');
      const result = await response.json();
      setPopularSeriesCounts(Array.isArray(result.items) ? result.items : []);
    } catch (error) {
      console.error('Popular series loading error:', error);
      setPopularSeriesCounts([]);
    }
  };

  useEffect(() => {
    void loadPopularSeries();
  }, []);

  useEffect(() => {
    void loadSeries();
  }, []);

  // REFRESH ADMIN STATUS

  const refreshAdminStatus = async () => {
    setAdminChecking(true);
    setAdminError('');

    try {
      const result = await apiRequest('/admin/me');
      setAdminInfo(result.admin);
    } catch (error) {
      setAdminInfo(null);
      setAdminError(
        error instanceof Error ? error.message : 'Unable to verify access'
      );
    } finally {
      setAdminChecking(false);
    }
  };

  const checkTelegramWebhook = async () => {
    if (adminInfo?.role !== 'owner' || webhookBusy) return;
    setWebhookBusy(true);
    setWebhookError('');
    setWebhookMessage('');
    try {
      const result = await apiRequest('/telegram/webhook-status');
      setWebhookStatus(result);
      setWebhookMessage('Статус webhook успешно получен.');
    } catch (error) {
      setWebhookError(error instanceof Error ? error.message : 'Не удалось проверить webhook.');
    } finally {
      setWebhookBusy(false);
    }
  };

  const configureTelegramWebhook = async () => {
    if (adminInfo?.role !== 'owner' || webhookBusy) return;
    const confirmed = window.confirm('Настроить Telegram webhook для ANIKYRA? Это обновит подключение и команды бота.');
    if (!confirmed) return;
    setWebhookBusy(true);
    setWebhookError('');
    setWebhookMessage('');
    try {
      const result = await apiRequest('/telegram/configure-webhook', { method: 'POST' });
      setWebhookMessage('Webhook настроен. Команды бота и кнопка Mini App обновлены.');
      setWebhookStatus({ ok: true, url: result.webhook_url, allowed_updates: result.allowed_updates, pending_update_count: 0 });
    } catch (error) {
      setWebhookError(error instanceof Error ? error.message : 'Не удалось настроить webhook.');
    } finally {
      setWebhookBusy(false);
    }
  };

  // LOAD SYSTEM OVERVIEW

  const loadSystemOverview = async () => {
    if (adminInfo?.role !== 'owner') return;

    setSystemOverviewLoading(true);
    setSystemOverviewError('');

    try {
      const result = await apiRequest('/admin/system/overview');
      setSystemOverview(result);
    } catch (error) {
      setSystemOverviewError(
        error instanceof Error
          ? error.message
          : 'Unable to load system overview'
      );
    } finally {
      setSystemOverviewLoading(false);
    }
  };

  const openSystemSettings = () => {
    if (adminInfo?.role !== 'owner') return;
    setAdminSection('system');
    void loadSystemOverview();
    void loadMaintenanceSettings();
  };

  const loadPlatformStatistics = async () => {
    if (adminInfo?.role !== 'owner') return;
    setStatisticsLoading(true);
    setStatisticsError('');
    try {
      const result = await apiRequest('/admin/statistics');
      setPlatformStatistics(result.statistics);
    } catch (error) {
      setStatisticsError(
        error instanceof Error ? error.message : 'Unable to load statistics'
      );
    } finally {
      setStatisticsLoading(false);
    }
  };

  const openStatistics = () => {
    if (adminInfo?.role !== 'owner') return;
    setAdminSection('statistics');
    void loadPlatformStatistics();
  };

  // LOAD ADMINISTRATORS

  const loadAdministrators = async () => {
    if (adminInfo?.role !== 'owner') return;

    setAdministratorsLoading(true);
    setAdministratorError('');

    try {
      const result = await apiRequest('/admin/administrators');
      setAdministrators(result.administrators || []);
    } catch (error) {
      setAdministratorError(
        error instanceof Error ? error.message : 'Unable to load administrators'
      );
    } finally {
      setAdministratorsLoading(false);
    }
  };

  const openAdministrators = () => {
    if (adminInfo?.role !== 'owner') return;

    setAdminSection('administrators');
    setAdminFormMessage('');
    setAdministratorError('');
    setNewAdminId('');
    setNewAdminName('');

    void loadAdministrators();
  };

  // ADD ADMINISTRATOR

  const createAdministrator = async (
    event: SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (adminInfo?.role !== 'owner') return;

    const telegramId = newAdminId.trim();
    const displayName = newAdminName.trim();

    if (!/^\d+$/.test(telegramId)) {
      setAdministratorError('Telegram ID must contain digits only.');
      return;
    }

    if (!displayName) {
      setAdministratorError('Enter the administrator name.');
      return;
    }

    setAddingAdmin(true);
    setAdministratorError('');
    setAdminFormMessage('');

    try {
      await apiRequest('/admin/administrators', {
        method: 'POST',
        body: JSON.stringify({
          telegram_id: telegramId,
          display_name: displayName
        })
      });

      setNewAdminId('');
      setNewAdminName('');
      setAdminFormMessage('Administrator successfully added.');
      await loadAdministrators();
    } catch (error) {
      setAdministratorError(
        error instanceof Error ? error.message : 'Unable to add administrator'
      );
    } finally {
      setAddingAdmin(false);
    }
  };

  // REMOVE ADMINISTRATOR

  const removeAdministrator = async (administrator: Administrator) => {
    if (adminInfo?.role !== 'owner') return;

    const confirmed = window.confirm(
      `Revoke administrator access for ${administrator.display_name} (${administrator.telegram_id})?`
    );

    if (!confirmed) return;

    setRemovingAdminId(administrator.telegram_id);
    setAdministratorError('');

    try {
      await apiRequest(
        `/admin/administrators/${encodeURIComponent(administrator.telegram_id)}`,
        { method: 'DELETE' }
      );

      setAdminFormMessage('Administrator access revoked.');
      await loadAdministrators();
    } catch (error) {
      setAdministratorError(
        error instanceof Error ? error.message : 'Unable to remove administrator'
      );
    } finally {
      setRemovingAdminId('');
    }
  };

  // LOAD SERIES MANAGEMENT

  const loadManagedSeries = async () => {
    if (!adminInfo) return;

    setManagedSeriesLoading(true);
    setSeriesError('');

    try {
      const result = await apiRequest('/admin/series');
      setManagedSeries(result.series || []);
    } catch (error) {
      setSeriesError(
        error instanceof Error ? error.message : 'Unable to load series'
      );
    } finally {
      setManagedSeriesLoading(false);
    }
  };

  const openSeriesManagement = () => {
    if (!adminInfo) return;

    setAdminSection('series');
    setSeriesPosterFile(null);
    setSeriesForm({ ...emptySeriesForm });
    setEditingSeriesId('');
    setSeriesMessage('');
    setSeriesError('');

    void loadManagedSeries();
  };

  const updateSeriesField = <K extends keyof SeriesForm>(
    field: K,
    value: SeriesForm[K]
  ) => {
    setSeriesForm(current => ({
      ...current,
      [field]: value
    }));
  };

  const startEditSeries = (item: any) => {
    setEditingSeriesId(item.id);

    setSeriesPosterFile(null);
    setSeriesForm({
      title: item.title || '',
      description: item.description || '',
      poster_url: item.poster_url || '',
      episodes_count: String(item.episodes_count || 1),
      language: item.language || 'Drama',
      genre: item.genre || '',
      audio_language: item.audio_language || 'Russian',
      subtitle_language: item.subtitle_language || 'English',
      release_year: item.release_year != null ? String(item.release_year) : '',
      rating: item.rating != null ? String(item.rating) : '',
      status: item.status || 'published',
      country: item.country || '',
      age_rating: item.age_rating || '',
      is_premium: false
    });

    setSeriesMessage('');
    setSeriesError('');
  };

  const resetSeriesForm = () => {
    setEditingSeriesId('');
    setSeriesPosterFile(null);
    setSeriesForm({ ...emptySeriesForm });
    setSeriesMessage('');
    setSeriesError('');
  };

  const saveManagedSeries = async (
    event: SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!adminInfo) return;

    if (!seriesForm.title.trim()) {
      setSeriesError('Series title is required.');
      return;
    }

    const payload = {
      ...seriesForm,
      genre: splitAnimeGenres(seriesForm.genre).join(', '),
      title: seriesForm.title.trim(),
      episodes_count: Number(seriesForm.episodes_count),
      release_year: seriesForm.release_year
        ? Number(seriesForm.release_year)
        : null,
      rating: seriesForm.rating
        ? Number(seriesForm.rating)
        : null
    };

    if (
      !Number.isInteger(payload.episodes_count) ||
      payload.episodes_count < 1
    ) {
      setSeriesError('Episode count must be at least 1.');
      return;
    }

    setSeriesSaving(true);
    setSeriesError('');
    setSeriesMessage('');

    try {
      if (seriesPosterFile) {
        const file = await preparePosterFile(seriesPosterFile, posterCopy[appLanguage]);
        const signed = await apiRequest('/admin/posters/sign', {
          method: 'POST',
          body: JSON.stringify({size_bytes: file.size})
        });
        if (signed.bucket !== 'minidrama-content' || !/^posters\/[a-f0-9]{32}\.jpg$/.test(signed.path) || !signed.token) {
          throw new Error(posterCopy[appLanguage].uploadError);
        }
        const storage = supabase.storage.from(signed.bucket);
        const { error } = await storage.uploadToSignedUrl(signed.path, signed.token, file, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(posterCopy[appLanguage].uploadError);
        payload.poster_url = storage.getPublicUrl(signed.path).data.publicUrl;
        updateSeriesField('poster_url', payload.poster_url);
        setSeriesPosterFile(null);
      }
      if (editingSeriesId) {
        await apiRequest(`/admin/series/${encodeURIComponent(editingSeriesId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });

        setSeriesMessage('Series successfully updated.');
      } else {
        await apiRequest('/admin/series', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        setSeriesMessage('Series successfully created.');
      }

      resetSeriesForm();
      await loadManagedSeries();
      await loadSeries();
    } catch (error) {
      setSeriesError(
        error instanceof Error ? error.message : 'Unable to save series'
      );
    } finally {
      setSeriesSaving(false);
    }
  };

  const deleteManagedSeries = async (item: any) => {
    if (adminInfo?.role !== 'owner') return;

    const confirmed = window.confirm(
      `Delete "${item.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingSeriesId(item.id);
    setSeriesError('');
    setSeriesMessage('');

    try {
      await apiRequest(`/admin/series/${encodeURIComponent(item.id)}`, {
        method: 'DELETE'
      });

      setSeriesMessage('Series deleted.');
      await loadManagedSeries();
      await loadSeries();
    } catch (error) {
      setSeriesError(
        error instanceof Error ? error.message : 'Unable to delete series'
      );
    } finally {
      setDeletingSeriesId('');
    }
  };

  // ANNOUNCEMENTS MANAGEMENT
  const loadAnnouncements = async () => {
    if (!adminInfo) return;
    setAnnouncementsLoading(true);
    setAnnouncementError('');
    try {
      const result = await apiRequest('/admin/announcements');
      setAnnouncements(result.announcements || []);
    } catch (error) {
      setAnnouncementError(error instanceof Error ? error.message : 'Не удалось загрузить объявления');
    } finally { setAnnouncementsLoading(false); }
  };

  const openAnnouncements = () => {
    if (!adminInfo) return;
    setAdminSection('announcements');
    setAnnouncementForm({ ...emptyAnnouncementForm });
    setAnnouncementEditingId(null);
    setAnnouncementError('');
    setAnnouncementMessage('');
    void loadAnnouncements();
  };

  const editAnnouncement = (item: Announcement) => {
    setAnnouncementEditingId(item.id);
    setAnnouncementForm({
      title: item.title, message: item.message, category: item.category, status: item.status,
      starts_at: toLocalDateTimeInput(item.starts_at),
      ends_at: toLocalDateTimeInput(item.ends_at)
    });
    setAnnouncementError(''); setAnnouncementMessage('');
  };

  const saveAnnouncement = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adminInfo) return;
    if (!announcementForm.title.trim() || !announcementForm.message.trim()) {
      setAnnouncementError('Заполните заголовок и текст объявления.'); return;
    }
    if (announcementForm.starts_at && announcementForm.ends_at && new Date(announcementForm.ends_at) <= new Date(announcementForm.starts_at)) {
      setAnnouncementError('Окончание должно быть позже начала.'); return;
    }
    setAnnouncementSaving(true); setAnnouncementError(''); setAnnouncementMessage('');
    const payload = {
      ...announcementForm,
      starts_at: announcementForm.starts_at ? new Date(announcementForm.starts_at).toISOString() : null,
      ends_at: announcementForm.ends_at ? new Date(announcementForm.ends_at).toISOString() : null
    };
    try {
      if (announcementEditingId !== null) {
        await apiRequest(`/admin/announcements/${announcementEditingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setAnnouncementMessage(t('announcementUpdated'));
      } else {
        await apiRequest('/admin/announcements', { method: 'POST', body: JSON.stringify(payload) });
        setAnnouncementMessage(t('announcementCreated'));
      }
      setAnnouncementForm({ ...emptyAnnouncementForm }); setAnnouncementEditingId(null);
      await loadAnnouncements();
    } catch (error) {
      setAnnouncementError(error instanceof Error ? error.message : 'Не удалось сохранить объявление');
    } finally { setAnnouncementSaving(false); }
  };

  const deleteAnnouncement = async (item: Announcement) => {
    if (!adminInfo) return;
    if (!window.confirm(`${t('confirmDeleteAnnouncement')} «${item.title}»?`)) return;
    setAnnouncementDeleting(item.id); setAnnouncementError(''); setAnnouncementMessage('');
    try {
      await apiRequest(`/admin/announcements/${item.id}`, { method: 'DELETE' });
      setAnnouncementMessage(t('announcementDeleted'));
      if (announcementEditingId === item.id) { setAnnouncementEditingId(null); setAnnouncementForm({ ...emptyAnnouncementForm }); }
      await loadAnnouncements();
    } catch (error) {
      setAnnouncementError(error instanceof Error ? error.message : 'Не удалось удалить объявление');
    } finally { setAnnouncementDeleting(null); }
  };

  // SAVE OR REMOVE FAVORITE

  const toggleFav = async (id: string) => {
    if (authStatus !== 'verified') {
      setFavoriteError(
        'Please open ANIKYRA through Telegram to save favorites.'
      );
      return;
    }

    if (favoriteBusy.includes(id)) return;

    const wasFavorite = favorites.includes(id);

    setFavorites(current =>
      wasFavorite
        ? current.filter(item => item !== id)
        : current.includes(id) ? current : [...current, id]
    );

    setFavoriteBusy(current => [...current, id]);
    setFavoriteError('');

    try {
      await apiRequest(
        wasFavorite
          ? `/favorites/${encodeURIComponent(id)}`
          : '/favorites',
        {
          method: wasFavorite ? 'DELETE' : 'POST',
          ...(wasFavorite
            ? {}
            : { body: JSON.stringify({ series_id: id }) })
        }
      );
    } catch (error) {
      setFavorites(current =>
        wasFavorite
          ? current.includes(id) ? current : [...current, id]
          : current.filter(item => item !== id)
      );

      setFavoriteError(
        error instanceof Error ? error.message : 'Unable to save favorite.'
      );
    } finally {
      setFavoriteBusy(current => current.filter(item => item !== id));
    }
  };

  // LOAD WATCH HISTORY

  const loadWatchHistory = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    if (authStatus !== 'verified') {
      setResumePosition(0);
      setResumeReady(true);
      return;
    }

    try {
      const result = await apiRequest(
        `/watch-history/${encodeURIComponent(seriesId)}/${episodeNumber}`
      );

      const savedSeconds = Math.max(
        0,
        Number(result.progress_seconds) || 0
      );

      setResumePosition(savedSeconds);
      lastSavedProgress.current = savedSeconds;
    } catch (error) {
      console.error('Watch history loading error:', error);
      setResumePosition(0);
      lastSavedProgress.current = 0;
    } finally {
      setResumeReady(true);
    }
  };

  // SAVE WATCH HISTORY

  const saveWatchHistory = async (
    seriesId: string,
    episodeNumber: number,
    progressSeconds: number
  ) => {
    if (authStatus !== 'verified' || savingProgress.current) return;

    const seconds = Math.max(0, Math.floor(progressSeconds));

    if (seconds <= 0 || seconds <= lastSavedProgress.current) return;

    savingProgress.current = true;

    try {
      await apiRequest('/watch-history', {
        method: 'POST',
        body: JSON.stringify({
          series_id: seriesId,
          episode_number: episodeNumber,
          progress_seconds: seconds
        })
      });

      lastSavedProgress.current = seconds;
    } catch (error) {
      console.error('Watch history saving error:', error);
    } finally {
      savingProgress.current = false;
    }
  };

  const recordVideoPlay = async () => {
    if (
      authStatus !== 'verified' ||
      !selected ||
      !videoUrl ||
      episodeLoading
    ) return;

    const sessionKey = `${selected.id}:${episode}`;
    if (countedPlaySession.current === sessionKey) return;
    countedPlaySession.current = sessionKey;

    try {
      await apiRequest('/video-play-events', {
        method: 'POST',
        body: JSON.stringify({
          series_id: selected.id,
          episode_number: episode
        })
      });
    } catch (error) {
      countedPlaySession.current = '';
      console.error('Video play event recording failed:', error);
    }
  };


  // VIDEO PROGRESS

  const handleVideoProgress = (
    event: SyntheticEvent<HTMLVideoElement>
  ) => {
    if (!selected || !resumeReady) return;

    const currentSeconds = Math.floor(event.currentTarget.currentTime);

    if (currentSeconds - lastSavedProgress.current >= 5) {
      void saveWatchHistory(selected.id, episode, currentSeconds);
    }
  };

  // RESTORE VIDEO POSITION

  useEffect(() => {
    if (!resumeReady || !videoUrl || resumePosition <= 0) return;

    const video = videoRef.current;
    if (!video) return;

    const restore = () => {
      if (Number.isFinite(video.duration) && video.duration > resumePosition) {
        video.currentTime = Math.min(
          resumePosition,
          Math.max(0, video.duration - 0.25)
        );
      }
    };

    if (video.readyState >= 1) {
      restore();
    } else {
      video.addEventListener('loadedmetadata', restore, { once: true });
    }

    return () => {
      video.removeEventListener('loadedmetadata', restore);
    };
  }, [resumeReady, resumePosition, videoUrl, episode]);

  // FILTER CATALOG
  const catalogTags = useMemo(() => splitAnimeGenres(series.map(item => item.genre).join(',')), [series]);
  const genres = useMemo(() => ['All', ...catalogTags.filter(tag => !isAnimeAudience(tag)).sort((a, b) => a.localeCompare(b))], [catalogTags]);
  const catalogAudiences = useMemo(() => animeAudienceOptions.filter(tag => catalogTags.includes(tag)), [catalogTags]);
  const catalogGenre = useMemo(() => genre === 'All' || genres.includes(genre) ? genre : 'All', [genre, genres]);
  const catalogAudience = audienceFilter === 'All' || catalogAudiences.includes(audienceFilter) ? audienceFilter : 'All';
  const audienceCopy = {
    ru: { label: 'Целевая аудитория', all: 'Все категории', genres: 'Жанры и темы' },
    ky: { label: 'Максаттуу аудитория', all: 'Бардык категориялар', genres: 'Жанрлар жана темалар' },
    en: { label: 'Target audience', all: 'All audiences', genres: 'Genres and themes' },
    fr: { label: 'Public cible', all: 'Tous les publics', genres: 'Genres et thèmes' },
    es: { label: 'Público objetivo', all: 'Todos los públicos', genres: 'Géneros y temas' }
  }[appLanguage];
  const catalogCopy = {
    ru: { popular: 'Популярное', added: 'Новинки', rated: 'Топ рейтинга', alphabetical: 'А–Я', genreHint: 'Выбери один или несколько жанров', genrePlaceholder: 'Экшен, Фэнтези', country: 'Япония', publication: 'Статус публикации' },
    ky: { popular: 'Популярдуу', added: 'Жаңылар', rated: 'Жогорку рейтинг', alphabetical: 'А–Я', genreHint: 'Бир же бир нече жанр танда', genrePlaceholder: 'Экшен, Фэнтези', country: 'Жапония', publication: 'Жарыялоо абалы' },
    en: { popular: 'Popular', added: 'New arrivals', rated: 'Top rated', alphabetical: 'A–Z', genreHint: 'Select one or more genres', genrePlaceholder: 'Action, Fantasy', country: 'Japan', publication: 'Publication status' },
    fr: { popular: 'Populaires', added: 'Nouveautés', rated: 'Les mieux notés', alphabetical: 'A–Z', genreHint: 'Sélectionnez un ou plusieurs genres', genrePlaceholder: 'Action, Fantasy', country: 'Japon', publication: 'Statut de publication' },
    es: { popular: 'Populares', added: 'Novedades', rated: 'Mejor valorados', alphabetical: 'A–Z', genreHint: 'Elige uno o varios géneros', genrePlaceholder: 'Acción, Fantasía', country: 'Japón', publication: 'Estado de publicación' }
  }[appLanguage];

  const catalogCountries = useMemo(
    () => [...new Set(series.map(s => s.country.trim()).filter(value => value.length > 0))].sort((a, b) => a.localeCompare(b)),
    [series]
  );
  const catalogYears = useMemo(
    () => [...new Set(series.map(s => s.releaseYear).filter((year): year is number => Number.isFinite(year)))].sort((a, b) => b - a),
    [series]
  );
  const catalogAudioLanguages = useMemo(
    () => [...new Set(series.map(s => s.audioLanguage.trim()).filter(value => value.length > 0))].sort((a, b) => a.localeCompare(b)),
    [series]
  );
  const catalogSubtitleLanguages = useMemo(
    () => [...new Set(series.map(s => s.subtitleLanguage.trim()).filter(value => value.length > 0))].sort((a, b) => a.localeCompare(b)),
    [series]
  );

  const topRatedSeries = useMemo(
    () => [...series]
      .filter(s => Number.isFinite(Number(s.rating)) && Number(s.rating) > 0)
      .sort((a, b) => Number(b.rating) - Number(a.rating))
      .slice(0, 8),
    [series]
  );

  const popularNowSeries = useMemo(() => {
    const counts = new Map(popularSeriesCounts.map(item => [item.series_id, item.play_count]));
    return [...series]
      .filter(item => counts.has(item.id))
      .sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0))
      .slice(0, 8);
  }, [series, popularSeriesCounts]);
  const newReleaseSeries = useMemo(
    () => [...series]
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || (b.releaseYear || 0) - (a.releaseYear || 0))
      .slice(0, 8),
    [series]
  );

  const shown = useMemo(() => {
    const filtered = series.filter(s =>
      (tab !== 'Favorites' || favorites.includes(s.id)) &&
      (catalogGenre === 'All' || splitAnimeGenres(s.genre).some(tag => tag.toLowerCase() === catalogGenre.toLowerCase())) &&
      (tab !== 'Catalog' || catalogAudience === 'All' || splitAnimeGenres(s.genre).includes(catalogAudience)) &&
      [s.title, s.genre, displayGenre(s.genre), s.description].some(value => value.toLowerCase().includes(query.trim().toLowerCase())) &&
      (countryFilter === 'All' || s.country === countryFilter) &&
      (yearFilter === 'All' || String(s.releaseYear || '') === yearFilter) &&
      (audioFilter === 'All' || s.audioLanguage === audioFilter) &&
      (subtitleFilter === 'All' || s.subtitleLanguage === subtitleFilter)
    );

    const counts = new Map(popularSeriesCounts.map(item => [item.series_id, item.play_count]));
    return filtered.sort((a, b) => {
      if (catalogSort === 'popular') return (counts.get(b.id) || 0) - (counts.get(a.id) || 0) || a.title.localeCompare(b.title);
      if (catalogSort === 'rating') return (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.title.localeCompare(b.title);
      if (catalogSort === 'title') return a.title.localeCompare(b.title);
      return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || (b.releaseYear || 0) - (a.releaseYear || 0) || a.title.localeCompare(b.title);
    });
  }, [series, tab, catalogGenre, catalogAudience, query, favorites, countryFilter, yearFilter, audioFilter, subtitleFilter, catalogSort, popularSeriesCounts, appLanguage]);

  const playerCopy = {
    ru: { back:'Назад на 10 секунд', forward:'Вперёд на 10 секунд', speed:'Скорость', fullscreen:'Полный экран', unavailable:'Не удалось открыть полный экран.', speedError:'Скорость не поддерживается.', error:'Не удалось воспроизвести видео.', retry:'Повторить загрузку', finished:'Серия закончилась', replay:'Смотреть снова' },
    ky: { back:'10 секунд артка', forward:'10 секунд алдыга', speed:'Ылдамдык', fullscreen:'Толук экран', unavailable:'Толук экран ачылган жок.', speedError:'Ылдамдык колдоого алынбайт.', error:'Видео ойнотулган жок.', retry:'Кайра жүктөө', finished:'Эпизод аяктады', replay:'Кайра көрүү' },
    en: { back:'Back 10 seconds', forward:'Forward 10 seconds', speed:'Speed', fullscreen:'Fullscreen', unavailable:'Fullscreen is unavailable.', speedError:'Speed not supported.', error:'This video could not be played.', retry:'Reload video', finished:'Episode finished', replay:'Watch again' },
    fr: { back:'Reculer de 10 secondes', forward:'Avancer de 10 secondes', speed:'Vitesse', fullscreen:'Plein écran', unavailable:'Le plein écran est indisponible.', speedError:'Vitesse non prise en charge.', error:'Impossible de lire cette vidéo.', retry:'Recharger la vidéo', finished:'Épisode terminé', replay:'Revoir' },
    es: { back:'Retroceder 10 segundos', forward:'Avanzar 10 segundos', speed:'Velocidad', fullscreen:'Pantalla completa', unavailable:'Pantalla completa no disponible.', speedError:'Velocidad no compatible.', error:'No se pudo reproducir el vídeo.', retry:'Recargar vídeo', finished:'Episodio terminado', replay:'Ver de nuevo' }
  }[appLanguage];

  const changePlaybackSpeed = (rate: number) => {
    if (!playerSpeeds.includes(rate)) return;
    const video = videoRef.current;
    if (!video || !playerReady) return;
    try {
      video.playbackRate = rate;
      setPlaybackSpeed(rate);
      setPlayerNotice('');
      try { localStorage.setItem(PLAYER_SPEED_STORAGE, String(rate)); } catch {}
    } catch { setPlayerNotice(playerCopy.speedError); }
  };
  const seekVideo = (delta: number) => {
    const video = videoRef.current;
    if (!video || !playerReady) return;
    const target = getSeekTarget(video.currentTime, video.duration, delta);
    if (target === null) return;
    try {
      video.currentTime = target;
      if (target < video.duration - 1) setEpisodeEnded(false);
    } catch { /* Native player may still be preparing its seekable range. */ }
  };
  const fullscreenSupported = typeof document !== 'undefined' &&
    (document.fullscreenEnabled || (typeof HTMLVideoElement !== 'undefined' && 'webkitEnterFullscreen' in HTMLVideoElement.prototype));
  const toggleVideoFullscreen = async () => {
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!video || !playerReady) return;
    setPlayerNotice('');
    try {
      if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
      else if (document.fullscreenEnabled && video.requestFullscreen) await video.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else setPlayerNotice(playerCopy.unavailable);
    } catch { setPlayerNotice(playerCopy.unavailable); }
  };

  const cardCopy = {
    ru: { about: 'Об аниме', episodes: 'Эпизоды', next: 'Следующая серия', noEpisodes: 'Эпизоды ещё не добавлены.', listError: 'Не удалось загрузить список эпизодов.', videoError: 'Видео пока недоступно.', retry: 'Повторить', close: 'Закрыть', favorite: 'В избранное', saved: 'В избранном', minutes: 'мин' },
    ky: { about: 'Аниме жөнүндө', episodes: 'Эпизоддор', next: 'Кийинки эпизод', noEpisodes: 'Эпизоддор азырынча кошула элек.', listError: 'Эпизоддордун тизмеси жүктөлгөн жок.', videoError: 'Видео азырынча жеткиликсиз.', retry: 'Кайталоо', close: 'Жабуу', favorite: 'Сүйүктүүлөргө', saved: 'Сүйүктүүлөрдө', minutes: 'мүн' },
    en: { about: 'About the anime', episodes: 'Episodes', next: 'Next episode', noEpisodes: 'No episodes added yet.', listError: 'Could not load episodes.', videoError: 'This video is not available yet.', retry: 'Try again', close: 'Close', favorite: 'Add to favorites', saved: 'Saved', minutes: 'min' },
    fr: { about: 'À propos de l’anime', episodes: 'Épisodes', next: 'Épisode suivant', noEpisodes: 'Aucun épisode ajouté.', listError: 'Impossible de charger les épisodes.', videoError: 'Cette vidéo n’est pas encore disponible.', retry: 'Réessayer', close: 'Fermer', favorite: 'Ajouter aux favoris', saved: 'Dans les favoris', minutes: 'min' },
    es: { about: 'Sobre el anime', episodes: 'Episodios', next: 'Siguiente episodio', noEpisodes: 'Aún no hay episodios.', listError: 'No se pudieron cargar los episodios.', videoError: 'Este vídeo aún no está disponible.', retry: 'Reintentar', close: 'Cerrar', favorite: 'Añadir a favoritos', saved: 'En favoritos', minutes: 'min' }
  }[appLanguage];

  useEffect(() => {
    const seriesId = selected?.id;
    if (!seriesId) return;
    let active = true;
    setEpisodeIndex({ seriesId, status: 'loading', items: [] });
    const fetchEpisodeIndex = async () => {
      try {
        const items: CatalogEpisode[] = [];
        const pageSize = 200;
        const baseColumns = 'id, episode_number, season_number, season_episode_number, title, duration_seconds';
        let introSupported = true;
        for (let offset = 0; offset < 10000; offset += pageSize) {
          const fetchPage = (columns: string) => supabase.from('episodes')
            .select(columns)
            .eq('series_id', seriesId).not('video_url', 'is', null).neq('video_url', '').order('episode_number', { ascending: true })
            .range(offset, offset + pageSize - 1);
          let {data, error} = await fetchPage(baseColumns + (introSupported ? ', intro_start_seconds, intro_end_seconds' : ''));
          // Older database schemas still display all episodes while the intro feature is unavailable.
          if (introSupported && error && ['42703','PGRST204'].includes(error.code)) {
            introSupported = false;
            ({data, error} = await fetchPage(baseColumns));
          }
          if (!active) return;
          if (error) throw error;
          const rows = (data || []) as unknown as CatalogEpisode[];
          items.push(...rows.filter(row => Number.isInteger(row.episode_number) && row.episode_number > 0));
          if (rows.length < pageSize) break;
        }
        if (active) setEpisodeIndex({ seriesId, status: 'ready', items });
      } catch (error) {
        console.warn('Episode index unavailable:', error);
        if (active) setEpisodeIndex({ seriesId, status: 'error', items: [] });
      }
    };
    void fetchEpisodeIndex();
    return () => { active = false; };
  }, [selected?.id, episodeIndexRetry]);

  const currentIndex = episodeIndex?.seriesId === selected?.id ? episodeIndex : null;
  const availableEpisodes = [...(currentIndex?.items || [])].sort(sortEpisodesBySeason);
  const currentEpisodeMeta = availableEpisodes.find(item => item.episode_number === episode);
  const introStart = currentEpisodeMeta?.intro_start_seconds;
  const introEnd = currentEpisodeMeta?.intro_end_seconds;
  const getCurrentIntroTarget = (video: HTMLVideoElement) =>
    currentEpisodeMeta?.id === currentEpisodeId ? getIntroSkipTarget(currentEpisodeMeta, video.currentTime, video.duration) : null;
  const updateIntroVisibility = (video: HTMLVideoElement) => {
    setIntroVisible(getCurrentIntroTarget(video) !== null);
  };
  useEffect(() => {
    const video = videoRef.current;
    setIntroVisible(!!video && playerReady && getCurrentIntroTarget(video) !== null);
  }, [selected?.id, episode, currentEpisodeId, introStart, introEnd, playerReady, videoUrl]);
  const skipIntro = () => {
    const video = videoRef.current;
    if (!video || !playerReady || transitionPending || episodeLoading) return;
    const target = getCurrentIntroTarget(video);
    if (target === null) return;
    try {
      video.currentTime = target;
      introSkippedThisSession.current = true;
      setIntroVisible(false);
    } catch {}
  };
  const maybeAutoSkipIntro = (video: HTMLVideoElement) => {
    const target = getAutomaticIntroTarget(
      currentEpisodeMeta?.id === currentEpisodeId ? currentEpisodeMeta : undefined,
      video.currentTime,
      video.duration,
      {
        enabled: autoSkipIntro,
        alreadySkipped: introSkippedThisSession.current,
        ready: videoRef.current === video && playerReady && resumeReady &&
          !episodeLoading && !transitionPending && !playbackError && pendingAudioSeek.current === null,
        playing: !video.paused && !video.ended,
        seeking: video.seeking
      }
    );
    if (target === null) return false;
    try {
      video.currentTime = target;
      introSkippedThisSession.current = true;
      setIntroVisible(false);
      return true;
    } catch { return false; }
  };
  const activeSeasonOptions = [...new Set(availableEpisodes.map(episodeSeason))];
  const activeSeason = activeSeasonOptions.includes(displayedSeason) ? displayedSeason : activeSeasonOptions[0] || 1;
  const visibleSeasonEpisodes = availableEpisodes.filter(item => episodeSeason(item) === activeSeason);
  const currentEpisodeIndex = availableEpisodes.findIndex(item => item.episode_number === episode);
  const followingEpisode = availableEpisodes[currentEpisodeIndex + 1];
  const formatEpisodeLabel = (item: EpisodeSeasonMetadata) => item.season_number
    ? `${t('seasonLabel')} ${episodeSeason(item)} · ${t('episodeLabel')} ${episodeLocalNumber(item)}`
    : `${t('episodeLabel')} ${item.episode_number}`;

  useEffect(() => {
    if (currentEpisodeMeta) setDisplayedSeason(episodeSeason(currentEpisodeMeta));
  }, [selected?.id, episode, currentEpisodeMeta?.season_number]);

  // LOAD EPISODE

  const loadEpisode = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    introSkippedThisSession.current = false;
    completedEpisodeForAd.current = false;
    setPlayerReady(false);
    setPlaybackError(false);
    setEpisodeEnded(false);
    setPlayerNotice('');
    setEpisodeLoadError(false);
    setCurrentEpisodeId(null);
    setEpisodeLoading(true);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('episodes')
      .select('id, video_url, subtitle_url')
      .eq('series_id', seriesId)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
      setEpisodeLoadError(true);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setEpisode(episodeNumber);
    setCurrentEpisodeId(Number(data.id));
    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');
    setAudioTracks([]);
    setSelectedAudioLanguage('');
    setAudioMenuOpen(false);
    try {
      const trackResult = await apiRequest(`/episodes/${data.id}/audio-tracks`);
      const tracks = Array.isArray(trackResult.audio_tracks) ? trackResult.audio_tracks : [];
      setAudioTracks(tracks);
      const preferred = tracks.find((track: any) => track.language_code === preferredAudioLanguage) || tracks.find((track: any) => track.is_default) || tracks.find((track: any) => track.language_code === 'ru') || tracks[0];
      if (preferred) {
        setSelectedAudioLanguage(preferred.language_code);
        setVideoUrl(preferred.video_url || data.video_url || '');
        setSubtitleUrl(preferred.subtitle_url || data.subtitle_url || '');
      }
    } catch (trackError) {
      console.warn('Audio tracks unavailable, using the default episode video.', trackError);
    }

    await loadWatchHistory(seriesId, episodeNumber);
    if (commentScope === 'episode') {
      await loadComments('episode', seriesId, Number(data.id));
    }
    setEpisodeLoading(false);
  };

  // OPEN SERIES

  const open = async (s: Series, episodeNumber = 1) => {
    introSkippedThisSession.current = false;
    setLanguageMenuOpen(false);
    completedEpisodeForAd.current = false;
    setPlayerReady(false);
    setPlaybackError(false);
    setEpisodeEnded(false);
    setPlayerNotice('');
    setEpisodeLoadError(false);
    setCurrentEpisodeId(null);
    setSelected(s);
    setDisplayedSeason(1);
    setEpisode(episodeNumber);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(true);
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('episodes')
      .select('id, video_url, subtitle_url')
      .eq('series_id', s.id)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
      setEpisodeLoadError(true);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setCurrentEpisodeId(Number(data.id));
    setCommentScope('series');
    setCommentDraft('');
    setAudioTracks([]);
    setSelectedAudioLanguage('');
    setAudioMenuOpen(false);
    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');
    try {
      const trackResult = await apiRequest(`/episodes/${data.id}/audio-tracks`);
      const tracks = Array.isArray(trackResult.audio_tracks) ? trackResult.audio_tracks : [];
      setAudioTracks(tracks);
      const preferred = tracks.find((track: any) => track.language_code === preferredAudioLanguage) || tracks.find((track: any) => track.is_default) || tracks.find((track: any) => track.language_code === 'ru') || tracks[0];
      if (preferred) {
        setSelectedAudioLanguage(preferred.language_code);
        setVideoUrl(preferred.video_url || data.video_url || '');
        setSubtitleUrl(preferred.subtitle_url || data.subtitle_url || '');
      }
    } catch (trackError) {
      console.warn('Audio tracks unavailable, using the default episode video.', trackError);
    }
    await loadComments('series', s.id, Number(data.id));

    await loadWatchHistory(s.id, episodeNumber);
    setEpisodeLoading(false);
  };

  const changeEpisode = async (nextEpisode: number) => {
    if (!selected || (nextEpisode === episode && !episodeLoadError) || episodeAdTransitionBusy.current || episodeLoading) return;
    episodeAdTransitionBusy.current = true;
    setTransitionPending(true);
    try {
      if (
        nextEpisode !== episode &&
        completedEpisodeForAd.current &&
        !adTestSession.current &&
        authStatus === 'verified'
      ) {
        try {
            const eligibility = await apiRequest('/adsgram/eligibility?series_id=' + encodeURIComponent(selected.id) + '&episode_number=' + episode);
            if (eligibility?.eligible && !adsgramController.current && window.Adsgram?.init) {
              adsgramController.current = window.Adsgram.init({ blockId: 'int-67242' });
            }
            if (eligibility?.eligible && adsgramController.current) {
              const controller = adsgramController.current;
              let impressionRequestStarted = false;
              const handleAdStart = () => {
                if (impressionRequestStarted) return;
                impressionRequestStarted = true;
                void apiRequest('/adsgram/impressions', {
                  method: 'POST',
                  body: JSON.stringify({
                    series_id: selected.id,
                    episode_number: episode
                  })
                }).catch(impressionError => {
                  console.warn('AdsGram impression could not be recorded:', impressionError);
                });
              };
              controller.addEventListener('onStart', handleAdStart);
              try {
                await controller.show();
              } catch (adError) {
                console.warn('AdsGram interstitial unavailable:', adError);
              } finally {
                controller.removeEventListener('onStart', handleAdStart);
              }
            }
        } catch (adError) {
          console.warn('Ad transition failed; continuing playback:', adError);
        }
      }
      await loadEpisode(selected.id, nextEpisode);
    } finally {
      episodeAdTransitionBusy.current = false;
      setTransitionPending(false);
    }
  };

  // CLOSE SERIES

  const closeSeries = () => {
    setLanguageMenuOpen(false);
    if (selected && videoRef.current) {
      void saveWatchHistory(
        selected.id,
        episode,
        videoRef.current.currentTime
      );
    }

    setSelected(null);
    setEpisodeIndex(null);
    setEpisodeLoadError(false);
    setPlayerReady(false);
    setPlaybackError(false);
    setEpisodeEnded(false);
    setPlayerNotice('');
    setCurrentEpisodeId(null);
    setComments([]);
    setCommentDraft('');
    setCommentsError('');
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(false);
    setResumePosition(0);
    setResumeReady(false);
  };

  // ADMINISTRATORS SCREEN

  const renderAdministrators = () => (
    <section className="profile admin-panel">
      <button
        className="icon-btn admin-back-button"
        onClick={() => setAdminSection('main')}
      >
        <ArrowLeft size={18} />
        {t('adminPanel')}
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Users size={32} />
        </div>

        <span className="eyebrow">A.N. ENTERTAINMENT</span>
        <h2>{t('administrators')}</h2>
        <p>{t('accessManagement')} · ANIKYRA</p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Plus size={21} />
          <b>{t('addAdministrator')}</b>
        </div>

        <form className="admin-form" onSubmit={createAdministrator}>
          <label htmlFor="new-admin-id">Telegram ID</label>
          <input
            id="new-admin-id"
            type="text"
            inputMode="numeric"
            value={newAdminId}
            onChange={event => setNewAdminId(event.target.value)}
            placeholder={t('enterTelegramId')}
            required
          />

          <label htmlFor="new-admin-name">{t('displayName')}</label>
          <input
            id="new-admin-name"
            type="text"
            value={newAdminName}
            onChange={event => setNewAdminName(event.target.value)}
            placeholder={t('enterAdminName')}
            maxLength={80}
            required
          />

          <button
            className="primary wide"
            type="submit"
            disabled={addingAdmin}
          >
            <Plus size={17} />
            {addingAdmin ? t('adding') : t('addAdministrator')}
          </button>
        </form>
      </div>

      {adminFormMessage && (
        <div className="admin-message success">{adminFormMessage}</div>
      )}

      {administratorError && (
        <div className="admin-message error">{administratorError}</div>
      )}

      <div className="admin-list-heading">
        <h3>{t('currentAdministrators')}</h3>
        <button
          className="icon-btn"
          onClick={() => void loadAdministrators()}
          disabled={administratorsLoading}
          aria-label={t('refreshAdministrators')}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {administratorsLoading && (
        <div className="empty">{t('loadingAdministrators')}</div>
      )}

      {!administratorsLoading &&
        administrators.length === 0 &&
        !administratorError && (
          <div className="empty">{t('noAdministrators')}</div>
        )}

      {!administratorsLoading &&
        administrators.map(administrator => (
          <div className="admin-person" key={administrator.telegram_id}>
            <div className="admin-person-info">
              <div className="admin-person-avatar">
                <User size={20} />
              </div>

              <div>
                <b>{administrator.display_name}</b>
                <span>ID: {administrator.telegram_id}</span>
                <small>
                  {t('added')}{' '}
                  {administrator.created_at
                    ? new Date(administrator.created_at).toLocaleDateString()
                    : t('unknown')}
                </small>
              </div>
            </div>

            <button
              className="admin-delete"
              aria-label={`${t('remove')} ${administrator.display_name}`}
              disabled={
                removingAdminId === administrator.telegram_id
              }
              onClick={() => void removeAdministrator(administrator)}
            >
              {removingAdminId === administrator.telegram_id
                ? <RefreshCw size={17} />
                : <Trash2 size={17} />}
            </button>
          </div>
        ))}

      <div className="admin-note">
        <ShieldCheck size={18} />
        {t('onlyOwnerAdmins')}
      </div>
    </section>
  );

  // SERIES MANAGEMENT SCREEN

  const renderSeriesManagement = () => (
    <section className="profile admin-panel">
      <button
        className="icon-btn admin-back-button"
        onClick={() => setAdminSection('main')}
      >
        <ArrowLeft size={18} />
        {t('adminPanel')}
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Film size={32} />
        </div>

        <span className="eyebrow">A.N. ENTERTAINMENT</span>
        <h2>{t('seriesManagement')}</h2>
        <p>{t('addManageContent')}</p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          {editingSeriesId ? <Edit3 size={21} /> : <Plus size={21} />}
          <b>{editingSeriesId ? t('editSeries') : t('addSeries')}</b>
        </div>

        <form className="admin-form" onSubmit={saveManagedSeries}>
          <label>{t('seriesTitle')} *</label>
          <input
            value={seriesForm.title}
            onChange={event => updateSeriesField('title', event.target.value)}
            placeholder={t('seriesTitle')}
            maxLength={200}
            required
          />

          <label>{t('description')}</label>
          <textarea
            value={seriesForm.description}
            onChange={event => updateSeriesField('description', event.target.value)}
            placeholder={t('description')}
            rows={4}
          />

          <PosterPicker
            language={appLanguage}
            url={seriesForm.poster_url}
            file={seriesPosterFile}
            disabled={seriesSaving}
            onFile={setSeriesPosterFile}
            onUrl={value => updateSeriesField('poster_url', value)}
          />

          <label>{t('episodeCount')} *</label>
          <input
            type="number"
            min="1"
            max="10000"
            value={seriesForm.episodes_count}
            onChange={event => updateSeriesField('episodes_count', event.target.value)}
            required
          />

          <label>{audienceCopy.genres}</label>
          <input
            value={seriesForm.genre}
            onChange={event => updateSeriesField('genre', event.target.value)}
            placeholder={catalogCopy.genrePlaceholder}
          />
          <small className="muted">{catalogCopy.genreHint}</small>
          <div className="genres ak-admin-genres">
            {animeGenreOptions.map(choice => <button type="button" key={choice}
              className={splitAnimeGenres(seriesForm.genre).includes(choice) ? 'active' : ''}
              aria-pressed={splitAnimeGenres(seriesForm.genre).includes(choice)}
              onClick={() => setSeriesForm(current => ({...current, genre: toggleAnimeGenre(current.genre, choice)}))}>
              {displayGenre(choice)}
            </button>)}
          </div>

          <label>{audienceCopy.label}</label>
          <div className="genres ak-admin-genres">
            {animeAudienceOptions.map(choice => <button type="button" key={choice}
              className={splitAnimeGenres(seriesForm.genre).includes(choice) ? 'active' : ''}
              aria-pressed={splitAnimeGenres(seriesForm.genre).includes(choice)}
              onClick={() => setSeriesForm(current => ({...current, genre: toggleAnimeGenre(current.genre, choice)}))}>
              {displayGenre(choice)}
            </button>)}
          </div>

          <label>{t('languageLabel')}</label>
          <input
            value={seriesForm.language}
            onChange={event => updateSeriesField('language', event.target.value)}
          />

          <label>{t('audioLanguage')}</label>
          <input
            value={seriesForm.audio_language}
            onChange={event => updateSeriesField('audio_language', event.target.value)}
          />

          <label>{t('subtitleLanguage')}</label>
          <input
            value={seriesForm.subtitle_language}
            onChange={event => updateSeriesField('subtitle_language', event.target.value)}
          />

          <label>{t('releaseYear')}</label>
          <input
            type="number"
            min="1888"
            max="2200"
            value={seriesForm.release_year}
            onChange={event => updateSeriesField('release_year', event.target.value)}
            placeholder="2026"
          />

          <label>{t('rating')}</label>
          <input
            type="number"
            min="0"
            max="10"
            step="0.1"
            value={seriesForm.rating}
            onChange={event => updateSeriesField('rating', event.target.value)}
            placeholder="8.5"
          />

          <label>{catalogCopy.publication}</label>
          <select
            value={seriesForm.status}
            onChange={event => updateSeriesField('status', event.target.value)}
          >
            <option value="published">{t('published')}</option>
            <option value="draft">{t('draft')}</option>
            <option value="coming_soon">{t('comingSoon')}</option>
            <option value="completed">{t('completed')}</option>
          </select>

          <label>{t('country')}</label>
          <input
            value={seriesForm.country}
            onChange={event => updateSeriesField('country', event.target.value)}
            placeholder={catalogCopy.country}
          />

          <label>{t('ageRating')}</label>
          <input
            value={seriesForm.age_rating}
            onChange={event => updateSeriesField('age_rating', event.target.value)}
            placeholder="16+"
          />


          <button
            className="primary wide"
            type="submit"
            disabled={seriesSaving}
          >
            <Save size={17} />
            {seriesSaving
              ? t('saving')
              : editingSeriesId
                ? t('saveChanges')
                : t('createSeries')}
          </button>

          {editingSeriesId && (
            <button
              className="icon-btn"
              type="button"
              disabled={seriesSaving}
              onClick={resetSeriesForm}
            >
              Cancel editing
            </button>
          )}
        </form>
      </div>

      {seriesMessage && (
        <div className="admin-message success">{seriesMessage}</div>
      )}

      {seriesError && (
        <div className="admin-message error">{seriesError}</div>
      )}

      <div className="admin-list-heading">
        <h3>{t('existingSeries')}</h3>

        <button
          className="icon-btn"
          onClick={() => void loadManagedSeries()}
          disabled={managedSeriesLoading}
          aria-label={t('refreshSeries')}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {managedSeriesLoading && (
        <div className="empty">{t('loadingSeriesAdmin')}</div>
      )}

      {!managedSeriesLoading && managedSeries.length === 0 && (
        <div className="empty">{t('noSeriesAdmin')}</div>
      )}

      {!managedSeriesLoading &&
        managedSeries.map(item => (
          <div className="admin-person" key={item.id}>
            <div className="admin-person-info">
              <div className="admin-person-avatar">
                <Film size={20} />
              </div>

              <div>
                <b>{item.title}</b>
                <span>{item.genre || 'Drama'} · {item.episodes_count || 1} {t('episodesWord')}</span>
                <small>{item.status || 'Неизвестно'}</small>
              </div>
            </div>

            <div className="admin-series-actions">
              <button
                className="icon-btn"
                aria-label={`Edit ${item.title}`}
                disabled={seriesSaving}
                onClick={() => startEditSeries(item)}
              >
                <Edit3 size={17} />
              </button>

              {adminInfo?.role === 'owner' && (
                <button
                  className="admin-delete"
                  aria-label={`Delete ${item.title}`}
                  disabled={seriesSaving || deletingSeriesId === item.id}
                  onClick={() => void deleteManagedSeries(item)}
                >
                  {deletingSeriesId === item.id
                    ? <RefreshCw size={17} />
                    : <Trash2 size={17} />}
                </button>
              )}
            </div>
          </div>
        ))}

      <div className="admin-note">
        <ShieldCheck size={18} />
        {t('onlyAdminsEdit')}
      </div>
    </section>
  );

  // ADMIN PANEL

  const renderAdminPanel = () => {
    if (!adminInfo) {
      return (
        <section className="profile">
          <button
            className="icon-btn admin-back-button"
            onClick={() => setTab('Profile')}
          >
            <ArrowLeft size={18} />
            Back
          </button>

          <div className="admin-card">
            <Shield size={36} />
            <h2>{t('adminRequired')}</h2>
            <p>{t('noAdminRights')}</p>
          </div>
        </section>
      );
    }

    if (
      adminSection === 'administrators' &&
      adminInfo.role === 'owner'
    ) {
      return renderAdministrators();
    }

    if (adminSection === 'partners' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}>
            <ArrowLeft size={18} /> Назад в панель
          </button>
          <div className="admin-heading">
            <div className="admin-avatar"><Users size={30} /></div>
            <span className="eyebrow">ПАРТНЁРСКАЯ СИСТЕМА</span>
            <h2>Партнёры ANIKYRA</h2>
            <p>Заявки, статусы партнёров и участники команд.</p>
          </div>
          <div className="admin-list-heading">
            <h3>Все партнёры ({partnerAdminItems.length})</h3>
            <button className="icon-btn" onClick={() => void loadPartnerAdmin()} disabled={partnerAdminLoading} aria-label="Обновить партнёров">
              <RefreshCw size={17} />
            </button>
          </div>
          {partnerAdminLoading && <div className="empty">Загрузка партнёров...</div>}
          {!partnerAdminLoading && partnerAdminItems.length === 0 && !partnerAdminError && <div className="empty">Заявок и партнёров пока нет.</div>}
          {partnerAdminItems.map(partner => {
            const draft = partnerMemberDrafts[partner.id] || { telegram_user_id: '', role: 'editor' };
            const typeLabel = partner.partner_type === 'studio' ? 'Студия' : partner.partner_type === 'official_partner' ? 'Официальный партнёр' : 'Автор';
            const statusLabel: Record<string, string> = { pending: 'На рассмотрении', active: 'Активен', paused: 'Приостановлен', blocked: 'Заблокирован', rejected: 'Отклонён' };
            return (
              <div className="admin-card" key={partner.id} style={{ marginBottom: 16 }}>
                <div className="admin-card-head"><Users size={20} /><b>{partner.display_name}</b></div>
                <div className="admin-detail"><span>Тип</span><b>{typeLabel}</b></div>
                <div className="admin-detail"><span>Статус</span><b>{statusLabel[partner.status] || partner.status}</b></div>
                {partner.legal_name && <div className="admin-detail"><span>Юридическое имя</span><b>{partner.legal_name}</b></div>}
                {partner.contact_email && <div className="admin-detail"><span>Email</span><b>{partner.contact_email}</b></div>}
                {partner.country_code && <div className="admin-detail"><span>Страна</span><b>{partner.country_code}</b></div>}
                <div className="admin-detail"><span>Создан</span><b>{new Date(partner.created_at).toLocaleDateString('ru-RU')}</b></div>

                <div className="admin-form" style={{marginTop:16}}>
                  <h4>Доля партнёра от рекламы</h4>
                  <p className="muted">Рекламная доля настраивается отдельно для каждого партнёра.</p>
                  <label>Доля от рекламы, %<input type="number" min="0" max="100" step="0.01" value={(partnerRevenueDrafts[partner.id] || {advertising:''}).advertising} onChange={e=>setPartnerRevenueDrafts(v=>({...v,[partner.id]:{...(v[partner.id] || {advertising:''}),advertising:e.target.value}}))} placeholder="Например, 50" /></label>
                  <button type="button" className="secondary wide" disabled={partnerRevenueBusyId===partner.id} onClick={()=>void savePartnerRevenueRules(partner.id)}>{partnerRevenueBusyId===partner.id?'Сохраняем...':'Сохранить долю рекламы'}</button>
                  {partnerRevenueMessage && <p className="admin-message">{partnerRevenueMessage}</p>}
                </div>
                <h4 style={{ margin: '18px 0 10px' }}>Участники команды ({partner.members?.length || 0})</h4>
                {(partner.members || []).map(member => (
                  <div className="admin-person" key={member.telegram_user_id}>
                    <div className="admin-person-info">
                      <div className="admin-person-avatar"><User size={18} /></div>
                      <div>
                        <b>Telegram ID: {member.telegram_user_id}</b>
                        <span>{member.role === 'owner' ? 'Владелец' : member.role === 'manager' ? 'Менеджер' : member.role === 'analyst' ? 'Аналитик' : 'Редактор'} · {member.status === 'active' ? 'Активен' : member.status === 'invited' ? 'Приглашён' : 'Отключён'}</span>
                      </div>
                    </div>
                    {member.role !== 'owner' && (
                      <div className="admin-series-actions">
                        <select aria-label="Роль участника" value={member.role} disabled={partnerMemberBusyId === `${partner.id}:${member.telegram_user_id}`} onChange={event => void updatePartnerMember(partner.id, member.telegram_user_id, { member_role: event.target.value })}>
                          <option value="manager">Менеджер</option><option value="editor">Редактор</option><option value="analyst">Аналитик</option>
                        </select>
                        <select aria-label="Статус участника" value={member.status} disabled={partnerMemberBusyId === `${partner.id}:${member.telegram_user_id}`} onChange={event => void updatePartnerMember(partner.id, member.telegram_user_id, { status: event.target.value })}>
                          <option value="active">Активен</option><option value="invited">Приглашён</option><option value="disabled">Отключён</option>
                        </select>
                      </div>
                    )}
                  </div>
                ))}
                {partner.status !== 'blocked' && partner.status !== 'rejected' && (
                  <div className="admin-form" style={{ marginTop: 14 }}>
                    <label>Добавить участника по Telegram ID</label>
                    <input inputMode="numeric" value={draft.telegram_user_id} placeholder="Например, 123456789" onChange={event => setPartnerMemberDrafts(current => ({ ...current, [partner.id]: { ...draft, telegram_user_id: event.target.value } }))} />
                    <label>Роль</label>
                    <select value={draft.role} onChange={event => setPartnerMemberDrafts(current => ({ ...current, [partner.id]: { ...draft, role: event.target.value } }))}>
                      <option value="manager">Менеджер</option><option value="editor">Редактор</option><option value="analyst">Аналитик</option>
                    </select>
                    <button type="button" className="secondary wide" disabled={partnerMemberBusyId === partner.id || !draft.telegram_user_id.trim()} onClick={() => void addPartnerMember(partner.id)}>
                      {partnerMemberBusyId === partner.id ? 'Добавление...' : 'Пригласить участника'}
                    </button>
                  </div>
                )}
                <div className="admin-actions" style={{ marginTop: 16 }}>
                  {partner.status !== 'active' && partner.status !== 'blocked' && partner.status !== 'rejected' && <button type="button" className="primary" disabled={partnerBusyId === partner.id} onClick={() => void updatePartnerStatus(partner.id, 'active')}>Одобрить</button>}
                  {partner.status === 'active' && <button type="button" className="secondary" disabled={partnerBusyId === partner.id} onClick={() => void updatePartnerStatus(partner.id, 'paused')}>Приостановить</button>}
                  {partner.status === 'paused' && <button type="button" className="primary" disabled={partnerBusyId === partner.id} onClick={() => void updatePartnerStatus(partner.id, 'active')}>Возобновить</button>}
                  {partner.status !== 'blocked' && <button type="button" className="secondary" disabled={partnerBusyId === partner.id} onClick={() => void updatePartnerStatus(partner.id, 'blocked')}>Заблокировать</button>}
                  {partner.status === 'pending' && <button type="button" className="admin-delete" disabled={partnerBusyId === partner.id} onClick={() => void updatePartnerStatus(partner.id, 'rejected')}>Отклонить</button>}
                </div>
              </div>
            );
          })}

          <div className="admin-card" style={{marginTop:20}}>
            <div className="admin-card-head"><Wallet size={20}/><b>Заявки на выплаты партнёрам</b></div>
            <button type="button" className="secondary" onClick={()=>void loadAdminPartnerPayouts()} disabled={adminPartnerPayoutsLoading}>{adminPartnerPayoutsLoading?'Обновляем...':'Обновить заявки'}</button>
            {adminPartnerPayoutError && <p className="admin-message error">{adminPartnerPayoutError}</p>}
            {adminPartnerPayouts.length===0 && !adminPartnerPayoutsLoading ? <p className="muted">Заявок пока нет.</p> : <div className="admin-list">
              {adminPartnerPayouts.map(payout=><article className="admin-person" key={payout.id}>
                <div className="admin-person-main">
                  <b>{payout.partner_profiles?.display_name || 'Партнёр'} · {Number(payout.amount).toFixed(2)} {payout.currency}</b>
                  <span>{payout.payout_method} · {payout.status} · {new Date(payout.requested_at).toLocaleString('ru-RU')}</span>
                  <small>Получатель: {payout.payout_details?.recipient || 'Не указан'} · Аккаунт: {payout.payout_details?.account || 'Не указан'}</small>
                </div>
                {payout.status==='requested' && <button type="button" className="secondary" disabled={adminPartnerPayoutBusyId===payout.id} onClick={()=>void reviewAdminPartnerPayout(payout.id,'under_review')}>На проверку</button>}
                {['requested','under_review'].includes(payout.status) && <button type="button" className="primary" disabled={adminPartnerPayoutBusyId===payout.id} onClick={()=>void reviewAdminPartnerPayout(payout.id,'approved')}>Одобрить</button>}
                {['requested','under_review','approved'].includes(payout.status) && <button type="button" className="secondary" disabled={adminPartnerPayoutBusyId===payout.id} onClick={()=>void reviewAdminPartnerPayout(payout.id,'rejected')}>Отклонить</button>}
                {payout.status==='approved' && <button type="button" className="secondary" disabled={adminPartnerPayoutBusyId===payout.id} onClick={()=>void reviewAdminPartnerPayout(payout.id,'processing')}>В обработку</button>}
                {payout.status==='processing' && <button type="button" className="primary" disabled={adminPartnerPayoutBusyId===payout.id} onClick={()=>void reviewAdminPartnerPayout(payout.id,'paid')}>Отметить выплаченной</button>}
              </article>)}
            </div>}
          </div>
          {partnerAdminMessage && <div className="admin-message success">{partnerAdminMessage}</div>}
          {partnerAdminError && <div className="admin-message error">{partnerAdminError}</div>}
          <div className="admin-note"><ShieldCheck size={18} />Управление партнёрами доступно только владельцу платформы.</div>
        </section>
      );
    }

    if (adminSection === 'series') {
      return renderSeriesManagement();
    }

    if (adminSection === 'system' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button
            className="icon-btn admin-back-button"
            onClick={() => setAdminSection('main')}
          >
            <ArrowLeft size={18} />
            {t('backAdmin')}
          </button>

          <div className="admin-heading">
            <div className="admin-avatar">
              <Settings size={32} />
            </div>
            <span className="eyebrow">УПРАВЛЕНИЕ ВЛАДЕЛЬЦА</span>
            <h2>{t('systemSettingsTitle')}</h2>
            <p>{t('systemOverview')}</p>
          </div>

        {adminInfo.role === 'owner' && (
          <div className="admin-card" style={{ marginBottom: 22 }}>
            <div className="admin-card-head"><ShieldCheck size={20} /><b>Подключение Telegram</b></div>
            <p className="muted">Проверка соединения бота с ANIKYRA и работа команд.</p>
            <div className="admin-actions">
              <button type="button" className="secondary" onClick={() => void checkTelegramWebhook()} disabled={webhookBusy}>
                <RefreshCw size={16} /> {webhookBusy ? 'Проверяем...' : 'Проверить webhook'}
              </button>
              <button type="button" className="primary" onClick={() => void configureTelegramWebhook()} disabled={webhookBusy}>
                <ShieldCheck size={16} /> Настроить webhook
              </button>
            </div>
            {webhookMessage && <p className="admin-status">{webhookMessage}</p>}
            {webhookError && <p className="admin-error">{webhookError}</p>}
            {webhookStatus && (
              <div className="admin-details">
                <div className="admin-detail"><span>Webhook URL</span><b>{webhookStatus.url || 'Не настроен'}</b></div>
                <div className="admin-detail"><span>Ожидающие обновления</span><b>{webhookStatus.pending_update_count ?? 0}</b></div>
                <div className="admin-detail"><span>Типы обновлений</span><b>{(webhookStatus.allowed_updates || []).join(', ') || 'По умолчанию'}</b></div>
                {webhookStatus.last_error_message && <div className="admin-error">Последняя ошибка Telegram: {webhookStatus.last_error_message}</div>}
              </div>
            )}
          </div>
        )}

          {systemOverviewLoading && (
            <div className="empty">Загрузка информации о системе...</div>
          )}

          {systemOverviewError && (
            <div className="admin-message error">{systemOverviewError}</div>
          )}

          {systemOverview && (
            <>
              <div className="admin-card">
                <div className="admin-card-head">
                  <ShieldCheck size={20} />
                  <b>{t('systemStatus')}</b>
                </div>
                <div className="admin-detail">
                  <span>API</span>
                  <b className={systemOverview.system_status.api === 'online' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.api === 'online' ? t('working') : t('notWorking')}
                  </b>
                </div>
                <div className="admin-detail">
                  <span>Supabase</span>
                  <b className={systemOverview.system_status.supabase === 'connected' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.supabase === 'connected' ? t('connected') : t('error')}
                  </b>
                </div>
                <div className="admin-detail">
                  <span>{t('videoStorage')}</span>
                  <b className={systemOverview.system_status.storage === 'connected' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.storage === 'connected' ? 'Подключено' : 'Ошибка'}
                  </b>
                </div>
              </div>

              <div className="admin-card" style={{ padding: 18, marginTop: 18 }}>
                <div className="admin-card-head">
                  <ShieldCheck size={20} />
                  <b>{t('maintenanceMode')}</b>
                </div>
                <p className="muted">Зрители увидят страницу обслуживания. Владельцы и администраторы сохранят доступ к панели и загрузке видео.</p>
                {maintenanceLoading ? <div className="empty">Загрузка настроек...</div> : (
                  <>
                    <label className="admin-detail" style={{ justifyContent: 'space-between', gap: 12 }}>
                      <span>{t('enableMaintenance')}</span>
                      <input type="checkbox" checked={maintenanceEnabled} onChange={event => setMaintenanceEnabled(event.target.checked)} />
                    </label>
                    <label className="admin-field">
                      <span>{t('viewerMessage')}</span>
                      <input value={maintenanceMessage} onChange={event => setMaintenanceMessage(event.target.value)} maxLength={180} />
                    </label>
                    <label className="admin-field">
                      <span>{t('maintenanceStart')}</span>
                      <input type="datetime-local" value={maintenanceStartsAt} onChange={event => setMaintenanceStartsAt(event.target.value)} />
                    </label>
                    <label className="admin-field">
                      <span>{t('maintenanceEnd')}</span>
                      <input type="datetime-local" value={maintenanceEndsAt} onChange={event => setMaintenanceEndsAt(event.target.value)} />
                    </label>
                    {maintenanceError && <div className="admin-message error">{maintenanceError}</div>}
                    <button className="primary" onClick={() => void saveMaintenanceSettings()} disabled={maintenanceSaving}>
                      {maintenanceSaving ? 'Сохранение...' : 'Сохранить режим обслуживания'}
                    </button>
                  </>
                )}
              </div>

              <div className="admin-grid">
                <div className="admin-feature">
                  <Film size={24} />
                  <b>{systemOverview.totals.series}</b>
                  <span>{t('totalSeries')}</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{systemOverview.totals.episodes}</b>
                  <span>{t('totalEpisodes')}</span>
                </div>
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{systemOverview.totals.administrators}</b>
                  <span>Администраторы</span>
                </div>
              </div>

              <div className="admin-list-heading">
                <h3>{t('latestActions')}</h3>
                <button
                  className="icon-btn"
                  onClick={() => void loadSystemOverview()}
                  disabled={systemOverviewLoading}
                  aria-label={t('refreshSystem')}
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {systemOverview.recent_activity.length === 0 ? (
                <div className="empty">{t('noActions')}</div>
              ) : (
                systemOverview.recent_activity.map(item => (
                  <div className="admin-person" key={item.id}>
                    <div className="admin-person-info">
                      <div className="admin-person-avatar">
                        <ShieldCheck size={19} />
                      </div>
                      <div>
                        <b>{item.action.replace(/_/g, ' ')}</b>
                        <span>Admin ID: {item.actor_telegram_id}</span>
                        <small>
                          {new Date(item.created_at).toLocaleString()}
                        </small>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          <div className="admin-note">
            <ShieldCheck size={18} />
            Этот раздел доступен только владельцу платформы. Информация доступна только для просмотра.
          </div>
        </section>
      );
    }

    if (adminSection === 'statistics' && adminInfo.role === 'owner') {
      const maxEpisodePlays = Math.max(
        1,
        ...(platformStatistics?.top_episodes || []).map(item => item.play_count)
      );
      const maxSeriesViewers = Math.max(
        1,
        ...(platformStatistics?.top_series || []).map(item => item.viewer_count)
      );

      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}>
            <ArrowLeft size={18} />
            Назад в админ-панель
          </button>
          <div className="admin-heading">
            <div className="admin-avatar"><Users size={32} /></div>
            <span className="eyebrow">АНАЛИТИКА ВЛАДЕЛЬЦА</span>
            <h2>{t('statisticsTitle')}</h2>
            <p>{t('viewingActivity')}</p>
          </div>
          {statisticsLoading && <div className="empty">{t('adminStatsLoading')}</div>}
          {statisticsError && <div className="admin-message error">{statisticsError}</div>}
          {platformStatistics && (
            <>
              <div className="admin-grid">
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{platformStatistics.known_viewers}</b>
                  <span>{t('knownViewers')}</span>
                </div>
                <div className="admin-feature">
                  <Clock3 size={24} />
                  <b>{platformStatistics.active_viewers_7d}</b>
                  <span>{t('active7')}</span>
                </div>
                <div className="admin-feature">
                  <Clock3 size={24} />
                  <b>{platformStatistics.active_viewers_30d}</b>
                  <span>{t('active30')}</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{platformStatistics.saved_watch_positions}</b>
                  <span>{t('savedPositions')}</span>
                </div>
                <div className="admin-feature">
                  <Bookmark size={24} />
                  <b>{platformStatistics.favorites}</b>
                  <span>{t('favoritesCount')}</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{platformStatistics.total_play_events}</b>
                  <span>{t('totalVideoStarts')}</span>
                </div>
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{platformStatistics.unique_play_viewers}</b>
                  <span>{t('uniqueViewers')}</span>
                </div>
              </div>
              <div className="admin-list-heading" style={{ alignItems: 'center', gap: 12 }}>
                <h3>{t('viewingDynamics')}</h3>
                <div style={{ display: 'flex', gap: 6, padding: 4, borderRadius: 12, background: '#1a1a1e' }}>
                  <button
                    type="button"
                    onClick={() => setStatisticsPeriod('7')}
                    aria-pressed={statisticsPeriod === '7'}
                    style={{
                      border: 0,
                      borderRadius: 9,
                      padding: '9px 14px',
                      color: '#fff',
                      background: statisticsPeriod === '7' ? '#A00010' : 'transparent',
                      fontWeight: 700
                    }}
                  >{t('days7')}</button>
                  <button
                    type="button"
                    onClick={() => setStatisticsPeriod('30')}
                    aria-pressed={statisticsPeriod === '30'}
                    style={{
                      border: 0,
                      borderRadius: 9,
                      padding: '9px 14px',
                      color: '#fff',
                      background: statisticsPeriod === '30' ? '#A00010' : 'transparent',
                      fontWeight: 700
                    }}
                  >{t('days30')}</button>
                </div>
              </div>
              <div className="admin-card" style={{ padding: 16, overflow: 'hidden' }}>
                {statisticsPeriod === '7' ? (
                  <>
                    <svg viewBox="0 0 340 170" role="img" aria-label="График запусков видео за последние 7 дней" style={{ width: '100%', height: 'auto', display: 'block' }}>
                      <defs>
                        <linearGradient id="dailyPlayBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#e02b3b" />
                          <stop offset="100%" stopColor="#65000a" />
                        </linearGradient>
                      </defs>
                      {[0, 1, 2, 3, 4].map(tick => {
                        const max = Math.max(1, ...platformStatistics.daily_plays_7d.map(day => day.count));
                        const step = Math.max(1, Math.ceil(max / 4));
                        const y = 25 + tick * 30;
                        return <g key={tick}><line x1="38" y1={y} x2="332" y2={y} stroke="#414147" strokeWidth="1" strokeDasharray="3 5" /><text x="30" y={y + 3} textAnchor="end" fill="#b9b9bf" fontSize="10">{step * (4 - tick)}</text></g>;
                      })}
                      {platformStatistics.daily_plays_7d.map((item, index, arr) => {
                        const x = 42 + index * (290 / Math.max(1, arr.length));
                        const barWidth = 22;
                        const max = Math.max(1, ...arr.map(day => day.count));
                        const height = Math.max(item.count > 0 ? 4 : 0, (item.count / max) * 105);
                        const y = 145 - height;
                        return (
                          <g key={item.date}>
                            <rect x={x} y={y} width={barWidth} height={height} rx="3" fill="url(#dailyPlayBar)" />
                            <text x={x + barWidth / 2} y="170" textAnchor="middle" fill="#b9b9bf" fontSize="9">{item.date.slice(8)}.{item.date.slice(5, 7)}</text>
                            {item.count > 0 && <text x={x + barWidth / 2} y={Math.max(12, y - 5)} textAnchor="middle" fill="#f1f1f3" fontSize="9">{item.count}</text>}
                          </g>
                        );
                      })}
                    </svg>
                    <small className="muted">Количество запусков видео за последние 7 дней.</small>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 340 170" role="img" aria-label="График запусков видео за последние 30 дней" style={{ width: '100%', height: 'auto', display: 'block' }}>
                      {[0, 1, 2, 3, 4].map(tick => {
                        const max = Math.max(1, ...platformStatistics.daily_plays_30d.map(day => day.count));
                        const step = Math.max(1, Math.ceil(max / 4));
                        const y = 25 + tick * 30;
                        return <g key={tick}><line x1="38" y1={y} x2="332" y2={y} stroke="#414147" strokeWidth="1" strokeDasharray="3 5" /><text x="30" y={y + 3} textAnchor="end" fill="#b9b9bf" fontSize="10">{step * (4 - tick)}</text></g>;
                      })}
                      {platformStatistics.daily_plays_30d.map((item, index, arr) => {
                        const x = 42 + index * (290 / Math.max(1, arr.length));
                        const max = Math.max(1, ...arr.map(day => day.count));
                        const y = 145 - (item.count / max) * 105;
                        const next = arr[index + 1];
                        const nextX = next ? 10 + (index + 1) * (320 / Math.max(1, arr.length)) : x;
                        const nextY = next ? 145 - (next.count / max) * 105 : y;
                        return (
                          <g key={item.date}>
                            {next && <line x1={x} y1={y} x2={nextX} y2={nextY} stroke="#ff8b95" strokeWidth="2.5" strokeLinecap="round" />}
                            <circle cx={x} cy={y} r="2.8" fill="#ffd1d5" />
                          </g>
                        );
                      })}
                      <text x="42" y="170" fill="#b9b9bf" fontSize="9">{platformStatistics.daily_plays_30d[0]?.date.slice(5) || ''}</text>
                      <text x="332" y="170" textAnchor="end" fill="#b9b9bf" fontSize="9">{platformStatistics.daily_plays_30d[29]?.date.slice(5) || ''}</text>
                    </svg>
                    <small className="muted">Ежедневные запуски видео за последние 30 дней.</small>
                  </>
                )}
              </div>
              <div className="admin-list-heading">
                <h3>{t('episodeViews')}</h3>
              </div>
              {platformStatistics.top_episodes.length === 0 ? (
                <div className="empty">{t('noVideoStarts')}</div>
              ) : (
                <div className="admin-card" style={{ padding: 16, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <b>{t('episodePopularity')}</b>
                    <span className="muted" style={{ fontSize: 12 }}>{t('starts')}</span>
                  </div>
                  <svg viewBox="0 0 340 190" role="img" aria-label="Столбчатая диаграмма запусков эпизодов" style={{ width: '100%', height: 'auto', display: 'block' }}>
                    <defs>
                      <linearGradient id="episodeBarFront" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e02b3b" />
                        <stop offset="100%" stopColor="#65000a" />
                      </linearGradient>
                      <linearGradient id="episodeBarSide" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#4d0008" />
                        <stop offset="100%" stopColor="#210005" />
                      </linearGradient>
                    </defs>
                    {[0, 1, 2, 3].map(tick => {
                      const step = Math.max(1, Math.ceil(maxEpisodePlays / 3));
                      const y = 37 + tick * 39;
                      return <g key={tick}>
                        <line x1="38" y1={y} x2="332" y2={y} stroke="#414147" strokeWidth="1" strokeDasharray="3 5" />
                        <text x="30" y={y + 3} textAnchor="end" fill="#b9b9bf" fontSize="10">{step * (3 - tick)}</text>
                      </g>;
                    })}
                    {platformStatistics.top_episodes.slice(0, 8).map((item, index) => {
                      const count = platformStatistics.top_episodes.slice(0, 8).length;
                      const x = 42 + index * (290 / Math.max(1, count));
                      const barWidth = Math.min(24, 230 / Math.max(1, count));
                      const height = Math.max(5, (item.play_count / maxEpisodePlays) * 118);
                      const y = 155 - height;
                      return (
                        <g key={`${item.series_id}-${item.episode_number}`}>
                          <path d={`M ${x + barWidth} ${y} l 7 -5 v ${height} l -7 5 Z`} fill="url(#episodeBarSide)" />
                          <rect x={x} y={y} width={barWidth} height={height} rx="2" fill="url(#episodeBarFront)" />
                          <text x={x + barWidth / 2} y="174" textAnchor="middle" fill="#b9b9bf" fontSize="9">{item.episode_number}</text>
                          <text x={x + barWidth / 2} y={Math.max(12, y - 7)} textAnchor="middle" fill="#f1f1f3" fontSize="9">{item.play_count}</text>
                        </g>
                      );
                    })}
                    <polyline
                      points={platformStatistics.top_episodes.slice(0, 8).map((item, index, arr) => {
                        const x = 42 + index * (290 / Math.max(1, arr.length));
                        const barWidth = Math.min(24, 230 / Math.max(1, arr.length));
                        const y = 155 - Math.max(5, (item.play_count / maxEpisodePlays) * 118);
                        return `${x + barWidth / 2},${Math.max(10, y - 12)}`;
                      }).join(' ')}
                      fill="none" stroke="#ff8b95" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                    />
                    {platformStatistics.top_episodes.slice(0, 8).map((item, index, arr) => {
                      const x = 42 + index * (290 / Math.max(1, arr.length));
                      const barWidth = Math.min(24, 230 / Math.max(1, arr.length));
                      const y = 155 - Math.max(5, (item.play_count / maxEpisodePlays) * 118);
                      return <circle key={`dot-${item.series_id}-${item.episode_number}`} cx={x + barWidth / 2} cy={Math.max(10, y - 12)} r="3" fill="#ffd1d5" />;
                    })}
                  </svg>
                  <small className="muted">Номер эпизода указан под каждым столбцом. Показаны до 8 самых просматриваемых эпизодов.</small>
                </div>
              )}
              <div className="admin-list-heading">
                <h3>{t('seriesPopularity')}</h3>
              </div>
              {platformStatistics.top_series.length === 0 ? (
                <div className="empty">{t('noSeriesViews')}</div>
              ) : (
                <div className="admin-card" style={{ padding: 16, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <b>{t('viewersBySeries')}</b>
                    <span className="muted" style={{ fontSize: 12 }}>{t('viewers')}</span>
                  </div>
                  <svg viewBox="0 0 340 190" role="img" aria-label="Столбчатая диаграмма зрителей по сериалам" style={{ width: '100%', height: 'auto', display: 'block' }}>
                    <defs>
                      <linearGradient id="seriesBarFront" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e02b3b" />
                        <stop offset="100%" stopColor="#65000a" />
                      </linearGradient>
                      <linearGradient id="seriesBarSide" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#4d0008" />
                        <stop offset="100%" stopColor="#210005" />
                      </linearGradient>
                    </defs>
                    {[0, 1, 2, 3].map(tick => {
                      const step = Math.max(1, Math.ceil(maxSeriesViewers / 3));
                      const y = 37 + tick * 39;
                      return <g key={tick}>
                        <line x1="38" y1={y} x2="332" y2={y} stroke="#414147" strokeWidth="1" strokeDasharray="3 5" />
                        <text x="30" y={y + 3} textAnchor="end" fill="#b9b9bf" fontSize="10">{step * (3 - tick)}</text>
                      </g>;
                    })}
                    {platformStatistics.top_series.slice(0, 8).map((item, index, arr) => {
                      const x = 15 + index * (310 / Math.max(1, arr.length));
                      const barWidth = Math.min(34, 230 / Math.max(1, arr.length));
                      const height = Math.max(5, (item.viewer_count / maxSeriesViewers) * 118);
                      const y = 155 - height;
                      return (
                        <g key={item.series_id}>
                          <path d={`M ${x + barWidth} ${y} l 7 -5 v ${height} l -7 5 Z`} fill="url(#seriesBarSide)" />
                          <rect x={x} y={y} width={barWidth} height={height} rx="2" fill="url(#seriesBarFront)" />
                          <text x={x + barWidth / 2} y="174" textAnchor="middle" fill="#b9b9bf" fontSize="9">{index + 1}</text>
                          <text x={x + barWidth / 2} y={Math.max(12, y - 7)} textAnchor="middle" fill="#f1f1f3" fontSize="9">{item.viewer_count}</text>
                        </g>
                      );
                    })}
                  </svg>
                  <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                    {platformStatistics.top_series.slice(0, 8).map((item, index) => (
                      <div key={item.series_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{index + 1}. {item.title}</span>
                        <b style={{ flexShrink: 0 }}>{item.viewer_count} {t('viewerShort')}</b>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="admin-note">
                <ShieldCheck size={18} />
                Запуск учитывается, когда авторизованный зритель начинает смотреть эпизод. Повторный запуск в рамках одной открытой сессии считается один раз.
              </div>
            </>
          )}
        </section>
      );
    }


    if (adminSection === 'ads' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}><ArrowLeft size={18} /> Назад в админ-панель</button>
          <div className="admin-heading"><div className="admin-avatar"><Megaphone size={32} /></div><span className="eyebrow">{t('adsEyebrow')}</span><h2>{t('adsPage')}</h2><p>{t('adSubtitle')}</p></div>
          {adAdminLoading && <div className="empty">{t('loadingAds')}</div>}
          {adAdminError && <div className="admin-message error">{adAdminError} <button type="button" className="secondary" disabled={adAdminLoading} onClick={() => void openAdManagement()}>Повторить загрузку</button></div>}
          <div className="admin-card"><div className="admin-card-head"><ShieldCheck size={20} /><b>Диагностика AdsGram</b></div><p className="muted">Тестовый баннер не учитывается в доходе или статистике. После теста закрой и заново открой Аникиру для обычного просмотра.</p><button type="button" className="primary" disabled={adTestBusy} onClick={() => void runAdTest()}>{adTestBusy ? 'Проверяю…' : 'Проверить рекламу'}</button>{adTestMessage && <div className="admin-message" role="status">{adTestMessage}</div>}</div>
          {adAdminData && <>
            <div className="admin-card">
              <div className="admin-card-head"><Settings size={20} /><b>{t('adSettings')}</b></div>
              <label className="admin-toggle-row"><span><b>{t('adEnabledLabel')}</b><small className="muted">{t('freeAdUsers')}</small></span><input type="checkbox" checked={adEnabled} onChange={e => setAdEnabled(e.target.checked)} /></label>
              <label>Показывать рекламу каждые N эпизодов<input type="number" min="1" max="20" step="1" value={adFrequency} onChange={e => setAdFrequency(e.target.value)} /></label>
              <label>{t('dailyAdLimit')}<input type="number" min="1" max="100" step="1" value={adDailyLimit} onChange={e => setAdDailyLimit(e.target.value)} /></label>
              <button className="primary" type="button" disabled={adSettingsSaving || !adAdminData.settings || adAdminLoading} onClick={() => void saveAdSettings()}>{adSettingsSaving ? t('saving') : t('saveAdSettings')}</button>
            </div>
            <div className="admin-card">
              <div className="admin-card-head"><Globe2 size={20} /><b>{t('regionalAdRates')}</b></div>
              <p className="muted">{t('regionalAdDescription')}</p>
              {regionalAdminData && <>
                <label>Регион
                  <select disabled={regionalAdSaving} value={regionalSelectedCode} onChange={e => selectRegionalAdGroup(e.target.value)}>
                    {(regionalAdminData.regions || []).map((region: any) => <option key={region.region_code} value={region.region_code}>{region.name}</option>)}
                  </select>
                </label>
                <label>{t('paymentModel')}
                  <select value={regionalAdForm.pricing_model} onChange={e => setRegionalAdForm(v => ({ ...v, pricing_model: e.target.value }))}>
                    <option value="cpm">{t('cpmThousand')}</option>
                    <option value="fixed_campaign">{t('fixedCampaign')}</option>
                  </select>
                </label>
                <label>{t('currency')}
                  <select value={regionalAdForm.currency} onChange={e => setRegionalAdForm(v => ({ ...v, currency: e.target.value }))}>
                    <option value="USD">USD</option><option value="EUR">EUR</option>
                  </select>
                </label>
                <div className="admin-form">
                  <label>{t('priceThousand')}<input type="number" min="0" step="0.01" value={regionalAdForm.rate_per_1000_impressions} onChange={e => setRegionalAdForm(v => ({ ...v, rate_per_1000_impressions: e.target.value }))} /></label>
                  <label>{t('campaignCost')}<input type="number" min="0" step="0.01" value={regionalAdForm.fixed_campaign_rate} onChange={e => setRegionalAdForm(v => ({ ...v, fixed_campaign_rate: e.target.value }))} /></label>
                  <button className="primary" type="button" disabled={regionalAdSaving || !regionalSelectedCode} onClick={() => void saveAdvertisingRate(false)}>{regionalAdSaving ? t('saving') : t('saveAdRate')}</button>
                </div>
                <div className="admin-divider" />
                <h4>{t('countryRate')}</h4>
                <p className="muted">{t('countryRatePriority')}</p>
                <label>{t('country')}
                  <select disabled={regionalAdSaving} value={countryAdSelectedCode} onChange={e => selectCountryAdRate(e.target.value)}>
                    {(regionalAdminData.countries || []).map((country: any) => <option key={country.country_code} value={country.country_code}>{country.country_name} ({country.country_code})</option>)}
                  </select>
                </label>
                <div className="admin-form">
                  <label>{t('paymentModel')}<select disabled={regionalAdSaving} value={countryAdForm.pricing_model} onChange={e => setCountryAdForm(v => ({...v, pricing_model:e.target.value}))}><option value="cpm">{t('cpmThousand')}</option><option value="fixed_campaign">{t('fixedCampaign')}</option></select></label>
                  <label>{t('currency')}<select disabled={regionalAdSaving} value={countryAdForm.currency} onChange={e => setCountryAdForm(v => ({...v, currency:e.target.value}))}><option value="USD">USD</option><option value="EUR">EUR</option></select></label>
                  <label>Цена за 1000 показов<input type="number" min="0" step="0.01" value={countryAdForm.rate_per_1000_impressions} onChange={e => setCountryAdForm(v => ({ ...v, rate_per_1000_impressions: e.target.value }))} /></label>
                  <label>Цена кампании<input type="number" min="0" step="0.01" value={countryAdForm.fixed_campaign_rate} onChange={e => setCountryAdForm(v => ({ ...v, fixed_campaign_rate: e.target.value }))} /></label>
                  <button className="primary" type="button" disabled={regionalAdSaving || !countryAdSelectedCode} onClick={() => void saveAdvertisingRate(true)}>{regionalAdSaving ? t('saving') : t('saveCountryRate')}</button>
                </div>
              </>}
              {regionalAdMessage && <div className="admin-message">{regionalAdMessage}</div>}
            </div>
            <form className="admin-card admin-form" onSubmit={createAdCreative}>
              <div className="admin-card-head"><Plus size={20} /><b>Добавить свою рекламу</b></div><p className="muted">Загрузи видео, постер или оба. Кампания сохраняется как черновик. Пока в плеере показывается только AdsGram.</p>
              <label>{t('campaignTitle')}<input disabled={adCreativeSaving} required maxLength={160} value={adCreativeForm.title} onChange={e => setAdCreativeForm(v => ({ ...v, title: e.target.value }))} placeholder="Например, Реклама партнёра" /></label>
              <div className="admin-form" style={{gap:8}}>
                <b>Видео (необязательно, если есть постер)</b>
                <div className="admin-actions" role="group" aria-label="Источник видео">
                  <button type="button" className={adVideoMode === 'gallery' ? 'primary' : 'secondary'} aria-pressed={adVideoMode === 'gallery'} disabled={adCreativeSaving} onClick={() => { if (adVideoMode !== 'gallery') { setAdVideoMode('gallery'); setAdVideoFile(null); setAdCreativeForm(v => ({...v, video_url:''})); } }}>Из галереи</button>
                  <button type="button" className={adVideoMode === 'url' ? 'primary' : 'secondary'} aria-pressed={adVideoMode === 'url'} disabled={adCreativeSaving} onClick={() => { if (adVideoMode !== 'url') { setAdVideoMode('url'); setAdVideoFile(null); setAdCreativeForm(v => ({...v, video_url:''})); } }}>По ссылке</button>
                </div>
                {adVideoMode === 'gallery' ? <label>Выбрать видео MP4<input type="file" accept="video/mp4,.mp4" disabled={adCreativeSaving} onChange={e => {
                  const file = e.currentTarget.files?.[0]; e.currentTarget.value = '';
                  if (!file) return;
                  if (!file.size || file.size > 50 * 1024 * 1024 || !/\.mp4$/i.test(file.name) || (file.type && file.type !== 'video/mp4')) { setAdCreativeMessage('Выбери видео MP4 до 50 МБ.'); return; }
                  setAdCreativeMessage(''); setAdVideoFile(file); setAdCreativeForm(v => ({...v, video_url:''}));
                }} /><small className="muted">{adVideoFile ? adVideoFile.name + ' · ' + (adVideoFile.size / 1048576).toFixed(1) + ' МБ' : adCreativeForm.video_url ? 'Видео уже загружено.' : 'До 50 МБ на текущем хранилище.'}</small></label> : <label>Ссылка на видео<input type="url" disabled={adCreativeSaving} value={adCreativeForm.video_url} onChange={e => setAdCreativeForm(v => ({ ...v, video_url: e.target.value }))} placeholder="https://..." /></label>}
                {(adVideoPreview || /^https?:\/\//i.test(adCreativeForm.video_url)) && <video src={adVideoFile ? adVideoPreview : adCreativeForm.video_url} controls playsInline preload="metadata" style={{width:'100%', maxHeight:240, borderRadius:10}} />}
                {(adVideoFile || adCreativeForm.video_url) && <button type="button" className="secondary" disabled={adCreativeSaving} onClick={() => {setAdVideoFile(null); setAdCreativeForm(v=>({...v,video_url:''}));}}>Убрать видео</button>}
              </div>
              <PosterPicker language={appLanguage} url={adCreativeForm.poster_url} file={adPosterFile} disabled={adCreativeSaving} onFile={setAdPosterFile} onUrl={url => setAdCreativeForm(v => ({...v, poster_url:url}))} />
              <label>Ссылка при нажатии (необязательно)<input disabled={adCreativeSaving} type="url" value={adCreativeForm.click_url} onChange={e => setAdCreativeForm(v => ({ ...v, click_url: e.target.value }))} placeholder="https://..." /></label>
              <label>{t('priorityLabel')}<input disabled={adCreativeSaving} type="number" min="0" max="1000" value={adCreativeForm.priority} onChange={e => setAdCreativeForm(v => ({ ...v, priority: e.target.value }))} /></label>
              <label>Целевые регионы (коды через запятую, пусто = все регионы)
                <input disabled={adCreativeSaving} value={adCreativeForm.target_region_codes} onChange={e => setAdCreativeForm(v => ({ ...v, target_region_codes: e.target.value }))} placeholder="cis_ex_ru, russia, europe" />
              </label>
              <label>Целевые страны (ISO-коды через запятую, пусто = все страны)
                <input disabled={adCreativeSaving} value={adCreativeForm.target_country_codes} onChange={e => setAdCreativeForm(v => ({ ...v, target_country_codes: e.target.value }))} placeholder="KG, KZ, US, GB" />
              </label>
              <button className="primary" type="submit" disabled={adCreativeSaving || adAdminLoading || adAdminData.creatives === null}>{adCreativeSaving ? (adUploadStage || t('adding')) : t('addDraft')}</button>
            </form>
            {adCreativeMessage && <div className="admin-message">{adCreativeMessage}</div>}
            <div className="admin-grid"><div className="admin-feature"><Megaphone size={24} /><b>{!adAdminData.settings ? '—' : adAdminData.settings.enabled ? t('enabled') : t('disabled')}</b><span>{t('adServing')}</span></div><div className="admin-feature"><Play size={24} /><b>{adAdminData.settings?.frequency_episodes ?? '—'}</b><span>{t('episodesBetween')}</span></div><div className="admin-feature"><Megaphone size={24} /><b>{adAdminData.settings?.daily_limit_per_user ?? '—'}</b><span>{t('maxDaily')}</span></div><div className="admin-feature"><Users size={24} /><b>{adAdminData.impressions?.length ?? '—'}</b><span>{t('latestImpressions')}</span></div></div>
            {adAdminData.summary && <div className="admin-card">
              <div className="admin-card-head"><Megaphone size={20} /><b>{t('adAnalytics')}</b></div>
              <p className="muted">{t('recentSummary').replace('{count}', String(adAdminData.summary.sample_size))}</p>
              <div className="admin-grid">
                <div className="admin-feature"><Play size={22} /><b>{adAdminData.summary.sample_size}</b><span>{t('sampleImpressions')}</span></div>
                <div className="admin-feature"><Users size={22} /><b>{adAdminData.summary.unique_users}</b><span>{t('uniqueViewers')}</span></div>
              </div>
              <h4>{t('cpmEstimate')}</h4>
              {(adAdminData.summary.estimated_cpm_revenue || []).length ? adAdminData.summary.estimated_cpm_revenue.map((item: any) => <div className="admin-list-row" key={item.currency}><b>{item.currency}</b><span>{Number(item.amount).toFixed(4)}</span></div>) : <p className="muted">Оценка появится после первых рекламных показов и настройки CPM-тарифов.</p>}
              <p className="muted">Фиксированные тарифы кампаний отображаются отдельно и не считаются заработанными деньгами автоматически. Это расчётная оценка по установленным тарифам, не подтверждённая выплата.</p>
              {(adAdminData.summary.fixed_campaign_rates_reference || []).length > 0 && <>
                <h4>{t('fixedRates')}</h4>
                {adAdminData.summary.fixed_campaign_rates_reference.map((item: any) => <div className="admin-list-row" key={item.campaign_id}><b>Кампания #{item.campaign_id}</b><span>{item.rate} {item.currency}</span></div>)}
              </>}
              <h4>{t('byCampaign')}</h4>
              {(adAdminData.summary.by_campaign || []).length ? adAdminData.summary.by_campaign.map((item: any) => <div className="admin-list-row" key={item.name}><b>{item.name}</b><span>{item.impressions} показов</span></div>) : <p className="muted">Пока нет показов.</p>}
              <h4>{t('byCountry')}</h4>
              {(adAdminData.summary.by_country || []).length ? adAdminData.summary.by_country.map((item: any) => <div className="admin-list-row" key={item.country_code}><b>{item.country_code}</b><span>{item.impressions} показов</span></div>) : <p className="muted">География показов доступна в кабинете AdsGram.</p>}
              <h4>{t('byDay')}</h4>
              {(adAdminData.summary.by_day || []).length ? adAdminData.summary.by_day.map((item: any) => <div className="admin-list-row" key={item.date}><b>{item.date}</b><span>{item.impressions} показов</span></div>) : <p className="muted">Пока нет показов.</p>}
            </div>}
            <div className="admin-list-heading"><h3>{t('adVideos')}</h3><button className="icon-btn" onClick={() => void openAdManagement()}><RefreshCw size={16} /> Обновить</button></div>
            {adAdminData.creatives === null ? <div className="empty">Не удалось загрузить ролики. Нажми «Обновить».</div> : (adAdminData.creatives || []).length === 0 ? <div className="empty">{t('noAdCreatives')}</div> : adAdminData.creatives.map((item: any) => <div className="admin-card" key={item.id}><div className="admin-card-head"><Megaphone size={18} /><b>{item.title}</b><span className="admin-role">{item.status}</span></div><small className="muted">Приоритет: {item.priority} · Регионы: {(item.target_region_codes || []).length ? item.target_region_codes.join(', ') : 'Все регионы'} · Страны: {(item.target_country_codes || []).length ? item.target_country_codes.join(', ') : 'Все страны'} </small>{item.video_url ? <video src={item.video_url} poster={item.poster_url || undefined} controls playsInline preload="none" style={{width:'100%',maxHeight:220,borderRadius:10}} /> : item.poster_url ? <img src={item.poster_url} alt={item.title} style={{width:'100%',maxHeight:220,objectFit:'contain',borderRadius:10}} /> : null}<div className="admin-actions"><button className="icon-btn" type="button" disabled={adCreativeAction !== null || adAdminLoading} onClick={() => void updateAdCreativeStatus(item.id, item.status === 'active' ? 'paused' : 'active')}>{item.status === 'active' ? t('pauseAd') : t('activateAd')}</button><button className="icon-btn danger" type="button" disabled={adCreativeAction !== null || adAdminLoading} onClick={() => void deleteAdCreative(item.id, item.title)}><Trash2 size={15} /> {t('deleteAd')}</button></div></div>)}
          </>}
          <div className="admin-note"><ShieldCheck size={18} />{t('campaignsOwnerOnly')}</div>
        </section>
      );
    }
    if (adminSection === 'announcements') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}><ArrowLeft size={18} /> Назад в админ-панель</button>
          <div className="admin-heading">
            <div className="admin-avatar"><Megaphone size={32} /></div>
            <span className="eyebrow">{t('contentManagementTitle')}</span>
            <h2>{t('announcements')}</h2>
            <p>{t('announcementIntro')}</p>
          </div>
          <form className="admin-card admin-form announcement-form" onSubmit={saveAnnouncement}>
            <div className="admin-card-head"><Megaphone size={20} /><b>{announcementEditingId !== null ? t('editAnnouncement') : t('newAnnouncement')}</b></div>
            <label>{t('announcementTitle')}<input required maxLength={160} value={announcementForm.title} onChange={e => setAnnouncementForm(v => ({ ...v, title: e.target.value }))} placeholder={t('announcementExample')} /></label>
            <label>{t('announcementText')}<textarea required maxLength={5000} rows={5} value={announcementForm.message} onChange={e => setAnnouncementForm(v => ({ ...v, message: e.target.value }))} placeholder={t('writeViewerMessage')} /></label>
            <label>{t('category')}<select value={announcementForm.category} onChange={e => setAnnouncementForm(v => ({ ...v, category: e.target.value as AnnouncementForm['category'] }))}><option value="news">{t('categoryNews')}</option><option value="new_episodes">{t('categoryNewEpisodes')}</option><option value="maintenance">{t('categoryMaintenance')}</option></select></label>
            <label>{t('announcementStatus')}<select value={announcementForm.status} onChange={e => setAnnouncementForm(v => ({ ...v, status: e.target.value as AnnouncementForm['status'] }))}><option value="draft">{t('draftOption')}</option><option value="published">{t('publishedOption')}</option></select></label>
            <label>{t('startDisplay')}<input type="datetime-local" value={announcementForm.starts_at} onChange={e => setAnnouncementForm(v => ({ ...v, starts_at: e.target.value }))} /></label>
            <label>{t('endDisplay')}<input type="datetime-local" value={announcementForm.ends_at} onChange={e => setAnnouncementForm(v => ({ ...v, ends_at: e.target.value }))} /></label>
            {announcementError && <div className="admin-message error">{announcementError}</div>}
            {announcementMessage && <div className="admin-message">{announcementMessage}</div>}
            <button className="primary wide" type="submit" disabled={announcementSaving}>{announcementSaving ? t('saving') : announcementEditingId !== null ? t('saveChanges') : t('createAnnouncement')}</button>
            {announcementEditingId !== null && <button type="button" className="secondary wide" onClick={() => { setAnnouncementEditingId(null); setAnnouncementForm({ ...emptyAnnouncementForm }); }}>{t('cancelEditing')}</button>}
          </form>
          <div className="admin-list-heading"><h3>{t('allAnnouncements')}</h3><button type="button" onClick={() => void loadAnnouncements()} disabled={announcementsLoading}><RefreshCw size={15} /> {t('refresh')}</button></div>
          {announcementsLoading ? <div className="empty">{t('loadingAnnouncements')}</div> : announcements.length === 0 ? <div className="empty">{t('noAnnouncements')}</div> : announcements.map(item => (
            <div className="admin-card" key={item.id} style={{ marginBottom: 12 }}>
              <div className="admin-card-head"><Megaphone size={18} /><b>{item.title}</b><span className="admin-role">{item.status === 'published' ? t('publishedStatus') : t('draftStatus')}</span></div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{item.message}</p>
              <small className="muted">{item.category === 'news' ? t('announcements') : item.category === 'new_episodes' ? t('episodes') : t('maintenance')} · {new Date(item.created_at).toLocaleString('ru-RU')}</small>
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button type="button" className="secondary" onClick={() => editAnnouncement(item)}><Edit3 size={15} /> {t('edit')}</button>
                <button type="button" className="secondary" disabled={announcementDeleting === item.id} onClick={() => void deleteAnnouncement(item)}><Trash2 size={15} /> {announcementDeleting === item.id ? t('deleting') : t('delete')}</button>
              </div>
            </div>
          ))}
          <div className="admin-note"><ShieldCheck size={18} />{t('sameAnnouncementRights')}</div>
        </section>
      );
    }

    if (adminSection === 'episodes') {
      return (
        <AdminEpisodes
          role={adminInfo.role}
          apiRequest={apiRequest}
          t={t}
          onBack={() => setAdminSection('main')}
        />
      );
    }

    const isOwner = adminInfo.role === 'owner';

    return (
      <section className="profile admin-panel">
        <button
          className="icon-btn admin-back-button"
          onClick={() => setTab('Profile')}
        >
          <ArrowLeft size={18} />
          Назад в профиль
        </button>

        <div className="admin-heading">
          <div className="admin-avatar">
            <ShieldCheck size={32} />
          </div>

          <span className="eyebrow">A.N. ENTERTAINMENT</span>
          <h2>ANIKYRA Admin</h2>
          <p>{isOwner ? t('ownerPanel') : t('adminWorkPanel')}</p>
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={22} />
            <b>{t('accountAccess')}</b>
          </div>

          <div className="admin-detail">
            <span>{t('name')}</span>
            <b>{adminInfo.name}</b>
          </div>

          <div className="admin-detail">
            <span>Telegram ID</span>
            <b>{adminInfo.id}</b>
          </div>

          <div className="admin-detail">
            <span>{t('role')}</span>
            <b className="admin-role">{isOwner ? t('ownerRole') : t('adminRole')}</b>
          </div>

          <div className="admin-detail">
            <span>{t('statusLabel')}</span>
            <b className="admin-status">{t('confirmed')}</b>
          </div>
        </div>

        <h3 className="admin-section-title">Управление контентом</h3>
        <div className="admin-grid">
          <button type="button" className="admin-feature admin-feature-button" onClick={openSeriesManagement}>
            <Film size={25} />
            <b>{t('series')}</b>
            <span>{t('contentManagement')}</span>
            <small>{t('openSection')}</small>
          </button>
          <button type="button" className="admin-feature admin-feature-button" onClick={() => setAdminSection('episodes')}>
            <Play size={25} />
            <b>{t('episodesLabel')}</b>
            <span>{t('videoSubtitles')}</span>
            <small>{t('openSection')}</small>
          </button>
        </div>

        {isOwner && (
          <>
            <h3 className="admin-section-title">Партнёрская система</h3>
            <button type="button" className="admin-feature admin-feature-button" onClick={openPartnerAdmin}>
              <Users size={25} />
              <b>Партнёры</b>
              <span>Заявки, студии и участники команд</span>
              <small>{t('openSection')}</small>
            </button>

            <h3 className="admin-section-title">Монетизация</h3>
            <div className="admin-grid">
              <button type="button" className="admin-feature admin-feature-button" onClick={() => void openAdManagement()}>
                <Megaphone size={25} />
                <b>{t('adManagement')}</b>
                <span>{t('adSubtitle')}</span>
                <small>{t('openSection')}</small>
              </button>
            </div>

            <h3 className="admin-section-title">Аналитика</h3>
            <div className="admin-grid">
              <button type="button" className="admin-feature admin-feature-button" onClick={openStatistics}>
                <Users size={25} />
                <b>{t('statistics')}</b>
                <span>{t('viewerActivity')}</span>
                <small>{t('openStatistics')}</small>
              </button>
            </div>

            <h3 className="admin-section-title">Управление платформой</h3>
            <div className="admin-grid">
              <button type="button" className="admin-feature admin-feature-button" onClick={openAnnouncements}>
                <Megaphone size={25} />
                <b>{t('announcements')}</b>
                <span>{t('announcementAudience')}</span>
                <small>{t('openSection')}</small>
              </button>
              <button type="button" className="admin-feature admin-feature-button" onClick={openAdministrators}>
                <Users size={25} />
                <b>{t('administrators')}</b>
                <span>{t('accessManagement')}</span>
                <small>Открыть раздел</small>
              </button>
              <button type="button" className="admin-feature admin-feature-button" onClick={openSystemSettings}>
                <Settings size={25} />
                <b>{t('systemSettings')}</b>
                <span>{t('platformOverview')}</span>
                <small>{t('openSettings')}</small>
              </button>
            </div>
          </>
        )}

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={20} />
            <b>{t('yourPermissions')}</b>
          </div>

          {isOwner ? (
            <p className="muted">
              {t('ownerFullAccess')}
            </p>
          ) : (
            <div className="permission-list">
              {adminInfo.permissions.map(permission => (
                <div key={permission}>
                  <ShieldCheck size={15} />
                  {permission}
                </div>
              ))}
            </div>
          )}
        </div>

        {adminError && <div className="empty">{adminError}</div>}

        <button
          className="primary wide"
          onClick={refreshAdminStatus}
          disabled={adminChecking}
        >
          <RefreshCw size={16} />
          {adminChecking ? t('checking') : t('refreshAccess')}
        </button>
      </section>
    );
  };

  if (maintenanceLoading && authStatus === 'checking') {
    return <div className="app"><section className="profile"><h1>ANIKYRA</h1><p>{t('checkingPlatform')}</p></section></div>;
  }

  if (maintenancePublic?.enabled && !adminInfo && !adminChecking) {
    const formatMaintenanceTime = (value: string | null) => value
      ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
      : t('notSpecified');
    return (
      <div className="app" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <section className="profile" style={{ width: '100%', maxWidth: 560 }}>
          <div className="admin-avatar" style={{ margin: '0 auto 24px' }}><Settings size={38} /></div>
          <span className="eyebrow">ANIKYRA</span>
          <h1 style={{ fontSize: 'clamp(34px, 9vw, 54px)', margin: '18px 0' }}>{t('maintenance').toUpperCase()}</h1>
          <p style={{ fontSize: 18 }}>{maintenancePublic.message}</p>
          <div className="admin-card" style={{ padding: 20, marginTop: 24, textAlign: 'left' }}>
            <div className="admin-detail"><span>{t('start')}</span><b>{formatMaintenanceTime(maintenancePublic.starts_at)}</b></div>
            <div className="admin-detail"><span>{t('end')}</span><b>{formatMaintenanceTime(maintenancePublic.ends_at)}</b></div>
          </div>
          <p className="muted">{t('backLater')}</p>
        </section>
      </div>
    );
  }

  const homeCopy = {
    ru: { kicker: 'МИР АНИМЕ', title: 'Твоя аниме-вселенная', description: 'Открывай новые истории, собирай любимые и возвращайся к просмотру.', genres: 'Жанры', all: 'Все', random: 'Случайный выбор', popular: 'Популярное', recent: 'Новинки каталога', top: 'Высокий рейтинг', empty: 'Скоро здесь появятся новые истории.', explore: 'Открой каталог', featured: 'В центре внимания', retry: 'Повторить' },
    ky: { kicker: 'АНИМЕ ДҮЙНӨСҮ', title: 'Сенин аниме дүйнөң', description: 'Жаңы окуяларды ач, сүйүктүүлөрүңдү сакта жана көрүүнү улант.', genres: 'Жанрлар', all: 'Баары', random: 'Кокус тандоо', popular: 'Популярдуу', recent: 'Каталогдогу жаңылыктар', top: 'Жогорку баа', empty: 'Жакында жаңы окуялар кошулат.', explore: 'Каталогду ач', featured: 'Көңүл борборунда', retry: 'Кайталоо' },
    en: { kicker: 'THE WORLD OF ANIME', title: 'Your anime universe', description: 'Discover new stories, save your favorites and pick up where you left off.', genres: 'Genres', all: 'See all', random: 'Surprise me', popular: 'Popular now', recent: 'Recently added', top: 'Top rated', empty: 'New stories are coming soon.', explore: 'Explore catalog', featured: 'In the spotlight', retry: 'Try again' },
    fr: { kicker: 'LE MONDE DE L’ANIME', title: 'Ton univers anime', description: 'Découvre de nouvelles histoires, garde tes favoris et reprends le visionnage.', genres: 'Genres', all: 'Tout voir', random: 'Surprends-moi', popular: 'Populaires', recent: 'Ajouts récents', top: 'Les mieux notés', empty: 'De nouvelles histoires arrivent bientôt.', explore: 'Explorer le catalogue', featured: 'À la une', retry: 'Réessayer' },
    es: { kicker: 'EL MUNDO DEL ANIME', title: 'Tu universo anime', description: 'Descubre historias, guarda tus favoritos y continúa donde lo dejaste.', genres: 'Géneros', all: 'Ver todo', random: 'Sorpréndeme', popular: 'Populares', recent: 'Añadidos recientemente', top: 'Mejor valorados', empty: 'Próximamente nuevas historias.', explore: 'Explorar catálogo', featured: 'En portada', retry: 'Reintentar' }
  }[appLanguage];

  const goToCatalog = (nextGenre = 'All', nextSort = 'newest') => {
    setTab('Catalog');
    setGenre(nextGenre);
    setAudienceFilter('All');
    setQuery('');
    setCountryFilter('All');
    setYearFilter('All');
    setAudioFilter('All');
    setSubtitleFilter('All');
    setCatalogSort(nextSort);
    setFavoriteError('');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const playableHomeSeries = series.filter(item => item.episodes > 0 && !['draft','coming_soon','archived','pending','rejected'].includes(String(item.status).trim().toLowerCase()));
  const spotlightSeries = popularNowSeries.find(item => playableHomeSeries.some(s => s.id === item.id)) || newReleaseSeries.find(item => playableHomeSeries.some(s => s.id === item.id));
  const homeHistory = watchHistoryItems.filter(item => series.some(s => s.id === item.series_id)).slice(0, 3);
  const playRandomSeries = () => {
    if (!playableHomeSeries.length) return;
    const item = playableHomeSeries[Math.floor(Math.random() * playableHomeSeries.length)];
    void open(item);
  };
  const renderHomeShelf = (items: Series[], title: string, variant: 'popular' | 'new' | 'rated') => {
    if (!items.length) return null;
    return (
      <section className="ak-shelf" aria-label={title}>
        <div className="ak-section-heading">
          <h2>{title}</h2>
          <button type="button" className="ak-text-button" onClick={() => goToCatalog('All', variant === 'rated' ? 'rating' : variant === 'popular' ? 'popular' : 'newest')}>{homeCopy.all}<span aria-hidden="true">›</span></button>
        </div>
        <div className="ak-shelf-track">
          {items.slice(0, 8).map(item => (
            <button type="button" className="ak-title-card" key={item.id} onClick={() => void open(item)}>
              <div className="ak-poster">
                {item.poster ? <img src={item.poster} alt="" loading="lazy" /> : <div className="ak-poster-placeholder"><Film size={27} /></div>}
                {variant === 'rated' && <span className="ak-poster-badge ak-score">★ {item.rating}</span>}
                {variant === 'popular' && <span className="ak-poster-badge">#{items.findIndex(entry => entry.id === item.id) + 1}</span>}
                {variant === 'new' && item.releaseYear && <span className="ak-poster-badge">{item.releaseYear}</span>}
                <span className="ak-poster-play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
              </div>
              <b>{item.title}</b>
              <small>{displayGenre(item.genre)}{item.episodes ? ' · ' + item.episodes + ' ' + t('episodes') : ''}</small>
            </button>
          ))}
        </div>
      </section>
    );
  };

  const renderLanguagePicker = () => (
    <div className="language-picker">
      <button className="icon-btn language-trigger" aria-label={t('language')} aria-expanded={languageMenuOpen} onClick={() => setLanguageMenuOpen(value => !value)}>
        <Globe2 size={19} />
        <span>{appLanguage.toUpperCase()}</span>
      </button>
      {languageMenuOpen && (
        <div className="language-menu">
          <span className="language-menu-title">{t('language')}</span>
          {supportedLanguages.map(language => (
            <button key={language.code} className={appLanguage === language.code ? 'language-option active' : 'language-option'} onClick={() => changeAppLanguage(language.code)}>
              <span>{language.nativeName}</span>
              {appLanguage === language.code && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="app">
      <header>
        <div className="brand">
          <div className="brand-mark"><img src="/anikyra-icon.png" alt="ANIKYRA" /></div>
          <div>
            <b>ANIKYRA</b>
            <small>ANIME. YOUR WORLD.</small>
          </div>
        </div>

        {!selected && renderLanguagePicker()}
      </header>

      {tab === 'Admin' ? (
        renderAdminPanel()
      ) : tab === 'Partner' ? (
        <section className="profile partner-portal">
          <div className="admin-card">
            <div className="admin-card-head"><Users size={20} /><b>Кабинет партнёра</b></div>
            <p className="muted">Рабочее пространство для управления вашим партнёрством в ANIKYRA.</p>
            {authStatus !== 'verified' ? (
              <p className="admin-message error">Для доступа откройте ANIKYRA через Telegram и подтвердите аккаунт.</p>
            ) : partnerInvitationsLoading ? (
              <p className="muted">Проверяем права доступа...</p>
            ) : activePartners.length === 0 ? (
              <p className="muted">У вашего аккаунта пока нет активного партнёрского доступа.</p>
            ) : (
              <div className="admin-list">
                {activePartners.map(item => (
                  <article className="admin-person" key={item.partner.id}>
                    <div className="admin-person-main">
                      <b>{item.partner.display_name || 'Партнёр ANIKYRA'}</b>
                      <span>
                        {item.partner.partner_type === 'studio' ? 'Студия' : item.partner.partner_type === 'official_partner' ? 'Официальный партнёр' : 'Создатель'}
                        {' · '}
                        {item.membership.role === 'owner' ? 'Владелец' : item.membership.role === 'manager' ? 'Менеджер' : item.membership.role === 'editor' ? 'Редактор' : 'Аналитик'}
                      </span>
                    </div>
                    <span className="premium-active-label">ДОСТУП АКТИВЕН</span>
                  </article>
                ))}
              </div>
            )}
          </div>

          {activePartners.length > 0 && (
            <>
              {activePartners.filter(item => item.membership.role === 'owner').map(item => {
                const members = partnerTeamById[item.partner.id] || [];
                const draft = partnerTeamDrafts[item.partner.id] || { telegram_user_id: '', role: 'editor' };
                return <div className="admin-card" key={`team-${item.partner.id}`}>
                  <div className="admin-card-head"><Users size={20} /><b>Команда: {item.partner.display_name}</b></div>
                  <p className="muted">Управлять командой может только владелец партнёрства. Приглашайте сотрудников по их Telegram ID.</p>
                  {partnerTeamLoadingId === item.partner.id && <p className="muted">Загружаем команду...</p>}
                  <div className="admin-list">
                    {members.map(member => <article className="admin-person" key={member.telegram_user_id}>
                      <div className="admin-person-main"><b>Telegram ID: {member.telegram_user_id}</b><span>{member.role === 'owner' ? 'Владелец' : member.role === 'manager' ? 'Менеджер' : member.role === 'editor' ? 'Редактор' : 'Аналитик'} · {member.status === 'active' ? 'Активен' : member.status === 'invited' ? 'Ожидает принятия' : 'Приостановлен'}</span></div>
                      {member.role !== 'owner' && <div className="profile-shortcuts">
                        <select aria-label="Роль участника" value={member.role} disabled={partnerTeamBusyId === member.telegram_user_id} onChange={event => void updatePartnerTeamMember(item.partner.id, member.telegram_user_id, { member_role: event.target.value })}>
                          <option value="manager">Менеджер</option><option value="editor">Редактор</option><option value="analyst">Аналитик</option>
                        </select>
                        <button type="button" className="secondary" disabled={partnerTeamBusyId === member.telegram_user_id} onClick={() => void updatePartnerTeamMember(item.partner.id, member.telegram_user_id, { status: member.status === 'disabled' ? 'active' : 'disabled' })}>{member.status === 'disabled' ? 'Возобновить' : 'Приостановить'}</button>
                      </div>}
                    </article>)}
                    {members.length === 0 && partnerTeamLoadingId !== item.partner.id && <p className="muted">В команде пока только вы.</p>}
                  </div>
                  <div className="admin-form">
                    <h3>Пригласить сотрудника</h3>
                    <label>Telegram ID<input inputMode="numeric" value={draft.telegram_user_id} onChange={event => setPartnerTeamDrafts(current => ({ ...current, [item.partner.id]: { ...draft, telegram_user_id: event.target.value.replace(/[^0-9]/g, '') } }))} placeholder="Например, 123456789" /></label>
                    <label>Роль<select value={draft.role} onChange={event => setPartnerTeamDrafts(current => ({ ...current, [item.partner.id]: { ...draft, role: event.target.value } }))}><option value="manager">Менеджер</option><option value="editor">Редактор</option><option value="analyst">Аналитик</option></select></label>
                    <button type="button" className="primary" disabled={partnerTeamBusyId === item.partner.id || !draft.telegram_user_id.trim()} onClick={() => void invitePartnerTeamMember(item.partner.id)}>{partnerTeamBusyId === item.partner.id ? 'Отправка...' : 'Отправить приглашение'}</button>
                  </div>
                </div>;
              })}
              {partnerTeamError && <p className="admin-message error">{partnerTeamError}</p>}
              {partnerTeamMessage && <p className="admin-message">{partnerTeamMessage}</p>}
              {activePartners.filter(item => item.membership.role === 'owner').map(item => {
                const events = partnerAuditById[item.partner.id] || [];
                return <div className="admin-card" key={`audit-${item.partner.id}`}>
                  <div className="admin-card-head"><Clock3 size={20} /><b>История действий: {item.partner.display_name}</b></div>
                  <p className="muted">Последние действия владельца и сотрудников этой студии. Доступно только владельцу партнёрства.</p>
                  {partnerAuditLoadingId === item.partner.id && <p className="muted">Загружаем историю...</p>}
                  {partnerAuditError && <p className="admin-message error">{partnerAuditError}</p>}
                  {!partnerAuditLoadingId && events.length === 0 ? <p className="muted">Записей пока нет.</p> : (
                    <div className="admin-list">
                      {events.map((entry:any) => {
                        const details = entry.details || {};
                        const labels:Record<string,string> = {
                          partner_series_created:'Создан сериал',
                          partner_series_updated:'Изменён сериал',
                          partner_series_deleted:'Удалён сериал',
                          partner_payout_status_updated:'Изменён статус выплаты',
                          partner_revenue_rules_updated:'Изменены доли дохода',
                          partner_member_invited_by_owner:'Приглашён сотрудник',
                          partner_member_updated_by_owner:'Изменены права сотрудника',
                          partner_episode_created:'Добавлен эпизод',
                          partner_episode_updated:'Изменён эпизод',
                          partner_episode_deleted:'Удалён эпизод',
                          partner_episode_audio_track_saved:'Сохранена аудиодорожка',
                          partner_episode_audio_track_deleted:'Удалена аудиодорожка',
                          partner_video_upload_token_created:'Подготовлена загрузка видео',
                          partner_payout_requested:'Отправлена заявка на выплату'
                        };
                        const descriptionParts = [details.title || details.series_title, details.episode_number ? `эпизод ${details.episode_number}` : '', details.language_code ? `аудио: ${String(details.language_code).toUpperCase()}` : '', details.new_status ? `статус: ${details.new_status}` : '', entry.target_telegram_id ? `сотрудник Telegram ID: ${entry.target_telegram_id}` : '', details.amount != null ? `сумма: ${details.amount} ${details.currency || ''}`.trim() : '', Array.isArray(details.rules) ? `правил распределения: ${details.rules.length}` : ''].filter(Boolean);
                        return <article className="admin-person" key={entry.id}>
                          <div className="admin-person-main">
                            <b>{labels[entry.action] || entry.action}</b>
                            <span>Telegram ID: {entry.actor_telegram_id} · {entry.created_at ? new Date(entry.created_at).toLocaleString() : 'Дата неизвестна'}{descriptionParts.length ? ` · ${descriptionParts.join(' · ')}` : ''}</span>
                          </div>
                        </article>;
                      })}
                    </div>
                  )}
                  <button type="button" className="secondary" disabled={partnerAuditLoadingId === item.partner.id} onClick={() => void loadPartnerAuditLog(item.partner.id)}>Обновить историю</button>
                </div>;
              })}


              <div className="admin-card">
                <div className="admin-card-head"><Film size={20} /><b>Мои сериалы</b></div>
                {partnerSeriesLoading && <p className="muted">Загружаем ваши сериалы...</p>}
                {partnerSeriesError && <p className="admin-message error">{partnerSeriesError}</p>}
                {activePartners.map(item => {
                  const ownSeries = partnerSeriesById[item.partner.id] || [];
                  const canEdit = ['owner', 'manager', 'editor'].includes(item.membership.role);
                  const canDelete = ['owner', 'manager'].includes(item.membership.role);
                  return <div className="admin-section" key={item.partner.id}>
                    <h3>{item.partner.display_name}</h3>
                    {ownSeries.length === 0 ? <p className="muted">Пока нет сериалов. Добавьте первый проект.</p> : <div className="admin-list">
                      {ownSeries.map(seriesItem => <article className="admin-person" key={seriesItem.id}>
                        <div className="admin-person-main"><b>{seriesItem.title || 'Без названия'}</b><span>{seriesItem.genre || 'Жанр не указан'} · {Number(seriesItem.episodes_count || 0)} эпиз. · {seriesItem.status || 'Черновик'}</span></div>
                        {canEdit && <button type="button" className="secondary" onClick={() => startPartnerSeriesForm(item.partner.id, seriesItem)}>Изменить</button>}
                        {canEdit && <button type="button" className="secondary" onClick={() => void loadPartnerEpisodes(item.partner.id, seriesItem)}>Эпизоды</button>}
                        {canDelete && <button type="button" className="secondary" disabled={partnerSeriesBusyId === seriesItem.id} onClick={() => void deletePartnerSeries(item.partner.id, seriesItem.id)}>Удалить</button>}
                      </article>)}
                    </div>}
                    {canEdit && <div className="partner-series-editor">
                      <button type="button" className="primary" onClick={() => startPartnerSeriesForm(item.partner.id)}>Добавить сериал</button>
                      {partnerSeriesFormPartnerId === item.partner.id && <div className="admin-form">
                        <h3>{partnerSeriesEditingId ? 'Редактирование сериала' : 'Новый сериал'}</h3>
                        <label>Название<input value={partnerSeriesDraft.title} onChange={event => setPartnerSeriesDraft(v => ({ ...v, title: event.target.value }))} maxLength={200} /></label>
                        <label>Описание<textarea value={partnerSeriesDraft.description} onChange={event => setPartnerSeriesDraft(v => ({ ...v, description: event.target.value }))} rows={3} /></label>
                        <label>Ссылка на постер<input value={partnerSeriesDraft.poster_url} onChange={event => setPartnerSeriesDraft(v => ({ ...v, poster_url: event.target.value }))} placeholder="https://..." /></label>
                        <label>{audienceCopy.genres}<input value={partnerSeriesDraft.genre} placeholder={catalogCopy.genrePlaceholder} onChange={event => setPartnerSeriesDraft(v => ({ ...v, genre: event.target.value }))} /></label>
                        <div className="genres ak-admin-genres">{animeGenreOptions.map(choice => <button type="button" key={choice}
                          className={splitAnimeGenres(partnerSeriesDraft.genre).includes(choice) ? 'active' : ''}
                          aria-pressed={splitAnimeGenres(partnerSeriesDraft.genre).includes(choice)}
                          onClick={() => setPartnerSeriesDraft(current => ({...current, genre:toggleAnimeGenre(current.genre, choice)}))}>{displayGenre(choice)}</button>)}</div>
                        <label>{audienceCopy.label}</label>
                        <div className="genres ak-admin-genres">{animeAudienceOptions.map(choice => <button type="button" key={choice}
                          className={splitAnimeGenres(partnerSeriesDraft.genre).includes(choice) ? 'active' : ''}
                          aria-pressed={splitAnimeGenres(partnerSeriesDraft.genre).includes(choice)}
                          onClick={() => setPartnerSeriesDraft(current => ({...current, genre:toggleAnimeGenre(current.genre, choice)}))}>{displayGenre(choice)}</button>)}</div>
                        <label>Количество эпизодов<input type="number" min="1" max="10000" value={partnerSeriesDraft.episodes_count} onChange={event => setPartnerSeriesDraft(v => ({ ...v, episodes_count: event.target.value }))} /></label>
                        <label>Год выпуска<input type="number" min="1888" max="2200" value={partnerSeriesDraft.release_year} onChange={event => setPartnerSeriesDraft(v => ({ ...v, release_year: event.target.value }))} /></label>
                        <label>Страна<input value={partnerSeriesDraft.country} onChange={event => setPartnerSeriesDraft(v => ({ ...v, country: event.target.value }))} /></label>
                        <label>Возрастной рейтинг<input value={partnerSeriesDraft.age_rating} onChange={event => setPartnerSeriesDraft(v => ({ ...v, age_rating: event.target.value }))} placeholder="16+" /></label>
                        <label>Основной язык<input value={partnerSeriesDraft.language} onChange={event => setPartnerSeriesDraft(v => ({ ...v, language: event.target.value }))} /></label>
                        <label>Основная озвучка<input value={partnerSeriesDraft.audio_language} onChange={event => setPartnerSeriesDraft(v => ({ ...v, audio_language: event.target.value }))} placeholder="Russian / English" /></label>
                        <label>Язык субтитров<input value={partnerSeriesDraft.subtitle_language} onChange={event => setPartnerSeriesDraft(v => ({ ...v, subtitle_language: event.target.value }))} /></label>
                        <p className="muted">Сериал сохраняется как черновик. Дополнительные аудиодорожки добавляются отдельно в эпизодах.</p>
                        {partnerSeriesFormMessage && <p className="admin-message">{partnerSeriesFormMessage}</p>}
                        <div className="profile-shortcuts">
                          <button type="button" className="primary" disabled={partnerSeriesBusyId === item.partner.id} onClick={() => void savePartnerSeries(item.partner.id)}>{partnerSeriesBusyId === item.partner.id ? 'Сохранение...' : 'Сохранить'}</button>
                          <button type="button" className="secondary" onClick={() => { setPartnerSeriesFormPartnerId(''); setPartnerSeriesEditingId(''); setPartnerSeriesFormMessage(''); }}>Отмена</button>
                        </div>
                      </div>}
                    </div>}
                  </div>;
                })}
              </div>

              {partnerEpisodeSeries && (
                <div className="admin-card">
                  <div className="admin-card-head"><Film size={20} /><b>Эпизоды: {partnerEpisodeSeries.series.title}</b></div>
                  <button type="button" className="secondary" onClick={() => setPartnerEpisodeSeries(null)}>Закрыть управление эпизодами</button>
                  {partnerEpisodeError && <p className="admin-message error">{partnerEpisodeError}</p>}
                  {partnerEpisodeMessage && <p className="admin-message">{partnerEpisodeMessage}</p>}
                  {partnerEpisodesLoading ? <p className="muted">Загружаем эпизоды...</p> : (
                    <div className="admin-list">
                      {[...partnerEpisodes].sort(sortEpisodesBySeason).map(episode => <article className="admin-person" key={episode.id}>
                        <div className="admin-person-main"><b>{formatEpisodeLabel(episode)}: {episode.title}</b><span>{episode.duration_seconds ? Math.ceil(episode.duration_seconds/60)+' мин.' : 'Длительность не указана'}</span></div>
                        <button type="button" className="secondary" onClick={() => editPartnerEpisode(episode)}>Изменить</button>
                        <button type="button" className="secondary" onClick={() => { editPartnerEpisode(episode); }}>Аудиодорожки</button>
                        {['owner','manager'].includes(activePartners.find(p => p.partner.id === partnerEpisodeSeries.partnerId)?.membership.role || '') && <button type="button" className="secondary" disabled={partnerEpisodeSaving} onClick={() => void deletePartnerEpisode(episode)}>Удалить</button>}
                      </article>)}
                      {partnerEpisodes.length === 0 && <p className="muted">Эпизодов пока нет. Добавьте первый ниже.</p>}
                    </div>
                  )}
                  {['owner','manager','editor'].includes(activePartners.find(p => p.partner.id === partnerEpisodeSeries.partnerId)?.membership.role || '') && (
                    <div className="admin-form">
                      <h3>{partnerEpisodeEditingId === null ? 'Добавить эпизод' : 'Изменить эпизод'}</h3>
                      <label>{t('seasonLabel')}<input type="number" min="1" max="10000" value={partnerEpisodeDraft.season_number} disabled={partnerEpisodeUploading || partnerEpisodeSaving}
                        onChange={e => { const value = e.target.value; const season = Number(value); setPartnerEpisodeDraft(v => ({...v,season_number:value,season_episode_number:Number.isInteger(season)&&season>0?String(nextSeasonEpisode(partnerEpisodes,season)):v.season_episode_number})); }} /></label>
                      <label>{t('seasonEpisodeNumber')}<input type="number" min="1" max="10000" value={partnerEpisodeDraft.season_episode_number} disabled={partnerEpisodeUploading || partnerEpisodeSaving} onChange={e => setPartnerEpisodeDraft(v => ({...v,season_episode_number:e.target.value}))} /></label>
                      <label>Название эпизода<input value={partnerEpisodeDraft.title} maxLength={200} onChange={e => setPartnerEpisodeDraft(v => ({...v,title:e.target.value}))} /></label>
                      <label>Видео (MP4, MOV, M4V, WEBM)<input type="file" accept=".mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm" onChange={e => setPartnerEpisodeFile(e.target.files?.[0] || null)} /></label>
                      {partnerEpisodeFile && <button type="button" className="secondary" disabled={!partnerSeasonSupport || partnerEpisodeUploading} onClick={() => void uploadPartnerEpisodeVideo()}>{partnerEpisodeUploading ? 'Загружаем видео...' : 'Загрузить видео'}</button>}
                      <label>Или ссылка на видео<input value={partnerEpisodeDraft.video_url} onChange={e => setPartnerEpisodeDraft(v => ({...v,video_url:e.target.value}))} placeholder="https://..." /></label>
                      <label>Ссылка на субтитры (необязательно)<input value={partnerEpisodeDraft.subtitle_url} onChange={e => setPartnerEpisodeDraft(v => ({...v,subtitle_url:e.target.value}))} placeholder="https://..." /></label>
                      <label>Длительность в секундах<input type="number" min="0" max="86400" value={partnerEpisodeDraft.duration_seconds} onChange={e => setPartnerEpisodeDraft(v => ({...v,duration_seconds:e.target.value}))} /></label>

                      {partnerIntroSupport && <>
                        <p className="muted">{t('introHint')}</p>
                        <label>{t('introStart')}<input type="number" min="0" max="86399" step="1" value={partnerEpisodeDraft.intro_start_seconds} disabled={partnerEpisodeSaving || partnerEpisodeUploading} onChange={e => setPartnerEpisodeDraft(v => ({...v,intro_start_seconds:e.target.value}))} placeholder="0" /></label>
                        <label>{t('introEnd')}<input type="number" min="1" max="86399" step="1" value={partnerEpisodeDraft.intro_end_seconds} disabled={partnerEpisodeSaving || partnerEpisodeUploading} onChange={e => setPartnerEpisodeDraft(v => ({...v,intro_end_seconds:e.target.value}))} placeholder="90" /></label>
                      </>}
                      {partnerEpisodeEditingId !== null && (
                        <div className="admin-section">
                          <h3>Дополнительная озвучка</h3>
                          {partnerAudioError && <p className="admin-message error">{partnerAudioError}</p>}
                          {partnerAudioMessage && <p className="admin-message">{partnerAudioMessage}</p>}
                          {partnerAudioLoading ? <p className="muted">Загружаем дорожки...</p> : (
                            <div className="admin-list">
                              {partnerAudioTracks.map(track => <article className="admin-person" key={track.id}>
                                <div className="admin-person-main"><b>{({ru:'Русский',en:'English',fr:'Français',es:'Español'} as Record<string,string>)[track.language_code] || track.language_code}</b><span>{track.is_default ? 'Основная дорожка' : 'Дополнительная дорожка'}</span></div>
                                <button type="button" className="secondary" disabled={partnerAudioSaving} onClick={() => void deletePartnerAudioTrack(track)}>Удалить</button>
                              </article>)}
                              {partnerAudioTracks.length === 0 && <p className="muted">Дополнительных дорожек пока нет.</p>}
                            </div>
                          )}
                          <label>Язык озвучки
                            <select value={partnerAudioDraft.language_code} onChange={e => setPartnerAudioDraft(v => ({...v,language_code:e.target.value}))}>
                              <option value="ru">Русский</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
                            </select>
                          </label>
                          <label>Файл озвучки (MP4, MOV, M4V, WEBM)
                            <input type="file" accept=".mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm" onChange={e => setPartnerAudioFile(e.target.files?.[0] || null)} />
                          </label>
                          {partnerAudioFile && <button type="button" className="secondary" disabled={partnerAudioUploading} onClick={() => void uploadPartnerAudioFile()}>{partnerAudioUploading ? 'Загружаем...' : 'Загрузить файл озвучки'}</button>}
                          <label>Или ссылка на видео озвучки<input value={partnerAudioDraft.video_url} onChange={e => setPartnerAudioDraft(v => ({...v,video_url:e.target.value}))} placeholder="https://..." /></label>
                          <label>Ссылка на субтитры (необязательно)<input value={partnerAudioDraft.subtitle_url} onChange={e => setPartnerAudioDraft(v => ({...v,subtitle_url:e.target.value}))} placeholder="https://..." /></label>
                          <label><input type="checkbox" checked={partnerAudioDraft.is_default} onChange={e => setPartnerAudioDraft(v => ({...v,is_default:e.target.checked}))} /> Сделать основной озвучкой</label>
                          <button type="button" className="primary" disabled={partnerAudioSaving || partnerAudioUploading} onClick={() => void savePartnerAudioTrack()}>{partnerAudioSaving ? 'Сохраняем...' : 'Сохранить дорожку'}</button>
                        </div>
                      )}
                      <div className="profile-shortcuts">
                        {!partnerSeasonSupport && <div className="admin-message error">{t('seasonUnavailable')}</div>}
                        <button type="button" className="primary" disabled={!partnerSeasonSupport || partnerEpisodeSaving || partnerEpisodeUploading} onClick={() => void savePartnerEpisode()}>{partnerEpisodeSaving ? 'Сохраняем...' : 'Сохранить эпизод'}</button>
                        {partnerEpisodeEditingId !== null && <button type="button" className="secondary" onClick={() => {setPartnerEpisodeEditingId(null);setPartnerEpisodeDraft({episode_number:String(Math.max(0,...partnerEpisodes.map(item => Number(item.episode_number)||0))+1),season_number:'1',season_episode_number:String(nextSeasonEpisode(partnerEpisodes,1)),title:'',video_url:'',subtitle_url:'',duration_seconds:'',intro_start_seconds:'',intro_end_seconds:''});}}>Отмена редактирования</button>}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="admin-card">
                <div className="admin-card-head"><Wallet size={20} /><b>Баланс и выплаты</b></div>
                {partnerFinanceLoading && <p className="muted">Загружаем финансовые данные...</p>}
                {partnerFinanceError && <p className="admin-message error">{partnerFinanceError}</p>}
                {partnerPayoutMessage && <p className="admin-message">{partnerPayoutMessage}</p>}
                {activePartners.map(item => {
                  const finance=partnerFinanceById[item.partner.id];
                  const balance=finance?.balances?.USD || {};
                  const draft=partnerPayoutDrafts[item.partner.id] || {amount:'',method:'wise',recipient:'',account:''};
                  const canRequest=['owner','manager'].includes(item.membership.role);
                  return <div className="admin-section" key={item.partner.id}>
                    <h3>{item.partner.display_name || 'Партнёр'}</h3>
                    {finance ? <>
                      <div className="profile-shortcuts">
                        <div className="profile-shortcut"><b>{Number(balance.available || 0).toFixed(2)} $</b><span>Доступно к выплате</span></div>
                        <div className="profile-shortcut"><b>{Number(balance.payable_earnings || 0).toFixed(2)} $</b><span>Начислено к выплате</span></div>
                        <div className="profile-shortcut"><b>{Number(balance.paid_out || 0).toFixed(2)} $</b><span>Уже выплачено</span></div>
                      </div>
                      {canRequest && Number(balance.available || 0)>0 && (
                        <div className="admin-form">
                          <h4>Запросить выплату</h4>
                          <label>Сумма, USD<input type="number" min="0.01" step="0.01" max={balance.available} value={draft.amount} onChange={e=>setPartnerPayoutDrafts(v=>({...v,[item.partner.id]:{...draft,amount:e.target.value}}))} placeholder={String(balance.available)} /></label>
                          <label>Способ выплаты
                            <select value={draft.method} onChange={e=>setPartnerPayoutDrafts(v=>({...v,[item.partner.id]:{...draft,method:e.target.value}}))}>
                              <option value="wise">Wise</option><option value="paypal">PayPal</option><option value="bank_transfer">Банковский перевод</option><option value="other">Другой способ</option>
                            </select>
                          </label>
                          <label>Имя получателя<input value={draft.recipient} onChange={e=>setPartnerPayoutDrafts(v=>({...v,[item.partner.id]:{...draft,recipient:e.target.value}}))} placeholder="Имя и фамилия" /></label>
                          <label>Платёжный аккаунт или реквизиты<input value={draft.account} onChange={e=>setPartnerPayoutDrafts(v=>({...v,[item.partner.id]:{...draft,account:e.target.value}}))} placeholder="Email, IBAN или аккаунт" /></label>
                          <button type="button" className="primary" disabled={partnerPayoutBusyId===item.partner.id} onClick={()=>void requestPartnerPayout(item.partner.id)}>{partnerPayoutBusyId===item.partner.id?'Отправляем...':'Отправить заявку'}</button>
                          <p className="muted">Заявка будет проверена владельцем ANIKYRA. Автоматического перевода денег пока нет.</p>
                        </div>
                      )}
                      <h4>История выплат</h4>
                      {(finance.payouts || []).length ? <div className="admin-list">
                        {finance.payouts.map((payout:any)=><article className="admin-person" key={payout.id}>
                          <div className="admin-person-main"><b>{Number(payout.amount).toFixed(2)} {payout.currency}</b><span>{({requested:'Ожидает проверки',under_review:'На проверке',approved:'Одобрена',rejected:'Отклонена',processing:'Обрабатывается',paid:'Выплачена',cancelled:'Отменена'} as Record<string,string>)[payout.status] || payout.status} · {new Date(payout.requested_at).toLocaleDateString()}</span></div>
                        </article>)}
                      </div> : <p className="muted">Заявок на выплату пока нет.</p>}
                    </> : <p className="muted">Финансовые данные пока недоступны.</p>}
                  </div>;
                })}
              </div>
              <div className="admin-card">
                <div className="admin-card-head"><Globe2 size={20} /><b>Аналитика и доходы</b></div>
                {partnerAnalyticsLoading && <p className="muted">Загружаем статистику...</p>}
                {partnerAnalyticsError && <p className="admin-message error">{partnerAnalyticsError}</p>}
                {activePartners.map(item => {
                  const report=partnerAnalyticsById[item.partner.id];
                  const totals=report?.totals || {};
                  return <div className="admin-section" key={item.partner.id}>
                    <h3>{item.partner.display_name || 'Партнёр'}</h3>
                    {report ? <>
                      <div className="profile-shortcuts">
                        <div className="profile-shortcut"><b>{Number(totals.views || 0).toLocaleString()}</b><span>Просмотры</span></div>
                        <div className="profile-shortcut"><b>{Number(totals.unique_viewers || 0).toLocaleString()}</b><span>Уникальные зрители</span></div>
                        <div className="profile-shortcut"><b>{Number(totals.ad_impressions || 0).toLocaleString()}</b><span>Показы рекламы</span></div>
                      </div>
                      {(report.series || []).length > 0 ? <div className="admin-list">
                        {report.series.map((entry:any) => <article className="admin-person" key={entry.series_id}>
                          <div className="admin-person-main"><b>{entry.title}</b><span>{Number(entry.views || 0).toLocaleString()} просмотров · {Number(entry.ad_impressions || 0).toLocaleString()} показов рекламы</span></div>
                        </article>)}
                      </div> : <p className="muted">Сначала добавьте сериал, чтобы появилась статистика.</p>}
                      {report.revenue_configured ? <div className="admin-list">
                        {(report.earnings || []).filter((earning:any)=>earning.revenue_type !== 'premium').map((earning:any) => <article className="admin-person" key={earning.id}>
                          <div className="admin-person-main"><b>{earning.revenue_type === 'advertising' ? 'Реклама' : earning.revenue_type}</b><span>{earning.partner_amount} {earning.currency} · {earning.status}</span></div>
                        </article>)}
                      </div> : <p className="muted">Доходы появятся после настройки долей партнёра владельцем ANIKYRA. Сейчас суммы не рассчитываются.</p>}
                    </> : <p className="muted">Статистика пока недоступна.</p>}
                  </div>;
                })}
              </div>
            </>
          )}
          <button type="button" className="secondary" onClick={() => setTab('Profile')}>Вернуться в профиль</button>
        </section>
      ) : tab === 'Profile' ? (
        <section className="profile">
          <div className="avatar">
            {(telegramUser?.first_name || 'G')[0]}
          </div>

          <h2>{telegramUser?.first_name || t('guest')}</h2>

          <p>
            {telegramUser?.username
              ? '@' + telegramUser.username
               : t('personalSpace')}
          </p>

          {authStatus === 'verified' && (
            <p className="muted">{t('verified')}</p>
          )}

          {authStatus === 'checking' && (
            <p className="muted">{t('verifying')}</p>
          )}

          {authStatus === 'error' && (
            <p className="muted">
              {t('verifyFailed')}
            </p>
          )}

          <section className="profile-playback-settings">
            <button type="button" role="switch" aria-checked={autoSkipIntro}
              aria-label={t('autoSkipIntro')} aria-describedby="ak-auto-intro-hint"
              className="ak-auto-intro-toggle" onClick={() => changeAutoSkipIntro(!autoSkipIntro)}>
              <span className="ak-auto-intro-copy">
                <b>{t('autoSkipIntro')}</b>
                <small id="ak-auto-intro-hint">{t('autoSkipIntroHint')}</small>
              </span>
              <span className="ak-auto-intro-track" aria-hidden="true"><span /></span>
            </button>
          </section>

          <section className="profile-playback-settings ak-notification-settings">
            <button type="button" role="switch" aria-checked={notificationPreference?.enabled === true}
              aria-label={t('episodeNotifications')} aria-describedby="ak-notification-hint"
              className="ak-auto-intro-toggle" disabled={authStatus !== 'verified' || !notificationPreference?.available || notificationBusy}
              onClick={() => void changeEpisodeNotifications(!notificationPreference?.enabled)}>
              <span className="ak-auto-intro-copy">
                <b>{t('episodeNotifications')}</b>
                <small id="ak-notification-hint">{authStatus !== 'verified' ? t('episodeNotificationsGuest') : t('episodeNotificationsHint')}</small>
              </span>
              <span className="ak-auto-intro-track" aria-hidden="true"><span /></span>
            </button>
            {authStatus === 'verified' && (notificationError || notificationPreference?.available === false) && (
              <div className="ak-notification-status" role="status">
                <small>{t(notificationError || 'episodeNotificationsUnavailable')}</small>
                {notificationPreference?.available === false && <button type="button" onClick={() => setNotificationRetry(v => v + 1)}>{t('episodeNotificationsRetry')}</button>}
              </div>
            )}
            {authStatus === 'verified' && (!notificationPreference || notificationBusy) && <small className="ak-notification-status" role="status">{t('verifying')}</small>}
          </section>

          <div className="admin-card profile-country-card">
            <div className="admin-card-head"><Globe2 size={20} /><b>Страна и регион</b></div>
            <p className="muted">Регион используется для настройки и статистики рекламы.</p>
            <p>{userRegion?.name || userRegion?.region?.name || 'Регион пока не выбран'}</p>
            <label>Страна
              <select value={countrySelection || userRegion?.country_code || ''} onChange={e => setCountrySelection(e.target.value)}>
                <option value="">Выбрать страну</option>
                <optgroup label="Центральная Азия и СНГ">
                  <option value="KG">Кыргызстан</option><option value="KZ">Казахстан</option><option value="UZ">Узбекистан</option><option value="TJ">Таджикистан</option><option value="AM">Армения</option><option value="AZ">Азербайджан</option><option value="BY">Беларусь</option><option value="MD">Молдова</option><option value="TM">Туркменистан</option><option value="GE">Грузия</option><option value="UA">Украина</option>
                </optgroup>
                <optgroup label="Отдельные рынки"><option value="RU">Россия</option><option value="US">США</option><option value="CA">Канада</option></optgroup>
                <optgroup label="Европа"><option value="GB">Великобритания</option><option value="DE">Германия</option><option value="FR">Франция</option><option value="ES">Испания</option><option value="IT">Италия</option><option value="TR">Турция</option><option value="PL">Польша</option></optgroup>
                <optgroup label="Латинская Америка"><option value="BR">Бразилия</option><option value="MX">Мексика</option><option value="AR">Аргентина</option><option value="CL">Чили</option><option value="CO">Колумбия</option></optgroup>
                <optgroup label="Азия и другие"><option value="JP">Япония</option><option value="KR">Южная Корея</option><option value="IN">Индия</option><option value="ID">Индонезия</option><option value="TH">Таиланд</option><option value="AE">ОАЭ</option><option value="ZA">ЮАР</option></optgroup>
              </select>
            </label>
            <button className="primary" type="button" disabled={countrySaving || !countrySelection} onClick={() => void saveUserCountry()}>{countrySaving ? 'Сохранение...' : 'Сохранить страну'}</button>
            {countryMessage && <p className="admin-message">{countryMessage}</p>}
          </div>

          {adminChecking && (
            <p className="muted">{t('checkingAdmin')}</p>
          )}

          {adminInfo && (
            <div className="admin-entry">
              <div>
                <ShieldCheck size={24} />
                <div>
                  <b>{t('adminPanel')}</b>
                  <span>
                    {adminInfo.role === 'owner'
                      ? t('ownerAccess')
                      : t('administratorAccess')}
                  </span>
                </div>
              </div>

              <button
                className="primary"
                onClick={() => {
                  setAdminSection('main');
                  setTab('Admin');
                }}
              >
                {t('open')}
              </button>
            </div>
          )}

          {adminError && (
            <p className="muted">{t('adminError')}: {adminError}</p>
          )}

          {authStatus === 'verified' && activePartners.length > 0 && (
            <section className="admin-card profile-partner-invitations">
              <div className="admin-card-head"><Users size={20} /><b>Партнёрский кабинет</b></div>
              <p className="muted">У вас есть активный доступ к партнёрству.</p>
              <button type="button" className="primary" onClick={() => setTab('Partner')}>Открыть кабинет партнёра</button>
            </section>
          )}

          {authStatus === 'verified' && (
            <section className="admin-card profile-partner-invitations">
              <div className="admin-card-head"><Users size={20} /><b>Приглашения в партнёрства</b></div>
              <p className="muted">Здесь отображаются приглашения от студий и создателей ANIKYRA.</p>
              {partnerInvitationsLoading ? (
                <p className="muted">Проверяем приглашения...</p>
              ) : partnerInvitations.length === 0 ? (
                <p className="muted">Новых приглашений пока нет.</p>
              ) : (
                <div className="admin-list">
                  {partnerInvitations.map(invitation => (
                    <div className="admin-person" key={invitation.partner.id}>
                      <div className="admin-person-main">
                        <b>{invitation.partner.display_name || 'Партнёр ANIKYRA'}</b>
                        <span>
                          {invitation.partner.partner_type === 'studio' ? 'Студия' : invitation.partner.partner_type === 'official_partner' ? 'Официальный партнёр' : 'Создатель'}
                          {' · '}
                          {invitation.membership.role === 'manager' ? 'Менеджер' : invitation.membership.role === 'editor' ? 'Редактор' : invitation.membership.role === 'analyst' ? 'Аналитик' : 'Участник'}
                        </span>
                      </div>
                      <button
                        className="primary"
                        type="button"
                        disabled={partnerInvitationBusyId === invitation.partner.id}
                        onClick={() => void acceptPartnerInvitation(invitation.partner.id)}
                      >
                        {partnerInvitationBusyId === invitation.partner.id ? 'Принимаем...' : 'Принять приглашение'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {partnerInvitationError && <p className="admin-message error">{partnerInvitationError}</p>}
              {partnerInvitationMessage && <p className="admin-message">{partnerInvitationMessage}</p>}
            </section>
          )}

          <section className="profile-library">
            <div className="profile-section-heading">
              <h3>{t('myLibrary')}</h3>
              <p>{t('profileHint')}</p>
            </div>

            <div className="profile-shortcuts">
              <button className="profile-shortcut" onClick={() => setTab('Catalog')}>
                <Compass size={21} />
                <span><b>{t('browseCatalog')}</b><small>{series.length} {t('allSeries').toLowerCase()}</small></span>
                <span className="shortcut-arrow">›</span>
              </button>
            </div>

            <div className="profile-favorites-section">
              <div className="profile-section-heading profile-favorites-heading">
                <h3>{t('favoriteSeries')}</h3>
                <span>{favorites.length}</span>
              </div>
              {favorites.length > 0 && series.some(item => favorites.includes(item.id)) ? (
                <div className="profile-favorites-grid">
                  {series.filter(item => favorites.includes(item.id)).map(item => (
                    <article className="profile-favorite-card" key={item.id} onClick={() => void open(item)}>
                      <div className="profile-favorite-poster">
                        {item.poster ? <img src={item.poster} alt={item.title} /> : <div className="history-placeholder"><Film size={20} /></div>}
                        <button
                          type="button"
                          className="profile-favorite-remove"
                          aria-label={t('removeFavoriteLabel')}
                          title={t('removeFavoriteLabel')}
                          disabled={favoriteBusy.includes(item.id)}
                          onClick={(event) => { event.stopPropagation(); void toggleFav(item.id); }}
                        >
                          ×
                        </button>
                      </div>
                      <b>{item.title}</b>
                      <small>{item.genre}</small>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="profile-empty-history">
                  <Bookmark size={24} />
                  <p>{t('yourFavorites')}</p>
                  <button onClick={() => setTab('Catalog')}>{t('browseCatalog')}</button>
                </div>
              )}
            </div>

            <div className="profile-section-heading history-heading">
              <h3>{t('watchHistory')}</h3>
            </div>
            {watchHistoryLoading ? (
              <p className="muted">{t('verifying')}</p>
            ) : watchHistoryItems.length > 0 ? (
              <div className="profile-history-list">
                {watchHistoryItems.slice(0, 5).map(item => {
                  const watchedSeries = series.find(entry => entry.id === item.series_id);
                  if (!watchedSeries) return null;
                  return (
                    <button className="profile-history-item" key={item.series_id + '-' + item.episode_number} onClick={() => void open(watchedSeries, item.episode_number)}>
                      {watchedSeries.poster ? <img src={watchedSeries.poster} alt="" /> : <div className="history-placeholder"><Film size={20} /></div>}
                      <span className="history-copy">
                        <b>{watchedSeries.title}</b>
                        <small>{formatEpisodeLabel(item)} · {t('continueWatching')}</small>
                      </span>
                      <Play size={18} />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="profile-empty-history">
                <Clock3 size={24} />
                <p>{t('emptyHistory')}</p>
                <button onClick={() => setTab('Catalog')}>{t('browseCatalog')}</button>
              </div>
            )}
          </section>

          <p className="muted profile-language">{t('language')} · {supportedLanguages.find(language => language.code === appLanguage)?.nativeName}</p>
        </section>
      ) : (
        <>
          {tab === 'Home' && (
            <main className="anikyra-home">
              <section className="ak-hero">
                <div className="ak-hero-art" aria-hidden="true" />
                <div className="ak-hero-copy">
                  <span className="ak-kicker"><span />{homeCopy.kicker}</span>
                  <h1>{homeCopy.title}</h1>
                  <p>{homeCopy.description}</p>
                  <div className="ak-hero-actions">
                    <button type="button" className="primary ak-primary" onClick={() => goToCatalog()}><Compass size={18} />{homeCopy.explore}</button>
                    {playableHomeSeries.length > 0 && <button type="button" className="ak-random" onClick={playRandomSeries} aria-label={homeCopy.random} title={homeCopy.random}><Shuffle size={18} /></button>}
                  </div>
                </div>
              </section>

              <button type="button" className="ak-search-launch" onClick={() => goToCatalog()}><Search size={20}/><span>{t('search')}</span><span aria-hidden="true">›</span></button>

              {loading && <div className="empty ak-state">{t('loadingSeries')}</div>}
              {!loading && loadError && <div className="empty ak-state">{t('unableLoad')}<p>{loadError}</p><button type="button" className="secondary" onClick={() => void loadSeries()}><RefreshCw size={16} /> {homeCopy.retry}</button></div>}
              {!loading && !loadError && !series.length && <div className="ak-state ak-empty"><Film size={30}/><h2>{homeCopy.empty}</h2><button type="button" className="ak-text-button" onClick={() => goToCatalog()}>{homeCopy.explore}<span aria-hidden="true">›</span></button></div>}

              {homeHistory.length > 0 && <section className="ak-continue">
                <div className="ak-section-heading"><h2>{t('continueWatching')}</h2><button type="button" className="ak-text-button" onClick={() => { setTab('Profile'); window.scrollTo({top: 0, behavior: 'auto'}); }}>{homeCopy.all}<span aria-hidden="true">›</span></button></div>
                <div className="ak-history-track">{homeHistory.map(item => {
                  const watched = series.find(s => s.id === item.series_id);
                  if (!watched) return null;
                  const minutes = Math.floor(Math.max(0,item.progress_seconds || 0)/60);
                  const seconds = Math.floor(Math.max(0,item.progress_seconds || 0)%60);
                  return <button type="button" className="ak-history-card" key={item.series_id + '-' + item.episode_number} onClick={() => void open(watched, item.episode_number)}>
                    {watched.poster ? <img src={watched.poster} alt="" loading="lazy"/> : <div className="ak-history-placeholder"><Film size={22}/></div>}
                    <span><b>{watched.title}</b><small>{formatEpisodeLabel(item)} · {minutes}:{String(seconds).padStart(2,'0')}</small></span><Play size={18} fill="currentColor"/>
                  </button>;
                })}</div>
              </section>}

              {spotlightSeries && <section className="ak-spotlight">
                <div className="ak-spotlight-poster">{spotlightSeries.poster ? <img src={spotlightSeries.poster} alt="" loading="lazy"/> : <Film size={28}/>}</div>
                <div className="ak-spotlight-copy"><span className="ak-kicker">{homeCopy.featured}</span><h2>{spotlightSeries.title}</h2><small>{displayGenre(spotlightSeries.genre)}{spotlightSeries.releaseYear ? ' · ' + spotlightSeries.releaseYear : ''}</small></div>
                <button type="button" className="ak-spotlight-play" aria-label={t('startWatching')} onClick={() => void open(spotlightSeries)}><Play size={20} fill="currentColor"/></button>
              </section>}

              {renderHomeShelf(popularNowSeries, homeCopy.popular, 'popular')}
              {renderHomeShelf(newReleaseSeries, homeCopy.recent, 'new')}
              {renderHomeShelf(topRatedSeries, homeCopy.top, 'rated')}

              {publicAnnouncements.length > 0 && <section className="ak-announcements">
                <div className="ak-section-heading"><h2>{t('announcementsTitle')}</h2><span className="count">{publicAnnouncements.length}</span></div>
                {publicAnnouncements.map(item => <article className="ak-announcement" key={item.id}>
                  <div className="admin-card-head"><Megaphone size={19}/><b>{item.title}</b></div>
                  <p>{item.message}</p>
                  <small>{item.category === 'news' ? t('news') : item.category === 'new_episodes' ? t('newEpisodes') : t('maintenanceCategory')}</small>
                </article>)}
              </section>}
            </main>
          )}

          {tab !== 'Home' && (
          <section className="content ak-catalog">
            <div className="section-head">
              <div>
                <span className="eyebrow">ANIKYRA</span>
                <h2>{tab === 'Favorites' ? t('favorites') : t('discover')}</h2>
              </div>

              <span className="count">{shown.length}</span>
            </div>

            <div className="search">
              <Search size={17} />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={t('search')}
              />
            </div>

            {tab === 'Catalog' && <div className="genres ak-browse-modes">
              {(['newest', 'popular', 'rating', 'title'] as const).map(mode => <button
                type="button" key={mode} className={catalogSort === mode ? 'active' : ''}
                aria-pressed={catalogSort === mode} onClick={() => setCatalogSort(mode)}>
                {{newest:catalogCopy.added,popular:catalogCopy.popular,rating:catalogCopy.rated,title:catalogCopy.alphabetical}[mode]}
              </button>)}
            </div>}
            <div className="genres">
              {genres.map(g => (
                <button
                  key={g}
                  className={catalogGenre === g ? 'active' : ''}
                  aria-pressed={catalogGenre === g}
                  onClick={() => setGenre(g)}
                >
                  {displayGenre(g)}
                </button>
              ))}
            </div>

            {tab === 'Catalog' && (
              <div className="catalog-filters">
                <label>
                  <span>{audienceCopy.label}</span>
                  <select value={catalogAudience} onChange={event => setAudienceFilter(event.target.value)}>
                    <option value="All">{audienceCopy.all}</option>
                    {catalogAudiences.map(value => <option key={value} value={value}>{displayGenre(value)}</option>)}
                  </select>
                </label>
                <label>
                  <span>{t('filterCountry')}</span>
                  <select value={countryFilter} onChange={event => setCountryFilter(event.target.value)}>
                    <option value="All">{t('allCountries')}</option>
                    {catalogCountries.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>
                  <span>{t('filterYear')}</span>
                  <select value={yearFilter} onChange={event => setYearFilter(event.target.value)}>
                    <option value="All">{t('allYears')}</option>
                    {catalogYears.map(value => <option key={value} value={String(value)}>{value}</option>)}
                  </select>
                </label>
                <label>
                  <span>{t('filterAudio')}</span>
                  <select value={audioFilter} onChange={event => setAudioFilter(event.target.value)}>
                    <option value="All">{t('allAudio')}</option>
                    {catalogAudioLanguages.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>
                  <span>{t('filterSubtitles')}</span>
                  <select value={subtitleFilter} onChange={event => setSubtitleFilter(event.target.value)}>
                    <option value="All">{t('allSubtitles')}</option>
                    {catalogSubtitleLanguages.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label className="catalog-sort">
                  <span>{t('sortBy')}</span>
                  <select value={catalogSort} onChange={event => setCatalogSort(event.target.value)}>
                    <option value="newest">{catalogCopy.added}</option>
                    <option value="popular">{catalogCopy.popular}</option>
                    <option value="rating">{t('sortRating')}</option>
                    <option value="title">{t('sortTitle')}</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="catalog-reset"
                  onClick={() => {
                    setCountryFilter('All');
                    setYearFilter('All');
                    setAudioFilter('All');
                    setSubtitleFilter('All');
                    setCatalogSort('newest');
                    setGenre('All');
                    setAudienceFilter('All');
                    setQuery('');
                  }}
                >
                  {appLanguage === 'ru' ? 'Сбросить фильтры' : appLanguage === 'ky' ? 'Чыпкаларды тазалоо' : appLanguage === 'fr' ? 'Réinitialiser' : appLanguage === 'es' ? 'Restablecer filtros' : 'Reset filters'}
                </button>
              </div>
            )}

            {favoriteError && <div className="empty">{favoriteError}</div>}

            {loading && <div className="empty">{t('loadingSeries')}</div>}

            {!loading && loadError && (
              <div className="empty">
                {t('unableLoad')}
                <p>{loadError}</p>
              </div>
            )}

            {!loading && !loadError && shown.length === 0 && (
              <div className="empty">
                {tab === 'Favorites'
                  ? favorites.length === 0
                    ? t('emptyWatchlist')
                    : t('noFavorites')
                  : t('noSeries')}
              </div>
            )}

            {!loading && !loadError && shown.length > 0 && (
              <div className="grid">
                {shown.map(s => (
                  <article
                    className="series"
                    key={s.id}
                    onClick={() => open(s)}
                  >
                    <div className="poster">
                      {s.poster ? (
                        <img src={s.poster} alt={s.title} />
                      ) : (
                        <div className="empty-poster">
                          <Play size={28} />
                          <span>ANIKYRA</span>
                        </div>
                      )}


                      <button
                        className="save"
                        aria-label={
                          favorites.includes(s.id)
                            ? t('removeFavoriteLabel')
                            : t('saveFavoriteLabel')
                        }
                        disabled={favoriteBusy.includes(s.id)}
                        onClick={event => {
                          event.stopPropagation();
                          void toggleFav(s.id);
                        }}
                      >
                        <Bookmark
                          size={16}
                          fill={favorites.includes(s.id) ? 'currentColor' : 'none'}
                        />
                      </button>

                      <span className="ep-count">{s.episodes} {t('episodes')}</span>
                    </div>

                    <div className="series-meta">
                      <b>{s.title}</b>
                      <span>
                        {displayGenre(s.genre)}
                        {s.releaseYear ? ` · ${s.releaseYear}` : ''}
                        {s.country ? ` · ${s.country}` : ''}
                        {Number(s.rating) > 0 ? ' · ★ ' + s.rating : ''}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
          )}
        </>
      )}

      <nav className="anikyra-nav" aria-label="ANIKYRA">
        {[
          { name: 'Home', label: t('home'), icon: Home },
          { name: 'Catalog', label: t('discover'), icon: Compass },
          { name: 'Favorites', label: t('favorites'), icon: Bookmark },
          { name: 'Profile', label: t('profile'), icon: User }
        ].map(({ name, label, icon: Icon }) => (
          <button
            key={name}
            className={tab === name ? 'nav-active' : ''}
            aria-current={tab === name ? 'page' : undefined}
            onClick={() => {
              setTab(name);
              setAdminSection('main');
              setGenre('All');
              setAudienceFilter('All');
              setQuery('');
              setFavoriteError('');
              setCountryFilter('All'); setYearFilter('All'); setAudioFilter('All'); setSubtitleFilter('All');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {selected && (
        <div className="modal ak-series-modal" onClick={closeSeries}>
          <div key={selected.id} className="sheet ak-series-sheet" role="dialog" aria-modal="true" aria-label={selected.title} onClick={event => event.stopPropagation()}>
            <div className="ak-series-toolbar">
              {renderLanguagePicker()}
              <button className="close" onClick={closeSeries} aria-label={cardCopy.close}><X /></button>
            </div>
            <section className="ak-series-hero">
              {selected.poster && <img className="ak-series-backdrop" src={selected.poster} alt="" aria-hidden="true" />}
              <div className="ak-series-hero-content">
                {selected.poster ? (
                  <img className="ak-series-poster" src={selected.poster} alt={selected.title} />
                ) : (
                  <div className="ak-series-poster ak-series-poster-empty"><Film size={32}/><span>ANIKYRA</span></div>
                )}
                <div className="ak-series-title">
                  <span className="ak-kicker">ANIKYRA</span>
                  <h2>{selected.title}</h2>
                  <div className="ak-series-badges">
                    {Number(selected.rating) > 0 && <span className="ak-series-rating">★ {selected.rating}</span>}
                    {selected.releaseYear && <span>{selected.releaseYear}</span>}
                    {selected.ageRating && <span>{selected.ageRating}</span>}
                    {selected.country && <span>{selected.country}</span>}
                    {currentIndex?.status === 'ready' && <span>{availableEpisodes.length} {t('selectedEpisodes')}</span>}
                  </div>
                  <p>{displayGenre(selected.genre)}</p>
                  <button type="button" className="secondary ak-series-favorite"
                    disabled={favoriteBusy.includes(selected.id)} aria-pressed={favorites.includes(selected.id)}
                    onClick={() => void toggleFav(selected.id)}>
                    <Bookmark size={17} fill={favorites.includes(selected.id) ? 'currentColor' : 'none'} />
                    {favorites.includes(selected.id) ? cardCopy.saved : cardCopy.favorite}
                  </button>
                  {favoriteError && <small className="ak-series-favorite-error">{favoriteError}</small>}
                </div>
              </div>
            </section>

            <div className="detail-body">
              {selected.description && <section className="ak-series-about"><h3>{cardCopy.about}</h3><p>{selected.description}</p></section>}

              <div className="series-info">
                <span>{t('audio')}: {selected.audioLanguage}</span>
                <span>{t('subtitles')}: {selected.subtitleLanguage}</span>
                {selected.status && <span>{selected.status}</span>}
              </div>

              <div className="episode-row">
                <div>
                  <b>{currentEpisodeMeta ? formatEpisodeLabel(currentEpisodeMeta) : `${t('episodeLabel')} ${episode}`}</b>
                  {currentEpisodeMeta?.title && <small>{currentEpisodeMeta.title}</small>}
                  {(currentEpisodeMeta?.duration_seconds || 0) > 0 && <small><Clock3 size={12} />{Math.max(1, Math.round((currentEpisodeMeta?.duration_seconds || 0) / 60))} {cardCopy.minutes}</small>}
                </div>
              </div>
              {episodeLoadError && <div className="empty">{cardCopy.videoError}</div>}

              {episodeLoading && (
                <div className="empty">{t('loadingEpisode')}</div>
              )}

              <div className="video-player-shell">
                <div className="audio-language-control">
                    <button
                      type="button"
                      className="audio-language-trigger"
                      onClick={() => setAudioMenuOpen(value => !value)}
                      aria-expanded={audioMenuOpen}
                      disabled={episodeLoading || transitionPending}
                    >
                      <Volume2 size={15} />
                      {(selectedAudioLanguage || preferredAudioLanguage || 'RU').toUpperCase()}
                      <ChevronDown size={14} />
                    </button>
                    {audioMenuOpen && (
                      <div className="audio-language-menu">
                        {audioTracks.length > 0 ? audioTracks.map(track => (
                          <button
                            type="button"
                            key={track.id}
                            className={selectedAudioLanguage === track.language_code ? 'active' : ''}
                            onClick={() => {
                              const currentTime = videoRef.current?.currentTime || 0;
                              pendingAudioSeek.current = currentTime;
                              setSelectedAudioLanguage(track.language_code);
                              setPreferredAudioLanguage(track.language_code);
                              try { localStorage.setItem('minidrama_preferred_audio_language', track.language_code); } catch {}
                              setVideoUrl(track.video_url);
                              setSubtitleUrl(track.subtitle_url || '');
                              setAudioMenuOpen(false);
                            }}
                          >
                            <span>{{ru:'Русский',en:'English',fr:'Français',es:'Español'}[track.language_code] || track.language_code}</span>
                            {selectedAudioLanguage === track.language_code && <Check size={15} />}
                          </button>
                        )) : (
                          <div className="audio-language-unavailable">
                            {appLanguage === 'ru' ? 'Пока доступна только основная озвучка' : appLanguage === 'ky' ? 'Азырынча негизги үн гана жеткиликтүү' : appLanguage === 'fr' ? 'Seule la piste audio principale est disponible' : appLanguage === 'es' ? 'Solo está disponible el audio principal' : 'Only the main audio track is available'}
                          </div>
                        )}
                      </div>
                    )}
                </div>
                <video
                ref={videoRef}
                key={`${selected.id}-${episode}-${videoUrl}`}
                className="video-player"
                src={videoUrl || undefined}
                controls
                playsInline
                preload="metadata"
                onLoadStart={() => {
                  setPlayerReady(false);
                  setIntroVisible(false);
                  setPlaybackError(false);
                  setPlayerNotice('');
                }}
                onLoadedMetadata={event => {
                  const video = event.currentTarget;
                  try { video.playbackRate = playbackSpeed; } catch { setPlayerNotice(playerCopy.speedError); }
                  setPlayerReady(true);
                  if (pendingAudioSeek.current !== null) {
                    const target = getSeekTarget(0, video.duration, pendingAudioSeek.current);
                    if (target !== null) { try { video.currentTime = target; } catch {} }
                    pendingAudioSeek.current = null;
                  }
                }}
                onError={() => {
                  if (videoUrl) { setPlayerReady(false); setPlaybackError(true); }
                }}
                onSeeking={event => {
                  updateIntroVisibility(event.currentTarget);
                  if (event.currentTarget.currentTime < event.currentTarget.duration - 1) setEpisodeEnded(false);
                }}
                onTimeUpdate={event => {
                  if (!maybeAutoSkipIntro(event.currentTarget)) {
                    updateIntroVisibility(event.currentTarget);
                  }
                  handleVideoProgress(event);
                }}
                onPlay={() => {
                  setEpisodeEnded(false);
                  void recordVideoPlay();
                }}
                onPause={event => {
                  void saveWatchHistory(
                    selected.id,
                    episode,
                    event.currentTarget.currentTime
                  );
                }}
                onEnded={event => {
                  introSkippedThisSession.current = false;
                  setEpisodeEnded(true);
                  completedEpisodeForAd.current = true;
                  void saveWatchHistory(
                    selected.id,
                    episode,
                    event.currentTarget.currentTime
                  );
                }}
              >
                {subtitleUrl && (
                  <track
                    kind="subtitles"
                    src={subtitleUrl}
                    srcLang="en"
                    label="English"
                    default
                  />
                )}
                </video>
              </div>

              {introVisible && currentEpisodeMeta?.id === currentEpisodeId && playerReady && !episodeLoading && !transitionPending && !playbackError && (
                <div className="ak-skip-intro-row"><button type="button" className="ak-skip-intro" onClick={skipIntro}>{t('skipIntro')} <span aria-hidden="true">››</span></button></div>
              )}
              <div className="ak-player-controls" aria-label={playerCopy.speed}>
                <button type="button" className="ak-player-tool" disabled={!playerReady || transitionPending} onClick={() => seekVideo(-10)} aria-label={playerCopy.back} title={playerCopy.back}><RotateCcw size={18}/><span>−10</span></button>
                <button type="button" className="ak-player-tool" disabled={!playerReady || transitionPending} onClick={() => seekVideo(10)} aria-label={playerCopy.forward} title={playerCopy.forward}><RotateCw size={18}/><span>+10</span></button>
                <label className="ak-player-speed"><span>{playerCopy.speed}</span><select aria-label={playerCopy.speed} value={playbackSpeed} disabled={!playerReady || transitionPending} onChange={event => changePlaybackSpeed(Number(event.target.value))}>
                  {playerSpeeds.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select></label>
                {fullscreenSupported && <button type="button" className="ak-player-tool ak-fullscreen" disabled={!playerReady || transitionPending} onClick={() => void toggleVideoFullscreen()} aria-label={playerCopy.fullscreen} title={playerCopy.fullscreen}><Maximize size={19}/></button>}
              </div>
              {playerNotice && <small className="ak-player-notice" role="status">{playerNotice}</small>}
              {playbackError && <div className="ak-player-error" role="status">{playerCopy.error}<button type="button" className="secondary" onClick={() => {
                const video = videoRef.current;
                if (!video || !videoUrl) return;
                if (video.currentTime > 0) pendingAudioSeek.current = video.currentTime;
                setPlaybackError(false);
                video.load();
              }}>{playerCopy.retry}</button></div>}

              <button
                className="primary wide"
                disabled={episodeLoading || !videoUrl || playbackError || transitionPending}
                onClick={() => {

                  const video = videoRef.current;

                  if (video) {
                    if (episodeEnded) video.currentTime = 0;
                    else if (
                      resumeReady &&
                      resumePosition > 0 &&
                      video.currentTime === 0
                    ) {
                      video.currentTime = resumePosition;
                    }

                    video.play().catch(error =>
                      console.error('Playback error:', error)
                    );
                  }
                }}
              >
                <Play size={16} fill="currentColor" />
                {episodeEnded ? playerCopy.replay : resumePosition > 0 ? t('continueWatching') : t('playEpisode')}
              </button>

              {followingEpisode && (
                <button type="button" className={episodeEnded ? "primary wide ak-next-episode ak-next-ready" : "secondary wide ak-next-episode"} disabled={episodeLoading || transitionPending}
                  onClick={() => void changeEpisode(followingEpisode.episode_number)}>
                  <span>{episodeEnded && <small>{playerCopy.finished}</small>}<b>{cardCopy.next}</b><small>{formatEpisodeLabel(followingEpisode)}</small></span><span aria-hidden="true">›</span>
                </button>
              )}

              <section className="ak-episode-browser">
                <div className="ak-section-heading"><h3>{cardCopy.episodes}</h3>
                  {currentIndex?.status === 'ready' && <span className="count">{availableEpisodes.length}</span>}
                </div>
                {(!currentIndex || currentIndex.status === 'loading') && <div className="empty">{t('loadingEpisode')}</div>}
                {currentIndex?.status === 'error' && <div className="empty">{cardCopy.listError}<button type="button" className="secondary" onClick={() => setEpisodeIndexRetry(value => value + 1)}>{cardCopy.retry}</button></div>}
                {currentIndex?.status === 'ready' && availableEpisodes.length === 0 && <div className="empty">{cardCopy.noEpisodes}</div>}
                {activeSeasonOptions.length > 0 && <div className="genres ak-season-tabs" aria-label={t('seasonLabel')}>
                  {activeSeasonOptions.map(season => <button type="button" key={season}
                    className={season === activeSeason ? 'active' : ''} aria-pressed={season === activeSeason}
                    onClick={() => setDisplayedSeason(season)}>{t('seasonLabel')} {season}</button>)}
                </div>}
                <div className="ak-episode-items">
                  {visibleSeasonEpisodes.map(item => {
                    const watched = watchHistoryItems.find(history => history.series_id === selected.id && history.episode_number === item.episode_number && (history.progress_seconds || 0) > 0);
                    const isCurrent = item.episode_number === episode;
                    return <button type="button" key={item.id} className={isCurrent ? 'ak-episode-item active' : 'ak-episode-item'}
                      aria-pressed={isCurrent} disabled={episodeLoading || transitionPending || (isCurrent && !episodeLoadError)}
                      onClick={() => void changeEpisode(item.episode_number)}>
                      <span className="ak-episode-icon"><Play size={16} fill={isCurrent ? 'currentColor' : 'none'} /></span>
                      <span className="ak-episode-copy"><b>{t('episodeLabel')} {episodeLocalNumber(item)}</b>
                        {item.title && <small>{item.title}</small>}
                        {(item.duration_seconds || 0) > 0 && <small>{Math.max(1, Math.round((item.duration_seconds || 0)/60))} {cardCopy.minutes}</small>}
                      </span>
                      {watched && <span className="ak-episode-resume"><Clock3 size={13}/>{Math.floor((watched.progress_seconds || 0)/60)}:{String(Math.floor((watched.progress_seconds || 0)%60)).padStart(2,'0')}</span>}
                    </button>;
                  })}
                </div>
              </section>

              <section className="comments-section">
                <div className="comments-heading">
                  <h3>{appLanguage === 'ru' ? 'Обсуждение' : appLanguage === 'ky' ? 'Талкуу' : appLanguage === 'fr' ? 'Discussion' : appLanguage === 'es' ? 'Comentarios' : 'Discussion'}</h3>
                  <span>{comments.length}</span>
                </div>
                <div className="comments-tabs">
                  <button
                    type="button"
                    className={commentScope === 'series' ? 'active' : ''}
                    onClick={() => {
                      setCommentScope('series');
                      void loadComments('series', selected.id, currentEpisodeId);
                    }}
                  >
                    {appLanguage === 'ru' ? 'Сериал' : appLanguage === 'ky' ? 'Сериал' : appLanguage === 'fr' ? 'Série' : appLanguage === 'es' ? 'Serie' : 'Series'}
                  </button>
                  <button
                    type="button"
                    className={commentScope === 'episode' ? 'active' : ''}
                    onClick={() => {
                      setCommentScope('episode');
                      void loadComments('episode', selected.id, currentEpisodeId);
                    }}
                    disabled={!currentEpisodeId}
                  >
                    {currentEpisodeMeta ? formatEpisodeLabel(currentEpisodeMeta) : `${t('episodeLabel')} ${episode}`}
                  </button>
                </div>
                {commentsLoading ? (
                  <p className="comments-empty">{appLanguage === 'ru' ? 'Загружаем комментарии...' : 'Loading comments...'}</p>
                ) : comments.length === 0 ? (
                  <p className="comments-empty">{appLanguage === 'ru' ? 'Пока нет комментариев. Начните обсуждение.' : appLanguage === 'ky' ? 'Азырынча комментарий жок.' : appLanguage === 'fr' ? 'Aucun commentaire pour le moment.' : appLanguage === 'es' ? 'Todavía no hay comentarios.' : 'No comments yet. Start the discussion.'}</p>
                ) : (
                  <div className="comments-list">
                    {comments.map(comment => (
                      <article className="comment-item" key={comment.id}>
                        <div className="comment-avatar">
                          {comment.avatar_url ? <img src={comment.avatar_url} alt="" /> : (comment.display_name || 'U').slice(0, 1).toUpperCase()}
                        </div>
                        <div className="comment-content">
                          <div className="comment-meta">
                            <b>{comment.display_name}</b>
                            {comment.author_role && (
                              <span className={`comment-role-badge comment-role-${comment.author_role}`}>
                                {comment.author_role === 'owner' ? '✓ OWNER' : '✓ ADMIN'}
                              </span>
                            )}
                            <time>{new Date(comment.created_at).toLocaleDateString()}</time>
                          </div>
                          <p>{comment.body}</p>
                          {comment.telegram_user_id === String(telegramUser?.id || '') && (
                            <button type="button" className="comment-delete" onClick={() => void deleteComment(comment.id)}>
                              {appLanguage === 'ru' ? 'Удалить' : appLanguage === 'ky' ? 'Өчүрүү' : appLanguage === 'fr' ? 'Supprimer' : appLanguage === 'es' ? 'Eliminar' : 'Delete'}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                {commentsError && <p className="comments-error">{commentsError}</p>}
                {authStatus === 'verified' ? (
                  <div className="comment-composer">
                    <textarea
                      value={commentDraft}
                      onChange={event => setCommentDraft(event.target.value)}
                      placeholder={appLanguage === 'ru' ? 'Напишите комментарий...' : appLanguage === 'ky' ? 'Комментарий жазыңыз...' : appLanguage === 'fr' ? 'Écrire un commentaire...' : appLanguage === 'es' ? 'Escribe un comentario...' : 'Write a comment...'}
                      maxLength={2000}
                      rows={3}
                    />
                    <button type="button" className="primary" onClick={() => void sendComment()} disabled={!commentDraft.trim() || commentSending}>
                      {commentSending ? (appLanguage === 'ru' ? 'Отправка...' : 'Sending...') : (appLanguage === 'ru' ? 'Отправить' : appLanguage === 'ky' ? 'Жөнөтүү' : appLanguage === 'fr' ? 'Envoyer' : appLanguage === 'es' ? 'Enviar' : 'Send')}
                    </button>
                  </div>
                ) : (
                  <p className="comments-login-hint">{appLanguage === 'ru' ? 'Откройте ANIKYRA через Telegram, чтобы оставлять комментарии.' : 'Open ANIKYRA through Telegram to post comments.'}</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
