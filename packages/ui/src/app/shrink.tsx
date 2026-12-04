'use client';
import { useEffect } from 'react';

/** Phone photos are 3–12 MB and Vercel refuses a request over 4.5 MB, so two photos in one
 *  form failed. Every visible image picker shrinks what's chosen to 2000 px JPEG first. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size < 900_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}

export function ShrinkImageUploads() {
  useEffect(() => {
    const pending = new Map<HTMLFormElement | null, Promise<void>>();
    const onChange = (e: Event) => {
      const input = e.target;
      // Hidden pickers belong to widgets that read and clear the files themselves.
      if (!(input instanceof HTMLInputElement) || input.type !== 'file' || input.hidden || !input.files?.length) return;
      const files = Array.from(input.files);
      if (!files.some((f) => f.type.startsWith('image/') && f.size >= 900_000)) return;
      const job = Promise.all(files.map(shrink)).then((out) => {
        const dt = new DataTransfer();
        out.forEach((f) => dt.items.add(f));
        input.files = dt.files;
      }).finally(() => pending.delete(input.form));
      pending.set(input.form, job);
    };
    // A submit while photos are still shrinking waits for them, then goes again.
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      const job = pending.get(form);
      if (!job) return;
      e.preventDefault(); e.stopPropagation();
      const by = e.submitter as HTMLElement | null;
      void job.then(() => form.requestSubmit(by && form.contains(by) ? by : undefined));
    };
    document.addEventListener('change', onChange, true);
    document.addEventListener('submit', onSubmit, true);
    return () => { document.removeEventListener('change', onChange, true); document.removeEventListener('submit', onSubmit, true); };
  }, []);
  return null;
}
