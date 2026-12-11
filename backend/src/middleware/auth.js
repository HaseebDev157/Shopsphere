// Returns the logged-in user's profile (with role), or null
async function getProfile() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) return null;

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id, full_name, email, role, is_approved')
    .eq('id', session.user.id)
    .single();

  return error ? null : data;
}

// Use at the top of protected pages. Redirects if not allowed.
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

async function setupNavbar(paths) {
  const nav = document.querySelector('.navbar nav');
  if (!nav) return;

  const profile = await getProfile();
  let links = '';

  if (!profile) {
    links =
      `<a href="${paths.login}">Login</a>` +
      `<a href="${paths.signup}">Sign up</a>`;
  } else if (profile.role === 'customer') {
    links =
      `<a href="${paths.cart}">Cart</a>` +
      `<a href="${paths.cart.replace('cart.html', 'orders.html')}">My orders</a>` +
      '<a href="#" id="logout-link">Logout</a>';
  } else if (profile.role === 'seller') {
    links =
      `<a href="${paths.dashboard}">Dashboard</a>` +
      '<a href="#" id="logout-link">Logout</a>';
  } else if (profile.role === 'admin') {
    links =
      `<a href="${paths.dashboard}">Dashboard</a>` +
      '<a href="#" id="logout-link">Logout</a>';
  }

  nav.innerHTML = links;
  const logoutLink = document.getElementById('logout-link');
  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      logout(paths.logout);
    });
  }
} 