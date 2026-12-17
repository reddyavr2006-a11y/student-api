import 'dotenv/config';
import app from '../app.js';
import { connectDB } from '../db.js';

export default async function handler(req, res) {
  if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    return res.status(500).json({ success: false, message: 'Server configuration error' });
  }
  await connectDB();
  return app(req, res);
}
