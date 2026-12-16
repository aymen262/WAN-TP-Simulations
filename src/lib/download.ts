export async function downloadAsset(url: string, fileName?: string): Promise<void> {
  const resolvedName = fileName || url.split('/').pop() || 'document';
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = resolvedName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
  } catch {
    const fallback = document.createElement('a');
    fallback.href = url;
    fallback.download = resolvedName;
    fallback.style.display = 'none';
    document.body.appendChild(fallback);
    fallback.click();
    document.body.removeChild(fallback);
  }
}
