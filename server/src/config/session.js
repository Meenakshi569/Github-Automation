import session from 'express-session';
import MongoStore from 'connect-mongo';
import env from './index.js';

const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function createSessionMiddleware() {
  return session({
    name: 'connect.sid',
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: env.MONGODB_URI,
      ttl: SESSION_MAX_AGE_MS / 1000,
      autoRemove: 'native',
    }),
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE_MS,
    },
  });
}

export { SESSION_MAX_AGE_MS };
