
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  Film,
  Plus,
  Edit3,
  Save,
  Trash2,
  RefreshCw,
  Upload,
  Video,
  Volume2,
  ShieldCheck
} from 'lucide-react';
import { supabase } from './supabase';

type ManagedSeries = {
  id: string;
  title: string;
  episodes_count?: number;
};

type Episode = {
  id: number;
  series_id: string;
  episode_number: number;
  title: string;
  video_url: string;
  subtitle_url?: string;
  duration_seconds?: number | null;
  is_premium?: boolean;
};

type EpisodeForm = {
  episode_number: string;
  title: string;
  video_url: string;
  subtitle_url: string;
  duration_seconds: string;
  is_premium: boolean;
};

type Props = {
  role: 'owner' | 'admin';
  onBack: () => void;
  apiRequest: (path: string, options?: RequestInit) => Promise<any>;
  t: (key: string) => string;
};

const emptyForm: EpisodeForm = {
  episode_number: '1',
  title: '',
  video_url: '',
  subtitle_url: '',
  duration_seconds: '',
  is_premium: false
};

export default function AdminEpisodes({
  role,
  onBack,
  apiRequest,
  t
}: Props) {
  const isOwner = role === 'owner';

  const [series, setSeries] = useState<ManagedSeries[]>([]);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [selectedSeriesId, setSelectedSeriesId] = useState('');

  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const [form, setForm] = useState<EpisodeForm>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [premiumUpdatingId, setPremiumUpdatingId] = useState<number | null>(null);
  const [trackEpisodeId, setTrackEpisodeId] = useState<number | null>(null);
  const [trackLanguage, setTrackLanguage] = useState('en');
  const [trackFile, setTrackFile] = useState<File | null>(null);
  const [trackVideoUrl, setTrackVideoUrl] = useState('');
  const [trackSubtitleUrl, setTrackSubtitleUrl] = useState('');
  const [trackDefault, setTrackDefault] = useState(false);
  const [trackSaving, setTrackSaving] = useState(false);
  const [trackUploading, setTrackUploading] = useState(false);
  const [trackItems, setTrackItems] = useState<Array<{id:number;language_code:string;video_url:string;subtitle_url?:string|null;is_default:boolean}>>([]);
  const [trackLoading, setTrackLoading] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const getNextEpisodeNumber = (items: Episode[] = episodes) => {
    const usedNumbers = new Set(
      items.map(item => item.episode_number)
    );

    let nextNumber = 1;

    while (usedNumbers.has(nextNumber)) {
      nextNumber++;
    }

    return nextNumber;
  };

  useEffect(() => {
    let active = true;

    const loadSeries = async () => {
      setSeriesLoading(true);
      setError('');

      try {
        const result = await apiRequest('/admin/series');

        if (!active) return;

        const items = (result.series || []) as ManagedSeries[];
        setSeries(items);

        if (items.length > 0) {
          setSelectedSeriesId(items[0].id);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load series.'
          );
        }
      } finally {
        if (active) setSeriesLoading(false);
      }
    };

    void loadSeries();

    return () => {
      active = false;
    };
  }, []);

  const loadEpisodes = async (seriesId: string) => {
    if (!seriesId) {
      setEpisodes([]);
      return;
    }

    setEpisodesLoading(true);
    setError('');

    try {
      const result = await apiRequest(
        `/admin/series/${encodeURIComponent(seriesId)}/episodes`
      );

      const items = (result.episodes || []) as Episode[];

      setEpisodes(items);

      setForm(current =>
        editingId === null
          ? {
              ...current,
              episode_number: String(getNextEpisodeNumber(items))
            }
          : current
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load episodes.'
      );

      setEpisodes([]);
    } finally {
      setEpisodesLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSeriesId) {
      void loadEpisodes(selectedSeriesId);
    } else {
      setEpisodes([]);
    }
  }, [selectedSeriesId]);

  const updateField = (
    field: keyof EpisodeForm,
    value: string
  ) => {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  };

  const resetForm = () => {
    setEditingId(null);

    setForm({
      ...emptyForm,
      episode_number: String(getNextEpisodeNumber())
    });

    setVideoFile(null);
    setError('');
    setMessage('');
  };

  const startEdit = (item: Episode) => {
    setEditingId(item.id);

    setForm({
      episode_number: String(item.episode_number),
      title: item.title || '',
      video_url: item.video_url || '',
      subtitle_url: item.subtitle_url || '',
      duration_seconds:
        item.duration_seconds != null
          ? String(item.duration_seconds)
          : '',
      is_premium: Boolean(item.is_premium)
    });

    setVideoFile(null);
    setError('');
    setMessage('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const uploadVideo = async () => {
    if (!videoFile || !selectedSeriesId) {
      setError('Choose a video file first.');
      return;
    }

    const extension =
      videoFile.name.split('.').pop()?.toLowerCase() || '';

    const mimeByExtension: Record<string, string> = {
      mp4: 'video/mp4',
      mov: 'video/quicktime',
      m4v: 'video/x-m4v',
      webm: 'video/webm'
    };

    const contentType = mimeByExtension[extension];

    if (!contentType) {
      setError(
        'Supported video formats: MP4, MOV, M4V and WEBM.'
      );
      return;
    }

    const episodeNumber = Number(form.episode_number);

    if (
      !Number.isInteger(episodeNumber) ||
      episodeNumber < 1
    ) {
      setError('Enter a valid episode number before uploading.');
      return;
    }

    setUploading(true);
    setError('');
    setMessage('');

    try {
      const signed = await apiRequest('/admin/uploads/sign', {
        method: 'POST',
        body: JSON.stringify({
          series_id: selectedSeriesId,
          episode_number: episodeNumber,
          file_name: videoFile.name,
          content_type: contentType,
          is_premium: form.is_premium
        })
      });

      if (!signed.path || !signed.token || !signed.bucket) {
        throw new Error(
          'The server did not return upload details.'
        );
      }

      const { error: uploadError } = await supabase.storage
        .from(signed.bucket)
        .uploadToSignedUrl(
          signed.path,
          signed.token,
          videoFile,
          {
            contentType,
            upsert: true
          }
        );

      if (uploadError) {
        throw uploadError;
      }

      let savedVideoUrl = signed.storage_ref || '';
      if (!signed.is_private) {
        const { data } = supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
        savedVideoUrl = data?.publicUrl || '';
      }
      if (!savedVideoUrl) throw new Error('Uploaded video reference could not be prepared.');
      updateField('video_url', savedVideoUrl);
      setVideoFile(null);

      setMessage(
        'Video uploaded. Save the episode to apply the video URL.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Video upload failed.'
      );
    } finally {
      setUploading(false);
    }
  };

  const loadAudioTracks = async (episodeId: number) => {
    setTrackEpisodeId(episodeId);
    setTrackLoading(true);
    setError('');
    try {
      const result = await apiRequest(`/admin/episodes/${episodeId}/audio-tracks`);
      setTrackItems(Array.isArray(result.audio_tracks) ? result.audio_tracks : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audio tracks.');
      setTrackItems([]);
    } finally {
      setTrackLoading(false);
    }
  };

  const uploadAudioTrack = async () => {
    if (!trackFile || !selectedSeriesId || trackEpisodeId === null) {
      setError('Choose an audio-language video file first.');
      return;
    }
    const extension = trackFile.name.split('.').pop()?.toLowerCase() || '';
    const mimeByExtension: Record<string,string> = {
      mp4:'video/mp4', mov:'video/quicktime', m4v:'video/x-m4v', webm:'video/webm'
    };
    const contentType = mimeByExtension[extension];
    if (!contentType) {
      setError('Supported video formats: MP4, MOV, M4V and WEBM.');
      return;
    }
    const episode = episodes.find(item => item.id === trackEpisodeId);
    if (!episode) {
      setError('Episode not found.');
      return;
    }
    setTrackUploading(true);
    setError('');
    setMessage('');
    try {
      const signed = await apiRequest('/admin/uploads/sign', {
        method:'POST',
        body:JSON.stringify({
          series_id:selectedSeriesId,
          episode_number:episode.episode_number,
          file_name:trackFile.name,
          content_type:contentType,
          is_premium:Boolean(episode.is_premium)
        })
      });
      const {error:uploadError} = await supabase.storage.from(signed.bucket).uploadToSignedUrl(
        signed.path, signed.token, trackFile, {contentType,upsert:true}
      );
      if (uploadError) throw uploadError;
      let savedVideoUrl = signed.storage_ref || '';
      if (!signed.is_private) {
        const {data} = supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
        savedVideoUrl = data?.publicUrl || '';
      }
      if (!savedVideoUrl) throw new Error('Uploaded video reference could not be prepared.');
      setTrackVideoUrl(savedVideoUrl);
      setTrackFile(null);
      setMessage('Audio-language video uploaded. Save the track to apply it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio-language video upload failed.');
    } finally {
      setTrackUploading(false);
    }
  };

  const saveAudioTrack = async () => {
    if (trackEpisodeId === null || !trackVideoUrl.trim()) {
      setError('Upload a video or enter its URL first.');
      return;
    }
    setTrackSaving(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/episodes/${trackEpisodeId}/audio-tracks`, {
        method:'POST',
        body:JSON.stringify({
          language_code:trackLanguage,
          video_url:trackVideoUrl.trim(),
          subtitle_url:trackSubtitleUrl.trim(),
          is_default:trackDefault
        })
      });
      setMessage('Audio language saved successfully.');
      setTrackFile(null);
      setTrackVideoUrl('');
      setTrackSubtitleUrl('');
      await loadAudioTracks(trackEpisodeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save audio language.');
    } finally {
      setTrackSaving(false);
    }
  };

  const deleteAudioTrack = async (languageCode: string) => {
    if (trackEpisodeId === null || !window.confirm(`Delete ${languageCode.toUpperCase()} audio track?`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/episodes/${trackEpisodeId}/audio-tracks/${languageCode}`, {method:'DELETE'});
      setMessage('Audio track deleted.');
      await loadAudioTracks(trackEpisodeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete audio track.');
    }
  };

  const saveEpisode = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedSeriesId) {
      setError('Select a series first.');
      return;
    }

    const episodeNumber = Number(form.episode_number);

    const duration = form.duration_seconds.trim()
      ? Number(form.duration_seconds)
      : null;

    if (
      !Number.isInteger(episodeNumber) ||
      episodeNumber < 1 ||
      episodeNumber > 10000
    ) {
      setError(
        'Episode number must be between 1 and 10000.'
      );
      return;
    }

    if (!form.title.trim()) {
      setError('Episode title is required.');
      return;
    }

    if (!form.video_url.trim()) {
      setError('Add a video URL or upload a video file.');
      return;
    }

    if (
      duration !== null &&
      (
        !Number.isInteger(duration) ||
        duration < 0 ||
        duration > 86400
      )
    ) {
      setError(
        'Duration must be between 0 and 86400 seconds.'
      );
      return;
    }

    const payload = {
      episode_number: episodeNumber,
      title: form.title.trim(),
      video_url: form.video_url.trim(),
      subtitle_url: form.subtitle_url.trim(),
      duration_seconds: duration,
      is_premium: form.is_premium
    };

    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (editingId !== null) {
        await apiRequest(`/admin/episodes/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });

        setMessage('Episode updated successfully.');
      } else {
        await apiRequest('/admin/episodes', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            series_id: selectedSeriesId
          })
        });

        setMessage('Episode created successfully.');
      }

      setEditingId(null);
      setVideoFile(null);

      await loadEpisodes(selectedSeriesId);

      setForm(current => ({
        ...emptyForm,
        episode_number: current.episode_number
      }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save episode.'
      );
    } finally {
      setLoading(false);
    }
  };

  const makeEpisodePremium = async (item: Episode) => {
    if (item.is_premium || premiumUpdatingId !== null) return;
    const confirmed = window.confirm(
      `Сделать эпизод ${item.episode_number} Premium? Видео и дополнительные аудиодорожки будут перенесены в приватное хранилище.`
    );
    if (!confirmed) return;

    setPremiumUpdatingId(item.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/episodes/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_premium: true })
      });
      setMessage(`Эпизод ${item.episode_number} теперь Premium.`);
      await loadEpisodes(selectedSeriesId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сделать эпизод Premium.');
    } finally {
      setPremiumUpdatingId(null);
    }
  };

  const deleteEpisode = async (item: Episode) => {
    if (!isOwner) return;

    const confirmed = window.confirm(
      `Delete episode ${item.episode_number}: "${item.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError('');
    setMessage('');

    try {
      await apiRequest(`/admin/episodes/${item.id}`, {
        method: 'DELETE'
      });

      setMessage('Episode deleted.');

      if (editingId === item.id) {
        setEditingId(null);
      }

      await loadEpisodes(selectedSeriesId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete episode.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="profile admin-panel admin-episodes-panel">
      <button
        className="icon-btn admin-back-button admin-episodes-back-button"
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Back to Admin Panel
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Video size={32} />
        </div>

        <span className="eyebrow">
          A.N. ENTERTAINMENT
        </span>

        <h2>{t('episodesManagement')}</h2>

        <p>
          {t('episodeIntro')}
        </p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Film size={21} />
          <b>{t('selectSeries')}</b>
        </div>

        {seriesLoading ? (
          <div className="empty">
            {t('loadingSeriesShort')}
          </div>
        ) : series.length === 0 ? (
          <div className="empty">
            {t('noSeriesCreate')}
          </div>
        ) : (
          <select
            className="admin-select"
            value={selectedSeriesId}
            onChange={event => {
              setSelectedSeriesId(event.target.value);
              resetForm();
            }}
          >
            {series.map(item => (
              <option
                key={item.id}
                value={item.id}
              >
                {item.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {selectedSeriesId && (
        <>
          <div className="admin-card">
            <div className="admin-card-head">
              {editingId !== null
                ? <Edit3 size={21} />
                : <Plus size={21} />}

              <b>
                {editingId !== null
                  ? t('editEpisodeLabel')
                  : t('addEpisodeLabel')}
              </b>
            </div>

            <form
              className="admin-form"
              onSubmit={saveEpisode}
            >
              <label>{t('episodeNumber')} *</label>

              <input
                type="number"
                min="1"
                max="10000"
                value={form.episode_number}
                onChange={event =>
                  updateField(
                    'episode_number',
                    event.target.value
                  )
                }
                required
              />

              <label>{t('episodeTitle')} *</label>

              <input
                value={form.title}
                onChange={event =>
                  updateField('title', event.target.value)
                }
                placeholder={t('episodeTitle')}
                maxLength={200}
                required
              />

              <label>
                {t('videoFile')}
              </label>

              <input
                type="file"
                accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm"
                onChange={event =>
                  setVideoFile(
                    event.target.files?.[0] || null
                  )
                }
              />

              {videoFile && (
                <div className="admin-upload-row">
                  <span>{videoFile.name}</span>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void uploadVideo()}
                    disabled={uploading}
                  >
                    {uploading
                      ? <RefreshCw size={16} />
                      : <Upload size={16} />}

                    {uploading
                      ? t('uploading')
                      : t('uploadVideoLabel')}
                  </button>
                </div>
              )}

              <label>{t('videoLink')} *</label>

              <input
                type="url"
                value={form.video_url}
                onChange={event =>
                  updateField(
                    'video_url',
                    event.target.value
                  )
                }
                placeholder="https://..."
                required
              />

              <label>
                {t('subtitleLink')} (VTT)
              </label>

              <input
                type="url"
                value={form.subtitle_url}
                onChange={event =>
                  updateField(
                    'subtitle_url',
                    event.target.value
                  )
                }
                placeholder="https://..."
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 16px',
                  margin: '14px 0',
                  border: '1px solid rgba(255,255,255,0.18)',
                  borderRadius: 12,
                  background: form.is_premium ? 'rgba(160,0,16,0.16)' : 'rgba(255,255,255,0.04)'
                }}
              >
                <div>
                  <strong style={{ display: 'block', color: '#fff' }}>Premium эпизод</strong>
                  <small style={{ color: '#aaa' }}>Требуется активная Premium-подписка</small>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fff', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={form.is_premium}
                    onChange={event => setForm(current => ({ ...current, is_premium: event.target.checked }))}
                    style={{ width: 22, height: 22, accentColor: '#a00010' }}
                  />
                  {form.is_premium ? 'Включён' : 'Выключен'}
                </label>
              </div>

              <label>{t('durationSeconds')}</label>

              <input
                type="number"
                min="0"
                max="86400"
                value={form.duration_seconds}
                onChange={event =>
                  updateField(
                    'duration_seconds',
                    event.target.value
                  )
                }
                placeholder="120"
              />

              <button
                className="primary wide"
                type="submit"
                disabled={loading || uploading}
              >
                <Save size={17} />

                {loading
                  ? t('savingEpisode')
                  : editingId !== null
                    ? t('saveEpisodeChanges')
                    : t('createEpisode')}
              </button>

              {editingId !== null && (
                <button
                  className="icon-btn"
                  type="button"
                  onClick={resetForm}
                >
                  {t('cancelEditingEpisode')}
                </button>
              )}
            </form>
          </div>

          {message && (
            <div className="admin-message success">
              {message}
            </div>
          )}

          {error && (
            <div className="admin-message error">
              {error}
            </div>
          )}

          <div className="admin-list-heading">
            <h3>{t('episodesList')}</h3>

            <button
              className="icon-btn"
              onClick={() =>
                void loadEpisodes(selectedSeriesId)
              }
              disabled={episodesLoading}
              aria-label={t('refresh')}
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {episodesLoading && (
            <div className="empty">
              {t('loadingEpisodes')}
            </div>
          )}

          {!episodesLoading && episodes.length === 0 && (
            <div className="empty">
              {t('noEpisodes')}
            </div>
          )}

          {trackEpisodeId !== null && (
            <div className="admin-card audio-track-admin">
              <div className="admin-card-head">
                <Video size={20} />
                <b>Аудиодорожки эпизода {episodes.find(item => item.id === trackEpisodeId)?.episode_number}</b>
              </div>
              {trackLoading ? <div className="empty">Загрузка языков...</div> : (
                <>
                  {trackItems.length > 0 && (
                    <div className="audio-track-admin-list">
                      {trackItems.map(track => (
                        <div className="admin-person" key={track.id}>
                          <div className="admin-person-info">
                            <div className="admin-person-avatar"><Video size={17} /></div>
                            <div>
                              <b>{({ru:'Русский',en:'English',fr:'Français',es:'Español'} as Record<string,string>)[track.language_code] || track.language_code}</b>
                              <small>{track.is_default ? 'Основная дорожка' : 'Дополнительная дорожка'}</small>
                            </div>
                          </div>
                          <button type="button" className="admin-delete" onClick={() => void deleteAudioTrack(track.language_code)}><Trash2 size={16}/></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="admin-form">
                    <label>Язык озвучки</label>
                    <select className="admin-select" value={trackLanguage} onChange={event => setTrackLanguage(event.target.value)}>
                      <option value="ru">Русский</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
                    </select>
                    <label>Видеофайл озвучки</label>
                    <input type="file" accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm" onChange={event => setTrackFile(event.target.files?.[0] || null)} />
                    {trackFile && <div className="admin-upload-row"><span>{trackFile.name}</span><button type="button" className="secondary-button" onClick={() => void uploadAudioTrack()} disabled={trackUploading}>{trackUploading ? <RefreshCw size={15}/> : <Upload size={15}/>} {trackUploading ? 'Загрузка...' : 'Загрузить видео'}</button></div>}
                    <label>Или ссылка на видео</label>
                    <input type="url" value={trackVideoUrl} onChange={event => setTrackVideoUrl(event.target.value)} placeholder="https://..." />
                    <label>Ссылка на субтитры (VTT), если есть</label>
                    <input type="url" value={trackSubtitleUrl} onChange={event => setTrackSubtitleUrl(event.target.value)} placeholder="https://..." />
                    <label className="audio-default-toggle"><input type="checkbox" checked={trackDefault} onChange={event => setTrackDefault(event.target.checked)}/> Использовать как основную озвучку</label>
                    <button type="button" className="primary wide" onClick={() => void saveAudioTrack()} disabled={trackSaving || trackUploading || !trackVideoUrl.trim()}><Save size={16}/>{trackSaving ? 'Сохранение...' : 'Сохранить озвучку'}</button>
                  </div>
                </>
              )}
              <button type="button" className="icon-btn" onClick={() => {setTrackEpisodeId(null);setTrackItems([]);}}>Закрыть</button>
            </div>
          )}

          {!episodesLoading &&
            episodes.map(item => (
              <div
                className="admin-person"
                key={item.id}
              >
                <div className="admin-person-info">
                  <div className="admin-person-avatar">
                    <Video size={19} />
                  </div>

                  <div>
                    <b>
                      EP {item.episode_number}: {item.title} {item.is_premium ? '· PREMIUM' : ''}
                    </b>

                    <span>
                      {item.duration_seconds
                        ? `${Math.floor(item.duration_seconds / 60)} min`
                        : t('durationMissing')}
                    </span>

                    <small>
                      {item.video_url
                        ? t('videoAdded')
                        : t('videoMissing')}

                      {item.subtitle_url
                        ? ` · ${t('subtitlesAdded')}`
                        : ` · ${t('noSubtitles')}`}
                    </small>
                  </div>
                </div>

                <div className="admin-series-actions">
                  <button
                    className="icon-btn"
                    title="Управление озвучками"
                    aria-label={`Audio languages for episode ${item.episode_number}`}
                    onClick={() => void loadAudioTracks(item.id)}
                  >
                    <Volume2 size={17}/>
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`${t('editEpisode')} ${item.episode_number}`}
                    onClick={() => startEdit(item)}
                  >
                    <Edit3 size={17} />
                  </button>
                  {!item.is_premium && (
                    <button
                      type="button"
                      className="admin-premium-action"
                      aria-label={`Make episode ${item.episode_number} Premium`}
                      title="Сделать Premium"
                      disabled={premiumUpdatingId !== null}
                      onClick={() => void makeEpisodePremium(item)}
                    >
                      {premiumUpdatingId === item.id
                        ? <RefreshCw size={16} />
                        : <ShieldCheck size={16} />}
                      <span>Premium</span>
                    </button>
                  )}
                  {item.is_premium && (
                    <span className="admin-premium-status">♛ Premium</span>
                  )}

                  {isOwner && (
                    <button
                      className="admin-delete"
                      aria-label={`${t('deleteEpisode')} ${item.episode_number}`}
                      disabled={deletingId === item.id}
                      onClick={() =>
                        void deleteEpisode(item)
                      }
                    >
                      {deletingId === item.id
                        ? <RefreshCw size={17} />
                        : <Trash2 size={17} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
        </>
      )}

      <div className="admin-note">
        <ShieldCheck size={18} />
        {t('episodePermissions')}
      </div>
    </section>
  );
}
