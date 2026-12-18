const fs = require('fs');
const path = require('path');

// Inlined rather than served, so every page renders without a second request or a CDN.
const STYLES = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => (
        {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]
    ));
}

function formatBitrate(bps) {
    if (bps >= 1_000_000) return `${(bps / 1e6).toFixed(1)} Mbps`;
    if (bps > 0) return `${Math.round(bps / 1000)} kbps`;
    return '';
}

function plural(n, one, many) {
    return `${n} ${n === 1 ? one : many}`;
}

const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const icons = {
    tv: svg('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="m17 2-5 5-5-5"/>'),
    list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    settings: svg('<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>'),
    logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    external: svg('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    trash: svg('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
    refresh: svg('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
};

// Runs before first paint, so a dark-theme visitor never sees a white flash.
const THEME_BOOT = `<script>
(function () {
  var stored = null;
  try { stored = localStorage.getItem('theme'); } catch (e) {}
  var dark = stored ? stored === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
})();
</script>`;

const SHARED_SCRIPT = `<script>
(function () {
  var root = document.documentElement;
  function setTheme(t, remember) {
    root.setAttribute('data-theme', t);
    if (remember) { try { localStorage.setItem('theme', t); } catch (e) {} }
  }
  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('[data-theme-toggle]');
    if (toggle) {
      setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
      return;
    }
    var btn = e.target.closest('[data-copy]');
    if (!btn || !navigator.clipboard) return;
    navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(function () {
      var label = btn.querySelector('[data-copy-label]') || btn;
      var orig = label.textContent;
      label.textContent = 'Copied';
      btn.classList.add('btn-soft');
      setTimeout(function () { label.textContent = orig; btn.classList.remove('btn-soft'); }, 1200);
    });
  });
  // Follows the OS until the visitor picks a theme themselves.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    var stored = null;
    try { stored = localStorage.getItem('theme'); } catch (err) {}
    if (!stored) setTheme(e.matches ? 'dark' : 'light', false);
  });
})();
</script>`;

function layout({title, body, withNav = false}) {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#f5f6f8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0d0f14" media="(prefers-color-scheme: dark)">
  <title>${escapeHtml(title)}</title>
  ${THEME_BOOT}
  <style>${STYLES}</style>
</head>
<body${withNav ? ' class="has-nav"' : ''}>
${body}
${SHARED_SCRIPT}
</body>
</html>`;
}

function alertBlock(kind, message, role = 'status') {
    if (!message) return '';
    return `<div role="${role}" class="alert alert-${kind}">${message}</div>`;
}

function copyButton(text, {label = 'Copy', small = true} = {}) {
    return `<button type="button" class="btn btn-secondary${small ? ' btn-sm' : ''}" data-copy="${escapeHtml(text)}" title="Copy ${escapeHtml(text)}">${icons.copy}<span data-copy-label>${escapeHtml(label)}</span></button>`;
}

function urlRow(label, href, display) {
    return `<div class="url-row">
  ${label ? `<span class="url-label">${escapeHtml(label)}</span>` : ''}
  <a class="mono" href="${escapeHtml(href)}" title="${escapeHtml(display)}">${escapeHtml(display)}</a>
  ${copyButton(display)}
</div>`;
}

const NAV = [
    ['/playlists', 'Playlists', icons.list],
    ['/search', 'Search', icons.search],
    ['/settings', 'Settings', icons.settings],
];

function navTabs(active) {
    return NAV.map(([href, label, icon]) => `<a href="${href}" class="tab"${active === href ? ' aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('');
}

function header({user, active = ''} = {}) {
    return `
<header class="topbar">
  <div class="topbar-inner">
    <a href="/playlists" class="brand"><span class="brand-mark">${icons.tv}</span><span>AceStream</span></a>
    <nav class="tabs" aria-label="Main">${navTabs(active)}</nav>
    <div class="topbar-actions">
      <span id="engine-badge" class="badge" hidden></span>
      <span class="user">${escapeHtml(user)}</span>
      <button type="button" class="btn btn-ghost btn-icon" data-theme-toggle title="Toggle light/dark theme" aria-label="Toggle light/dark theme">
        <span class="theme-dark-icon">${icons.moon}</span><span class="theme-light-icon">${icons.sun}</span>
      </button>
      <form method="post" action="/logout">
        <button class="btn btn-ghost btn-icon" title="Sign out" aria-label="Sign out">${icons.logout}</button>
      </form>
    </div>
  </div>
</header>
<nav class="bottombar" aria-label="Main">${navTabs(active)}</nav>
<style>
  [data-theme="dark"] .theme-dark-icon, [data-theme="light"] .theme-light-icon { display: none; }
</style>
<script>
(function () {
  var badge = document.getElementById('engine-badge');
  function show(ok, text) {
    badge.className = 'badge ' + (ok ? 'badge-ok' : 'badge-err');
    badge.innerHTML = '<span class="dot"></span><span class="engine-text"></span>';
    badge.querySelector('.engine-text').textContent = text;
    badge.title = text;
    badge.hidden = false;
  }
  fetch('/api/engine/status')
    .then(function (r) { return r.json(); })
    .then(function (d) { d.ok ? show(true, 'Engine ' + (d.version || 'online')) : show(false, 'Engine offline'); })
    .catch(function () { show(false, 'Engine offline'); });
})();
</script>`;
}

function renderLogin({error} = {}) {
    return layout({
        title: 'AceStream — Sign in',
        body: `
<main class="auth">
  <form method="post" action="/login" autocomplete="on" class="card auth-card stack">
    <div>
      <div class="brand"><span class="brand-mark">${icons.tv}</span><span>AceStream</span></div>
      <h1>Sign in</h1>
      <p class="muted small" style="margin-top:.25rem">Manage your IPTV playlists.</p>
    </div>
    ${alertBlock('err', escapeHtml(error), 'alert')}
    <label class="field">
      <span class="label">Username</span>
      <input class="input" name="username" type="text" autocomplete="username" autocapitalize="none" required autofocus>
    </label>
    <label class="field">
      <span class="label">Password</span>
      <input class="input" name="password" type="password" autocomplete="current-password" required>
    </label>
    <button type="submit" class="btn btn-primary btn-block">Sign in</button>
  </form>
</main>
<div style="position:fixed;top:12px;right:12px">
  <button type="button" class="btn btn-ghost btn-icon" data-theme-toggle aria-label="Toggle light/dark theme">
    <span class="theme-dark-icon">${icons.moon}</span><span class="theme-light-icon">${icons.sun}</span>
  </button>
</div>
<style>[data-theme="dark"] .theme-dark-icon, [data-theme="light"] .theme-light-icon { display: none; }</style>`,
    });
}

function parseFlash(flash) {
    if (!flash) return null;
    const [kind] = String(flash).split(':');
    return {
        'created': 'Playlist created.',
        'updated': 'Playlist settings saved.',
        'stream-kind-saved': 'Stream format saved.',
        'category-added': 'Category added.',
        'category-updated': 'Category updated.',
        'category-removed': 'Category removed.',
        'channel-added': 'Channel added.',
        'channel-removed': 'Channel removed.',
        'channel-updated': 'Channel renamed.',
        'availability-refreshed': 'Availability refreshed.',
    }[kind] || null;
}

// A stable hue per playlist, so each tile keeps its colour across renames and reloads.
function hueFor(id) {
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360;
    return h;
}

function tileCover(playlist) {
    const logos = [...new Set(playlist.channels.map((c) => c.icon).filter(Boolean))].slice(0, 4);
    const initial = escapeHtml((playlist.name.trim().charAt(0) || '?').toUpperCase());
    // A logo that fails to load falls back to the tile's own colour rather than a broken image.
    const art = logos.length
        ? `<div class="pl-mosaic n${logos.length}">${logos.map((src) => `<span><img src="${escapeHtml(src)}" alt="" loading="lazy" onerror="this.remove()"></span>`).join('')}</div>`
        : `<span class="pl-initial">${initial}</span>`;
    return `<div class="pl-cover" style="--h:${hueFor(playlist.id)}">
  ${art}
  <span class="pl-kind">${playlist.streamKind === 'hls' ? 'HLS' : 'MPEG-TS'}</span>
</div>`;
}

function playlistTile({playlist, baseUrl}) {
    const idAttr = escapeHtml(playlist.id);
    const url = `${baseUrl}/${playlist.id}/playlist.m3u8`;
    const cats = playlist.categories || [];
    const chCount = (playlist.channels || []).length;
    const shown = cats.slice(0, 3).map((c) => `<span class="chip">${escapeHtml(c.name)}</span>`).join('');
    const more = cats.length > 3 ? `<span class="chip">+${cats.length - 3}</span>` : '';
    return `
<article class="pl-tile">
  ${tileCover(playlist)}
  <div class="pl-body">
    <h3 class="truncate"><a href="/playlists/${idAttr}" class="pl-link">${escapeHtml(playlist.name)}</a></h3>
    <p class="muted small">${plural(chCount, 'channel', 'channels')} · ${plural(cats.length, 'category', 'categories')}</p>
    ${cats.length ? `<div class="pl-chips">${shown}${more}</div>` : ''}
  </div>
  <div class="pl-foot">
    ${copyButton(url, {label: 'Copy URL'})}
    <span class="grow"></span>
    <form method="post" action="/playlists/${idAttr}/delete"
          onsubmit="return confirm('Delete this playlist? Its URL will stop working.');">
      <button class="btn btn-danger btn-sm btn-icon" title="Delete playlist" aria-label="Delete playlist">${icons.trash}</button>
    </form>
  </div>
</article>`;
}

function newPlaylistTile() {
    return `
<form method="post" action="/playlists" class="pl-tile pl-new">
  <span class="pl-new-icon">${icons.plus}</span>
  <label class="pl-new-field"><span class="sr-only">Name</span>
    <input class="input input-sm" name="name" placeholder="Name (optional)">
  </label>
  <button class="btn btn-primary btn-sm">Create playlist</button>
</form>`;
}

function renderPlaylists({user, playlists = [], baseUrl, flash, error} = {}) {
    const list = `<div class="pl-grid">${playlists.map((p) => playlistTile({playlist: p, baseUrl})).join('')}${newPlaylistTile()}</div>`;

    return layout({
        title: 'AceStream — Playlists',
        withNav: true,
        body: `
${header({user, active: '/playlists'})}
<main class="page stack">
  ${alertBlock('ok', escapeHtml(parseFlash(flash)))}
  ${alertBlock('err', escapeHtml(error), 'alert')}
  <section class="page-head">
    <div>
      <h1>Playlists</h1>
      <p class="muted small">Each playlist has a private URL. Anyone with the link can load it, so treat it like a password.</p>
    </div>
    ${playlists.length ? `<span class="small muted">${plural(playlists.length, 'playlist', 'playlists')}</span>` : ''}
  </section>
  ${list}
</main>`,
    });
}

function pickLogoUrl(icons_) {
    if (!Array.isArray(icons_) || icons_.length === 0) return '';
    const primary = icons_.find((i) => i && i.type === 0 && i.url);
    if (primary) return primary.url;
    const any = icons_.find((i) => i && i.url);
    return any ? any.url : '';
}

function statusBadge(status) {
    if (status === 2) return `<span class="badge badge-ok"><span class="dot"></span>Online</span>`;
    if (status === 1) return `<span class="badge badge-warn"><span class="dot"></span>Unstable</span>`;
    return `<span class="badge"><span class="dot"></span>Unknown</span>`;
}

function availabilityMeter(v) {
    const val = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    const pct = Math.round(val * 100);
    const color = pct >= 66 ? 'var(--ok)' : pct >= 33 ? 'var(--warn)' : 'var(--danger)';
    return `<span class="meter" title="Availability ${pct}%">
  <span class="meter-track"><span class="meter-fill" style="display:block;width:${pct}%;background:${color}"></span></span>
  <span class="tiny muted" style="font-variant-numeric:tabular-nums">${pct}%</span>
</span>`;
}

function chips(items, accent = false) {
    return (items || [])
        .filter(Boolean)
        .map((v) => `<span class="chip${accent ? ' chip-accent' : ''}">${escapeHtml(v)}</span>`)
        .join(' ');
}

function paginationLink({form, page, label, disabled}) {
    const params = new URLSearchParams();
    if (form.query) params.set('q', form.query);
    if (form.category) params.set('category', form.category);
    if (form.target) params.set('target', form.target);
    params.set('page_size', String(form.pageSize));
    params.set('page', String(page));
    if (disabled) return `<span class="btn btn-secondary btn-sm" aria-disabled="true">${escapeHtml(label)}</span>`;
    return `<a href="/search?${params.toString()}" class="btn btn-secondary btn-sm">${escapeHtml(label)}</a>`;
}

function buildTargetOptions(playlists, selectedValue) {
    return playlists
        .filter((p) => p.categories && p.categories.length > 0)
        .map((p) => {
            const opts = p.categories.map((c) => {
                const value = `${p.id}:${c.id}`;
                const selected = value === selectedValue ? ' selected' : '';
                return `<option value="${escapeHtml(value)}"${selected}>${escapeHtml(c.name)}</option>`;
            }).join('');
            return `<optgroup label="${escapeHtml(p.name)}">${opts}</optgroup>`;
        }).join('');
}

function addToPlaylistForm({item, resultName, resultIcon, targetOptions, form, hasTargets, hasPinnedTarget}) {
    if (!hasTargets) {
        return `<a href="/playlists" class="btn btn-ghost btn-sm">Create a category first</a>`;
    }
    const backFields = [
        ['q', form.query],
        ['category', form.category],
        ['page', form.page],
        ['page_size', form.pageSize],
    ]
        .filter(([, v]) => v !== undefined && v !== '' && v !== 0)
        .map(([k, v]) => `<input type="hidden" name="${k}" value="${escapeHtml(String(v))}">`)
        .join('');
    const placeholder = hasPinnedTarget ? '' : `<option value="">Add to…</option>`;
    return `
<form method="post" action="/search/add-channel" class="add-form">
  ${backFields}
  <input type="hidden" name="name" value="${escapeHtml(resultName)}">
  <input type="hidden" name="infohash" value="${escapeHtml(item.infohash)}">
  <input type="hidden" name="bitrate" value="${escapeHtml(String(item.bitrate || 0))}">
  ${resultIcon ? `<input type="hidden" name="icon" value="${escapeHtml(resultIcon)}">` : ''}
  <select name="target" required class="select select-sm" aria-label="Playlist category">
    ${placeholder}
    ${targetOptions}
  </select>
  <button class="btn btn-primary btn-sm">${icons.plus}<span>Add</span></button>
</form>`;
}

function renderResultCard({result, targetOptions, hasTargets, hasPinnedTarget, form, bulkEnabled}) {
    const name = result.name || '(unnamed)';
    const logo = pickLogoUrl(result.icons);
    const logoHtml = logo
        ? `<img src="${escapeHtml(logo)}" alt="" class="logo" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'logo',textContent:${escapeHtml(JSON.stringify(name.charAt(0).toUpperCase()))}}))">`
        : `<div class="logo">${escapeHtml(name.charAt(0).toUpperCase())}</div>`;
    const items = result.items || [];

    const streams = items.map((it) => {
        const tags = [chips(it.languages), chips(it.countries, true), chips(it.categories)].filter(Boolean).join(' ');
        const streamLinks = it.streams || [];
        const bulkCheckbox = bulkEnabled && it.infohash
            ? `<label class="row small" style="cursor:pointer">
    <input form="bulk-add-form" type="checkbox" name="channels"
           value="${escapeHtml(JSON.stringify({name, infohash: it.infohash, icon: logo, bitrate: it.bitrate || 0}))}"
           data-bulk-channel> Select
  </label>`
            : '';
        const streamButtons = streamLinks.length === 0
            ? `<span class="tiny faint">No stream URL configured</span>`
            : streamLinks.map((s) => `
    ${copyButton(s.url, {label: s.label})}
    <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" title="${escapeHtml(s.url)}">${icons.external}<span>${escapeHtml(s.label)}</span></a>`).join('');
        return `
<li class="stream">
  <div class="stack-sm" style="min-width:0">
    <div class="mono tiny muted break">${escapeHtml(it.infohash || '')}</div>
    ${it.name && it.name !== result.name ? `<div class="small">${escapeHtml(it.name)}</div>` : ''}
    ${it.bitrate || tags ? `<div class="row">${it.bitrate ? `<span class="tiny muted">${formatBitrate(it.bitrate)}</span>` : ''}${tags}</div>` : ''}
  </div>
  <div class="stream-health">
    ${statusBadge(it.status)}
    ${availabilityMeter(it.availability)}
  </div>
  <div class="stream-actions">
    ${bulkCheckbox}
    ${addToPlaylistForm({item: it, resultName: name, resultIcon: logo, targetOptions, form, hasTargets, hasPinnedTarget})}
    ${streamButtons}
  </div>
</li>`;
    }).join('');

    return `
<article class="card">
  <div class="result-head">
    ${logoHtml}
    <div class="grow">
      <h3 class="truncate">${escapeHtml(name)}</h3>
      <p class="tiny muted">${plural(items.length, 'stream', 'streams')}</p>
    </div>
  </div>
  <ul class="plain">${streams}</ul>
</article>`;
}

function renderSearch({user, form, target = null, categories, pageSizeOptions, results, total, time, error, flash, playlists = [], hasAnyStreamBase = true} = {}) {
    const categoryOptions = [
        `<option value="">All categories</option>`,
        ...categories.map((c) => `<option value="${escapeHtml(c.key)}"${form.category === c.key ? ' selected' : ''}>${escapeHtml(c.label)}</option>`),
    ].join('');

    const pageSizeSelect = pageSizeOptions
        .map((n) => `<option value="${n}"${form.pageSize === n ? ' selected' : ''}>${n} per page</option>`)
        .join('');

    const flashMsg = (() => {
        if (!flash) return null;
        const [kind, added, skipped] = String(flash).split(':');
        if (kind === 'added') return 'Channel added to playlist.';
        if (kind === 'bulk-added') {
            return `Added ${added} channel${added === '1' ? '' : 's'}${skipped === '0' ? '.' : `; skipped ${skipped} duplicate${skipped === '1' ? '' : 's'}.`}`;
        }
        return null;
    })();

    const pinnedTargetValue = target ? target.value : '';
    const hasPinnedTarget = Boolean(target);
    const targetOptions = buildTargetOptions(playlists, pinnedTargetValue);
    const hasTargets = targetOptions.length > 0;

    const bulkForm = target && results && results.length > 0 ? `
<form id="bulk-add-form" method="post" action="/search/add-channels" class="bulkbar">
  <input type="hidden" name="target" value="${escapeHtml(target.value)}">
  <input type="hidden" name="q" value="${escapeHtml(form.query)}">
  <input type="hidden" name="category" value="${escapeHtml(form.category)}">
  <input type="hidden" name="page" value="${escapeHtml(String(form.page))}">
  <input type="hidden" name="page_size" value="${escapeHtml(String(form.pageSize))}">
  <label class="row small" style="cursor:pointer;font-weight:560">
    <input type="checkbox" data-bulk-select-all> Select all on this page
  </label>
  <button class="btn btn-primary btn-sm">${icons.check}<span>Add selected</span></button>
</form>` : '';

    const pinnedBanner = target ? (() => {
        const params = new URLSearchParams();
        if (form.query) params.set('q', form.query);
        if (form.category) params.set('category', form.category);
        params.set('page_size', String(form.pageSize));
        return `<div role="status" class="alert alert-info spread">
  <span>Adding to <strong>${escapeHtml(target.playlistName)}</strong> → <strong>${escapeHtml(target.categoryName)}</strong></span>
  <a href="/search?${params.toString()}" class="btn btn-secondary btn-sm">Clear</a>
</div>`;
    })() : '';

    let body;
    if (results === null && !error) {
        body = `<div class="empty">Type a channel name or pick a category to browse.</div>`;
    } else if (results && results.length === 0) {
        body = `<div class="empty">Nothing matches this search.</div>`;
    } else if (results) {
        const cards = results.map((r) => renderResultCard({result: r, targetOptions, hasTargets, hasPinnedTarget, form, bulkEnabled: Boolean(target)})).join('');
        const from = form.page * form.pageSize + 1;
        const to = Math.min(total, from + results.length - 1);
        const hasNext = (form.page + 1) * form.pageSize < total;
        const summary = `<span class="small muted">${from}–${to} of ${total}${time ? ` · ${time.toFixed(2)}s` : ''}</span>`;
        body = `
<div class="stack">
  ${summary}
  <div class="list">${cards}</div>
  <div class="pager">
    ${summary}
    <div class="row">
      ${paginationLink({form, page: Math.max(0, form.page - 1), label: '← Previous', disabled: form.page === 0})}
      <span class="small muted">Page ${form.page + 1}</span>
      ${paginationLink({form, page: form.page + 1, label: 'Next →', disabled: !hasNext})}
    </div>
  </div>
</div>`;
    } else {
        body = '';
    }

    return layout({
        title: 'AceStream — Search',
        withNav: true,
        body: `
${header({user, active: '/search'})}
<main class="page stack">
  ${alertBlock('ok', escapeHtml(flashMsg))}
  ${pinnedBanner}
  ${hasAnyStreamBase ? '' : alertBlock('warn', 'No stream URL is configured. Set one in <a href="/settings">Settings</a> to copy or open streams.')}
  <section class="page-head">
    <div>
      <h1>Search channels</h1>
      <p class="muted small">Search the engine's channel catalogue. Leave the name empty and pick a category to browse.</p>
    </div>
  </section>
  <form method="get" action="/search" class="card form-grid search">
    <label class="field">
      <span class="label">Channel</span>
      <input class="input" type="search" name="q" value="${escapeHtml(form.query)}" placeholder="e.g. discovery, cnn, дом кино" enterkeyhint="search">
    </label>
    <label class="field">
      <span class="label">Category</span>
      <select class="select" name="category">${categoryOptions}</select>
    </label>
    <label class="field">
      <span class="label">Results</span>
      <select class="select" name="page_size">${pageSizeSelect}</select>
    </label>
    <input type="hidden" name="page" value="0">
    ${hasPinnedTarget ? `<input type="hidden" name="target" value="${escapeHtml(pinnedTargetValue)}">` : ''}
    <button class="btn btn-primary">${icons.search}<span>Search</span></button>
  </form>
  ${alertBlock('err', escapeHtml(error), 'alert')}
  ${bulkForm}
  ${body}
</main>
<script>
  document.addEventListener('change', function (e) {
    if (!e.target.matches('[data-bulk-select-all]')) return;
    document.querySelectorAll('[data-bulk-channel]').forEach(function (c) { c.checked = e.target.checked; });
  });
</script>`,
    });
}

function availabilityDot(avail) {
    if (avail === null || avail === undefined) return 'var(--faint)';
    if (avail >= 0.8) return 'var(--ok)';
    if (avail >= 0.5) return 'var(--warn)';
    return 'var(--danger)';
}

function guideBadge(guide, configured) {
    if (guide) {
        const count = guide.programmes.length;
        return `<span class="badge badge-ok" title="XMLTV channel ${escapeHtml(guide.xmltvId)}"><span class="dot"></span><span class="truncate" style="max-width:14rem">Guide · ${escapeHtml(guide.displayName)} · ${count}</span></span>`;
    }
    if (configured) return `<span class="badge" title="No XMLTV channel matched this name or EPG ID"><span class="dot"></span>No guide</span>`;
    return '';
}

function renderPlaylistDetail({user, playlist, baseUrl, lastBuiltAt, fileBytes, guideFor = () => null, guideConfigured = false, flash, error} = {}) {
    const idAttr = escapeHtml(playlist.id);
    const playlistUrl = `${baseUrl}/${playlist.id}/playlist.m3u8`;
    const epgUrl = `${baseUrl}/iptv/epg.xml`;

    const buildStatus = lastBuiltAt
        ? `Built ${escapeHtml(lastBuiltAt)} · ${escapeHtml(String(fileBytes))} bytes`
        : 'Not built yet';

    const categoryOptions = playlist.categories
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
        .join('');

    const categoriesSection = playlist.categories.length
        ? `<ul class="rows">${playlist.categories.map((c) => `
<li class="row">
  <form method="post" action="/playlists/${idAttr}/categories/${escapeHtml(c.id)}/update" class="inline-form grow">
    <input class="input input-sm" name="name" value="${escapeHtml(c.name)}" required aria-label="Category name">
    <button class="btn btn-secondary btn-sm">Save</button>
  </form>
  <a href="/search?target=${idAttr}%3A${escapeHtml(c.id)}" class="btn btn-soft btn-sm">${icons.search}<span>Find channels</span></a>
  <form method="post" action="/playlists/${idAttr}/categories/${escapeHtml(c.id)}/delete"
        onsubmit="return confirm('Remove this category and all its channels?');">
    <button class="btn btn-danger btn-sm btn-icon" title="Delete category" aria-label="Delete category">${icons.trash}</button>
  </form>
</li>`).join('')}</ul>`
        : `<p class="small muted">No categories yet. Add one below.</p>`;

    const channelsByCategory = new Map(playlist.categories.map((c) => [c.id, []]));
    for (const ch of playlist.channels) {
        if (!channelsByCategory.has(ch.categoryId)) channelsByCategory.set(ch.categoryId, []);
        channelsByCategory.get(ch.categoryId).push(ch);
    }
    const categoriesById = new Map(playlist.categories.map((c) => [c.id, c]));
    const channelGroups = [...channelsByCategory.entries()]
        .filter(([, list]) => list.length > 0)
        .map(([cid, list]) => {
            const catName = categoriesById.get(cid)?.name || '(unknown)';
            const rows = list.map((ch) => {
                const bitrateText = ch.bitrate ? formatBitrate(ch.bitrate) : '—';
                const guide = guideFor(ch.infohash);
                const epgPlaceholder = guide && !ch.epgId ? guide.xmltvId : 'EPG ID';
                return `
<div class="ch-row">
  <form method="post" action="/playlists/${idAttr}/channels/${escapeHtml(ch.id)}/update" class="inline-form ch-name">
    <input class="input input-sm" name="name" value="${escapeHtml(ch.name)}" required aria-label="Channel name">
    ${guideConfigured || ch.epgId ? `<input class="input input-sm mono" name="epgId" value="${escapeHtml(ch.epgId)}" placeholder="${escapeHtml(epgPlaceholder)}" aria-label="XMLTV channel ID" title="XMLTV channel ID. Leave empty to match by name." autocapitalize="none" spellcheck="false">` : ''}
    <button class="btn btn-secondary btn-sm">Save</button>
  </form>
  <div class="ch-info ch-hash">
    <span class="mono tiny muted truncate" title="${escapeHtml(ch.infohash)}">${escapeHtml(ch.infohash)}</span>
    ${guideBadge(guide, guideConfigured) ? `<span>${guideBadge(guide, guideConfigured)}</span>` : ''}
  </div>
  <span class="ch-meta" title="Added ${escapeHtml(ch.addedAt)}"><span class="dot" style="background:${availabilityDot(ch.availability)}"></span>${escapeHtml(bitrateText)}</span>
  <form method="post" action="/playlists/${idAttr}/channels/${escapeHtml(ch.id)}/delete" style="justify-self:end">
    <button class="btn btn-danger btn-sm btn-icon" title="Remove channel" aria-label="Remove channel">${icons.trash}</button>
  </form>
</div>`;
            }).join('');
            return `
<section class="group">
  <div class="group-head"><span class="section-title">${escapeHtml(catName)}</span><span class="tiny muted">${list.length}</span></div>
  ${rows}
</section>`;
        }).join('');

    const channelsSection = playlist.channels.length
        ? `<div class="stack">${channelGroups}</div>`
        : `<p class="small muted">No channels yet. ${playlist.categories.length ? 'Use Find channels on a category, or add one by infohash below.' : 'Create a category first.'}</p>`;

    const addChannelForm = playlist.categories.length
        ? `<form method="post" action="/playlists/${idAttr}/channels" class="form-grid cols-4">
  <label class="field">
    <span class="label">Channel name</span>
    <input class="input" name="name" required>
  </label>
  <label class="field">
    <span class="label">Infohash</span>
    <input class="input mono" name="infohash" required pattern="[0-9a-fA-F]{40}" title="40 hexadecimal characters" autocapitalize="none" spellcheck="false">
  </label>
  <label class="field">
    <span class="label">Category</span>
    <select class="select" name="categoryId" required>${categoryOptions}</select>
  </label>
  <button class="btn btn-primary">${icons.plus}<span>Add channel</span></button>
</form>`
        : '';

    return layout({
        title: `AceStream — ${playlist.name}`,
        withNav: true,
        body: `
${header({user, active: '/playlists'})}
<main class="page page-narrow stack" style="max-width:60rem">
  <nav class="crumbs"><a href="/playlists">Playlists</a><span>/</span>${escapeHtml(playlist.name)}</nav>
  ${alertBlock('ok', escapeHtml(parseFlash(flash)))}
  ${alertBlock('err', escapeHtml(error), 'alert')}

  <section class="card stack">
    <div class="spread">
      <h1>${escapeHtml(playlist.name)}</h1>
      <span class="tiny faint">${buildStatus}</span>
    </div>
    <div class="stack-sm">
      ${urlRow('M3U', `/${playlist.id}/playlist.m3u8`, playlistUrl)}
      ${urlRow('EPG', '/iptv/epg.xml', epgUrl)}
    </div>
    <hr>
    <form method="post" action="/playlists/${idAttr}/update" class="form-grid cols-3">
      <label class="field">
        <span class="label">Name</span>
        <input class="input" name="name" value="${escapeHtml(playlist.name)}" required>
      </label>
      <label class="field">
        <span class="label">Private ID</span>
        <input class="input mono" name="id" value="${idAttr}" pattern="[a-z0-9]{4,64}" required title="4–64 characters, a–z or 0–9" autocapitalize="none" spellcheck="false">
      </label>
      <button class="btn btn-secondary">Save</button>
    </form>
    <p class="tiny faint">Changing the ID changes the playlist URL; players using the old one stop working.</p>
    <hr>
    <form method="post" action="/playlists/${idAttr}/stream-kind" class="spread">
      <div class="row">
        <span class="label small muted" style="font-weight:550">Stream format</span>
        <div class="segmented" role="radiogroup" aria-label="Stream format">
          <label><input type="radio" name="streamKind" value="ts" ${playlist.streamKind !== 'hls' ? 'checked' : ''}>MPEG-TS</label>
          <label><input type="radio" name="streamKind" value="hls" ${playlist.streamKind === 'hls' ? 'checked' : ''}>HLS</label>
        </div>
      </div>
      <button class="btn btn-secondary btn-sm">Save format</button>
    </form>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>Categories</h2>
      <span class="tiny muted">${playlist.categories.length}</span>
    </div>
    ${categoriesSection}
    <form method="post" action="/playlists/${idAttr}/categories" class="inline-form" style="margin-top:1rem">
      <input class="input" name="name" placeholder="New category" required aria-label="New category name">
      <button class="btn btn-secondary">${icons.plus}<span>Add</span></button>
    </form>
  </section>

  <section class="card stack">
    <div class="card-head" style="margin-bottom:0">
      <h2>Channels <span class="tiny muted" style="font-weight:400">${playlist.channels.length}</span></h2>
      <form method="post" action="/playlists/${idAttr}/refresh-availability">
        <button class="btn btn-ghost btn-sm">${icons.refresh}<span>Refresh availability</span></button>
      </form>
    </div>
    ${channelsSection}
    ${addChannelForm ? `<hr>${addChannelForm}` : ''}
  </section>
</main>`,
    });
}

function guideStatus(guide) {
    if (!guide || !guide.configured) return '';
    const head = guide.refreshing
        ? 'Refreshing now…'
        : guide.refreshedAt ? `Last refreshed ${escapeHtml(guide.refreshedAt)}` : 'Not refreshed yet';
    const rows = (guide.sources || []).map((s) => `
<div class="source">
  <span class="mono tiny truncate" title="${escapeHtml(s.url)}">${escapeHtml(s.url)}</span>
  ${s.ok
        ? `<span class="small muted">${s.matched} of ${s.channels} guide channels matched · ${s.programmes} programmes${s.errors ? ` · ${s.errors} malformed entries skipped` : ''}</span>`
        : `<span class="small" style="color:var(--danger)">Failed: ${escapeHtml(s.error)}</span>`}
</div>`).join('');
    return `<div class="stack-sm">
  <span class="tiny faint">${head}</span>
  ${rows}
</div>`;
}

function renderSettings({user, raw, effective, defaults, guide, flash, error} = {}) {
    function field({name, label, help, value, placeholder, type = 'text', pattern}) {
        const patternAttr = pattern ? ` pattern="${escapeHtml(pattern)}"` : '';
        const typeAttr = type === 'number' ? ' inputmode="numeric"' : '';
        return `
<label class="field">
  <span class="label">${escapeHtml(label)}</span>
  <input class="input mono" type="${type}" name="${name}" value="${escapeHtml(String(value ?? ''))}" placeholder="${escapeHtml(placeholder || '')}"${patternAttr}${typeAttr} autocapitalize="none" spellcheck="false">
  ${help ? `<span class="help">${help}</span>` : ''}
</label>`;
    }

    return layout({
        title: 'AceStream — Settings',
        withNav: true,
        body: `
${header({user, active: '/settings'})}
<main class="page page-narrow stack">
  ${flash === 'saved' ? alertBlock('ok', 'Settings saved.') : ''}
  ${flash === 'epg-refreshing' ? alertBlock('info', 'Guide refresh started. Large guides take a minute or two; reload this page to see the result.') : ''}
  ${alertBlock('err', escapeHtml(error), 'alert')}
  <section class="page-head">
    <div>
      <h1>Settings</h1>
      <p class="muted small">Overrides for the engine and stream URLs. Clear a field to fall back to its default.</p>
    </div>
  </section>

  <form method="post" action="/settings" class="stack">
    <section class="card stack">
      <h2>Engine</h2>
      ${field({
        name: 'engineSearchUrl',
        label: 'Search URL',
        placeholder: defaults.engineSearchUrl,
        value: raw.engineSearchUrl || defaults.engineSearchUrl,
        help: `Default <code>${escapeHtml(defaults.engineSearchUrl)}</code>`,
    })}
      ${field({
        name: 'pageSize',
        label: 'Search page size (1–200)',
        type: 'number',
        placeholder: String(defaults.pageSize),
        value: raw.pageSize || defaults.pageSize,
        help: `Default <code>${escapeHtml(String(defaults.pageSize))}</code>`,
        pattern: '[0-9]+',
    })}
    </section>

    <section class="card stack">
      <div>
        <h2>Stream URLs</h2>
        <p class="small muted" style="margin-top:.25rem">Written into each playlist entry as <code>{url}?infohash=…</code>. Each playlist picks MPEG-TS or HLS.</p>
      </div>
      ${field({
        name: 'streamBaseTs',
        label: 'MPEG-TS',
        placeholder: defaults.streamBaseTs,
        value: raw.streamBaseTs || defaults.streamBaseTs,
        help: `Default <code>${escapeHtml(defaults.streamBaseTs)}</code>, usually <code>http://&lt;host&gt;:6879/ace/getstream</code>`,
    })}
      ${field({
        name: 'streamBaseHls',
        label: 'HLS (optional)',
        placeholder: 'http://192.168.1.7:6879/ace/manifest.m3u8',
        value: raw.streamBaseHls,
        help: `In use: <code>${escapeHtml(effective.streamBaseHls || 'none')}</code>`,
    })}
    </section>

    <section class="card stack">
      <div>
        <h2>Public address</h2>
        <p class="small muted" style="margin-top:.25rem">How players reach this app. Used for the EPG link inside every playlist.</p>
      </div>
      ${field({
        name: 'publicBaseUrl',
        label: 'Public base URL',
        placeholder: 'http://192.168.1.7:6880',
        value: raw.publicBaseUrl,
        help: `In use: <code>${escapeHtml(effective.publicBaseUrl)}</code>`,
    })}
    </section>

    <section class="card stack">
      <div class="spread">
        <div>
          <h2>Programme guide</h2>
          <p class="small muted" style="margin-top:.25rem">XMLTV files to take programmes from, one URL per line; <code>.gz</code> works too. Channels match by name, or by the EPG ID set on a channel. When two sources match a channel, the one listed first wins. Refreshed every 6 hours.</p>
        </div>
        ${guide && guide.configured ? `<button form="epg-refresh-form" class="btn btn-secondary btn-sm">${icons.refresh}<span>Refresh now</span></button>` : ''}
      </div>
      <label class="field">
        <span class="label">XMLTV sources</span>
        <textarea class="input textarea mono" name="xmltvUrls" rows="3" placeholder="https://example.com/guide.xml.gz" autocapitalize="none" spellcheck="false">${escapeHtml(raw.xmltvUrls)}</textarea>
      </label>
      ${guideStatus(guide)}
    </section>

    <div><button class="btn btn-primary">Save settings</button></div>
  </form>
  <form id="epg-refresh-form" method="post" action="/settings/epg-refresh" hidden></form>
</main>`,
    });
}

module.exports = {renderLogin, renderPlaylists, renderPlaylistDetail, renderSearch, renderSettings, escapeHtml};
