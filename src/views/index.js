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
    play: svg('<path d="M7 4v16l13-8Z" fill="currentColor"/>'),
    close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    pencil: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    stats: svg('<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>'),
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
    if (!btn) return;
    copyText(btn.getAttribute('data-copy')).then(function () { flash(btn, true); }, function () { flash(btn, false); });
  });
  // The UI is usually reached over plain HTTP on the LAN, where navigator.clipboard
  // does not exist, so the selection-based copy is the fallback rather than an extra.
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) {}
      ta.remove();
      ok ? resolve() : reject();
    });
  }
  function flash(btn, ok) {
    var label = btn.querySelector('[data-copy-label]');
    if (!btn.dataset.copyOrig) btn.dataset.copyOrig = label ? label.textContent : '';
    clearTimeout(btn._copyTimer);
    btn.classList.remove('is-copied', 'is-copy-failed');
    void btn.offsetWidth;
    btn.classList.add(ok ? 'is-copied' : 'is-copy-failed');
    if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
    btn._copyTimer = setTimeout(function () {
      btn.classList.remove('is-copied', 'is-copy-failed');
      if (label) label.textContent = btn.dataset.copyOrig;
    }, 1600);
  }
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
    return `<button type="button" class="btn btn-secondary btn-copy${small ? ' btn-sm' : ''}" data-copy="${escapeHtml(text)}" title="Copy ${escapeHtml(text)}"><span class="copy-icon">${icons.copy}</span><span class="copied-icon">${icons.check}</span><span data-copy-label aria-live="polite">${escapeHtml(label)}</span></button>`;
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
        'category-added': 'Category added.',
        'channel-added': 'Channel added.',
        'saved': 'Changes saved.',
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

function newPlaylistTile({newId, baseUrl}) {
    const id = escapeHtml(newId);
    return `
<form method="post" action="/playlists" class="pl-tile pl-new">
  <span class="pl-new-icon">${icons.plus}</span>
  <label class="pl-new-field"><span class="sr-only">Name</span>
    <input class="input input-sm" name="name" placeholder="Name (optional)">
  </label>
  <div class="pl-new-id" data-id-editor>
    <span class="tiny faint">URL</span>
    <span class="mono tiny pl-new-url"><span class="faint">${escapeHtml(baseUrl)}/</span><span class="pl-id-link" data-id-edit role="textbox" aria-label="Playlist ID" title="Click to choose your own ID" tabindex="0" spellcheck="false" autocapitalize="none">${id}</span><span class="faint">/playlist.m3u8</span></span>
    <input type="hidden" name="id" value="${id}">
  </div>
  <button class="btn btn-primary btn-sm">Create playlist</button>
</form>
<script>
(function () {
  var form = document.currentScript.previousElementSibling;
  var link = form.querySelector('[data-id-edit]');
  var input = form.querySelector('input[name="id"]');
  var valid = /^[a-z0-9]{4,64}$/;
  var last = input.value;
  function edit() {
    if (link.isContentEditable) return;
    link.contentEditable = 'plaintext-only';
    link.focus();
    var range = document.createRange();
    range.selectNodeContents(link);
    var sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  function sync() {
    var v = link.textContent.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
    // Only rewrite the text when it changed, so the caret is not thrown to the start.
    if (v !== link.textContent) {
      link.textContent = v;
      var range = document.createRange();
      range.selectNodeContents(link);
      range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    link.classList.toggle('is-invalid', !valid.test(v));
    if (valid.test(v)) input.value = v;
  }
  function done(revert) {
    if (revert || !valid.test(link.textContent)) link.textContent = revert ? last : input.value;
    input.value = link.textContent;
    last = input.value;
    link.classList.remove('is-invalid');
    link.contentEditable = 'false';
  }
  link.addEventListener('click', edit);
  link.addEventListener('keydown', function (e) {
    if (!link.isContentEditable) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); edit(); }
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); done(false); link.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); done(true); link.blur(); }
  });
  link.addEventListener('input', sync);
  link.addEventListener('blur', function () { if (link.isContentEditable) done(false); });
})();
</script>`;
}

function renderPlaylists({user, playlists = [], baseUrl, newId, flash, error} = {}) {
    const list = `<div class="pl-grid">${playlists.map((p) => playlistTile({playlist: p, baseUrl})).join('')}${newPlaylistTile({newId, baseUrl})}</div>`;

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
    ${it.infohash ? `<button type="button" class="btn btn-soft btn-sm" data-play="${escapeHtml(it.infohash)}" data-play-title="${escapeHtml(name)}">${icons.play}<span>Play</span></button>` : ''}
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

function playerDialog() {
    return `
<dialog id="player" class="player" aria-label="Player">
  <div class="player-head">
    <h3 class="truncate" data-player-title></h3>
    <button type="button" class="btn btn-ghost btn-sm" data-stats-toggle aria-pressed="false" title="Show peers and transfer speeds">${icons.stats}<span>Stats</span></button>
    <button type="button" class="btn btn-ghost btn-icon" data-player-close aria-label="Close player">${icons.close}</button>
  </div>
  <div class="player-stage">
    <video controls playsinline autoplay></video>
    <div class="player-status" data-player-status></div>
  </div>
  <dl class="player-stats" data-stats hidden>
    <div><dt>Status</dt><dd data-stat="status">—</dd></div>
    <div><dt>Peers</dt><dd data-stat="peers">—</dd></div>
    <div><dt>Download</dt><dd data-stat="down">—</dd></div>
    <div><dt>Upload</dt><dd data-stat="up">—</dd></div>
    <div><dt>Downloaded</dt><dd data-stat="downloaded">—</dd></div>
    <div><dt>Uploaded</dt><dd data-stat="uploaded">—</dd></div>
  </dl>
</dialog>
<script>
(function () {
  var dialog = document.getElementById('player');
  var video = dialog.querySelector('video');
  var statusEl = dialog.querySelector('[data-player-status]');
  var statsEl = dialog.querySelector('[data-stats]');
  var toggle = dialog.querySelector('[data-stats-toggle]');
  var poll = null;
  var playing = '';
  var STATUS = {prebuf: 'Buffering', dl: 'Downloading', check: 'Checking', wait: 'Waiting', idle: 'Idle', starting: 'Starting', direct: 'Direct source, no P2P'};

  function status(text) {
    statusEl.textContent = text || '';
    statusEl.hidden = !text;
  }
  function bytes(n) {
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    return Math.round(n / 1024) + ' KB';
  }
  // The engine reports KiB/s; players think in bits.
  function speed(kib) {
    var mbit = kib * 8 * 1024 / 1e6;
    return mbit >= 1 ? mbit.toFixed(1) + ' Mbit/s' : Math.round(mbit * 1000) + ' kbit/s';
  }
  function set(key, value) { statsEl.querySelector('[data-stat="' + key + '"]').textContent = value; }

  function refresh() {
    fetch('/api/play/stats?infohash=' + playing).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.playing) { set('status', 'Stopped'); return; }
      if (d.error) { set('status', 'Unavailable'); return; }
      set('status', STATUS[d.status] || d.status || 'Looking for peers');
      if (d.status === 'starting' || d.status === 'direct') return;
      set('peers', d.peers);
      set('down', speed(d.speedDown));
      set('up', speed(d.speedUp));
      set('downloaded', bytes(d.downloaded));
      set('uploaded', bytes(d.uploaded));
    }).catch(function () { set('status', 'Unavailable'); });
  }
  function showStats(on) {
    statsEl.hidden = !on;
    toggle.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem('playerStats', on ? '1' : ''); } catch (e) {}
    clearInterval(poll);
    poll = null;
    if (on && dialog.open) { refresh(); poll = setInterval(refresh, 2000); }
  }

  function stop() {
    clearInterval(poll);
    poll = null;
    video.removeAttribute('src');
    video.load();
  }

  // Starting another channel replaces the source, and the server stops the previous one.
  function play(infohash, title) {
    stop();
    playing = infohash;
    dialog.querySelector('[data-player-title]').textContent = title;
    statsEl.querySelectorAll('dd').forEach(function (dd) { dd.textContent = '—'; });
    status('Connecting to peers…');
    if (!dialog.open) dialog.showModal();
    video.src = '/api/play/' + infohash;
    var started = video.play();
    if (started && started.catch) started.catch(function () {});
    var stored = false;
    try { stored = localStorage.getItem('playerStats') === '1'; } catch (e) {}
    showStats(stored);
  }

  video.addEventListener('playing', function () { status(''); });
  video.addEventListener('waiting', function () { if (video.src) status('Buffering…'); });
  video.addEventListener('error', function () {
    if (video.getAttribute('src')) status('The stream did not start. It may have no peers right now.');
  });
  toggle.addEventListener('click', function () { showStats(statsEl.hidden); });
  // The close event is queued, so a Play clicked right after closing must not be undone.
  dialog.addEventListener('close', function () { if (!dialog.open) stop(); });
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog || e.target.closest('[data-player-close]')) dialog.close();
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-play]');
    if (btn) play(btn.getAttribute('data-play'), btn.getAttribute('data-play-title'));
  });
})();
</script>`;
}

function renderSearch({user, form, target = null, categories, pageSizeOptions, results, total, time, hidden = 0, error, flash, playlists = []} = {}) {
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
    } else if (results && results.length === 0 && !hidden) {
        body = `<div class="empty">Nothing matches this search.</div>`;
    } else if (results) {
        const cards = results.map((r) => renderResultCard({result: r, targetOptions, hasTargets, hasPinnedTarget, form, bulkEnabled: Boolean(target)})).join('');
        const from = form.page * form.pageSize + 1;
        // The engine's page is the unit; hiding streams on it must not shift the range.
        const to = Math.min(total, (form.page + 1) * form.pageSize);
        const hasNext = (form.page + 1) * form.pageSize < total;
        const hiddenNote = hidden && target ? ` · ${plural(hidden, 'stream', 'streams')} already in ${escapeHtml(target.categoryName)} hidden` : '';
        const summary = `<span class="small muted">${from}–${to} of ${total}${hiddenNote}${time ? ` · ${time.toFixed(2)}s` : ''}</span>`;
        body = `
<div class="stack">
  ${summary}
  ${cards ? `<div class="list">${cards}</div>` : `<div class="empty">Everything on this page is already in ${escapeHtml(target ? target.categoryName : 'the category')}. Try the next page.</div>`}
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
  <section class="page-head">
    <div>
      <h1>Search channels</h1>
      <p class="muted small">Search the engine's channel catalogue. Leave the name empty and pick a category to browse.</p>
    </div>
  </section>
  <div class="search-progress" aria-hidden="true"></div>
  <form method="get" action="/search" class="card form-grid search" data-search-form>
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
    <button class="btn btn-primary" data-search-submit><span class="spinner" aria-hidden="true"></span>${icons.search}<span data-search-label>Search</span></button>
  </form>
  <div role="status" class="searching-note" data-searching-note hidden><span class="spinner" aria-hidden="true"></span>Searching the catalogue…</div>
  <div class="search-results">
  ${alertBlock('err', escapeHtml(error), 'alert')}
  ${bulkForm}
  ${body}
  </div>
</main>
${playerDialog()}
<script>
  // A search is a full page load that can wait on the engine's rate limit, so the page
  // shows that it is working rather than looking stuck.
  (function () {
    var form = document.querySelector('[data-search-form]');
    var label = form.querySelector('[data-search-label]');
    var button = form.querySelector('[data-search-submit]');
    var note = document.querySelector('[data-searching-note]');
    function busy(on) {
      document.body.classList.toggle('is-searching', on);
      button.disabled = on;
      label.textContent = on ? 'Searching…' : 'Search';
      note.hidden = !on;
    }
    form.addEventListener('submit', function () { busy(true); });
    document.addEventListener('click', function (e) {
      var link = e.target.closest('.pager a');
      if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) busy(true);
    });
    // Back/forward can restore the page as it was when it left, still marked busy.
    window.addEventListener('pageshow', function () { busy(false); });
  })();

  // Adding in place keeps the results on screen; a redirect would search again.
  (function () {
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.hidden = true;
    document.body.appendChild(toast);
    var timer = null;
    function say(text, ok) {
      toast.textContent = text;
      toast.className = 'toast ' + (ok ? 'toast-ok' : 'toast-err');
      toast.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(function () { toast.hidden = true; }, ok ? 2500 : 6000);
    }
    function markAdded(stream, categoryName) {
      if (!stream) return;
      var addForm = stream.querySelector('.add-form');
      if (addForm) {
        var badge = document.createElement('span');
        badge.className = 'badge badge-ok';
        badge.textContent = '✓ Added' + (categoryName ? ' to ' + categoryName : '');
        addForm.replaceWith(badge);
      }
      var check = stream.querySelector('[data-bulk-channel]');
      if (check) check.closest('label').remove();
      stream.classList.add('is-added');
    }
    function post(form) {
      return fetch(form.action, {
        method: 'POST',
        headers: {'Accept': 'application/json'},
        body: new URLSearchParams(new FormData(form)),
      }).then(function (r) {
        return r.json().catch(function () { return {ok: false, error: 'Unexpected response (' + r.status + ')'}; });
      });
    }
    document.addEventListener('submit', function (e) {
      var form = e.target;
      var single = form.matches('.add-form');
      if (!single && form.id !== 'bulk-add-form') return;
      e.preventDefault();
      var buttons = form.querySelectorAll('button');
      buttons.forEach(function (b) { b.disabled = true; });
      var picked = single ? [] : [].slice.call(document.querySelectorAll('[data-bulk-channel]:checked'));
      post(form).then(function (d) {
        if (!d.ok) { say(d.error || 'Could not add the channel.', false); return; }
        if (single) {
          markAdded(form.closest('.stream'), d.categoryName);
          say('Added to ' + d.categoryName + '.', true);
        } else {
          picked.forEach(function (c) { markAdded(c.closest('.stream'), d.categoryName); });
          var all = document.querySelector('[data-bulk-select-all]');
          if (all) all.checked = false;
          say('Added ' + d.added + ' to ' + d.categoryName + (d.skipped ? '; ' + d.skipped + ' already there.' : '.'), true);
        }
      }).catch(function () {
        say('Could not reach the server.', false);
      }).finally(function () {
        buttons.forEach(function (b) { b.disabled = false; });
      });
    });
  })();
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

function channelLogo(ch) {
    const initial = escapeHtml((ch.name.trim().charAt(0) || '?').toUpperCase());
    return ch.icon
        ? `<span class="ch-logo"><img src="${escapeHtml(ch.icon)}" alt="" loading="lazy" onerror="this.parentNode.textContent=${escapeHtml(JSON.stringify(initial))}"></span>`
        : `<span class="ch-logo">${initial}</span>`;
}

function removeToggle(key, label) {
    return `<button type="button" class="btn btn-danger btn-sm btn-icon" data-remove="${escapeHtml(key)}" title="Remove ${escapeHtml(label)}" aria-label="Remove ${escapeHtml(label)}" aria-pressed="false"><span class="rm-icon">${icons.trash}</span><span class="undo-icon">${icons.undo}</span></button>`;
}

function renderPlaylistDetail({user, playlist, baseUrl, lastBuiltAt, fileBytes, guideFor = () => null, guideConfigured = false, availability = {}, flash, error} = {}) {
    const idAttr = escapeHtml(playlist.id);
    const playlistUrl = `${baseUrl}/${playlist.id}/playlist.m3u8`;
    const epgUrl = `${baseUrl}/iptv/epg.xml`;

    const channelsByCategory = new Map(playlist.categories.map((c) => [c.id, []]));
    for (const ch of playlist.channels) {
        if (!channelsByCategory.has(ch.categoryId)) channelsByCategory.set(ch.categoryId, []);
        channelsByCategory.get(ch.categoryId).push(ch);
    }
    const categoriesById = new Map(playlist.categories.map((c) => [c.id, c]));

    const categoryRows = playlist.categories.map((c) => {
        const count = (channelsByCategory.get(c.id) || []).length;
        return `
<li class="cat-row" data-row="cat:${escapeHtml(c.id)}" data-label="${escapeHtml(c.name)}" data-count="${count}">
  <button type="button" class="cat-name" data-cat-filter="cat:${escapeHtml(c.id)}" aria-pressed="false" title="Show only ${escapeHtml(c.name)}">${escapeHtml(c.name)}</button>
  <input class="input input-sm cat-input" data-field="cat:${escapeHtml(c.id)}" data-orig="${escapeHtml(c.name)}" value="${escapeHtml(c.name)}" required aria-label="Category name" hidden>
  <span class="tiny muted cat-count" title="${plural(count, 'channel', 'channels')}">${count}</span>
  <button type="button" class="btn btn-ghost btn-sm btn-icon" data-cat-rename title="Rename ${escapeHtml(c.name)}" aria-label="Rename category">${icons.pencil}</button>
  <a href="/search?target=${idAttr}%3A${escapeHtml(c.id)}" class="btn btn-ghost btn-sm btn-icon" title="Find channels for ${escapeHtml(c.name)}" aria-label="Find channels">${icons.search}</a>
  ${removeToggle(`cat:${c.id}`, `category ${c.name}`)}
</li>`;
    }).join('');

    const channelGroups = [...channelsByCategory.entries()]
        .filter(([, list]) => list.length > 0)
        .map(([cid, list]) => {
            const catName = categoriesById.get(cid)?.name || '(unknown)';
            const rows = list.map((ch) => {
                const guide = guideFor(ch.infohash);
                const epgPlaceholder = guide && !ch.epgId ? guide.xmltvId : 'EPG ID';
                const badge = guideBadge(guide, guideConfigured);
                const pct = ch.availability === null || ch.availability === undefined ? null : Math.round(ch.availability * 100);
                return `
<div class="ch-row" data-row="ch:${escapeHtml(ch.id)}" data-label="${escapeHtml(ch.name)}">
  ${channelLogo(ch)}
  <div class="ch-main">
    <input class="input input-sm input-ghost ch-name" data-field="ch:${escapeHtml(ch.id)}:name" data-orig="${escapeHtml(ch.name)}" value="${escapeHtml(ch.name)}" required aria-label="Channel name">
    <div class="ch-sub">
      <span class="mono tiny faint truncate" title="${escapeHtml(ch.infohash)}">${escapeHtml(ch.infohash)}</span>
      ${badge}
    </div>
  </div>
  ${guideConfigured || ch.epgId ? `<input class="input input-sm input-ghost mono ch-epg" data-field="ch:${escapeHtml(ch.id)}:epgId" data-orig="${escapeHtml(ch.epgId)}" value="${escapeHtml(ch.epgId)}" placeholder="${escapeHtml(epgPlaceholder)}" aria-label="XMLTV channel ID" title="XMLTV channel ID. Leave empty to match by name." autocapitalize="none" spellcheck="false">` : '<span class="ch-epg-none"></span>'}
  <span class="ch-meta" title="${pct === null ? 'Availability not measured yet' : `Availability ${pct}%`}"><span class="dot" style="background:${availabilityDot(ch.availability)}"></span>${ch.bitrate ? escapeHtml(formatBitrate(ch.bitrate)) : '—'}</span>
  <button type="button" class="btn btn-soft btn-sm btn-icon ch-play" data-play="${escapeHtml(ch.infohash)}" data-play-title="${escapeHtml(ch.name)}" title="Play ${escapeHtml(ch.name)}" aria-label="Play ${escapeHtml(ch.name)}">${icons.play}</button>
  ${removeToggle(`ch:${ch.id}`, `channel ${ch.name}`)}
</div>`;
            }).join('');
            return `
<section class="group" data-group="cat:${escapeHtml(cid)}">
  <div class="group-head"><span class="section-title">${escapeHtml(catName)}</span><span class="tiny muted">${list.length}</span></div>
  ${rows}
</section>`;
        }).join('');

    const categoryOptions = playlist.categories
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
        .join('');

    const addChannelForm = playlist.categories.length
        ? `<details class="card add-card">
  <summary>${icons.plus}<span>Add a channel by infohash</span></summary>
  <form method="post" action="/playlists/${idAttr}/channels" class="form-grid cols-4" data-immediate>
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
    <button class="btn btn-primary">${icons.plus}<span>Add</span></button>
  </form>
</details>`
        : '';

    const availabilityNote = availability.refreshedAt
        ? `Availability updated <time data-ago="${escapeHtml(availability.refreshedAt)}">${escapeHtml(availability.refreshedAt)}</time>`
        : `Availability updates every ${availability.everyMinutes || 15} minutes`;

    return layout({
        title: `AceStream — ${playlist.name}`,
        withNav: true,
        body: `
${header({user, active: '/playlists'})}
<main class="page stack detail">
  <nav class="crumbs"><a href="/playlists">Playlists</a><span>/</span>${escapeHtml(playlist.name)}</nav>
  ${alertBlock('ok', escapeHtml(parseFlash(flash)))}
  ${alertBlock('err', escapeHtml(error), 'alert')}

  <section class="detail-head">
    <input class="title-input" data-field="name" data-orig="${escapeHtml(playlist.name)}" value="${escapeHtml(playlist.name)}" aria-label="Playlist name" title="Click to rename">
    <p class="tiny faint">${plural(playlist.channels.length, 'channel', 'channels')} · ${lastBuiltAt ? `Built <time data-ago="${escapeHtml(lastBuiltAt)}">${escapeHtml(lastBuiltAt)}</time> · ${escapeHtml(String(fileBytes))} bytes` : 'Not built yet'} · ${availabilityNote}</p>
  </section>

  <div class="detail-grid">
    <aside class="detail-side">
      <section class="card stack">
        <h2>Access</h2>
        <div class="stack-sm">
          ${urlRow('M3U', `/${playlist.id}/playlist.m3u8`, playlistUrl)}
          ${urlRow('EPG', '/iptv/epg.xml', epgUrl)}
        </div>
        <label class="field">
          <span class="label">Private ID</span>
          <input class="input input-sm mono" data-field="id" data-orig="${idAttr}" value="${idAttr}" pattern="[a-z0-9]{4,64}" required title="4–64 characters, a–z or 0–9" autocapitalize="none" spellcheck="false">
          <span class="help">Changing it changes the URL; players using the old one stop working.</span>
        </label>
        <div class="field">
          <span class="label">Stream format</span>
          <div class="segmented" role="radiogroup" aria-label="Stream format" data-field="streamKind" data-orig="${playlist.streamKind === 'hls' ? 'hls' : 'ts'}">
            <label><input type="radio" name="streamKind" value="ts" ${playlist.streamKind !== 'hls' ? 'checked' : ''}>MPEG-TS</label>
            <label><input type="radio" name="streamKind" value="hls" ${playlist.streamKind === 'hls' ? 'checked' : ''}>HLS</label>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <h2>Categories</h2>
          <button type="button" class="btn btn-ghost btn-sm" data-cat-all hidden>Show all</button>
          <span class="tiny muted" data-cat-total>${playlist.categories.length}</span>
        </div>
        ${playlist.categories.length ? `<ul class="cat-list">${categoryRows}</ul>` : '<p class="small muted">No categories yet.</p>'}
        <form method="post" action="/playlists/${idAttr}/categories" class="inline-form" style="margin-top:0.75rem" data-immediate>
          <input class="input input-sm" name="name" placeholder="New category" required aria-label="New category name">
          <button class="btn btn-secondary btn-sm">${icons.plus}<span>Add</span></button>
        </form>
      </section>
    </aside>

    <section class="detail-main stack">
      ${playlist.channels.length
        ? `<div class="stack">${channelGroups}<div class="empty" data-filter-empty hidden></div></div>`
        : `<div class="empty">No channels yet. ${playlist.categories.length ? 'Use the search icon on a category, or add one by infohash below.' : 'Create a category first.'}</div>`}
      ${addChannelForm}
    </section>
  </div>
</main>

<div class="savebar" data-savebar hidden>
  <div class="savebar-inner">
    <span class="small"><strong data-dirty-count>0</strong> unsaved <span data-dirty-noun>changes</span></span>
    <span class="small savebar-error" data-invalid hidden>Fix the highlighted fields to save.</span>
    <span class="grow"></span>
    <button type="button" class="btn btn-ghost btn-sm" data-discard>Discard</button>
    <button type="button" class="btn btn-primary btn-sm" data-review>Save changes</button>
  </div>
</div>

<dialog class="confirm" id="confirm-save" aria-labelledby="confirm-title">
  <form method="post" action="/playlists/${idAttr}/save" class="stack">
    <div>
      <h3 id="confirm-title">Save <span data-confirm-count></span>?</h3>
      <p class="small muted" style="margin-top:.25rem">The playlist is rebuilt as soon as they are saved.</p>
    </div>
    <ul class="change-list" data-change-list></ul>
    <input type="hidden" name="changes">
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="btn btn-secondary btn-sm" data-cancel>Cancel</button>
      <button class="btn btn-primary btn-sm" data-confirm>Save</button>
    </div>
  </form>
</dialog>
${playerDialog()}
${DETAIL_SCRIPT}`,
    });
}

// Edits stay in the page until one confirmed save sends them all; the server applies
// them in a single write.
const DETAIL_SCRIPT = `<script>
(function () {
  var fields = [].slice.call(document.querySelectorAll('[data-field]'));
  var removed = new Set();
  var bar = document.querySelector('[data-savebar]');
  var dialog = document.getElementById('confirm-save');
  var saving = false;

  function rowLabel(key) {
    var row = document.querySelector('[data-row="' + key + '"]');
    return row ? row.getAttribute('data-label') : key;
  }
  function value(el) {
    if (el.matches('.segmented')) {
      var checked = el.querySelector('input:checked');
      return checked ? checked.value : '';
    }
    return el.value.trim();
  }
  function rowOf(el) { return el.closest('[data-row]'); }
  function isRemoved(el) {
    var row = rowOf(el);
    if (!row) return false;
    if (removed.has(row.getAttribute('data-row'))) return true;
    var group = row.closest('[data-group]');
    return Boolean(group && removed.has(group.getAttribute('data-group')));
  }

  function collect() {
    var changes = {};
    var list = [];
    var invalid = false;
    fields.forEach(function (el) {
      var key = el.getAttribute('data-field');
      var orig = el.getAttribute('data-orig');
      var v = value(el);
      var dirty = v !== orig && !isRemoved(el);
      el.classList.toggle('is-dirty', dirty);
      var bad = dirty && el.checkValidity && !el.checkValidity();
      el.classList.toggle('is-invalid', Boolean(bad));
      if (!dirty) return;
      if (bad) invalid = true;
      var parts = key.split(':');
      if (key === 'name') { changes.name = v; list.push(['Rename playlist', orig, v]); }
      else if (key === 'id') { changes.id = v; list.push(['Change private ID', orig, v]); }
      else if (key === 'streamKind') { changes.streamKind = v; list.push(['Stream format', orig === 'hls' ? 'HLS' : 'MPEG-TS', v === 'hls' ? 'HLS' : 'MPEG-TS']); }
      else if (parts[0] === 'cat') {
        (changes.categories = changes.categories || {})[parts[1]] = v;
        list.push(['Rename category', orig, v]);
      } else if (parts[0] === 'ch') {
        var chs = changes.channels = changes.channels || {};
        (chs[parts[1]] = chs[parts[1]] || {})[parts[2]] = v;
        list.push([parts[2] === 'name' ? 'Rename channel' : 'EPG ID for ' + rowLabel('ch:' + parts[1]), orig || 'by name', v || 'by name']);
      }
    });
    removed.forEach(function (key) {
      var parts = key.split(':');
      if (parts[0] === 'cat') {
        (changes.removedCategories = changes.removedCategories || []).push(parts[1]);
        var row = document.querySelector('[data-row="' + key + '"]');
        var n = Number(row && row.getAttribute('data-count')) || 0;
        list.push(['Remove category', rowLabel(key) + (n ? ' and its ' + n + ' channel' + (n === 1 ? '' : 's') : ''), null, true]);
      } else {
        var chRow = document.querySelector('[data-row="' + key + '"]');
        var group = chRow && chRow.closest('[data-group]');
        if (group && removed.has(group.getAttribute('data-group'))) return;
        (changes.removedChannels = changes.removedChannels || []).push(parts[1]);
        list.push(['Remove channel', rowLabel(key), null, true]);
      }
    });
    return {changes: changes, list: list, invalid: invalid};
  }

  function render() {
    var state = collect();
    var n = state.list.length;
    bar.hidden = n === 0;
    document.body.classList.toggle('has-savebar', n > 0);
    bar.querySelector('[data-dirty-count]').textContent = n;
    bar.querySelector('[data-dirty-noun]').textContent = n === 1 ? 'change' : 'changes';
    bar.querySelector('[data-invalid]').hidden = !state.invalid;
    bar.querySelector('[data-review]').disabled = state.invalid;
    return state;
  }

  document.addEventListener('input', function (e) { if (e.target.closest('[data-field]')) render(); });
  document.addEventListener('change', function (e) { if (e.target.closest('[data-field]')) render(); });
  // Enter commits a field rather than leaving it, which is what a reader expects of an inline edit.
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('input[data-field]')) { e.preventDefault(); e.target.blur(); }
    if (e.key === 'Escape' && e.target.matches('input[data-field]')) { e.target.value = e.target.getAttribute('data-orig'); render(); e.target.blur(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); review(); }
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-remove]');
    if (!btn) return;
    var key = btn.getAttribute('data-remove');
    var on = !removed.has(key);
    on ? removed.add(key) : removed.delete(key);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = (on ? 'Undo removing ' : 'Remove ') + rowLabel(key);
    var row = document.querySelector('[data-row="' + key + '"]');
    if (row) row.classList.toggle('is-removed', on);
    var group = document.querySelector('[data-group="' + key + '"]');
    if (group) group.classList.toggle('is-removed', on);
    render();
  });

  function discard() {
    fields.forEach(function (el) {
      if (el.matches('.segmented')) {
        var r = el.querySelector('input[value="' + el.getAttribute('data-orig') + '"]');
        if (r) r.checked = true;
      } else {
        el.value = el.getAttribute('data-orig');
      }
    });
    removed.clear();
    document.querySelectorAll('.cat-name').forEach(function (n) {
      n.textContent = n.closest('.cat-row').querySelector('.cat-input').value;
      n.classList.remove('is-dirty');
    });
    document.querySelectorAll('.is-removed').forEach(function (el) { el.classList.remove('is-removed'); });
    document.querySelectorAll('[data-remove]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    render();
  }

  function review() {
    var state = render();
    if (!state.list.length || state.invalid) return;
    var ul = dialog.querySelector('[data-change-list]');
    ul.textContent = '';
    state.list.forEach(function (c) {
      var li = document.createElement('li');
      if (c[3]) li.className = 'is-danger';
      var what = document.createElement('span');
      what.className = 'change-what';
      what.textContent = c[0];
      li.appendChild(what);
      var detail = document.createElement('span');
      detail.className = 'change-detail';
      if (c[2] === null) {
        detail.textContent = c[1];
      } else {
        var from = document.createElement('s');
        from.textContent = c[1];
        var to = document.createElement('strong');
        to.textContent = c[2];
        detail.appendChild(from);
        detail.appendChild(document.createTextNode(' → '));
        detail.appendChild(to);
      }
      li.appendChild(detail);
      ul.appendChild(li);
    });
    dialog.querySelector('[data-confirm-count]').textContent = state.list.length + (state.list.length === 1 ? ' change' : ' changes');
    dialog.querySelector('input[name="changes"]').value = JSON.stringify(state.changes);
    dialog.showModal();
    dialog.querySelector('[data-confirm]').focus();
  }

  bar.querySelector('[data-review]').addEventListener('click', review);
  bar.querySelector('[data-discard]').addEventListener('click', discard);
  dialog.querySelector('[data-cancel]').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  dialog.querySelector('form').addEventListener('submit', function () {
    saving = true;
    dialog.querySelector('[data-confirm]').disabled = true;
  });

  // Adding a category or channel reloads the page, which would drop pending edits.
  document.querySelectorAll('form[data-immediate]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      if (bar.hidden) return;
      if (!confirm('You have unsaved changes. Discard them and continue?')) e.preventDefault();
      else saving = true;
    });
  });
  window.addEventListener('beforeunload', function (e) {
    if (!saving && !bar.hidden) { e.preventDefault(); e.returnValue = ''; }
  });

  // Clicking a category shows only its channels; the choice lives in the URL hash so a
  // reload or a Save keeps it.
  var allBtn = document.querySelector('[data-cat-all]');
  var total = document.querySelector('[data-cat-total]');
  var emptyNote = document.querySelector('[data-filter-empty]');
  function filter(key) {
    var groups = document.querySelectorAll('[data-group]');
    var found = false;
    groups.forEach(function (g) {
      var show = !key || g.getAttribute('data-group') === key;
      g.hidden = !show;
      if (show) found = true;
    });
    document.querySelectorAll('[data-cat-filter]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-cat-filter') === key));
    });
    allBtn.hidden = !key;
    total.hidden = Boolean(key);
    if (emptyNote) {
      emptyNote.hidden = !key || found;
      if (key && !found) emptyNote.textContent = 'No channels in ' + rowLabel(key) + ' yet. Use its search button to find some.';
    }
    var hash = key ? '#' + key : '';
    if (location.hash !== hash) history.replaceState(null, '', location.pathname + location.search + hash);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat-filter]');
    if (b) {
      var key = b.getAttribute('data-cat-filter');
      filter(b.getAttribute('aria-pressed') === 'true' ? '' : key);
      if (window.matchMedia('(max-width: 999px)').matches) {
        var target = document.querySelector('.detail-main');
        if (target) target.scrollIntoView({behavior: 'smooth', block: 'start'});
      }
    }
    if (e.target.closest('[data-cat-all]')) filter('');
    var rename = e.target.closest('[data-cat-rename]');
    if (rename) {
      var row = rename.closest('.cat-row');
      var input = row.querySelector('.cat-input');
      row.querySelector('.cat-name').hidden = true;
      input.hidden = false;
      input.focus();
      input.select();
    }
  });
  // Leaving the field turns it back into the name, showing the pending value.
  document.addEventListener('focusout', function (e) {
    if (!e.target.matches('.cat-input')) return;
    var row = e.target.closest('.cat-row');
    var name = row.querySelector('.cat-name');
    if (!e.target.value.trim()) e.target.value = e.target.getAttribute('data-orig');
    name.textContent = e.target.value.trim();
    name.classList.toggle('is-dirty', e.target.value.trim() !== e.target.getAttribute('data-orig'));
    e.target.hidden = true;
    name.hidden = false;
    render();
  });
  var initial = decodeURIComponent(location.hash.slice(1));
  if (initial && document.querySelector('[data-cat-filter="' + initial + '"]')) filter(initial);

  var units = [['day', 86400], ['hour', 3600], ['minute', 60]];
  var rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('en', {numeric: 'auto'}) : null;
  function ago() {
    document.querySelectorAll('time[data-ago]').forEach(function (t) {
      var secs = (Date.parse(t.getAttribute('data-ago')) - Date.now()) / 1000;
      t.title = new Date(t.getAttribute('data-ago')).toLocaleString();
      if (!rtf || isNaN(secs)) return;
      for (var i = 0; i < units.length; i++) {
        if (Math.abs(secs) >= units[i][1]) { t.textContent = rtf.format(Math.round(secs / units[i][1]), units[i][0]); return; }
      }
      t.textContent = 'just now';
    });
  }
  ago();
  setInterval(ago, 30000);
})();
</script>`;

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
        <h2>Streams</h2>
        <p class="small muted" style="margin-top:.25rem">The engine's address as players reach it. Playlist entries point at <code>{address}/streams/ace/ih:&lt;infohash&gt;</code>, with <code>.m3u8</code> added for HLS playlists.</p>
      </div>
      ${field({
        name: 'engineUrl',
        label: 'Engine address',
        placeholder: defaults.engineUrl,
        value: raw.engineUrl || defaults.engineUrl,
        help: `Default <code>${escapeHtml(defaults.engineUrl)}</code>, usually <code>http://&lt;host&gt;:6879</code>`,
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
