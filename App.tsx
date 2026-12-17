
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase';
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
  Globe2
} from 'lucide-react';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: any;
    };
  }
}

const API_URL = 'https://minidrama2-1yfr.vercel.app';

type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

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
};

type AuthStatus = 'checking' | 'verified' | 'guest' | 'error';

export default function App() {
  const [genres, setGenres] = useState<string[]>(['All']);
  const [tab, setTab] = useState('Home');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');

  const [selected, setSelected] = useState<Series | null>(null);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteBusy, setFavoriteBusy] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState('');

  const [episode, setEpisode] = useState(1);
  const [series, setSeries] = useState<Series[]>([]);

  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const [videoUrl, setVideoUrl] = useState('');
  const [subtitleUrl, setSubtitleUrl] = useState('');
  const [episodeLoading, setEpisodeLoading] = useState(false);

  // VIDEO RESUME
  const [resumePosition, setResumePosition] = useState(0);
  const [resumeReady, setResumeReady] = useState(false);
  const lastSavedProgress = useRef(0);

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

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
          headers: {
            Authorization: `tma ${initData}`
          }
        });

        if (!response.ok) {
          throw new Error(
            `Telegram verification failed: ${response.status}`
          );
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

  // LOAD FAVORITES
  useEffect(() => {
    if (authStatus !== 'verified') return;

    let active = true;

    const loadFavorites = async () => {
      try {
        const initData = window.Telegram?.WebApp?.initData;

        if (!initData) {
          throw new Error('Telegram session missing');
        }

        const response = await fetch(`${API_URL}/favorites`, {
          headers: {
            Authorization: `tma ${initData}`
          }
        });

        if (!response.ok) {
          const result = await response.json();
          throw new Error(
            result.detail || 'Unable to load favorites'
          );
        }

        const result = await response.json();

        if (!active) return;

        setFavorites(result.favorites || []);
        setFavoriteError('');
      } catch (error) {
        console.error('Favorites loading error:', error);

        if (!active) return;

        setFavoriteError(
          'Unable to load favorites. Please try again.'
        );
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD SERIES
  useEffect(() => {
    let active = true;

    const loadSeries = async () => {
      setLoading(true);
      setLoadError('');

      const { data, error } = await supabase
        .from('series')
        .select('*');

      if (!active) return;

      if (error) {
        console.error('Supabase series error:', error);
        setLoadError(error.message);
        setLoading(false);
        return;
      }

      if (data) {
        setSeries(
          data.map((item: any) => ({
            id: item.id,
            title: item.title || 'Untitled',
            genre: item.genre || 'Drama',
            episodes: item.episodes_count || 1,
            minutes: '1–3 min',
            rating:
              item.rating != null
                ? String(item.rating)
                : 'New',
            description: item.description || '',
            poster: item.poster_url || '',
            premium: item.is_premium ?? false,
            audioLanguage: item.audio_language || 'Russian',
            subtitleLanguage:
              item.subtitle_language || 'English',
            releaseYear: item.release_year ?? null,
            status: item.status || 'Unknown',
            country: item.country || '',
            ageRating: item.age_rating || ''
          }))
        );
      }

      setLoading(false);
    };

    loadSeries();

    return () => {
      active = false;
    };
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

      if (data) {
        const uniqueGenres = [
          ...new Set(
            data
              .map((item: any) => item.genre?.trim())
              .filter(Boolean)
          )
        ].sort((a, b) => a.localeCompare(b));

        setGenres(['All', ...uniqueGenres]);
      }
    };

    loadGenres();

    return () => {
      active = false;
    };
  }, []);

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
        : current.includes(id)
          ? current
          : [...current, id]
    );

    setFavoriteBusy(current => [...current, id]);
    setFavoriteError('');

    try {
      const initData = window.Telegram?.WebApp?.initData;

      if (!initData) {
        throw new Error('Telegram session missing');
      }

      const response = await fetch(
        wasFavorite
          ? `${API_URL}/favorites/${encodeURIComponent(id)}`
          : `${API_URL}/favorites`,
        {
          method: wasFavorite ? 'DELETE' : 'POST',
          headers: {
            Authorization: `tma ${initData}`,
            'Content-Type': 'application/json'
          },
          ...(wasFavorite
            ? {}
            : {
                body: JSON.stringify({
                  series_id: id
                })
              })
        }
      );

      if (!response.ok) {
        let message = 'Unable to save favorite';

        try {
          const result = await response.json();
          message = result.detail || message;
        } catch {
          // Use default error
        }

        throw new Error(message);
      }
    } catch (error) {
      console.error('Favorite error:', error);

      setFavorites(current =>
        wasFavorite
          ? current.includes(id)
            ? current
            : [...current, id]
          : current.filter(item => item !== id)
      );

      setFavoriteError(
        error instanceof Error
          ? error.message
          : 'Unable to save favorite. Please try again.'
      );
    } finally {
      setFavoriteBusy(current =>
        current.filter(item => item !== id)
      );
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
      const initData = window.Telegram?.WebApp?.initData;

      if (!initData) return;

      const response = await fetch(
        `${API_URL}/watch-history/${encodeURIComponent(seriesId)}/${episodeNumber}`,
        {
          headers: {
            Authorization: `tma ${initData}`
          }
        }
      );

      if (!response.ok) {
        throw new Error('Unable to load watch history');
      }

      const result = await response.json();
      const savedSeconds = Math.max(
        0,
        Number(result.progress_seconds) || 0
      );

      setResumePosition(savedSeconds);
      lastSavedProgress.current = savedSeconds;
    } catch (error) {
      console.error('Watch history loading error:', error);
      setResumePosition(0);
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
    if (authStatus !== 'verified') return;

    const seconds = Math.max(0, Math.floor(progressSeconds));

    if (seconds <= 0) return;

    try {
      const initData = window.Telegram?.WebApp?.initData;

      if (!initData) return;

      const response = await fetch(`${API_URL}/watch-history`, {
        method: 'POST',
        headers: {
          Authorization: `tma ${initData}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          series_id: seriesId,
          episode_number: episodeNumber,
          progress_seconds: seconds
        })
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(
          result.detail || 'Unable to save watch history'
        );
      }

      lastSavedProgress.current = seconds;
    } catch (error) {
      console.error('Watch history saving error:', error);
    }
  };

  // VIDEO PROGRESS HANDLER
  const handleVideoProgress = (
    event: React.SyntheticEvent<HTMLVideoElement>
  ) => {
    if (!selected) return;

    const currentSeconds = Math.floor(
      event.currentTarget.currentTime
    );

    if (
      currentSeconds - lastSavedProgress.current >= 5
    ) {
      saveWatchHistory(
        selected.id,
        episode,
        currentSeconds
      );
    }
  };

  // RESTORE VIDEO POSITION
  const restoreVideoPosition = (
    event: React.SyntheticEvent<HTMLVideoElement>
  ) => {
    const video = event.currentTarget;

    if (
      resumeReady &&
      resumePosition > 0 &&
      video.duration > resumePosition
    ) {
      video.currentTime = resumePosition;
    }
  };

  // FILTER CATALOG
  const shown = useMemo(
    () =>
      series.filter(s =>
        (tab !== 'Favorites' || favorites.includes(s.id)) &&
        (genre === 'All' || s.genre === genre) &&
        s.title.toLowerCase().includes(query.toLowerCase())
      ),
    [series, tab, genre, query, favorites]
  );

  // LOAD EPISODE
  const loadEpisode = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    setEpisodeLoading(true);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('episodes')
      .select('video_url, subtitle_url')
      .eq('series_id', seriesId)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');
    setEpisode(episodeNumber);

    await loadWatchHistory(seriesId, episodeNumber);

    setEpisodeLoading(false);
  };

  // OPEN SERIES
  const open = async (s: Series) => {
    setSelected(s);
    setEpisode(1);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(true);
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('episodes')
      .select('video_url, subtitle_url')
      .eq('series_id', s.id)
      .eq('episode_number', 1)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');

    await loadWatchHistory(s.id, 1);

    setEpisodeLoading(false);
  };

  // CLOSE SERIES
  const closeSeries = () => {
    if (selected) {
      const video = document.querySelector(
        '.video-player'
      ) as HTMLVideoElement | null;

      if (video) {
        saveWatchHistory(
          selected.id,
          episode,
          video.currentTime
        );
      }
    }

    setSelected(null);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(false);
    setResumePosition(0);
    setResumeReady(false);
  };

  return (
    <div className="app">
      {/* HEADER */}
      <header>
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <b>MINIDRAMA</b>
            <small>SHORT STORIES. BIG EMOTIONS.</small>
          </div>
        </div>

        <button className="icon-btn" aria-label="Language">
          <Globe2 size={19} />
        </button>
      </header>

      {/* PROFILE */}
      {tab === 'Profile' ? (
        <section className="profile">
          <div className="avatar">
            {(telegramUser?.first_name || 'G')[0]}
          </div>

          <h2>
            {telegramUser?.first_name || 'Guest viewer'}
          </h2>

          <p>
            {telegramUser?.username
              ? '@' + telegramUser.username
              : 'Your personal drama space'}
          </p>

          {authStatus === 'verified' && (
            <p className="muted">
              Telegram account verified
            </p>
          )}

          {authStatus === 'checking' && (
            <p className="muted">
              Verifying Telegram account...
            </p>
          )}

          {authStatus === 'error' && (
            <p className="muted">
              Telegram verification failed.
              Reopen MiniDrama through Telegram.
            </p>
          )}

          <div className="premium-card">
            <Crown />

            <div>
              <b>MiniDrama Premium</b>
              <span>
                Unlock every episode and enjoy uninterrupted stories.
              </span>
            </div>

            <button
              onClick={() =>
                alert(
                  'Payments will be connected in the next development stage.'
                )
              }
            >
              Explore
            </button>
          </div>

          <p className="muted">Language · English</p>

          <p className="muted">
            Watched episodes and account settings will appear here.
          </p>
        </section>
      ) : (
        <>
          {/* HERO */}
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">
                FEATURED SERIES · NEW
              </span>

              <h1>
                Stories that
                <br />
                keep you watching.
              </h1>

              <p>
                Discover bite-sized dramas from around the world.
              </p>

              <button
                className="primary"
                onClick={() => series[0] && open(series[0])}
              >
                <Play size={16} fill="currentColor" />
                Start watching
              </button>
            </div>

            {series[0]?.poster && (
              <img src={series[0].poster} alt="" />
            )}
          </section>

          {/* CATALOG */}
          <section className="content">
            <div className="section-head">
              <div>
                <span className="eyebrow">
                  HANDPICKED FOR YOU
                </span>

                <h2>
                  {tab === 'Favorites'
                    ? 'Your watchlist'
                    : 'Trending now'}
                </h2>
              </div>

              <span className="count">
                {shown.length} titles
              </span>
            </div>

            {/* SEARCH */}
            <div className="search">
              <Search size={17} />

              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search series"
              />
            </div>

            {/* GENRES */}
            <div className="genres">
              {genres.map(g => (
                <button
                  key={g}
                  className={genre === g ? 'active' : ''}
                  onClick={() => setGenre(g)}
                >
                  {g}
                </button>
              ))}
            </div>

            {/* FAVORITES ERROR */}
            {favoriteError && (
              <div className="empty">
                {favoriteError}
              </div>
            )}

            {/* LOADING */}
            {loading && (
              <div className="empty">
                Loading series...
              </div>
            )}

            {/* CATALOG ERROR */}
            {!loading && loadError && (
              <div className="empty">
                Unable to load series.
                <p>{loadError}</p>
              </div>
            )}

            {/* EMPTY */}
            {!loading && !loadError && shown.length === 0 && (
              <div className="empty">
                {tab === 'Favorites'
                  ? favorites.length === 0
                    ? 'Your watchlist is empty.'
                    : 'No matching favorites found.'
                  : 'No series found.'}
              </div>
            )}

            {/* SERIES GRID */}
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

                      {s.premium && (
                        <span className="premium-tag">
                          <Crown size={11} />
                          PREMIUM
                        </span>
                      )}

                      <button
                        className="save"
                        aria-label={
                          favorites.includes(s.id)
                            ? 'Remove from favorites'
                            : 'Save to favorites'
                        }
                        disabled={favoriteBusy.includes(s.id)}
                        onClick={e => {
                          e.stopPropagation();
                          toggleFav(s.id);
                        }}
                      >
                        <Bookmark
                          size={16}
                          fill={
                            favorites.includes(s.id)
                              ? 'currentColor'
                              : 'none'
                          }
                        />
                      </button>

                      <span className="ep-count">
                        {s.episodes} episodes
                      </span>
                    </div>

                    <div className="series-meta">
                      <b>{s.title}</b>

                      <span>
                        {s.genre}
                        {s.releaseYear
                          ? ` · ${s.releaseYear}`
                          : ''}
                        {s.country
                          ? ` · ${s.country}`
                          : ''}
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

      {/* BOTTOM NAVIGATION */}
      <nav>
        {[
          { name: 'Home', icon: Home },
          { name: 'Discover', icon: Compass },
          { name: 'Favorites', icon: Bookmark },
          { name: 'Profile', icon: User }
        ].map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={tab === name ? 'nav-active' : ''}
            onClick={() => {
              setTab(name === 'Discover' ? 'Home' : name);
              setGenre('All');
              setQuery('');
              setFavoriteError('');
            }}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </nav>

      {/* SERIES DETAILS */}
      {selected && (
        <div
          className="modal"
          onClick={closeSeries}
        >
          <div
            className="sheet"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="close"
              onClick={closeSeries}
            >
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
                {selected.episodes} EPISODES
              </span>

              <h2>{selected.title}</h2>

              <p>{selected.description}</p>

              <div className="series-info">
                <span>
                  Audio: {selected.audioLanguage}
                </span>

                <span>
                  Subtitles: {selected.subtitleLanguage}
                </span>

                {selected.ageRating && (
                  <span>{selected.ageRating}</span>
                )}

                {selected.status && (
                  <span>{selected.status}</span>
                )}
              </div>

              <div className="episode-row">
                <div>
                  <b>Episode {episode}</b>

                  <small>
                    <Clock3 size={12} />
                    {selected.minutes}
                  </small>
                </div>

                <span>
                  {selected.premium
                    ? 'Premium series'
                    : 'Free preview'}
                </span>
              </div>

              {/* VIDEO PLAYER */}
              {episodeLoading && (
                <div className="empty">
                  Loading episode...
                </div>
              )}

              {resumeReady && resumePosition > 0 && (
                <div className="resume-note">
                  Your previous position will be restored
                  ({Math.floor(resumePosition)} sec).
                </div>
              )}

              <video
                key={`${selected.id}-${episode}-${videoUrl}`}
                className="video-player"
                src={videoUrl || undefined}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={restoreVideoPosition}
                onTimeUpdate={handleVideoProgress}
                onPause={e => {
                  if (selected) {
                    saveWatchHistory(
                      selected.id,
                      episode,
                      e.currentTarget.currentTime
                    );
                  }
                }}
                onEnded={e => {
                  if (selected) {
                    saveWatchHistory(
                      selected.id,
                      episode,
                      e.currentTarget.currentTime
                    );
                  }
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

              <button
                className="primary wide"
                onClick={() => {
                  if (selected.premium) {
                    alert(
                      'Premium checkout will be enabled with Telegram Stars.'
                    );
                    return;
                  }

                  const video = document.querySelector(
                    '.video-player'
                  ) as HTMLVideoElement | null;

                  if (video) {
                    video.play().catch(error =>
                      console.error('Playback error:', error)
                    );
                  }
                }}
              >
                <Play size={16} fill="currentColor" />

                {selected.premium
                  ? 'Unlock episode'
                  : resumePosition > 0
                    ? 'Continue watching'
                    : 'Play episode'}
              </button>

              {/* EPISODE LIST */}
              <div className="episode-list">
                {Array.from(
                  { length: selected.episodes },
                  (_, i) => (
                    <button
                      className={
                        episode === i + 1
                          ? 'ep-active'
                          : ''
                      }
                      key={i}
                      disabled={episodeLoading}
                      onClick={() =>
                        loadEpisode(selected.id, i + 1)
                      }
                    >
                      EP {i + 1}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
