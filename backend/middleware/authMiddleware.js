import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export async function authenticate(req, res, next) {
  const header = req.get('authorization') || '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return res.status(401).json({ success: false, message: 'Authentication required.' });

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
  if (typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user || user.accountStatus !== 'active') {
      return res.status(401).json({ success: false, message: 'Account unavailable.' });
    }
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
