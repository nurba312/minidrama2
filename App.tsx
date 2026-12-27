
import {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { SyntheticEvent } from 'react';
import { supabase } from './supabase';
import AdminEpisodes from './AdminEpisodes';
import {
  Home,
  Compass,
  Bookmark,
  User,
  Search,
  Play,
  Crown,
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

const API_URL = (import.meta.env.VITE_API_URL || 'https://minidrama2-1yfr.vercel.app').replace(/\/$/, '');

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
    verifyFailed: 'Telegram текшерүүсү ишке ашкан жок. MiniDrama тиркемесин Telegram аркылуу кайра ачыңыз.',
    premium: 'MiniDrama Premium', premiumDescription: 'Бардык эпизоддорду ачып, окуяларды үзгүлтүксүз көрүңүз.',
    explore: 'Көрүү', adminPanel: 'Администратор панели', ownerAccess: 'Ээсинин мүмкүнчүлүгү',
    administratorAccess: 'Администратор мүмкүнчүлүгү', open: 'Ачуу', trending: 'Азыр популярдуу',
    watchlist: 'Көрүү тизмеңиз', search: 'Сериал издөө', loadingSeries: 'Сериалдар жүктөлүүдө...',
    unableLoad: 'Сериалдарды жүктөө мүмкүн болгон жок.', emptyWatchlist: 'Көрүү тизмеңиз бош.',
    noFavorites: 'Шартка туура келген тандалгандар жок.', noSeries: 'Сериалдар табылган жок.',
    episodes: 'эпизод', announcements: 'Жаңылыктар', featured: 'СУНУШТАЛГАН СЕРИАЛ · ЖАҢЫ',
    heroTitle: 'Көрүүнү улантууга шыктандырган окуялар.', heroDescription: 'Дүйнө жүзүндөгү кыска драмаларды көрүңүз.',
    startWatching: 'Көрө баштоо', removeFavorite: 'Тандалгандардан алып салуу',
    saveFavorite: 'Тандалгандарга кошуу', audio: 'Үн', subtitles: 'Субтитрлер',
    episode: 'Эпизод', freePreview: 'Акысыз көрүү', premiumSeries: 'Премиум эпизод',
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
    language: 'Язык приложения', guest: 'Гость', personalSpace: 'Ваше личное пространство MiniDrama',
    verified: 'Аккаунт Telegram подтверждён', verifying: 'Проверяем аккаунт Telegram...',
    verifyFailed: 'Не удалось проверить Telegram. Откройте MiniDrama повторно через Telegram.',
    premium: 'MiniDrama Premium', premiumDescription: 'Откройте все эпизоды и смотрите истории без ограничений.',
    explore: 'Подробнее', adminPanel: 'Панель администратора', ownerAccess: 'Доступ владельца',
    administratorAccess: 'Доступ администратора', open: 'Открыть', trending: 'Сейчас популярно',
    watchlist: 'Ваш список', search: 'Поиск сериалов', loadingSeries: 'Загружаем сериалы...',
    unableLoad: 'Не удалось загрузить сериалы.', emptyWatchlist: 'Ваш список пока пуст.',
    noFavorites: 'Подходящих избранных сериалов нет.', noSeries: 'Сериалы не найдены.',
    episodes: 'эпизодов', announcements: 'Объявления', featured: 'РЕКОМЕНДУЕМ · НОВИНКА',
    heroTitle: 'Истории, от которых невозможно оторваться.', heroDescription: 'Откройте короткие драмы со всего мира.',
    startWatching: 'Начать просмотр', removeFavorite: 'Убрать из избранного',
    saveFavorite: 'Добавить в избранное', audio: 'Озвучка', subtitles: 'Субтитры',
    episode: 'Эпизод', freePreview: 'Бесплатный просмотр', premiumSeries: 'Премиум-эпизод',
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
    verifyFailed: 'Telegram verification failed. Reopen MiniDrama through Telegram.',
    premium: 'MiniDrama Premium', premiumDescription: 'Unlock every episode and enjoy uninterrupted stories.',
    explore: 'Explore', adminPanel: 'Admin Panel', ownerAccess: 'Owner access',
    administratorAccess: 'Administrator access', open: 'Open', trending: 'Trending now',
    watchlist: 'Your watchlist', search: 'Search series', loadingSeries: 'Loading series...',
    unableLoad: 'Unable to load series.', emptyWatchlist: 'Your watchlist is empty.',
    noFavorites: 'No matching favorites found.', noSeries: 'No series found.',
    episodes: 'episodes', announcements: 'Announcements', featured: 'FEATURED SERIES · NEW',
    heroTitle: 'Stories that keep you watching.', heroDescription: 'Discover bite-sized dramas from around the world.',
    startWatching: 'Start watching', removeFavorite: 'Remove from favorites',
    saveFavorite: 'Save to favorites', audio: 'Audio', subtitles: 'Subtitles',
    episode: 'Episode', freePreview: 'Free preview', premiumSeries: 'Premium episode',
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
    verifyFailed: 'Échec de la vérification Telegram. Rouvrez MiniDrama depuis Telegram.',
    premium: 'MiniDrama Premium', premiumDescription: 'Débloquez tous les épisodes et profitez des histoires sans interruption.',
    explore: 'Découvrir', adminPanel: 'Panneau administrateur', ownerAccess: 'Accès propriétaire',
    administratorAccess: 'Accès administrateur', open: 'Ouvrir', trending: 'Tendances',
    watchlist: 'Votre liste', search: 'Rechercher une série', loadingSeries: 'Chargement des séries...',
    unableLoad: 'Impossible de charger les séries.', emptyWatchlist: 'Votre liste est vide.',
    noFavorites: 'Aucun favori correspondant.', noSeries: 'Aucune série trouvée.',
    episodes: 'épisodes', announcements: 'Annonces', featured: 'SÉRIE À LA UNE · NOUVEAU',
    heroTitle: 'Des histoires captivantes.', heroDescription: 'Découvrez des mini-dramas du monde entier.',
    startWatching: 'Regarder', removeFavorite: 'Retirer des favoris',
    saveFavorite: 'Ajouter aux favoris', audio: 'Audio', subtitles: 'Sous-titres',
    episode: 'Épisode', freePreview: 'Aperçu gratuit', premiumSeries: 'Épisode Premium',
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
    verifyFailed: 'No se pudo verificar Telegram. Vuelve a abrir MiniDrama desde Telegram.',
    premium: 'MiniDrama Premium', premiumDescription: 'Desbloquea todos los episodios y disfruta de historias sin interrupciones.',
    explore: 'Explorar', adminPanel: 'Panel de administración', ownerAccess: 'Acceso del propietario',
    administratorAccess: 'Acceso de administrador', open: 'Abrir', trending: 'Tendencias',
    watchlist: 'Tu lista', search: 'Buscar series', loadingSeries: 'Cargando series...',
    unableLoad: 'No se pudieron cargar las series.', emptyWatchlist: 'Tu lista está vacía.',
    noFavorites: 'No hay favoritos que coincidan.', noSeries: 'No se encontraron series.',
    episodes: 'episodios', announcements: 'Anuncios', featured: 'SERIE DESTACADA · NUEVA',
    heroTitle: 'Historias que te atrapan.', heroDescription: 'Descubre minidramas de todo el mundo.',
    startWatching: 'Ver ahora', removeFavorite: 'Quitar de favoritos',
    saveFavorite: 'Guardar en favoritos', audio: 'Audio', subtitles: 'Subtítulos',
    episode: 'Episodio', freePreview: 'Vista previa gratis', premiumSeries: 'Episodio Premium',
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
    seriesManagement: 'Сериалдарды башкаруу', addManageContent: 'MiniDrama контентин кошуу жана башкаруу',
    editSeries: 'Сериалды түзөтүү', addSeries: 'Сериал кошуу', seriesTitle: 'Сериалдын аталышы',
    description: 'Сүрөттөмө', posterLink: 'Постердин шилтемеси', episodeCount: 'Эпизоддордун саны',
    genre: 'Жанр', languageLabel: 'Тил', audioLanguage: 'Үн тили', subtitleLanguage: 'Субтитр тили',
    releaseYear: 'Чыккан жылы', rating: 'Рейтинг (0–10)', status: 'Статус', published: 'Жарыяланган',
    draft: 'Долбоор', comingSoon: 'Жакында', completed: 'Аяктаган', country: 'Өлкө',
    ageRating: 'Жаш курак рейтинги', premiumSeriesLabel: 'Премиум сериал', saving: 'Сакталууда...',
    saveChanges: 'Өзгөртүүлөрдү сактоо', createSeries: 'Сериал түзүү', cancelEditing: 'Түзөтүүнү токтотуу',
    existingSeries: 'Учурдагы сериалдар', loadingSeriesAdmin: 'Сериалдар жүктөлүүдө...',
    noSeriesAdmin: 'Сериалдар табылган жок.', episodesWord: 'эпизод', onlyAdminsEdit: 'Администраторлор сериалдарды түзүп жана түзөтө алышат. Сериалдарды ээси гана өчүрө алат.',
    adminRequired: 'Администратор мүмкүнчүлүгү талап кылынат', noAdminRights: 'Telegram аккаунтуңузда администратор укуктары жок.',
    ownerManagement: 'ЭЭСИНИН БАШКАРУУСУ', systemSettingsTitle: 'Системанын жөндөөлөрү',
    systemOverview: 'MiniDrama платформасынын абалы жана акыркы аракеттер', loadingSystem: 'Система маалыматы жүктөлүүдө...',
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
    announcementsManagement: 'MiniDrama жарыяларын түзүү, жарыялоо жана башкаруу',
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
    seriesManagement: 'Управление сериалами', addManageContent: 'Добавление и управление контентом MiniDrama',
    editSeries: 'Редактировать сериал', addSeries: 'Добавить сериал', seriesTitle: 'Название сериала',
    description: 'Описание', posterLink: 'Ссылка на постер', episodeCount: 'Количество эпизодов',
    genre: 'Жанр', languageLabel: 'Язык', audioLanguage: 'Язык озвучки', subtitleLanguage: 'Язык субтитров',
    releaseYear: 'Год выпуска', rating: 'Рейтинг (0–10)', status: 'Статус', published: 'Опубликован',
    draft: 'Черновик', comingSoon: 'Скоро', completed: 'Завершён', country: 'Страна',
    ageRating: 'Возрастной рейтинг', premiumSeriesLabel: 'Премиум-сериал', saving: 'Saving...',
    saveChanges: 'Сохранить изменения', createSeries: 'Создать сериал', cancelEditing: 'Отменить редактирование',
    existingSeries: 'Существующие сериалы', loadingSeriesAdmin: 'Загрузка сериалов...',
    noSeriesAdmin: 'Сериалы не найдены.', episodesWord: 'эпизодов', onlyAdminsEdit: 'Администраторы могут создавать и редактировать сериалы. Удалять сериалы может только владелец.',
    adminRequired: 'Требуется доступ администратора', noAdminRights: 'У вашей учётной записи Telegram нет прав администратора.',
    ownerManagement: 'Управление владельца', systemSettingsTitle: 'Настройки системы',
    systemOverview: 'Обзор платформы MiniDrama и последние действия', loadingSystem: 'Загрузка системы...',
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
    seriesManagement: 'Series management', addManageContent: 'Add and manage MiniDrama content',
    editSeries: 'Edit series', addSeries: 'Add series', seriesTitle: 'Series title',
    description: 'Description', posterLink: 'Poster URL', episodeCount: 'Number of episodes',
    genre: 'Genre', languageLabel: 'Language', audioLanguage: 'Audio language', subtitleLanguage: 'Subtitle language',
    releaseYear: 'Release year', rating: 'Rating (0–10)', status: 'Status', published: 'Published',
    draft: 'Draft', comingSoon: 'Coming soon', completed: 'Completed', country: 'Country',
    ageRating: 'Age rating', premiumSeriesLabel: 'Premium series', saving: 'Saving...',
    saveChanges: 'Save changes', createSeries: 'Create series', cancelEditing: 'Cancel editing',
    existingSeries: 'Existing series', loadingSeriesAdmin: 'Loading series...',
    noSeriesAdmin: 'No series found.', episodesWord: 'episodes', onlyAdminsEdit: 'Administrators can create and edit series. Only the owner can delete series.',
    adminRequired: 'Administrator access required', noAdminRights: 'Your Telegram account does not have administrator permissions.',
    ownerManagement: 'OWNER MANAGEMENT', systemSettingsTitle: 'System settings',
    systemOverview: 'MiniDrama platform overview and recent activity', loadingSystem: 'Loading system information...',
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
    announcementsManagement: 'Create, publish, and manage MiniDrama announcements',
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
    seriesManagement: 'Gestion des séries', addManageContent: 'Ajouter et gérer le contenu MiniDrama',
    editSeries: 'Modifier la série', addSeries: 'Ajouter une série', seriesTitle: 'Titre de la série',
    description: 'Description', posterLink: 'URL de l’affiche', episodeCount: 'Nombre d’épisodes',
    genre: 'Genre', languageLabel: 'Langue', audioLanguage: 'Langue audio', subtitleLanguage: 'Langue des sous-titres',
    releaseYear: 'Année de sortie', rating: 'Note (0–10)', status: 'Statut', published: 'Publié',
    draft: 'Brouillon', comingSoon: 'Bientôt', completed: 'Terminé', country: 'Pays',
    ageRating: 'Classification par âge', premiumSeriesLabel: 'Série Premium', saving: 'Enregistrement...',
    saveChanges: 'Enregistrer les modifications', createSeries: 'Créer la série', cancelEditing: 'Annuler la modification',
    existingSeries: 'Séries existantes', loadingSeriesAdmin: 'Chargement des séries...',
    noSeriesAdmin: 'Aucune série trouvée.', episodesWord: 'épisodes', onlyAdminsEdit: 'Les administrateurs peuvent créer et modifier les séries. Seul le propriétaire peut les supprimer.',
    adminRequired: 'Accès administrateur requis', noAdminRights: 'Votre compte Telegram ne dispose pas des droits administrateur.',
    ownerManagement: 'GESTION DU PROPRIÉTAIRE', systemSettingsTitle: 'Paramètres système',
    systemOverview: 'Vue d’ensemble de MiniDrama et activité récente', loadingSystem: 'Chargement des informations système...',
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
    announcementsManagement: 'Créer, publier et gérer les annonces MiniDrama',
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
    seriesManagement: 'Gestión de series', addManageContent: 'Añadir y administrar contenido de MiniDrama',
    editSeries: 'Editar serie', addSeries: 'Añadir serie', seriesTitle: 'Título de la serie',
    description: 'Descripción', posterLink: 'URL del póster', episodeCount: 'Número de episodios',
    genre: 'Género', languageLabel: 'Idioma', audioLanguage: 'Idioma del audio', subtitleLanguage: 'Idioma de los subtítulos',
    releaseYear: 'Año de estreno', rating: 'Calificación (0–10)', status: 'Estado', published: 'Publicado',
    draft: 'Borrador', comingSoon: 'Próximamente', completed: 'Completado', country: 'País',
    ageRating: 'Clasificación por edad', premiumSeriesLabel: 'Serie Premium', saving: 'Guardando...',
    saveChanges: 'Guardar cambios', createSeries: 'Crear serie', cancelEditing: 'Cancelar edición',
    existingSeries: 'Series existentes', loadingSeriesAdmin: 'Cargando series...',
    noSeriesAdmin: 'No se encontraron series.', episodesWord: 'episodios', onlyAdminsEdit: 'Los administradores pueden crear y editar series. Solo el propietario puede eliminar series.',
    adminRequired: 'Se requiere acceso de administrador', noAdminRights: 'Tu cuenta de Telegram no tiene permisos de administrador.',
    ownerManagement: 'GESTIÓN DEL PROPIETARIO', systemSettingsTitle: 'Configuración del sistema',
    systemOverview: 'Resumen de MiniDrama y actividad reciente', loadingSystem: 'Cargando información del sistema...',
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
    announcementsManagement: 'Crear, publicar y administrar anuncios de MiniDrama',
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
    announcementIntro: 'MiniDrama жарыяларын түзүү, жарыялоо жана башкаруу',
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
    revokePremium: 'Premium укугун алуу', adsPage: 'MiniDrama жарнамасы', loadingAds: 'Жарнама маалыматы жүктөлүүдө...',
    adSettings: 'Жарнама көрсөтүү жөндөөлөрү', adEnabled: 'Жарнама күйгүзүлгөн', saveSettings: 'Жөндөөлөрдү сактоо',
    addAdVideo: 'Жарнамалык видео кошуу', campaignName: 'Кампаниянын аталышы', videoUrl: 'Видео шилтемеси',
    clickUrl: 'Баскандагы шилтеме (милдеттүү эмес)', priority: 'Артыкчылык', addDraft: 'Долбоор кошуу',
    adAnalytics: 'Жарнама аналитикасы', adVideos: 'Жарнамалык видеолор', refresh: 'Жаңылоо',
    noAdVideos: 'Жарнамалык видеолор азырынча кошула элек.', activate: 'Күйгүзүү', pause: 'Токтотуу',
    delete: 'Өчүрүү', campaignsOwnerOnly: 'Кампанияларды ээси гана башкарат. Premium жазылуучуларына жарнама көрсөтүлбөйт.',
    announcementCategory: 'Категория', announcementStatus: 'Статус'
  },
  ru: {
    backProfile: 'Назад в профиль', ownerPanel: 'Панель управления владельца', adminWorkPanel: 'Рабочая панель администратора',
    ownerRole: 'ВЛАДЕЛЕЦ', adminRole: 'АДМИНИСТРАТОР', statusLabel: 'Статус', openSection: 'Открыть раздел',
    premiumManagement: 'Управление Premium', premiumSubtitle: 'Подписки и платежи Stars',
    adManagement: 'Реклама', adSubtitle: 'Ролики и статистика показов',
    announcementIntro: 'Создание, публикация и управление объявлениями MiniDrama',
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
    revokePremium: 'Отозвать Premium', adsPage: 'Реклама MiniDrama', loadingAds: 'Загрузка рекламных данных...',
    adSettings: 'Настройки рекламных показов', adEnabled: 'Реклама включена', saveSettings: 'Сохранить настройки',
    addAdVideo: 'Добавить рекламный ролик', campaignName: 'Название кампании', videoUrl: 'Ссылка на видео',
    clickUrl: 'Ссылка при нажатии (необязательно)', priority: 'Приоритет', addDraft: 'Добавить черновик',
    adAnalytics: 'Аналитика рекламы', adVideos: 'Рекламные ролики', refresh: 'Обновить',
    noAdVideos: 'Рекламные ролики пока не добавлены.', activate: 'Активировать', pause: 'Приостановить',
    delete: 'Удалить', campaignsOwnerOnly: 'Управление кампаниями доступно владельцу. Premium-подписчики не видят рекламу.',
    announcementCategory: 'Категория', announcementStatus: 'Статус'
  },
  en: {
    backProfile: 'Back to profile', ownerPanel: 'Owner control panel', adminWorkPanel: 'Administrator workspace',
    ownerRole: 'OWNER', adminRole: 'ADMINISTRATOR', statusLabel: 'Status', openSection: 'Open section',
    premiumManagement: 'Premium management', premiumSubtitle: 'Subscriptions and Stars payments',
    adManagement: 'Advertising', adSubtitle: 'Ad videos and impression analytics',
    announcementIntro: 'Create, publish, and manage MiniDrama announcements',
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
    revokePremium: 'Revoke Premium', adsPage: 'MiniDrama advertising', loadingAds: 'Loading advertising data...',
    adSettings: 'Ad display settings', adEnabled: 'Advertising enabled', saveSettings: 'Save settings',
    addAdVideo: 'Add an ad video', campaignName: 'Campaign name', videoUrl: 'Video URL',
    clickUrl: 'Click-through URL (optional)', priority: 'Priority', addDraft: 'Add draft',
    adAnalytics: 'Advertising analytics', adVideos: 'Ad videos', refresh: 'Refresh',
    noAdVideos: 'No ad videos have been added yet.', activate: 'Activate', pause: 'Pause',
    delete: 'Delete', campaignsOwnerOnly: 'Only the owner can manage campaigns. Premium subscribers do not see ads.',
    announcementCategory: 'Category', announcementStatus: 'Status'
  },
  fr: {
    backProfile: 'Retour au profil', ownerPanel: 'Panneau du propriétaire', adminWorkPanel: 'Espace administrateur',
    ownerRole: 'PROPRIÉTAIRE', adminRole: 'ADMINISTRATEUR', statusLabel: 'Statut', openSection: 'Ouvrir la section',
    premiumManagement: 'Gestion Premium', premiumSubtitle: 'Abonnements et paiements Stars',
    adManagement: 'Publicité', adSubtitle: 'Vidéos publicitaires et statistiques',
    announcementIntro: 'Créer, publier et gérer les annonces MiniDrama',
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
    revokePremium: 'Révoquer Premium', adsPage: 'Publicité MiniDrama', loadingAds: 'Chargement des données publicitaires...',
    adSettings: 'Paramètres publicitaires', adEnabled: 'Publicité activée', saveSettings: 'Enregistrer les paramètres',
    addAdVideo: 'Ajouter une vidéo publicitaire', campaignName: 'Nom de la campagne', videoUrl: 'Lien vidéo',
    clickUrl: 'Lien au clic (facultatif)', priority: 'Priorité', addDraft: 'Ajouter un brouillon',
    adAnalytics: 'Statistiques publicitaires', adVideos: 'Vidéos publicitaires', refresh: 'Actualiser',
    noAdVideos: 'Aucune vidéo publicitaire ajoutée.', activate: 'Activer', pause: 'Mettre en pause',
    delete: 'Supprimer', campaignsOwnerOnly: 'Seul le propriétaire peut gérer les campagnes. Les abonnés Premium ne voient pas de publicités.',
    announcementCategory: 'Catégorie', announcementStatus: 'Statut'
  },
  es: {
    backProfile: 'Volver al perfil', ownerPanel: 'Panel del propietario', adminWorkPanel: 'Espacio del administrador',
    ownerRole: 'PROPIETARIO', adminRole: 'ADMINISTRADOR', statusLabel: 'Estado', openSection: 'Abrir sección',
    premiumManagement: 'Gestión de Premium', premiumSubtitle: 'Suscripciones y pagos Stars',
    adManagement: 'Publicidad', adSubtitle: 'Vídeos publicitarios y estadísticas',
    announcementIntro: 'Crear, publicar y administrar anuncios de MiniDrama',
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
    revokePremium: 'Revocar Premium', adsPage: 'Publicidad de MiniDrama', loadingAds: 'Cargando datos publicitarios...',
    adSettings: 'Configuración de anuncios', adEnabled: 'Publicidad activada', saveSettings: 'Guardar configuración',
    addAdVideo: 'Añadir vídeo publicitario', campaignName: 'Nombre de la campaña', videoUrl: 'Enlace del vídeo',
    clickUrl: 'Enlace al hacer clic (opcional)', priority: 'Prioridad', addDraft: 'Añadir borrador',
    adAnalytics: 'Analítica publicitaria', adVideos: 'Vídeos publicitarios', refresh: 'Actualizar',
    noAdVideos: 'Todavía no se han añadido vídeos publicitarios.', activate: 'Activar', pause: 'Pausar',
    delete: 'Eliminar', campaignsOwnerOnly: 'Solo el propietario puede administrar campañas. Los suscriptores Premium no ven anuncios.',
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
    noEstimate: 'Оценка появится после первых рекламных показов и настройки CPM-тарифов.',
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
  language: 'Drama',
  genre: 'Drama',
  audio_language: 'Russian',
  subtitle_language: 'English',
  release_year: '',
  rating: '',
  status: 'published',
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

function mapSeries(item: any): Series {
  return {
    id: item.id,
    title: item.title || 'Untitled',
    genre: item.genre || 'Drama',
    episodes: item.episodes_count || 1,
    minutes: '1–3 min',
    rating: item.rating != null ? String(item.rating) : 'New',
    description: item.description || '',
    poster: item.poster_url || '',
    premium: Boolean(item.is_premium),
    audioLanguage: item.audio_language || 'Russian',
    subtitleLanguage: item.subtitle_language || 'English',
    releaseYear: item.release_year ?? null,
    status: item.status || 'Неизвестно',
    country: item.country || '',
    ageRating: item.age_rating || '',
    createdAt: item.created_at || ''
  };
}

export default function App() {
  const [genres, setGenres] = useState<string[]>(['All']);
  const [tab, setTab] = useState('Home');
  const [appLanguage, setAppLanguage] = useState<AppLanguage>(detectAppLanguage);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const displayGenre = (value: string) => {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'all') return t('allGenres');
    if (normalized === 'drama') return t('genreDrama');
    if (normalized === 'horror') return t('genreHorror');
    return value;
  };
  const t = (key: string) => translations[appLanguage][key] || extraTranslations[appLanguage][key] || homeProfileTranslations[appLanguage][key] || adminTranslations[appLanguage][key] || adminUiTranslations[appLanguage][key] || adminDetailTranslations[appLanguage][key] || adminAdsExtraTranslations[appLanguage][key] || episodeTranslations[appLanguage][key] || translations.en[key] || extraTranslations.en[key] || homeProfileTranslations.en[key] || adminTranslations.en[key] || adminUiTranslations.en[key] || adminDetailTranslations.en[key] || adminAdsExtraTranslations.en[key] || episodeTranslations.en[key] || key;
  const changeAppLanguage = (language: AppLanguage) => {
    setAppLanguage(language);
    window.localStorage.setItem('minidrama-language', language);
    setLanguageMenuOpen(false);
  };
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [audioFilter, setAudioFilter] = useState('All');
  const [subtitleFilter, setSubtitleFilter] = useState('All');
  const [catalogSort, setCatalogSort] = useState('newest');

  const [selected, setSelected] = useState<Series | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteBusy, setFavoriteBusy] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState('');

  const [episode, setEpisode] = useState(1);
  const [currentEpisodeId, setCurrentEpisodeId] = useState<number | null>(null);
  const [currentEpisodePremium, setCurrentEpisodePremium] = useState(false);
  const [premiumEpisodeNumbers, setPremiumEpisodeNumbers] = useState<number[]>([]);
  const [commentScope, setCommentScope] = useState<'series' | 'episode'>('series');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [series, setSeries] = useState<Series[]>([]);
  const [popularSeriesCounts, setPopularSeriesCounts] = useState<Array<{ series_id: string; play_count: number }>>([]);
  const [watchHistoryItems, setWatchHistoryItems] = useState<Array<{ series_id: string; episode_number: number; progress_seconds: number; created_at: string }>>([]);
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
  const [resumePosition, setResumePosition] = useState(0);
  const [resumeReady, setResumeReady] = useState(false);
  const lastSavedProgress = useRef(0);
  const savingProgress = useRef(false);
  const countedPlaySession = useRef('');
  const partnerWatchSession = useRef<{ key: string; id: string } | null>(null);
  const partnerWatchSessionStarting = useRef(false);
  const completedEpisodeForAd = useRef(false);
  const episodeAdTransitionBusy = useRef(false);
  const adsgramController = useRef<ReturnType<NonNullable<Window['Adsgram']>['init']> | null>(null);
  const partnerHeartbeatBusy = useRef(false);
  const lastPartnerHeartbeatPosition = useRef(0);
  const pendingPartnerHeartbeat = useRef<{ position: number; playing: boolean } | null>(null);

  // TELEGRAM AUTH

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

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
    'main' | 'administrators' | 'series' | 'episodes' | 'announcements' | 'premium' | 'ads' | 'partners'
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
  const [partnerRevenueDrafts, setPartnerRevenueDrafts] = useState<Record<string,{advertising:string;premium:string}>>({});
  const [partnerRevenueBusyId, setPartnerRevenueBusyId] = useState('');
  const [partnerRevenueMessage, setPartnerRevenueMessage] = useState('');
  const [platformPremiumShareDraft, setPlatformPremiumShareDraft] = useState('40');
  const [platformPremiumShareBusy, setPlatformPremiumShareBusy] = useState(false);
  const [platformPremiumShareMessage, setPlatformPremiumShareMessage] = useState('');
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
  const [partnerEpisodeSaving, setPartnerEpisodeSaving] = useState(false);
  const [partnerEpisodeUploading, setPartnerEpisodeUploading] = useState(false);
  const [partnerEpisodeFile, setPartnerEpisodeFile] = useState<File | null>(null);
  const [partnerEpisodeEditingId, setPartnerEpisodeEditingId] = useState<number | null>(null);
  const [partnerEpisodeError, setPartnerEpisodeError] = useState('');
  const [partnerEpisodeMessage, setPartnerEpisodeMessage] = useState('');
  const [partnerEpisodeDraft, setPartnerEpisodeDraft] = useState({episode_number:'1', title:'', video_url:'', subtitle_url:'', duration_seconds:''});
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

  const [premiumStatus, setPremiumStatus] = useState<any>(null);
  const [premiumLoading, setPremiumLoading] = useState(false);
  const [premiumPurchaseError, setPremiumPurchaseError] = useState('');
  const [userRegion, setUserRegion] = useState<any>(null);
  const [countrySelection, setCountrySelection] = useState('');
  const [countrySaving, setCountrySaving] = useState(false);
  const [countryMessage, setCountryMessage] = useState('');
  const [regionalAdminData, setRegionalAdminData] = useState<any>(null);
  const [regionalSelectedCode, setRegionalSelectedCode] = useState('cis_ex_ru');
  const [regionalPriceForm, setRegionalPriceForm] = useState({ month_1: '0', month_3: '0', year_1: '0' });
  const [regionalPricesSaving, setRegionalPricesSaving] = useState(false);
  const [regionalPricesMessage, setRegionalPricesMessage] = useState('');
  const [regionalAdForm, setRegionalAdForm] = useState({ pricing_model: 'cpm', rate_per_1000_impressions: '0', fixed_campaign_rate: '0', currency: 'USD' });
  const [regionalAdSaving, setRegionalAdSaving] = useState(false);
  const [regionalAdMessage, setRegionalAdMessage] = useState('');
  const [countryAdSelectedCode, setCountryAdSelectedCode] = useState('KG');


  // PREMIUM AND AD MANAGEMENT (OWNER ONLY)
  const [premiumAdminData, setPremiumAdminData] = useState<any>(null);
  const [premiumAdminLoading, setPremiumAdminLoading] = useState(false);
  const [premiumAdminError, setPremiumAdminError] = useState('');
  const [premiumPrices, setPremiumPrices] = useState({ month_1: '0', month_3: '0', year_1: '0' });
  const [premiumPricesSaving, setPremiumPricesSaving] = useState(false);
  const [premiumPricesMessage, setPremiumPricesMessage] = useState('');
  const [premiumGrantUserId, setPremiumGrantUserId] = useState('');
  const [premiumGrantPlan, setPremiumGrantPlan] = useState<'month_1' | 'month_3' | 'year_1'>('month_1');
  const [premiumGrantSaving, setPremiumGrantSaving] = useState(false);
  const [premiumGrantMessage, setPremiumGrantMessage] = useState('');
  const [adAdminData, setAdAdminData] = useState<any>(null);
  const [adAdminLoading, setAdAdminLoading] = useState(false);
  const [adAdminError, setAdAdminError] = useState('');
  const [adEnabled, setAdEnabled] = useState(false);
  const [adFrequency, setAdFrequency] = useState('1');
  const [adDailyLimit, setAdDailyLimit] = useState('100');
  const [adSettingsSaving, setAdSettingsSaving] = useState(false);
  const [adCreativeForm, setAdCreativeForm] = useState({ title: '', video_url: '', click_url: '', priority: '0', target_region_codes: '', target_country_codes: '' });
  const [adCreativeSaving, setAdCreativeSaving] = useState(false);
  const [adCreativeMessage, setAdCreativeMessage] = useState('');
  // SYSTEM SETTINGS OVERVIEW (OWNER ONLY)

  const [systemOverview, setSystemOverview] =
    useState<SystemOverview | null>(null);
  const [systemOverviewLoading, setSystemOverviewLoading] = useState(false);
  const [systemOverviewError, setSystemOverviewError] = useState('');
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('MiniDrama временно на техобслуживании.');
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
      throw new Error('Telegram session missing. Reopen MiniDrama.');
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
        title: '',
        description: '',
        genre: 'Drama',
        audio_language: 'Russian',
        subtitle_language: 'English',
        episodes_count: '1',
        ...(current[partnerId] || {}),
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
    const payload = { ...partnerSeriesDraft, episodes_count: Math.max(1, Number(partnerSeriesDraft.episodes_count) || 1), release_year: partnerSeriesDraft.release_year ? Number(partnerSeriesDraft.release_year) : null };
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
    setPartnerEpisodeError('');
    setPartnerEpisodeMessage('');
    setPartnerEpisodeEditingId(null);
    setPartnerEpisodeDraft({episode_number:'1', title:'', video_url:'', subtitle_url:'', duration_seconds:''});
    try {
      const result = await apiRequest(`/partner/series/${encodeURIComponent(seriesItem.id)}/episodes?partner_id=${encodeURIComponent(partnerId)}`);
      const items = Array.isArray(result.episodes) ? result.episodes : [];
      setPartnerEpisodes(items);
      const used = new Set(items.map((episode:any) => Number(episode.episode_number)));
      let next = 1;
      while (used.has(next)) next++;
      setPartnerEpisodeDraft(current => ({...current, episode_number:String(next)}));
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
      if(!partnerEpisodeSeries) throw new Error("Сначала выберите сериал партнёра.");
      const result=await apiRequest(`/partner/episodes/${episodeId}/audio-tracks?partner_id=${encodeURIComponent(partnerEpisodeSeries.partnerId)}`);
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
      if(!signed.storage_ref) throw new Error('Сервер не вернул защищённый путь к файлу.');
      setPartnerAudioDraft(v=>({...v,video_url:signed.storage_ref}));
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
      if (!signed.storage_ref) throw new Error('Сервер не вернул защищённый путь к файлу.');
      setPartnerEpisodeDraft(current => ({...current, video_url:signed.storage_ref}));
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
    const number = Number(partnerEpisodeDraft.episode_number);
    const duration = partnerEpisodeDraft.duration_seconds.trim() ? Number(partnerEpisodeDraft.duration_seconds) : null;
    if (!Number.isInteger(number) || number < 1 || number > 10000) {setPartnerEpisodeError('Номер эпизода должен быть от 1 до 10000.');return;}
    if (!partnerEpisodeDraft.title.trim() || !partnerEpisodeDraft.video_url.trim()) {setPartnerEpisodeError('Укажите название и загрузите видео или вставьте ссылку.');return;}
    if (duration !== null && (!Number.isInteger(duration) || duration < 0 || duration > 86400)) {setPartnerEpisodeError('Проверьте длительность эпизода.');return;}
    setPartnerEpisodeSaving(true); setPartnerEpisodeError(''); setPartnerEpisodeMessage('');
    const payload = {episode_number:number,title:partnerEpisodeDraft.title.trim(),video_url:partnerEpisodeDraft.video_url.trim(),subtitle_url:partnerEpisodeDraft.subtitle_url.trim(),duration_seconds:duration};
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
      episode_number:String(episode.episode_number || 1),title:episode.title || '',
      video_url:episode.video_url || '',subtitle_url:episode.subtitle_url || '',
      duration_seconds:episode.duration_seconds == null ? '' : String(episode.duration_seconds)
    });
    setPartnerEpisodeFile(null);
    setPartnerEpisodeError('');setPartnerEpisodeMessage('');
  };

  const deletePartnerEpisode = async (episode:any) => {
    if (!partnerEpisodeSeries || !window.confirm(`Удалить эпизод ${episode.episode_number}: «${episode.title}»?`)) return;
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
      setPartnerTeamMessage('Приглашение отправлено. Пользователь увидит его в своём профиле MiniDrama.');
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

  const loadPlatformPremiumShare = async () => {
    try {
      const result = await apiRequest('/admin/platform-revenue-rules');
      const active = (Array.isArray(result.rules) ? result.rules : [])
        .find((rule:any) => rule.revenue_type === 'premium' && rule.is_active);
      setPlatformPremiumShareDraft(active ? String(active.share_percent) : '40');
    } catch (error:any) {
      setPlatformPremiumShareMessage(error.message || 'Не удалось загрузить долю Premium-фонда.');
    }
  };

  const savePlatformPremiumShare = async () => {
    const share = Number(platformPremiumShareDraft);
    if (!Number.isFinite(share) || share < 0 || share > 100) {
      setPlatformPremiumShareMessage('Укажите долю партнёров от 0 до 100%.');
      return;
    }
    setPlatformPremiumShareBusy(true);
    setPlatformPremiumShareMessage('');
    try {
      const result = await apiRequest('/admin/platform-revenue-rules', {
        method: 'PUT',
        body: JSON.stringify({ premium_share_percent: share })
      });
      setPlatformPremiumShareMessage(
        `Сохранено: партнёрам ${share}%, платформе ${100 - share}%.`
      );
    } catch (error:any) {
      setPlatformPremiumShareMessage(error.message || 'Не удалось сохранить распределение Premium.');
    } finally {
      setPlatformPremiumShareBusy(false);
    }
  };

  const loadPartnerRevenueRules = async (partnerId:string) => {
    try {
      const result=await apiRequest(`/admin/partners/${encodeURIComponent(partnerId)}/revenue-rules`);
      const rules=Array.isArray(result.rules)?result.rules:[];
      const active=rules.filter((rule:any)=>rule.is_active);
      const advertising=active.find((rule:any)=>rule.revenue_type==='advertising');
      const premium=active.find((rule:any)=>rule.revenue_type==='premium');
      setPartnerRevenueDrafts(current=>({
        ...current,
        [partnerId]:{
          advertising:advertising ? String(advertising.share_percent) : '',
          premium:premium ? String(premium.share_percent) : ''
        }
      }));
    } catch(error:any) {
      setPartnerAdminError(error.message || 'Не удалось загрузить действующие доли дохода.');
    }
  };

  const savePartnerRevenueRules = async (partnerId:string) => {
    const draft=partnerRevenueDrafts[partnerId] || {advertising:'',premium:''};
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
    void loadPlatformPremiumShare();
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

  const refreshPremiumStatus = async () => {
    try {
      const result = await apiRequest('/premium/me');
      setPremiumStatus(result);
      if (result.region) setUserRegion(result.region);
    } catch (error) { console.error('Premium status check failed', error); }
  };

  const saveUserCountry = async () => {
    if (!countrySelection) return;
    setCountrySaving(true); setCountryMessage('');
    try {
      const result = await apiRequest('/region/me', { method: 'PUT', body: JSON.stringify({ country_code: countrySelection }) });
      setUserRegion(result); setCountryMessage('Страна сохранена. Региональные цены обновлены.');
      await refreshPremiumStatus();
    } catch (error: any) { setCountryMessage(error.message || 'Не удалось сохранить страну.'); }
    finally { setCountrySaving(false); }
  };

  const openRegionalPricing = async () => {
    setRegionalPricesMessage('');
    const result = await apiRequest('/admin/regional-pricing');
    setRegionalAdminData(result);
    const countryCode = result.countries?.some((item: any) => item.country_code === countryAdSelectedCode) ? countryAdSelectedCode : (result.countries?.[0]?.country_code || 'KG');
    setCountryAdSelectedCode(countryCode);
    const countryRate = (result.country_ad_rates || []).find((item: any) => item.country_code === countryCode);
    setRegionalAdForm({ pricing_model: countryRate?.pricing_model || 'cpm', rate_per_1000_impressions: String(countryRate?.rate_per_1000_impressions ?? 0), fixed_campaign_rate: String(countryRate?.fixed_campaign_rate ?? 0), currency: countryRate?.currency || 'USD' });
    const code = result.regions?.some((r: any) => r.region_code === regionalSelectedCode) ? regionalSelectedCode : (result.regions?.[0]?.region_code || 'default');
    setRegionalSelectedCode(code);
    const rows = (result.premium_prices || []).filter((p: any) => p.region_code === code);
    setRegionalPriceForm({
      month_1: String(rows.find((p: any) => p.plan_code === 'month_1')?.amount_stars ?? 0),
      month_3: String(rows.find((p: any) => p.plan_code === 'month_3')?.amount_stars ?? 0),
      year_1: String(rows.find((p: any) => p.plan_code === 'year_1')?.amount_stars ?? 0)
    });
  };

  const selectRegionalAdGroup = (code: string) => {
    setRegionalSelectedCode(code);
    const rate = (regionalAdminData?.ad_rates || []).find((item: any) => item.region_code === code);
    setRegionalAdForm({
      pricing_model: rate?.pricing_model || 'cpm',
      rate_per_1000_impressions: String(rate?.rate_per_1000_impressions ?? 0),
      fixed_campaign_rate: String(rate?.fixed_campaign_rate ?? 0),
      currency: rate?.currency || 'USD'
    });
  };

  const saveRegionalAdRate = async () => {
    const cpm = Number(regionalAdForm.rate_per_1000_impressions);
    const fixed = Number(regionalAdForm.fixed_campaign_rate);
    if (![cpm, fixed].every(value => Number.isFinite(value) && value >= 0)) {
      setRegionalAdMessage('Укажи корректные неотрицательные суммы.'); return;
    }
    setRegionalAdSaving(true); setRegionalAdMessage('');
    try {
      await apiRequest('/admin/regional-pricing/ads', {
        method: 'PUT',
        body: JSON.stringify({
          region_code: regionalSelectedCode,
          pricing_model: regionalAdForm.pricing_model,
          rate_per_1000_impressions: cpm,
          fixed_campaign_rate: fixed,
          currency: regionalAdForm.currency
        })
      });
      setRegionalAdMessage('Рекламный тариф сохранён.');
      await openRegionalPricing();
      selectRegionalAdGroup(regionalSelectedCode);
    } catch (error: any) { setRegionalAdMessage(error.message || 'Не удалось сохранить тариф.'); }
    finally { setRegionalAdSaving(false); }
  };

  const selectCountryAdRate = (code: string) => {
    setCountryAdSelectedCode(code);
    const rate = (regionalAdminData?.country_ad_rates || []).find((item: any) => item.country_code === code);
    setRegionalAdForm({
      pricing_model: rate?.pricing_model || 'cpm',
      rate_per_1000_impressions: String(rate?.rate_per_1000_impressions ?? 0),
      fixed_campaign_rate: String(rate?.fixed_campaign_rate ?? 0),
      currency: rate?.currency || 'USD'
    });
  };

  const saveCountryAdRate = async () => {
    const cpm = Number(regionalAdForm.rate_per_1000_impressions);
    const fixed = Number(regionalAdForm.fixed_campaign_rate);
    if (![cpm, fixed].every(value => Number.isFinite(value) && value >= 0)) {
      setRegionalAdMessage('Укажи корректные неотрицательные суммы.'); return;
    }
    setRegionalAdSaving(true); setRegionalAdMessage('');
    try {
      await apiRequest('/admin/regional-pricing/ads/country', {
        method: 'PUT',
        body: JSON.stringify({
          country_code: countryAdSelectedCode,
          pricing_model: regionalAdForm.pricing_model,
          rate_per_1000_impressions: cpm,
          fixed_campaign_rate: fixed,
          currency: regionalAdForm.currency
        })
      });
      setRegionalAdMessage('Тариф страны сохранён.');
      await openRegionalPricing();
      selectCountryAdRate(countryAdSelectedCode);
    } catch (error: any) { setRegionalAdMessage(error.message || 'Не удалось сохранить тариф страны.'); }
    finally { setRegionalAdSaving(false); }
  };

  const selectRegionalPricingGroup = (code: string) => {
    setRegionalSelectedCode(code);
    const rows = (regionalAdminData?.premium_prices || []).filter((p: any) => p.region_code === code);
    setRegionalPriceForm({
      month_1: String(rows.find((p: any) => p.plan_code === 'month_1')?.amount_stars ?? 0),
      month_3: String(rows.find((p: any) => p.plan_code === 'month_3')?.amount_stars ?? 0),
      year_1: String(rows.find((p: any) => p.plan_code === 'year_1')?.amount_stars ?? 0)
    });
  };

  const saveRegionalPremiumPrices = async () => {
    const values = { month_1: Number(regionalPriceForm.month_1), month_3: Number(regionalPriceForm.month_3), year_1: Number(regionalPriceForm.year_1) };
    if (Object.values(values).some(value => !Number.isInteger(value) || value < 0 || value > 100000000)) { setRegionalPricesMessage('Укажи целые неотрицательные суммы в Telegram Stars.'); return; }
    setRegionalPricesSaving(true); setRegionalPricesMessage('');
    try {
      await apiRequest('/admin/regional-pricing/premium', { method: 'PUT', body: JSON.stringify({ region_code: regionalSelectedCode, ...values }) });
      setRegionalPricesMessage('Региональные цены сохранены.');
      await openRegionalPricing();
    } catch (error: any) { setRegionalPricesMessage(error.message || 'Не удалось сохранить цены.'); }
    finally { setRegionalPricesSaving(false); }
  };

  const startPremiumPurchase = async (planCode: 'month_1' | 'month_3' | 'year_1') => {
    setPremiumLoading(true); setPremiumPurchaseError('');
    try {
      const result = await apiRequest('/premium/invoice', { method: 'POST', body: JSON.stringify({ plan_code: planCode }) });
      const webApp = window.Telegram?.WebApp;
      if (webApp?.openInvoice) {
        webApp.openInvoice(result.invoice_url, (status: string) => {
          if (status === 'paid') void refreshPremiumStatus();
        });
      } else if (result.invoice_url) {
        window.open(result.invoice_url, '_blank', 'noopener,noreferrer');
      }
    } catch (error: any) { setPremiumPurchaseError(error.message || 'Не удалось создать счёт'); }
    finally { setPremiumLoading(false); }
  };
  const openPremiumManagement = async () => {
    setAdminSection('premium'); setPremiumAdminLoading(true); setPremiumAdminError(''); setPremiumPricesMessage('');
    try {
      const [overview, pricing] = await Promise.all([
        apiRequest('/admin/premium'),
        apiRequest('/admin/premium/prices'),
        openRegionalPricing()
      ]);
      setPremiumAdminData(overview);
      setPremiumPrices({
        month_1: String(pricing.prices?.month_1 ?? 0),
        month_3: String(pricing.prices?.month_3 ?? 0),
        year_1: String(pricing.prices?.year_1 ?? 0)
      });
    } catch (error: any) { setPremiumAdminError(error.message || 'Не удалось загрузить Premium'); }
    finally { setPremiumAdminLoading(false); }
  };

  const revokePremiumSubscription = async (subscriptionId: number, telegramUserId: string) => {
    if (!window.confirm(`Отозвать Premium у пользователя Telegram ID ${telegramUserId}? Действие сразу отключит доступ.`)) return;
    setPremiumGrantMessage('');
    try {
      await apiRequest('/admin/premium/revoke', {
        method: 'POST',
        body: JSON.stringify({ subscription_id: subscriptionId })
      });
      setPremiumGrantMessage(`Premium отозван у пользователя ${telegramUserId}.`);
      await openPremiumManagement();
    } catch (error: any) {
      setPremiumGrantMessage(error.message || 'Не удалось отозвать Premium.');
    }
  };

  const grantPremiumToUser = async () => {
    const telegramId = premiumGrantUserId.trim();
    if (!/^\\d+$/.test(telegramId)) {
      setPremiumGrantMessage('Введи корректный Telegram ID пользователя.');
      return;
    }
    setPremiumGrantSaving(true);
    setPremiumGrantMessage('');
    try {
      const result = await apiRequest('/admin/premium/grant', {
        method: 'POST',
        body: JSON.stringify({ telegram_user_id: telegramId, plan_code: premiumGrantPlan })
      });
      setPremiumGrantMessage(`Premium ${result.action === 'extended' ? 'продлён' : 'выдан'}. Действует до ${new Date(result.expires_at).toLocaleString()}.`);
      setPremiumGrantUserId('');
      await openPremiumManagement();
    } catch (error: any) {
      setPremiumGrantMessage(error.message || 'Не удалось выдать Premium.');
    } finally {
      setPremiumGrantSaving(false);
    }
  };

  const savePremiumPrices = async () => {
    const values = {
      month_1: Number(premiumPrices.month_1),
      month_3: Number(premiumPrices.month_3),
      year_1: Number(premiumPrices.year_1)
    };
    if (Object.values(values).some(value => !Number.isInteger(value) || value < 0 || value > 100000000)) {
      setPremiumPricesMessage('Укажи целые неотрицательные суммы в Telegram Stars.');
      return;
    }
    setPremiumPricesSaving(true); setPremiumPricesMessage('');
    try {
      await apiRequest('/admin/premium/prices', { method: 'PUT', body: JSON.stringify(values) });
      setPremiumPricesMessage('Цены Premium успешно сохранены.');
    } catch (error: any) {
      setPremiumPricesMessage(error.message || 'Не удалось сохранить цены.');
    } finally { setPremiumPricesSaving(false); }
  };

  const openAdManagement = async () => {
    setAdminSection('ads'); setAdAdminLoading(true); setAdAdminError('');
    try {
      const [settings, creatives, analytics, regions] = await Promise.all([apiRequest('/admin/ads/settings'), apiRequest('/admin/ads/creatives'), apiRequest('/admin/ads/analytics'), apiRequest('/admin/regional-pricing')]);
      setRegionalAdminData(regions);
      const initialRegion = regions.regions?.[0]?.region_code || 'default';
      setRegionalSelectedCode(initialRegion);
      const initialRate = (regions.ad_rates || []).find((item: any) => item.region_code === initialRegion);
      setRegionalAdForm({ pricing_model: initialRate?.pricing_model || 'cpm', rate_per_1000_impressions: String(initialRate?.rate_per_1000_impressions ?? 0), fixed_campaign_rate: String(initialRate?.fixed_campaign_rate ?? 0), currency: initialRate?.currency || 'USD' });
      setAdAdminData({ settings: settings.settings, creatives: creatives.creatives || [], impressions: analytics.impressions || [], summary: analytics.summary || null });
      setAdEnabled(Boolean(settings.settings?.enabled));
      setAdFrequency(String(settings.settings?.frequency_episodes ?? 1));
      setAdDailyLimit(String(settings.settings?.daily_limit_per_user ?? 100));
    } catch (error: any) { setAdAdminError(error.message || 'Не удалось загрузить рекламу'); }
    finally { setAdAdminLoading(false); }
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

  const createAdCreative = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdCreativeSaving(true); setAdCreativeMessage('');
    try {
      await apiRequest('/admin/ads/creatives', {
        method: 'POST',
        body: JSON.stringify({
          ...adCreativeForm,
          priority: Number(adCreativeForm.priority) || 0,
          target_region_codes: adCreativeForm.target_region_codes.split(',').map(code => code.trim()).filter(Boolean),
          target_country_codes: adCreativeForm.target_country_codes.split(',').map(code => code.trim().toUpperCase()).filter(Boolean)
        })
      });
      setAdCreativeForm({ title: '', video_url: '', click_url: '', priority: '0', target_region_codes: '', target_country_codes: '' });
      setAdCreativeMessage('Рекламный ролик добавлен как черновик.');
      await openAdManagement();
    } catch (error: any) {
      setAdCreativeMessage(error.message || 'Не удалось добавить ролик.');
    } finally { setAdCreativeSaving(false); }
  };

  const updateAdCreativeStatus = async (id: number, status: 'draft' | 'active' | 'paused') => {
    try {
      await apiRequest(`/admin/ads/creatives/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      await openAdManagement();
    } catch (error: any) { setAdCreativeMessage(error.message || 'Не удалось изменить статус ролика.'); }
  };

  const deleteAdCreative = async (id: number, title: string) => {
    if (!window.confirm(`Удалить рекламный ролик «${title}»?`)) return;
    try {
      await apiRequest(`/admin/ads/creatives/${id}`, { method: 'DELETE' });
      setAdCreativeMessage('Рекламный ролик удалён.');
      await openAdManagement();
    } catch (error: any) { setAdCreativeMessage(error.message || 'Не удалось удалить ролик.'); }
  };
  useEffect(() => {
    if (authStatus === 'verified') void refreshPremiumStatus();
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
      setMaintenanceMessage(value.message || 'MiniDrama временно на техобслуживании.');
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

    const catalogSeries = (data || []).filter((item: any) =>
      ['published', 'coming_soon', 'completed'].includes(
        String(item.status || 'published').trim().toLowerCase()
      )
    );
    setSeries(catalogSeries.map(mapSeries));
    setLoading(false);
  };

  const loadPopularSeries = async () => {
    try {
      const result = await apiRequest('/catalog/popular');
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

  // LOAD GENRES

  useEffect(() => {
    let active = true;

    const loadGenres = async () => {
      const { data, error } = await supabase
        .from('series')
        .select('genre');

      if (error) {
        console.error('Genres loading error:', error);
        return;
      }

      if (!active) return;

      const uniqueGenres = [
        ...new Set(
          (data || [])
            .filter((item: any) =>
              ['published', 'coming_soon', 'completed'].includes(
                String(item.status || 'published').trim().toLowerCase()
              )
            )
            .map((item: any) => item.genre?.trim())
            .filter(Boolean)
        )
      ].sort((a, b) => a.localeCompare(b));

      setGenres(['All', ...uniqueGenres]);
    };

    loadGenres();

    return () => {
      active = false;
    };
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
    const confirmed = window.confirm('Настроить Telegram webhook для MiniDrama? Это включит получение подтверждений оплаты Stars.');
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

    setSeriesForm({
      title: item.title || '',
      description: item.description || '',
      poster_url: item.poster_url || '',
      episodes_count: String(item.episodes_count || 1),
      language: item.language || 'Drama',
      genre: item.genre || 'Drama',
      audio_language: item.audio_language || 'Russian',
      subtitle_language: item.subtitle_language || 'English',
      release_year: item.release_year != null ? String(item.release_year) : '',
      rating: item.rating != null ? String(item.rating) : '',
      status: item.status || 'published',
      country: item.country || '',
      age_rating: item.age_rating || '',
      is_premium: item.is_premium ?? false
    });

    setSeriesMessage('');
    setSeriesError('');
  };

  const resetSeriesForm = () => {
    setEditingSeriesId('');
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
        'Please open MiniDrama through Telegram to save favorites.'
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

  const sendPartnerWatchHeartbeat = async (
    playbackPosition: number,
    isPlaying: boolean
  ) => {
    const activeSession = partnerWatchSession.current;
    if (!activeSession) return;
    if (partnerHeartbeatBusy.current) {
      pendingPartnerHeartbeat.current = { position: playbackPosition, playing: isPlaying };
      return;
    }
    partnerHeartbeatBusy.current = true;
    try {
      await apiRequest('/partner-watch-sessions/heartbeat', {
        method: 'POST',
        body: JSON.stringify({
          session_id: activeSession.id,
          playback_position: Math.max(0, playbackPosition),
          is_playing: isPlaying
        })
      });
      lastPartnerHeartbeatPosition.current = playbackPosition;
    } catch (error) {
      console.error('Partner watch heartbeat failed:', error);
    } finally {
      partnerHeartbeatBusy.current = false;
      const pending = pendingPartnerHeartbeat.current;
      pendingPartnerHeartbeat.current = null;
      if (pending && partnerWatchSession.current?.id === activeSession.id) {
        void sendPartnerWatchHeartbeat(pending.position, pending.playing);
      }
    }
  };

  const startPartnerWatchSession = async () => {
    if (
      authStatus !== 'verified' ||
      !selected ||
      !videoUrl ||
      episodeLoading
    ) return;

    const sessionKey = `${selected.id}:${episode}`;
    if (partnerWatchSession.current?.key === sessionKey) {
      await sendPartnerWatchHeartbeat(videoRef.current?.currentTime || 0, true);
      return;
    }
    if (partnerWatchSessionStarting.current) return;

    partnerWatchSessionStarting.current = true;
    partnerWatchSession.current = null;
    lastPartnerHeartbeatPosition.current = videoRef.current?.currentTime || 0;
    try {
      const result = await apiRequest('/partner-watch-sessions/start', {
        method: 'POST',
        body: JSON.stringify({
          series_id: selected.id,
          episode_number: episode
        })
      });
      if (result?.tracked && result?.session_id) {
        partnerWatchSession.current = {
          key: sessionKey,
          id: String(result.session_id)
        };
        await sendPartnerWatchHeartbeat(videoRef.current?.currentTime || 0, true);
      }
    } catch (error) {
      console.error('Partner watch session start failed:', error);
    } finally {
      partnerWatchSessionStarting.current = false;
    }
  };

  const handlePartnerWatchProgress = (
    event: SyntheticEvent<HTMLVideoElement>
  ) => {
    const video = event.currentTarget;
    const currentPosition = video.currentTime;
    if (
      partnerWatchSession.current &&
      !video.paused &&
      Math.abs(currentPosition - lastPartnerHeartbeatPosition.current) >= 10
    ) {
      void sendPartnerWatchHeartbeat(currentPosition, true);
    }
  };

  const finishPartnerWatchSession = (
    event: SyntheticEvent<HTMLVideoElement>
  ) => {
    void sendPartnerWatchHeartbeat(event.currentTarget.currentTime, false);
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
      (genre === 'All' || s.genre === genre) &&
      s.title.toLowerCase().includes(query.trim().toLowerCase()) &&
      (countryFilter === 'All' || s.country === countryFilter) &&
      (yearFilter === 'All' || String(s.releaseYear || '') === yearFilter) &&
      (audioFilter === 'All' || s.audioLanguage === audioFilter) &&
      (subtitleFilter === 'All' || s.subtitleLanguage === subtitleFilter)
    );

    return filtered.sort((a, b) => {
      if (catalogSort === 'rating') return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      if (catalogSort === 'title') return a.title.localeCompare(b.title);
      return (b.releaseYear || 0) - (a.releaseYear || 0) || a.title.localeCompare(b.title);
    });
  }, [series, tab, genre, query, favorites, countryFilter, yearFilter, audioFilter, subtitleFilter, catalogSort]);

  // LOAD EPISODE

  const loadEpisode = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    completedEpisodeForAd.current = false;
    setEpisodeLoading(true);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    let episodeMetadata:any;
    try {
      episodeMetadata = await apiRequest(`/series/${encodeURIComponent(seriesId)}/episodes/${episodeNumber}/metadata`);
    } catch (error) {
      console.error('Episode metadata loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setEpisode(episodeNumber);
    setCurrentEpisodeId(Number(episodeMetadata.id));
    setCurrentEpisodePremium(Boolean(episodeMetadata.is_premium));
    setCommentScope('series');
    setCommentDraft('');
    setAudioTracks([]);
    setSelectedAudioLanguage('');
    setAudioMenuOpen(false);
    try {
      const playback = await apiRequest(`/episodes/${episodeMetadata.id}/playback`);
      setCurrentEpisodePremium(Boolean(playback.is_premium));
      const tracks = Array.isArray(playback.audio_tracks) ? playback.audio_tracks : [];
      setAudioTracks(tracks);
      const preferred = tracks.find((track: any) => track.language_code === preferredAudioLanguage) || tracks.find((track: any) => track.is_default) || tracks.find((track: any) => track.language_code === 'ru') || tracks[0];
      setVideoUrl(preferred?.video_url || playback.video_url || '');
      setSubtitleUrl(preferred?.subtitle_url || playback.subtitle_url || '');
      if (preferred) setSelectedAudioLanguage(preferred.language_code);
    } catch (playbackError) {
      console.error('Secure playback loading failed:', playbackError);
      setVideoUrl('');
      setSubtitleUrl('');
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    await loadWatchHistory(seriesId, episodeNumber);
    if (commentScope === 'episode') {
      await loadComments('episode', seriesId, Number(episodeMetadata.id));
    }
    setEpisodeLoading(false);
  };

  // OPEN SERIES

  const open = async (s: Series, episodeNumber = 1) => {
    completedEpisodeForAd.current = false;
    setPremiumEpisodeNumbers([]);
    setSelected(s);
    setEpisode(episodeNumber);
    try {
      const premiumStatus = await apiRequest(`/series/${encodeURIComponent(s.id)}/episodes/premium-status`);
      setPremiumEpisodeNumbers(Array.isArray(premiumStatus.items) ? premiumStatus.items.filter((item: any) => item.is_premium).map((item: any) => Number(item.episode_number)) : []);
    } catch (premiumListError) {
      console.warn('Unable to load Premium episode markers:', premiumListError);
    }
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(true);
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    let episodeMetadata:any;
    try {
      episodeMetadata = await apiRequest(`/series/${encodeURIComponent(s.id)}/episodes/${episodeNumber}/metadata`);
    } catch (error) {
      console.error('Episode metadata loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setCurrentEpisodeId(Number(episodeMetadata.id));
    setCurrentEpisodePremium(Boolean(episodeMetadata.is_premium));
    setAudioTracks([]);
    setSelectedAudioLanguage('');
    setAudioMenuOpen(false);
    try {
      const playback = await apiRequest(`/episodes/${episodeMetadata.id}/playback`);
      setCurrentEpisodePremium(Boolean(playback.is_premium));
      const tracks = Array.isArray(playback.audio_tracks) ? playback.audio_tracks : [];
      setAudioTracks(tracks);
      const preferred = tracks.find((track: any) => track.language_code === preferredAudioLanguage) || tracks.find((track: any) => track.is_default) || tracks.find((track: any) => track.language_code === 'ru') || tracks[0];
      setVideoUrl(preferred?.video_url || playback.video_url || '');
      setSubtitleUrl(preferred?.subtitle_url || playback.subtitle_url || '');
      if (preferred) setSelectedAudioLanguage(preferred.language_code);
    } catch (playbackError) {
      console.error('Secure playback loading failed:', playbackError);
      setVideoUrl('');
      setSubtitleUrl('');
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }
    await loadComments('series', s.id, Number(episodeMetadata.id));

    await loadWatchHistory(s.id, episodeNumber);
    setEpisodeLoading(false);
  };

  // CLOSE SERIES

  const closeSeries = () => {
    if (selected && videoRef.current) {
      void saveWatchHistory(
        selected.id,
        episode,
        videoRef.current.currentTime
      );
    }

    setSelected(null);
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
        <p>{t('accessManagement')} · MiniDrama</p>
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
        Back to Admin Panel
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

          <label>{t('posterLink')}</label>
          <input
            type="url"
            value={seriesForm.poster_url}
            onChange={event => updateSeriesField('poster_url', event.target.value)}
            placeholder="https://..."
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

          <label>{t('genre')}</label>
          <input
            value={seriesForm.genre}
            onChange={event => updateSeriesField('genre', event.target.value)}
            placeholder="Drama"
          />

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

          <label>{t('status')}</label>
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
            placeholder="South Korea"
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
                onClick={() => startEditSeries(item)}
              >
                <Edit3 size={17} />
              </button>

              {adminInfo?.role === 'owner' && (
                <button
                  className="admin-delete"
                  aria-label={`Delete ${item.title}`}
                  disabled={deletingSeriesId === item.id}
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
            <h2>Партнёры MiniDrama</h2>
            <p>Заявки, статусы партнёров и участники команд.</p>
          </div>
          <div className="admin-card" style={{marginBottom:20}}>
            <div className="admin-card-head"><Wallet size={20}/><b>Распределение Premium-дохода</b></div>
            <p className="muted">Доля от фактически полученного Premium-дохода, направляемая в общий фонд партнёров. Фонд распределяется по квалифицированным просмотрам от 60 секунд.</p>
            <label>Доля партнёров, %<input type="number" min="0" max="100" step="1" value={platformPremiumShareDraft} onChange={event=>setPlatformPremiumShareDraft(event.target.value)} /></label>
            <div className="admin-detail"><span>Партнёрам</span><b>{Number(platformPremiumShareDraft)||0}%</b></div>
            <div className="admin-detail"><span>MiniDrama</span><b>{Math.max(0,100-(Number(platformPremiumShareDraft)||0))}%</b></div>
            <button type="button" className="secondary wide" onClick={()=>void savePlatformPremiumShare()} disabled={platformPremiumShareBusy}>{platformPremiumShareBusy?'Сохраняем...':'Сохранить распределение'}</button>
            {platformPremiumShareMessage && <p className="admin-message">{platformPremiumShareMessage}</p>}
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
                  <p className="muted">Рекламная доля настраивается отдельно для каждого партнёра. Premium распределяется из общего фонда платформы по квалифицированным просмотрам.</p>
                  <label>Доля от рекламы, %<input type="number" min="0" max="100" step="0.01" value={(partnerRevenueDrafts[partner.id] || {advertising:'',premium:''}).advertising} onChange={e=>setPartnerRevenueDrafts(v=>({...v,[partner.id]:{...(v[partner.id] || {advertising:'',premium:''}),advertising:e.target.value}}))} placeholder="Например, 50" /></label>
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

        {isOwner && (
          <div className="admin-card" style={{ marginBottom: 22 }}>
            <div className="admin-card-head"><ShieldCheck size={20} /><b>Telegram и оплата Stars</b></div>
            <p className="muted">Проверка соединения бота с MiniDrama и получение подтверждений платежей.</p>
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
                        <b>{item.action.replaceAll('_', ' ')}</b>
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

    if (adminSection === 'premium' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}><ArrowLeft size={18} /> Назад в админ-панель</button>
          <div className="admin-heading premium-admin-heading"><div className="admin-avatar premium-avatar"><Crown size={32} /></div><span className="eyebrow">УПРАВЛЕНИЕ ПОДПИСКАМИ</span><h2>MiniDrama Premium</h2><p>Подписчики, сроки действия и история платежей Telegram Stars</p></div>
          {premiumAdminLoading && <div className="empty">{t('loadingPremium')}</div>}
          {premiumAdminError && <div className="admin-message error">{premiumAdminError}</div>}
          <div className="admin-card premium-pricing-card">
            <div className="admin-card-head"><Globe2 size={20} /><b>{t('regionalPremiumPrices')}</b></div>
            <p className="muted">{t('setStarPrices')}</p>
            {regionalAdminData && <>
              <label>{t('region')}
                <select value={regionalSelectedCode} onChange={e => selectRegionalPricingGroup(e.target.value)}>
                  {(regionalAdminData.regions || []).map((region: any) => <option key={region.region_code} value={region.region_code}>{region.name}</option>)}
                </select>
              </label>
              <div className="admin-form">
                <label>1 месяц · ⭐<input type="number" min="0" step="1" value={regionalPriceForm.month_1} onChange={e => setRegionalPriceForm(v => ({ ...v, month_1: e.target.value }))} /></label>
                <label>3 месяца · ⭐<input type="number" min="0" step="1" value={regionalPriceForm.month_3} onChange={e => setRegionalPriceForm(v => ({ ...v, month_3: e.target.value }))} /></label>
                <label>12 месяцев · ⭐<input type="number" min="0" step="1" value={regionalPriceForm.year_1} onChange={e => setRegionalPriceForm(v => ({ ...v, year_1: e.target.value }))} /></label>
                <button className="primary" type="button" disabled={regionalPricesSaving} onClick={() => void saveRegionalPremiumPrices()}>{regionalPricesSaving ? 'Сохранение...' : 'Сохранить региональные цены'}</button>
              </div>
              <small className="muted">Стран в группе: {(regionalAdminData.countries || []).filter((country: any) => country.region_code === regionalSelectedCode).length}</small>
            </>}
            {regionalPricesMessage && <div className="admin-message">{regionalPricesMessage}</div>}
          </div>
          <div className="admin-card premium-pricing-card">
            <div className="admin-card-head"><Users size={20} /><b>{t('grantPremium')}</b></div>
            <p className="muted">Укажи Telegram ID пользователя и срок подписки. Если Premium уже активен, новый срок добавится к текущей дате окончания.</p>
            <div className="admin-form">
              <label>Telegram ID пользователя<input type="text" inputMode="numeric" placeholder="Например, 123456789" value={premiumGrantUserId} onChange={e => setPremiumGrantUserId(e.target.value)} /></label>
              <label>Срок Premium<select value={premiumGrantPlan} onChange={e => setPremiumGrantPlan(e.target.value as 'month_1' | 'month_3' | 'year_1')}><option value="month_1">1 месяц</option><option value="month_3">3 месяца</option><option value="year_1">12 месяцев</option></select></label>
              <button className="primary" type="button" disabled={premiumGrantSaving || !premiumGrantUserId.trim()} onClick={() => void grantPremiumToUser()}>{premiumGrantSaving ? 'Обработка...' : 'Выдать Premium'}</button>
            </div>
            {premiumGrantMessage && <div className="admin-message">{premiumGrantMessage}</div>}
          </div>
          {premiumAdminData && <>
            <div className="admin-grid">
              <div className="admin-feature premium-feature"><Crown size={24} /><b>{premiumAdminData.active_subscribers ?? 0}</b><span>{t('activeSubscribers')}</span></div>
              <div className="admin-feature"><Users size={24} /><b>{premiumAdminData.subscriptions?.length ?? 0}</b><span>{t('subscriptionRecords')}</span></div>
              <div className="admin-feature"><ShieldCheck size={24} /><b>{premiumAdminData.payments?.length ?? 0}</b><span>{t('paymentHistory')}</span></div>
            </div>
            <div className="admin-list-heading"><h3>{t('subscriptions')}</h3><button className="icon-btn" onClick={() => void openPremiumManagement()}><RefreshCw size={16} /> Обновить</button></div>
            {(premiumAdminData.subscriptions || []).length === 0 ? <div className="empty">{t('noSubscriptions')}</div> : premiumAdminData.subscriptions.map((item: any) => <div className="admin-card premium-admin-row" key={item.id}><div className="admin-card-head"><Crown size={18} /><b>Telegram ID: {item.telegram_user_id}</b><span className="admin-role">{item.status}</span></div><p>Тариф: {item.plan_code} · Истекает: {item.expires_at ? new Date(item.expires_at).toLocaleString() : 'Не указано'}</p><small className="muted">Источник: {item.payment_provider} · Создано: {item.created_at ? new Date(item.created_at).toLocaleString() : 'неизвестно'}</small>{item.status === 'active' && item.expires_at && new Date(item.expires_at).getTime() > Date.now() && <button className="icon-btn danger" type="button" onClick={() => void revokePremiumSubscription(item.id, item.telegram_user_id)}><Trash2 size={16} /> {t('revokePremium')}</button>}</div>)}
            <div className="admin-list-heading"><h3>{t('recentPayments')}</h3></div>
            {(premiumAdminData.payments || []).length === 0 ? <div className="empty">{t('noPayments')}</div> : premiumAdminData.payments.slice(0, 30).map((item: any) => <div className="admin-card" key={item.id}><div className="admin-card-head"><ShieldCheck size={18} /><b>{item.amount} ⭐</b><span className="admin-role">{item.status}</span></div><small className="muted">Telegram ID: {item.telegram_user_id} · {item.plan_code} · {item.paid_at ? new Date(item.paid_at).toLocaleString() : ''}</small></div>)}
          </>}
          <div className="admin-note"><ShieldCheck size={18} />Ручная выдача и продление доступны только владельцу MiniDrama. Платные подписки продолжают обрабатываться через Telegram Stars.</div>
        </section>
      );
    }

    if (adminSection === 'ads' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn admin-back-button" onClick={() => setAdminSection('main')}><ArrowLeft size={18} /> Назад в админ-панель</button>
          <div className="admin-heading"><div className="admin-avatar"><Megaphone size={32} /></div><span className="eyebrow">{t('adsEyebrow')}</span><h2>{t('adsPage')}</h2><p>{t('adSubtitle')}</p></div>
          {adAdminLoading && <div className="empty">{t('loadingAds')}</div>}
          {adAdminError && <div className="admin-message error">{adAdminError}</div>}
          {adAdminData && <>
            <div className="admin-card">
              <div className="admin-card-head"><Settings size={20} /><b>{t('adSettings')}</b></div>
              <label className="admin-toggle-row"><span><b>{t('adEnabledLabel')}</b><small className="muted">{t('freeAdUsers')}</small></span><input type="checkbox" checked={adEnabled} onChange={e => setAdEnabled(e.target.checked)} /></label>
              <label>Показывать рекламу каждые N эпизодов<input type="number" min="1" max="20" step="1" value={adFrequency} onChange={e => setAdFrequency(e.target.value)} /></label>
              <label>{t('dailyAdLimit')}<input type="number" min="1" max="100" step="1" value={adDailyLimit} onChange={e => setAdDailyLimit(e.target.value)} /></label>
              <button className="primary" type="button" disabled={adSettingsSaving} onClick={() => void saveAdSettings()}>{adSettingsSaving ? t('saving') : t('saveAdSettings')}</button>
            </div>
            <div className="admin-card">
              <div className="admin-card-head"><Globe2 size={20} /><b>{t('regionalAdRates')}</b></div>
              <p className="muted">{t('regionalAdDescription')}</p>
              {regionalAdminData && <>
                <label>Регион
                  <select value={regionalSelectedCode} onChange={e => selectRegionalAdGroup(e.target.value)}>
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
                  <button className="primary" type="button" disabled={regionalAdSaving} onClick={() => void saveRegionalAdRate()}>{regionalAdSaving ? t('saving') : t('saveAdRate')}</button>
                </div>
                <div className="admin-divider" />
                <h4>{t('countryRate')}</h4>
                <p className="muted">{t('countryRatePriority')}</p>
                <label>{t('country')}
                  <select value={countryAdSelectedCode} onChange={e => selectCountryAdRate(e.target.value)}>
                    {(regionalAdminData.countries || []).map((country: any) => <option key={country.country_code} value={country.country_code}>{country.country_name} ({country.country_code})</option>)}
                  </select>
                </label>
                <div className="admin-form">
                  <label>Цена за 1000 показов<input type="number" min="0" step="0.01" value={regionalAdForm.rate_per_1000_impressions} onChange={e => setRegionalAdForm(v => ({ ...v, rate_per_1000_impressions: e.target.value }))} /></label>
                  <label>Цена кампании<input type="number" min="0" step="0.01" value={regionalAdForm.fixed_campaign_rate} onChange={e => setRegionalAdForm(v => ({ ...v, fixed_campaign_rate: e.target.value }))} /></label>
                  <button className="primary" type="button" disabled={regionalAdSaving} onClick={() => void saveCountryAdRate()}>{regionalAdSaving ? t('saving') : t('saveCountryRate')}</button>
                </div>
              </>}
              {regionalAdMessage && <div className="admin-message">{regionalAdMessage}</div>}
            </div>
            <form className="admin-card admin-form" onSubmit={createAdCreative}>
              <div className="admin-card-head"><Plus size={20} /><b>{t('addAdVideo')}</b></div>
              <label>{t('campaignTitle')}<input required maxLength={160} value={adCreativeForm.title} onChange={e => setAdCreativeForm(v => ({ ...v, title: e.target.value }))} placeholder="Например, Реклама партнёра" /></label>
              <label>Ссылка на видео<input required type="url" value={adCreativeForm.video_url} onChange={e => setAdCreativeForm(v => ({ ...v, video_url: e.target.value }))} placeholder="https://..." /></label>
              <label>Ссылка при нажатии (необязательно)<input type="url" value={adCreativeForm.click_url} onChange={e => setAdCreativeForm(v => ({ ...v, click_url: e.target.value }))} placeholder="https://..." /></label>
              <label>{t('priorityLabel')}<input type="number" min="0" max="100000" value={adCreativeForm.priority} onChange={e => setAdCreativeForm(v => ({ ...v, priority: e.target.value }))} /></label>
              <label>Целевые регионы (коды через запятую, пусто = все регионы)
                <input value={adCreativeForm.target_region_codes} onChange={e => setAdCreativeForm(v => ({ ...v, target_region_codes: e.target.value }))} placeholder="cis_ex_ru, russia, europe" />
              </label>
              <label>Целевые страны (ISO-коды через запятую, пусто = все страны)
                <input value={adCreativeForm.target_country_codes} onChange={e => setAdCreativeForm(v => ({ ...v, target_country_codes: e.target.value }))} placeholder="KG, KZ, US, GB" />
              </label>
              <button className="primary" type="submit" disabled={adCreativeSaving}>{adCreativeSaving ? t('adding') : t('addDraft')}</button>
            </form>
            {adCreativeMessage && <div className="admin-message">{adCreativeMessage}</div>}
            <div className="admin-grid"><div className="admin-feature"><Megaphone size={24} /><b>{adAdminData.settings?.enabled ? t('enabled') : t('disabled')}</b><span>{t('adServing')}</span></div><div className="admin-feature"><Play size={24} /><b>{adAdminData.settings?.frequency_episodes ?? 1}</b><span>{t('episodesBetween')}</span></div><div className="admin-feature"><Megaphone size={24} /><b>{adAdminData.settings?.daily_limit_per_user ?? 100}</b><span>{t('maxDaily')}</span></div><div className="admin-feature"><Users size={24} /><b>{adAdminData.impressions?.length ?? 0}</b><span>{t('latestImpressions')}</span></div></div>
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
              {(adAdminData.summary.by_country || []).length ? adAdminData.summary.by_country.map((item: any) => <div className="admin-list-row" key={item.country_code}><b>{item.country_code}</b><span>{item.impressions} показов</span></div>) : <p className="muted">Данные о странах появятся после первых показов.</p>}
              <h4>{t('byDay')}</h4>
              {(adAdminData.summary.by_day || []).length ? adAdminData.summary.by_day.map((item: any) => <div className="admin-list-row" key={item.date}><b>{item.date}</b><span>{item.impressions} показов</span></div>) : <p className="muted">Пока нет показов.</p>}
            </div>}
            <div className="admin-list-heading"><h3>{t('adVideos')}</h3><button className="icon-btn" onClick={() => void openAdManagement()}><RefreshCw size={16} /> Обновить</button></div>
            {(adAdminData.creatives || []).length === 0 ? <div className="empty">{t('noAdCreatives')}</div> : adAdminData.creatives.map((item: any) => <div className="admin-card" key={item.id}><div className="admin-card-head"><Megaphone size={18} /><b>{item.title}</b><span className="admin-role">{item.status}</span></div><small className="muted">Приоритет: {item.priority} · Регионы: {(item.target_region_codes || []).length ? item.target_region_codes.join(', ') : 'Все регионы'} · Страны: {(item.target_country_codes || []).length ? item.target_country_codes.join(', ') : 'Все страны'} · {item.video_url}</small><div className="admin-actions"><button className="icon-btn" type="button" onClick={() => void updateAdCreativeStatus(item.id, item.status === 'active' ? 'paused' : 'active')}>{item.status === 'active' ? t('pauseAd') : t('activateAd')}</button><button className="icon-btn danger" type="button" onClick={() => void deleteAdCreative(item.id, item.title)}><Trash2 size={15} /> {t('deleteAd')}</button></div></div>)}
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
          <h2>MiniDrama Admin</h2>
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
              <button type="button" className="admin-feature admin-feature-button premium-feature" onClick={() => void openPremiumManagement()}>
                <Crown size={25} />
                <b>{t('premiumManagement')}</b>
                <span>{t('premiumSubtitle')}</span>
                <small>{t('openSection')}</small>
              </button>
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
    return <div className="app"><section className="profile"><h1>MiniDrama</h1><p>{t('checkingPlatform')}</p></section></div>;
  }

  if (maintenancePublic?.enabled && !adminInfo && !adminChecking) {
    const formatMaintenanceTime = (value: string | null) => value
      ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
      : t('notSpecified');
    return (
      <div className="app" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <section className="profile" style={{ width: '100%', maxWidth: 560 }}>
          <div className="admin-avatar" style={{ margin: '0 auto 24px' }}><Settings size={38} /></div>
          <span className="eyebrow">MINIDRAMA</span>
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

  return (
    <div className="app">
      <header>
        <div className="brand">
          <div className="brand-mark"><img src="/minidrama-logo.svg" alt="MiniDrama" /></div>
          <div>
            <b>MINIDRAMA</b>
            <small>SHORT STORIES. BIG EMOTIONS.</small>
          </div>
        </div>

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
      </header>

      {tab === 'Admin' ? (
        renderAdminPanel()
      ) : tab === 'Partner' ? (
        <section className="profile partner-portal">
          <div className="admin-card">
            <div className="admin-card-head"><Users size={20} /><b>Кабинет партнёра</b></div>
            <p className="muted">Рабочее пространство для управления вашим партнёрством в MiniDrama.</p>
            {authStatus !== 'verified' ? (
              <p className="admin-message error">Для доступа откройте MiniDrama через Telegram и подтвердите аккаунт.</p>
            ) : partnerInvitationsLoading ? (
              <p className="muted">Проверяем права доступа...</p>
            ) : activePartners.length === 0 ? (
              <p className="muted">У вашего аккаунта пока нет активного партнёрского доступа.</p>
            ) : (
              <div className="admin-list">
                {activePartners.map(item => (
                  <article className="admin-person" key={item.partner.id}>
                    <div className="admin-person-main">
                      <b>{item.partner.display_name || 'Партнёр MiniDrama'}</b>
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
                        <label>Жанр<input value={partnerSeriesDraft.genre} onChange={event => setPartnerSeriesDraft(v => ({ ...v, genre: event.target.value }))} /></label>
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
                      {partnerEpisodes.map(episode => <article className="admin-person" key={episode.id}>
                        <div className="admin-person-main"><b>{episode.episode_number}. {episode.title}</b><span>{episode.duration_seconds ? Math.ceil(episode.duration_seconds/60)+' мин.' : 'Длительность не указана'}</span></div>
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
                      <label>Номер эпизода<input type="number" min="1" max="10000" value={partnerEpisodeDraft.episode_number} onChange={e => setPartnerEpisodeDraft(v => ({...v,episode_number:e.target.value}))} /></label>
                      <label>Название эпизода<input value={partnerEpisodeDraft.title} maxLength={200} onChange={e => setPartnerEpisodeDraft(v => ({...v,title:e.target.value}))} /></label>
                      <label>Видео (MP4, MOV, M4V, WEBM)<input type="file" accept=".mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm" onChange={e => setPartnerEpisodeFile(e.target.files?.[0] || null)} /></label>
                      {partnerEpisodeFile && <button type="button" className="secondary" disabled={partnerEpisodeUploading} onClick={() => void uploadPartnerEpisodeVideo()}>{partnerEpisodeUploading ? 'Загружаем видео...' : 'Загрузить видео'}</button>}
                      <label>Или ссылка на видео<input value={partnerEpisodeDraft.video_url} onChange={e => setPartnerEpisodeDraft(v => ({...v,video_url:e.target.value}))} placeholder="https://..." /></label>
                      <label>Ссылка на субтитры (необязательно)<input value={partnerEpisodeDraft.subtitle_url} onChange={e => setPartnerEpisodeDraft(v => ({...v,subtitle_url:e.target.value}))} placeholder="https://..." /></label>
                      <label>Длительность в секундах<input type="number" min="0" max="86400" value={partnerEpisodeDraft.duration_seconds} onChange={e => setPartnerEpisodeDraft(v => ({...v,duration_seconds:e.target.value}))} /></label>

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
                        <button type="button" className="primary" disabled={partnerEpisodeSaving || partnerEpisodeUploading} onClick={() => void savePartnerEpisode()}>{partnerEpisodeSaving ? 'Сохраняем...' : 'Сохранить эпизод'}</button>
                        {partnerEpisodeEditingId !== null && <button type="button" className="secondary" onClick={() => {setPartnerEpisodeEditingId(null);setPartnerEpisodeDraft({episode_number:String(partnerEpisodes.length+1),title:'',video_url:'',subtitle_url:'',duration_seconds:''});}}>Отмена редактирования</button>}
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
                          <p className="muted">Заявка будет проверена владельцем MiniDrama. Автоматического перевода денег пока нет.</p>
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
                        <div className="profile-shortcut"><b>{Number(totals.premium_qualified_views_this_month || 0).toLocaleString()}</b><span>Квалифицированные Premium-просмотры за месяц</span></div>
                      </div>
                      {(report.series || []).length > 0 ? <div className="admin-list">
                        {report.series.map((entry:any) => <article className="admin-person" key={entry.series_id}>
                          <div className="admin-person-main"><b>{entry.title}</b><span>{Number(entry.views || 0).toLocaleString()} просмотров · {Number(entry.ad_impressions || 0).toLocaleString()} показов рекламы · {Number(entry.premium_qualified_views_this_month || 0).toLocaleString()} квалифицированных Premium-просмотров за месяц</span></div>
                        </article>)}
                      </div> : <p className="muted">Сначала добавьте сериал, чтобы появилась статистика.</p>}
                      {report.revenue_configured ? <div className="admin-list">
                        {(report.earnings || []).map((earning:any) => <article className="admin-person" key={earning.id}>
                          <div className="admin-person-main"><b>{earning.revenue_type === 'advertising' ? 'Реклама' : earning.revenue_type === 'premium' ? 'Premium' : earning.revenue_type}</b><span>{earning.partner_amount} {earning.currency} · {earning.status}</span></div>
                        </article>)}
                      </div> : <p className="muted">Доходы появятся после настройки долей партнёра владельцем MiniDrama. Сейчас суммы не рассчитываются.</p>}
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

          <div className="premium-card">
            <Crown />
            <div>
              <b>{t('premium')}</b>
              <span>{premiumStatus?.is_premium ? `Premium активен до ${premiumStatus.subscription?.expires_at ? new Date(premiumStatus.subscription.expires_at).toLocaleDateString() : ''}` : t('premiumDescription')}</span>
            </div>
            {premiumStatus?.is_premium ? <span className="premium-active-label">АКТИВЕН</span> : <div className="premium-plan-actions">
              <button disabled={premiumLoading || !(premiumStatus?.prices?.month_1 > 0)} onClick={() => void startPremiumPurchase('month_1')}>1 месяц · {premiumStatus?.prices?.month_1 > 0 ? `${premiumStatus.prices.month_1} ⭐` : 'Скоро'}</button>
              <button disabled={premiumLoading || !(premiumStatus?.prices?.month_3 > 0)} onClick={() => void startPremiumPurchase('month_3')}>3 месяца · {premiumStatus?.prices?.month_3 > 0 ? `${premiumStatus.prices.month_3} ⭐` : 'Скоро'}</button>
              <button disabled={premiumLoading || !(premiumStatus?.prices?.year_1 > 0)} onClick={() => void startPremiumPurchase('year_1')}>12 месяцев · {premiumStatus?.prices?.year_1 > 0 ? `${premiumStatus.prices.year_1} ⭐` : 'Скоро'}</button>
            </div>}
          </div>
          {premiumPurchaseError && <p className="admin-message error">{premiumPurchaseError}</p>}
          <div className="admin-card profile-country-card">
            <div className="admin-card-head"><Globe2 size={20} /><b>Страна и регион</b></div>
            <p className="muted">Выбранная страна определяет региональную стоимость Premium.</p>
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
              <p className="muted">Здесь отображаются приглашения от студий и создателей MiniDrama.</p>
              {partnerInvitationsLoading ? (
                <p className="muted">Проверяем приглашения...</p>
              ) : partnerInvitations.length === 0 ? (
                <p className="muted">Новых приглашений пока нет.</p>
              ) : (
                <div className="admin-list">
                  {partnerInvitations.map(invitation => (
                    <div className="admin-person" key={invitation.partner.id}>
                      <div className="admin-person-main">
                        <b>{invitation.partner.display_name || 'Партнёр MiniDrama'}</b>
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
                        <small>{t('episodeLabel')} {item.episode_number} · {t('continueWatching')}</small>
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
          {tab === 'Home' && <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">{t('featured')}</span>

              <h1>
                {t('heroTitle')}
              </h1>

              <p>{t('heroDescription')}</p>

              <button
                className="primary"
                onClick={() => series[0] && open(series[0])}
              >
                <Play size={16} fill="currentColor" />
                {t('startWatching')}
              </button>
            </div>

            {series[0]?.poster && <img src={series[0].poster} alt="" />}
          </section>}

          {tab === 'Home' && publicAnnouncements.length > 0 && (
            <section className="content" style={{ paddingBottom: 0 }}>
              <div className="section-head">
                <div>
                  <span className="eyebrow">MINIDRAMA UPDATE</span>
                  <h2>{t('announcementsTitle')}</h2>
                </div>
                <span className="count">{publicAnnouncements.length}</span>
              </div>
              <div style={{ display: 'grid', gap: 12 }}>
                {publicAnnouncements.map(item => (
                  <article className="admin-card" key={item.id} style={{ padding: 16 }}>
                    <div className="admin-card-head">
                      <Megaphone size={19} />
                      <b>{item.title}</b>
                    </div>
                    <p style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{item.message}</p>
                    <small className="muted">{item.category === 'news' ? t('news') : item.category === 'new_episodes' ? t('newEpisodes') : t('maintenanceCategory')}</small>
                  </article>
                ))}
              </div>
            </section>
          )}

          {tab === 'Home' && (
            <div className="home-shelves">
              {popularNowSeries.length > 0 && (
                <section className="content shelf-section">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">{t('popularNowShelf')}</span>
                      <h2>{appLanguage === 'ru' ? 'Что смотрят сейчас' : appLanguage === 'ky' ? 'Азыр эмнени көрүп жатышат' : appLanguage === 'fr' ? 'Les séries du moment' : appLanguage === 'es' ? 'Qué se ve ahora' : 'What people are watching'}</h2>
                    </div>
                  </div>
                  <div className="shelf-grid">
                    {popularNowSeries.map(item => (
                      <article className="shelf-card" key={item.id} onClick={() => void open(item)}>
                        <div className="shelf-poster">
                          {item.poster ? <img src={item.poster} alt={item.title} /> : <div className="empty-poster"><Play size={22} /></div>}
                          {item.premium && <span className="premium-poster-label">PREMIUM</span>}
                          <span className="shelf-rating">{popularSeriesCounts.find(count => count.series_id === item.id)?.play_count || 0} {appLanguage === 'ru' ? 'просм.' : appLanguage === 'ky' ? 'көрүү' : appLanguage === 'fr' ? 'vues' : appLanguage === 'es' ? 'vistas' : 'plays'}</span>
                        </div>
                        <b className="shelf-title">{item.title}{item.premium && <Crown className="premium-title-crown" size={14} aria-label="Premium" />}</b>
                        <span>{item.genre}</span>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {topRatedSeries.length > 0 && (
                <section className="content shelf-section">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">{t('topRatedShelf')}</span>
                      <h2>{t('topRatedTitle')}</h2>
                    </div>
                  </div>
                  <div className="shelf-grid">
                    {topRatedSeries.map(item => (
                      <article className="shelf-card" key={item.id} onClick={() => void open(item)}>
                        <div className="shelf-poster">
                          {item.poster ? <img src={item.poster} alt={item.title} /> : <div className="empty-poster"><Play size={22} /></div>}
                          {item.premium && <span className="premium-poster-label">PREMIUM</span>}
                          <span className="shelf-rating">★ {item.rating}</span>
                        </div>
                        <b className="shelf-title">{item.title}{item.premium && <Crown className="premium-title-crown" size={14} aria-label="Premium" />}</b>
                        <span>{item.genre}</span>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {newReleaseSeries.length > 0 && (
                <section className="content shelf-section">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">{t('newReleasesShelf')}</span>
                      <h2>{t('newReleasesTitle')}</h2>
                    </div>
                  </div>
                  <div className="shelf-grid">
                    {newReleaseSeries.map(item => (
                      <article className="shelf-card" key={item.id} onClick={() => void open(item)}>
                        <div className="shelf-poster">
                          {item.poster ? <img src={item.poster} alt={item.title} /> : <div className="empty-poster"><Play size={22} /></div>}
                          {item.premium && <span className="premium-poster-label">PREMIUM</span>}
                          {item.releaseYear && <span className="shelf-year">{item.releaseYear}</span>}
                        </div>
                        <b className="shelf-title">{item.title}{item.premium && <Crown className="premium-title-crown" size={14} aria-label="Premium" />}</b>
                        <span>{item.genre}</span>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          <section className="content">
            <div className="section-head">
              <div>
                <span className="eyebrow">{tab === 'Catalog' ? t('discover') : t('selectedForYou')}</span>
                <h2>{tab === 'Favorites' ? t('watchlist') : tab === 'Catalog' ? t('allSeries') : t('trending')}</h2>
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

            <div className="genres">
              {genres.map(g => (
                <button
                  key={g}
                  className={genre === g ? 'active' : ''}
                  onClick={() => setGenre(g)}
                >
                  {displayGenre(g)}
                </button>
              ))}
            </div>

            {tab === 'Catalog' && (
              <div className="catalog-filters">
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
                    <option value="newest">{t('sortNewest')}</option>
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
                          <span>MINIDRAMA</span>
                        </div>
                      )}

                      {s.premium && <span className="premium-poster-label">PREMIUM</span>}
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
                      <b className="series-title">{s.title}{s.premium && <Crown className="premium-title-crown" size={14} aria-label="Premium" />}</b>
                      <span>
                        {s.genre}
                        {s.releaseYear ? ` · ${s.releaseYear}` : ''}
                        {s.country ? ` · ${s.country}` : ''}
                        {' · ★ '}
                        {s.rating}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <nav>
        {[
          { name: 'Home', label: t('home'), icon: Home },
          { name: 'Catalog', label: t('discover'), icon: Compass },
          { name: 'Profile', label: t('profile'), icon: User }
        ].map(({ name, label, icon: Icon }) => (
          <button
            key={name}
            className={tab === name ? 'nav-active' : ''}
            onClick={() => {
              setTab(name);
              setAdminSection('main');
              setGenre('All');
              setQuery('');
              setFavoriteError('');
            }}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {selected && (
        <div className="modal" onClick={closeSeries}>
          <div className="sheet" onClick={event => event.stopPropagation()}>
            <button className="close" onClick={closeSeries}>
              <X />
            </button>

            {selected.poster ? (
              <img
                className="detail-poster"
                src={selected.poster}
                alt={selected.title}
              />
            ) : (
              <div className="detail-poster empty-poster">
                <Play size={32} />
                <span>MINIDRAMA</span>
              </div>
            )}

            <div className="detail-body">
              <span className="eyebrow">
                {selected.genre.toUpperCase()}
                {' · '}
                {selected.episodes} {t('selectedEpisodes')}
              </span>

              <h2>{selected.title}</h2>
              <p>{selected.description}</p>

              <div className="series-info">
                <span>{t('audio')}: {selected.audioLanguage}</span>
                <span>{t('subtitles')}: {selected.subtitleLanguage}</span>
                {selected.ageRating && <span>{selected.ageRating}</span>}
                {selected.status && <span>{selected.status}</span>}
              </div>

              <div className="episode-row">
                <div>
                  <b>{t('episode')} {episode}</b>
                  <small>
                    <Clock3 size={12} />
                    {selected.minutes}
                  </small>
                </div>

                <span>
                  {currentEpisodePremium ? t('premiumSeries') : t('freePreview')}
                </span>
              </div>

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
                onLoadedMetadata={event => {
                  if (pendingAudioSeek.current !== null) {
                    event.currentTarget.currentTime = pendingAudioSeek.current;
                    pendingAudioSeek.current = null;
                  }
                }}
                onTimeUpdate={event => {
                  handleVideoProgress(event);
                  handlePartnerWatchProgress(event);
                }}
                onPlay={() => {
                  void recordVideoPlay();
                  void startPartnerWatchSession();
                }}
                onPause={event => {
                  finishPartnerWatchSession(event);
                  void saveWatchHistory(
                    selected.id,
                    episode,
                    event.currentTarget.currentTime
                  );
                }}
                onEnded={event => {
                  completedEpisodeForAd.current = true;
                  finishPartnerWatchSession(event);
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

              <button
                className="primary wide"
                onClick={() => {
                  if (currentEpisodePremium && String(selected?.status || '').trim().toLowerCase() !== 'testing') {
                    alert(t('premiumCheckout'));
                    return;
                  }

                  const video = videoRef.current;

                  if (video) {
                    if (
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
                {currentEpisodePremium
                  ? t('unlockEpisode')
                  : resumePosition > 0
                    ? t('continueWatching')
                    : t('playEpisode')}
              </button>

              <div className="episode-list">
                {Array.from({ length: selected.episodes }, (_, index) => (
                  <button
                    className={`${episode === index + 1 ? 'ep-active' : ''} ${premiumEpisodeNumbers.includes(index + 1) ? 'ep-premium' : ''}`}
                    key={index}
                    disabled={episodeLoading}
                    onClick={async () => {
                      const nextEpisode = index + 1;
                      if (episodeAdTransitionBusy.current || episodeLoading) return;
                      episodeAdTransitionBusy.current = true;
                      try {
                        if (
                          nextEpisode !== episode &&
                          completedEpisodeForAd.current &&
                          authStatus === 'verified'
                        ) {
                          try {
                            const entitlement = await apiRequest('/premium/me');
                            if (entitlement?.is_premium === false && !currentEpisodePremium && String(selected?.status || '').trim().toLowerCase() !== 'testing') {
                              if (!adsgramController.current && window.Adsgram?.init) {
                                adsgramController.current = window.Adsgram.init({ blockId: 'int-67242' });
                              }
                              if (adsgramController.current) {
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
                            }
                          } catch (premiumError) {
                            console.warn('Premium status check failed; skipping ad:', premiumError);
                          }
                        }
                        await loadEpisode(selected.id, nextEpisode);
                      } finally {
                        episodeAdTransitionBusy.current = false;
                      }
                    }}
                  >
                    EP {index + 1}
                  </button>
                ))}
              </div>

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
                    {appLanguage === 'ru' ? `Эпизод ${episode}` : appLanguage === 'ky' ? `Эпизод ${episode}` : appLanguage === 'fr' ? `Épisode ${episode}` : appLanguage === 'es' ? `Episodio ${episode}` : `Episode ${episode}`}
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
                  <p className="comments-login-hint">{appLanguage === 'ru' ? 'Откройте MiniDrama через Telegram, чтобы оставлять комментарии.' : 'Open MiniDrama through Telegram to post comments.'}</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
