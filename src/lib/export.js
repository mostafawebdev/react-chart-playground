// Getting the chart out of the page: the SVG we already drew, or a PNG rendered
// from it at a chosen pixel density.

export function serializeSvg(svgEl) {
  if (!svgEl) return '';
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  // Inline presentation is already on the elements, but a stylesheet in the page is
  // not: set the font so the exported file does not fall back to Times.
  clone.style.fontFamily = 'Inter, system-ui, sans-serif';
  clone.style.background = '#ffffff';
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
}

export function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function svgToPngBlob(svgEl, { scale = 2, width, height } = {}) {
  const markup = serializeSvg(svgEl);
  const w = width || Number(svgEl.getAttribute('width')) || 960;
  const h = height || Number(svgEl.getAttribute('height')) || 520;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas.toBlob returned nothing'))), 'image/png');
    };
    img.onerror = () => reject(new Error('the SVG could not be rasterised'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

export function slugifyFilename(title, fallback = 'chart') {
  const base = String(title || '').trim().toLowerCase();
  const cleaned = base.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}
