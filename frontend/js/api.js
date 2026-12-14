
async function apiFetch(path, options = {}) {
    const { data } = await supabaseClient.auth.getSession();
    const token = data.session ? data.session.access_token : null;

    const res = await fetch(CONFIG.API_URL + path, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {}),
            ...(options.headers || {})
        }
    });

    const body = await res.json();

    if (!res.ok) {
        throw new Error(body.message || body.error || 'Request failed');
    }

    return body;
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function formatPrice(n) {
    return 'Rs.' + Number(n).toFixed(2);
}
