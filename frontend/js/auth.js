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