import mongoose from 'mongoose';
import dns from 'node:dns';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
let pendingConnectPromise = null;

export async function ensureDB(uri = process.env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!pendingConnectPromise) {
    pendingConnectPromise = connectDB(uri).finally(() => {
      pendingConnectPromise = null;
    });
  }
  return pendingConnectPromise;
}

function maskMongoUri(uri = '') {
  return String(uri).replace(/(\/\/)([^:@\s]+):([^@\s]+)@/, '$1***:***@');
}

function isDnsSrvFailure(error) {
  const msg = String(error?.message || '');
  const code = String(error?.code || '');
  return (
    /querySrv|queryTxt|EAI_AGAIN|ENOTFOUND/i.test(msg) ||
    ['ECONNREFUSED', 'ETIMEOUT', 'ESERVFAIL', 'ENOTFOUND', 'EAI_AGAIN'].includes(code)
  );
}

export async function connectDB(uri = process.env.MONGODB_URI) {
  const mongoUri = uri || 'mongodb://127.0.0.1:27017/sevasetu';
  const safeUri = maskMongoUri(mongoUri);

  try {
    // Attempt standard connection
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      autoIndex: true,
    });
    console.log(`✅ MongoDB connected successfully to ${safeUri}`);
    return mongoose.connection;
  } catch (error) {
    // On some local/ISP Windows setups Node's default DNS (e.g. 127.0.0.1) refuses SRV lookups;
    // retry once with public DNS resolvers when connecting via mongodb+srv://.
    if (mongoUri.startsWith('mongodb+srv://') && isDnsSrvFailure(error)) {
      try {
        console.warn(`⚠️ Primary DNS SRV lookup failed for ${safeUri}; retrying with public DNS fallback...`);
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 10000,
          autoIndex: true,
        });
        console.log(`✅ MongoDB connected successfully to ${safeUri}`);
        return mongoose.connection;
      } catch (retryError) {
        console.warn(`⚠️ Could not connect to primary MongoDB at ${safeUri}: ${retryError.message}`);
      }
    } else {
      console.warn(`⚠️ Could not connect to primary MongoDB at ${safeUri}: ${error.message}`);
    }

    // If in development or test, try in-memory fallback when no explicit Atlas URI is configured
    if (process.env.NODE_ENV !== 'production' && !mongoUri.startsWith('mongodb+srv://')) {
      try {
        console.log('🔄 Attempting development in-memory MongoDB fallback...');
        // Point download cache to local workspace directory so it works within sandbox permissions
        const cacheDir = path.resolve(__dirname, '../../.mongo-cache');
        process.env.MONGOMS_DOWNLOAD_DIR = cacheDir;

        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create({
          instance: {
            dbName: 'sevasetu',
          },
        });
        const memUri = memoryServer.getUri();
        await mongoose.connect(memUri, { autoIndex: true });
        console.log(`✅ MongoDB connected to in-memory fallback instance at ${memUri}`);
        return mongoose.connection;
      } catch (memError) {
        console.error('❌ Failed to initialize in-memory MongoDB fallback:', memError.message);
      }
    }

    throw error;
  }
}

export async function disconnectDB() {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    if (memoryServer) {
      await memoryServer.stop();
      memoryServer = null;
    }
  } catch (err) {
    console.error('Error disconnecting MongoDB:', err);
  }
}

mongoose.connection.on('disconnected', () => {
  console.log('ℹ️ MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err);
});

export default mongoose;
