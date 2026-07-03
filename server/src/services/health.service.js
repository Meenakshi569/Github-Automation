import mongoose from 'mongoose';

export async function getHealthStatus() {
  const mongodb =
    mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';

  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    mongodb,
  };
}
