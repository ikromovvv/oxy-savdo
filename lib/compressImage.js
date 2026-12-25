// Rasmni brauzerda JPEG'ga siqadi (eng uzun tomon 1600px, ~550KB gacha) -> data URL
export async function compressImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  let q = 0.82;
  let blob;
  for (;;) {
    blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (!blob || blob.size <= 550 * 1024 || q <= 0.4) break;
    q -= 0.1;
  }
  if (!blob || blob.size > 650 * 1024) throw new Error('big');
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}
