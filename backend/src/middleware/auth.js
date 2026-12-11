
import { supabase } from '../config/supabase.js';

export async function auth(req, res, next) {
  try {
    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Authentication required'
      });
    }

    const token = header.split(' ')[1];

    const { data: { user }, error } =
      await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        message: 'Invalid or expired token'
      });
    }

    const { data: profile, error: profileError } =
      await supabase
        .from('profiles')
        .select('id, full_name, email, role, is_approved')
        .eq('id', user.id)
        .single();

    if (profileError || !profile) {
      return res.status(401).json({
        message: 'User profile not found'
      });
    }

    req.user = profile;
    next();

  } catch (error) {
    console.error('Authentication error:', error);

    res.status(500).json({
      message: 'Authentication failed'
    });
  }
}
