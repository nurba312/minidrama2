import { useEffect, useState } from 'react';

const MAX_INPUT = 20 * 1024 * 1024;
const MAX_OUTPUT = 2 * 1024 * 1024;
const MAX_EDGE = 1200;
export const posterCopy = {
  ru: { title: 'Постер', choose: 'Выбрать фото', note: 'Фото из галереи; загрузится при сохранении.', link: 'Или указать ссылку', remove: 'Убрать постер', cancel: 'Отменить выбор', size: 'Выберите изображение до 20 МБ.', decode: 'Не удалось открыть фото. Попробуйте JPG, PNG или WebP.', uploadError: 'Не удалось загрузить постер. Попробуйте ещё раз.' },
  ky: { title: 'Постер', choose: 'Сүрөт тандоо', note: 'Галереядагы сүрөт сактаганда жүктөлөт.', link: 'Же шилтеме көрсөтүү', remove: 'Постерди алып салуу', cancel: 'Тандоону жокко чыгаруу', size: '20 МБ чейин сүрөт тандаңыз.', decode: 'Сүрөт ачылган жок. JPG, PNG же WebP колдонуңуз.', uploadError: 'Постер жүктөлгөн жок. Кайра аракет кылыңыз.' },
  en: { title: 'Poster', choose: 'Choose photo', note: 'Choose from your gallery; uploads when you save.', link: 'Or enter a URL', remove: 'Remove poster', cancel: 'Cancel selection', size: 'Choose an image up to 20 MB.', decode: 'Unable to open the photo. Try JPG, PNG or WebP.', uploadError: 'Unable to upload poster. Please try again.' },
  fr: { title: 'Affiche', choose: 'Choisir une photo', note: 'Photo de la galerie, envoyée lors de l’enregistrement.', link: 'Ou saisir une URL', remove: 'Supprimer l’affiche', cancel: 'Annuler la sélection', size: 'Choisissez une image de 20 Mo maximum.', decode: 'Impossible d’ouvrir la photo. Essayez JPG, PNG ou WebP.', uploadError: 'Échec du téléversement. Réessayez.' },
  es: { title: 'Póster', choose: 'Elegir foto', note: 'Foto de la galería; se sube al guardar.', link: 'O introducir una URL', remove: 'Quitar póster', cancel: 'Cancelar selección', size: 'Elige una imagen de hasta 20 MB.', decode: 'No se pudo abrir la foto. Prueba JPG, PNG o WebP.', uploadError: 'No se pudo subir el póster. Inténtalo de nuevo.' }
};
type Language = keyof typeof posterCopy;
type Copy = typeof posterCopy[Language];

export async function preparePosterFile(file: File, copy: Copy): Promise<Blob> {
  if (!file.size || file.size > MAX_INPUT) throw new Error(copy.size);
  if (file.type && !/^image\/(jpeg|png|webp|heic|heif|avif|bmp|gif)$/i.test(file.type)) throw new Error(copy.decode);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error(copy.decode)), 15000);
      img.onload = () => { window.clearTimeout(timer); resolve(); };
      img.onerror = () => { window.clearTimeout(timer); reject(new Error(copy.decode)); };
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error(copy.decode);
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(copy.decode);
    ctx.fillStyle = '#17131e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.72, 0.55]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.type === 'image/jpeg' && blob.size > 0 && blob.size <= MAX_OUTPUT) return blob;
    }
    throw new Error(copy.size);
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Props = {
  language: Language; url: string; file: File | null; disabled: boolean;
  onFile: (file: File | null) => void; onUrl: (url: string) => void;
};

export default function PosterPicker({ language, url, file, disabled, onFile, onUrl }: Props) {
  const copy = posterCopy[language];
  const [localUrl, setLocalUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
    if (!file) { setLocalUrl(''); return; }
    const next = URL.createObjectURL(file);
    setLocalUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const preview = file ? localUrl : (/^https?:\/\//i.test(url) ? url : '');
  return <section className="admin-poster-picker" style={{display:'grid', gap:10}}>
    <label>{copy.title}</label>
    {preview && <img src={preview} alt={copy.title} onError={() => setError(copy.decode)}
      style={{width:112, aspectRatio:'2 / 3', objectFit:'cover', borderRadius:12, background:'#252036'}} />}
    <label>
      {copy.choose}
      <input type="file" accept="image/*" disabled={disabled} onChange={event => {
        const chosen = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!chosen) return;
        if (!chosen.size || chosen.size > MAX_INPUT) { setError(copy.size); return; }
        if (chosen.type && !/^image\/(jpeg|png|webp|heic|heif|avif|bmp|gif)$/i.test(chosen.type)) { setError(copy.decode); return; }
        setError(''); onFile(chosen);
      }} />
    </label>
    {file && <small className="muted">{file.name}</small>}
    <small className="muted">{copy.note}</small>
    {error && <small className="admin-message error" role="alert">{error}</small>}
    {file ? <button type="button" className="secondary" disabled={disabled} onClick={() => {onFile(null); setError('');}}>{copy.cancel}</button>
      : url && <button type="button" className="secondary" disabled={disabled} onClick={() => {onUrl(''); setError('');}}>{copy.remove}</button>}
    <details>
      <summary>{copy.link}</summary>
      <input type="url" placeholder="https://..." value={url} disabled={disabled || Boolean(file)} onChange={event => {onUrl(event.target.value); setError('');}} />
    </details>
  </section>;
}
