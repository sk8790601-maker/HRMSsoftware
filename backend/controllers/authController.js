import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// A fixed non-account hash keeps the password check for unknown email addresses.
const DUMMY_HASH = '$2b$12$qIuNyXFBe1cx7YaQrG84POX9HtYwOAmdSnFCkdSIrnf2DDsGoPZl6';

export async function login(req, res) {
  // Debug log – show which email is being processed (no password or hash)
  console.log('🔐 Login request for email:', req.body?.email?.trim()?.toLowerCase());
  // Continue with existing logic
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' ||
      !email.trim() || email.length > 254 || !password || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ success: false, message: 'Enter a valid email and password.' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !matches || user.accountStatus !== 'active') {
    return res.status(401).json({ success: false, message: 'Invalid credentials or account unavailable.' });
  }

  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: '8h',
    algorithm: 'HS256',
  });
  return res.json({ success: true, data: { token, user: user.toJSON() } });
}

export function me(req, res) {
  return res.json({ success: true, data: { user: req.user.toJSON() } });
}
