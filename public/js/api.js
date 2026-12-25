export async function fetchNews({ region = 'all', category = 'all', q = '', refresh = false } = {}) {
  const params = new URLSearchParams();
  if (region) params.set('region', region);
  if (category) params.set('category', category);
  if (q) params.set('q', q);
  if (refresh) params.set('refresh', '1');

  const res = await fetch(`/api/news?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to fetch news (${res.status})`);
  }
  return res.json();
}

export async function fetchFeeds() {
  const res = await fetch('/api/feeds');
  if (!res.ok) throw new Error('Failed to load feed list');
  return res.json();
}

export async function addCustomFeed({ name, url, category, region = 'us' }) {
  const res = await fetch('/api/feeds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, url, category, region })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not add custom feed');
  }
  return data;
}

export async function deleteCustomFeed(id) {
  const res = await fetch(`/api/feeds/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete custom feed');
  return res.json();
}

export async function fetchProjects() {
  const res = await fetch('/api/projects');
  if (!res.ok) throw new Error('Failed to load projects');
  return res.json();
}

export async function saveProject(project) {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(project)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save project');
  }
  return data;
}

export async function deleteProject(id) {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete project');
  return res.json();
}

export function getProxiedImageUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}
