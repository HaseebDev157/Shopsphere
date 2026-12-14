
// Returns the logged-in user's profile (with role), or null
async function getProfile() {
    const { data: { session } } = await supabaseClient.auth.getSession();

    if (!session) return null;

    const { data, error } = await supabaseClient
        .from('profiles')
        .select('id, full_name, email, role, is_approved, whatsapp_number')
        .eq('id', session.user.id)
        .single();

    return error ? null : data;
}

// Use at the top of protected pages
async function requireRole(allowedRoles, loginPath) {
    const profile = await getProfile();

    if (!profile || !allowedRoles.includes(profile.role)) {
        window.location.href = loginPath;
        return null;
    }

    return profile;
}

async function logout(redirectPath) {
    await supabaseClient.auth.signOut();
    window.location.href = redirectPath;
}

function navEscape(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c =>
        ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c])
    );
}

// Determine frontend root from this script's location
const FRONTEND_ROOT = (() => {
    const el = document.currentScript ||
        [...document.scripts].find(s => /js\/auth\.js/.test(s.src));

    return new URL('../', el.src);
})();

function pageUrl(path) {
    return new URL(path, FRONTEND_ROOT).href;
}

const NAV_LINKS = {
    guest: [
        ['Home', 'index.html'],
        ['Login', 'pages/login.html'],
        ['Sign up', 'pages/signup.html']
    ],
    customer: [
        ['Home', 'index.html'],
        ['Cart', 'pages/customer/cart.html'],
        ['My orders', 'pages/customer/orders.html'],
        ['My Profile', 'pages/customer/profile.html']
    ],
    seller: [
        ['Home', 'index.html'],
        ['Dashboard', 'pages/seller/dashboard.html'],
        ['My products', 'pages/seller/products.html'],
        ['Orders', 'pages/seller/orders.html']
    ],
    admin: [
        ['Home', 'index.html'],
        ['Dashboard', 'pages/admin/dashboard.html'],
        ['Users', 'pages/admin/users.html'],
        ['Sellers', 'pages/admin/sellers.html'],
        ['Products', 'pages/admin/products.html'],
        ['Orders', 'pages/admin/orders.html']
    ]
};

function samePage(urlA, urlB) {
    const clean = u => new URL(u).pathname
        .replace(/index\.html$/, '')
        .replace(/\/$/, '');

    return clean(urlA) === clean(urlB);
}

async function setupNavbar() {
    const nav = document.querySelector('.navbar nav');

    if (!nav) {
        const sidebarLogout = document.getElementById('logout-link');

        if (sidebarLogout) {
            sidebarLogout.addEventListener('click', (e) => {
                e.preventDefault();
                logout(pageUrl('index.html'));
            });
        }

        return null;
    }

    nav.style.visibility = 'hidden';

    let profile = null;

    try {
        profile = await getProfile();

        const kind = profile && NAV_LINKS[profile.role]
            ? profile.role
            : 'guest';

        const brand = document.querySelector('.navbar h1');

        if (brand) {
            brand.innerHTML =
                `<a href="${pageUrl('index.html')}">Shopsphere</a>`;
        }

        let links = NAV_LINKS[kind].map(([label, page]) => {
            const href = pageUrl(page);
            const active = samePage(href, window.location.href)
                ? ' class="active"'
                : '';

            return `<a href="${href}"${active}>${label}</a>`;
        }).join('');

        if (profile) {
            const first = (profile.full_name || profile.email || '')
                .trim().split(/\s+/)[0];

            const roleTag = profile.role === 'customer'
                ? ''
                : ` (${profile.role})`;

            links += `<span class="nav-user">Hi, ${navEscape(first)}${roleTag}</span>`;
            links += '<a href="#" id="logout-link">Logout</a>';
        }

        nav.innerHTML = links;

        const logoutLink = document.getElementById('logout-link');

        if (logoutLink) {
            logoutLink.addEventListener('click', (e) => {
                e.preventDefault();
                logout(pageUrl('index.html'));
            });
        }

    } catch (err) {
        console.error('Navbar error:', err);
    } finally {
        nav.style.visibility = 'visible';
    }

    return profile;
}
