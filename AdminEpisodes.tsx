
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
};

type EpisodeForm = {
  episode_number: string;
  title: string;
  video_url: string;
  subtitle_url: string;
  duration_seconds: string;
};

type Props = {
  role: 'owner' | 'admin';
  onBack: () => void;
  apiRequest: (path: string, options?: RequestInit) => Promise<any>;
};

const emptyForm: EpisodeForm = {
  episode_number: '1',
  title: '',
  video_url: '',
  subtitle_url: '',
  duration_seconds: ''
};

export default function AdminЭпизоды({
  role,
  onBack,
  apiRequest
}: Props) {
  const isOwner = role === 'owner';

  const [series, setSeries] = useState<ManagedSeries[]>([]);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [selectedSeriesId, setSelectedSeriesId] = useState('');

  const [episodes, setЭпизоды] = useState<Episode[]>([]);
  const [episodesLoading, setЭпизодыLoading] = useState(false);

  const [form, setForm] = useState<EpisodeForm>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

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

  const loadЭпизоды = async (seriesId: string) => {
    if (!seriesId) {
      setЭпизоды([]);
      return;
    }

    setЭпизодыLoading(true);
    setError('');

    try {
      const result = await apiRequest(
        `/admin/series/${encodeURIComponent(seriesId)}/episodes`
      );

      const items = (result.episodes || []) as Episode[];

      setЭпизоды(items);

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

      setЭпизоды([]);
    } finally {
      setЭпизодыLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSeriesId) {
      void loadЭпизоды(selectedSeriesId);
    } else {
      setЭпизоды([]);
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
          : ''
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
      setError('Сначала выберите видеофайл.');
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
        'Поддерживаемые форматы видео: MP4, MOV, M4V и WEBM.'
      );
      return;
    }

    const episodeNumber = Number(form.episode_number);

    if (
      !Number.isInteger(episodeNumber) ||
      episodeNumber < 1
    ) {
      setError('Перед загрузкой укажите корректный номер эпизода.');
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
          content_type: contentType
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

      const { data } = supabase.storage
        .from(signed.bucket)
        .getPublicUrl(signed.path);

      if (!data?.publicUrl) {
        throw new Error(
          'Video uploaded, but its public URL could not be created.'
        );
      }

      updateField('video_url', data.publicUrl);
      setVideoFile(null);

      setMessage(
        'Видео загружено. Сохраните эпизод, чтобы применить ссылку.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить видео.'
      );
    } finally {
      setUploading(false);
    }
  };

  const saveEpisode = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedSeriesId) {
      setError('Сначала выберите сериал.');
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
        'Номер эпизода должен быть от 1 до 10000.'
      );
      return;
    }

    if (!form.title.trim()) {
      setError('Укажите название эпизода.');
      return;
    }

    if (!form.video_url.trim()) {
      setError('Добавьте ссылку на видео или загрузите видеофайл.');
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
        'Длительность должна быть от 0 до 86400 секунд.'
      );
      return;
    }

    const payload = {
      episode_number: episodeNumber,
      title: form.title.trim(),
      video_url: form.video_url.trim(),
      subtitle_url: form.subtitle_url.trim(),
      duration_seconds: duration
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

        setMessage('Эпизод успешно обновлён.');
      } else {
        await apiRequest('/admin/episodes', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            series_id: selectedSeriesId
          })
        });

        setMessage('Эпизод успешно создан.');
      }

      setEditingId(null);
      setVideoFile(null);

      await loadЭпизоды(selectedSeriesId);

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

      setMessage('Эпизод удалён.');

      if (editingId === item.id) {
        setEditingId(null);
      }

      await loadЭпизоды(selectedSeriesId);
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
    <section className="profile admin-panel">
      <button
        className="icon-btn"
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Назад в админ-панель
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Video size={32} />
        </div>

        <span className="eyebrow">
          A.N. ENTERTAINMENT
        </span>

        <h2>Управление эпизодами</h2>

        <p>
          Добавление видео, субтитров и управление эпизодами
        </p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Film size={21} />
          <b>Выберите сериал</b>
        </div>

        {seriesLoading ? (
          <div className="empty">
            Загрузка сериалов...
          </div>
        ) : series.length === 0 ? (
          <div className="empty">
            Сериалы не найдены. Сначала создайте сериал.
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
                  ? 'Редактировать эпизод'
                  : 'Добавить эпизод'}
              </b>
            </div>

            <form
              className="admin-form"
              onSubmit={saveEpisode}
            >
              <label>Номер эпизода *</label>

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

              <label>Название эпизода *</label>

              <input
                value={form.title}
                onChange={event =>
                  updateField('title', event.target.value)
                }
                placeholder="Episode title"
                maxLength={200}
                required
              />

              <label>
                Видеофайл (MP4, MOV, M4V, WEBM)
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
                      ? 'Загрузка...'
                      : 'Загрузить видео'}
                  </button>
                </div>
              )}

              <label>Ссылка на видео *</label>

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
                Ссылка на английские субтитры (VTT)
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

              <label>Длительность в секундах</label>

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
                  ? 'Сохранение...'
                  : editingId !== null
                    ? 'Сохранить изменения'
                    : 'Создать эпизод'}
              </button>

              {editingId !== null && (
                <button
                  className="icon-btn"
                  type="button"
                  onClick={resetForm}
                >
                  Отменить редактирование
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
            <h3>Эпизоды</h3>

            <button
              className="icon-btn"
              onClick={() =>
                void loadЭпизоды(selectedSeriesId)
              }
              disabled={episodesLoading}
              aria-label="Обновить список эпизодов"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {episodesLoading && (
            <div className="empty">
              Загрузка эпизодов...
            </div>
          )}

          {!episodesLoading && episodes.length === 0 && (
            <div className="empty">
              Эпизодов пока нет. Добавьте первый эпизод выше.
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
                      ЭП {item.episode_number}: {item.title}
                    </b>

                    <span>
                      {item.duration_seconds
                        ? `${Math.floor(item.duration_seconds / 60)} min`
                        : 'Длительность не указана'}
                    </span>

                    <small>
                      {item.video_url
                        ? 'Видео добавлено'
                        : 'Видео отсутствует'}

                      {item.subtitle_url
                        ? ' · Субтитры добавлены'
                        : ' · Без субтитров'}
                    </small>
                  </div>
                </div>

                <div className="admin-series-actions">
                  <button
                    className="icon-btn"
                    aria-label={`Редактировать эпизод ${item.episode_number}`}
                    onClick={() => startEdit(item)}
                  >
                    <Edit3 size={17} />
                  </button>

                  {isOwner && (
                    <button
                      className="admin-delete"
                      aria-label={`Delete episode ${item.episode_number}`}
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
        Администраторы могут добавлять и редактировать эпизоды.
        Удалять эпизоды может только владелец.
      </div>
    </section>
  );
}
