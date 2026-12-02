import mongoose from 'mongoose';
import dns from 'node:dns';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
let pendingConnectPromise = null;
let hasConnectedOnce = false;
let suppressConnectionErrorLog = false;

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

function hasOnlyLoopbackDns() {
  try {
    const servers = dns.getServers();
    return servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1');
  } catch {
    return false;
  }
}

async function fetchDohRecords(name, type) {
  const endpoints = [
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
  ];

  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        throw new Error(`DoH HTTP ${response.status}`);
      }
      const payload = await response.json();
      if (payload.Status === 0 && Array.isArray(payload.Answer)) {
        return payload.Answer;
      }
      throw new Error(`DoH DNS status ${payload.Status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error(`DoH lookup failed for ${name}`);
}

/**
 * Resolve a `mongodb+srv://` URI over DNS-over-HTTPS when local UDP DNS (port 53)
 * rejects or drops SRV/TXT queries.
 */
async function resolveSrvUriViaDoH(srvUri) {
  const parsed = new URL(srvUri);
  const srvAnswers = await fetchDohRecords(`_mongodb._tcp.${parsed.hostname}`, 'SRV');
  const hosts = srvAnswers
    .map((ans) => String(ans?.data || '').trim().split(/\s+/))
    .filter((parts) => parts.length >= 4 && parts[2] && parts[3])
    .map((parts) => `${parts[3].replace(/\.$/, '')}:${parts[2]}`);

  if (hosts.length === 0) {
    throw new Error(`No SRV hosts returned for ${parsed.hostname}`);
  }

  const mergedParams = new URLSearchParams();
  try {
    const txtAnswers = await fetchDohRecords(parsed.hostname, 'TXT');
    for (const ans of txtAnswers) {
      const rawTxt = String(ans?.data || '').replace(/"/g, '').trim();
      for (const [key, value] of new URLSearchParams(rawTxt)) {
        mergedParams.set(key, value);
      }
    }
  } catch {
    // TXT record is optional per the MongoDB SRV spec; proceed with URI params.
  }

  // User-supplied query parameters override TXT record defaults.
  for (const [key, value] of parsed.searchParams) {
    mergedParams.set(key, value);
  }
  if (!mergedParams.has('tls') && !mergedParams.has('ssl')) {
    mergedParams.set('tls', 'true');
  }

  const auth = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ''}@`
    : '';
  const pathname = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/';
  const query = mergedParams.toString();

  return `mongodb://${auth}${hosts.join(',')}${pathname}${query ? `?${query}` : ''}`;
}

async function connectWithOptions(targetUri, timeoutMs) {
  const defaultTimeout = process.env.NODE_ENV === 'production' ? 10000 : 4000;
  return mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: timeoutMs ?? defaultTimeout,
    autoIndex: true,
  });
}

function resolveLocalFallbackUri(srvUri) {
  try {
    const parsed = new URL(srvUri);
    const dbName = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/sevasetu';
    return `mongodb://127.0.0.1:27017${dbName}`;
  } catch {
    return 'mongodb://127.0.0.1:27017/sevasetu';
  }
}

function isNetworkOrSelectionFailure(error) {
  return (
    /ServerSelectionError/i.test(String(error?.name || '')) ||
    isDnsSrvFailure(error)
  );
}

async function tryConnectViaDoH(mongoUri) {
  let directUri;
  try {
    directUri = await resolveSrvUriViaDoH(mongoUri);
  } catch {
    return false;
  }
  await connectWithOptions(directUri);
  return true;
}

async function connectSrvWithFallbacks(mongoUri, safeUri) {
  // When Node's c-ares resolver only sees loopback DNS (common on Windows),
  // resolve SRV/TXT over HTTPS first so we avoid UDP port-53 failures/timeouts.
  if (hasOnlyLoopbackDns()) {
    if (await tryConnectViaDoH(mongoUri)) {
      return;
    }
  } else {
    try {
      await connectWithOptions(mongoUri);
      return;
    } catch (primaryError) {
      if (!isDnsSrvFailure(primaryError)) {
        throw primaryError;
      }
      if (await tryConnectViaDoH(mongoUri)) {
        return;
      }
    }
  }

  console.warn(`⚠️ Primary DNS SRV lookup failed for ${safeUri}; retrying with public DNS fallback...`);
  dns.setServers(['8.8.8.8', '1.1.1.1']);
  await connectWithOptions(mongoUri);
}

export async function connectDB(uri = process.env.MONGODB_URI) {
  const mongoUri = uri || 'mongodb://127.0.0.1:27017/sevasetu';
  const safeUri = maskMongoUri(mongoUri);
  const isSrv = mongoUri.startsWith('mongodb+srv://');

  suppressConnectionErrorLog = true;
  try {
    if (isSrv) {
      await connectSrvWithFallbacks(mongoUri, safeUri);
    } else {
      await connectWithOptions(mongoUri);
    }
    hasConnectedOnce = true;
    console.log(`✅ MongoDB connected successfully to ${safeUri}`);
    return mongoose.connection;
  } catch (error) {
    const isDevLocal =
      (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') &&
      !process.env.VERCEL;

    if (isDevLocal && isSrv && isNetworkOrSelectionFailure(error)) {
      const localUri = resolveLocalFallbackUri(mongoUri);
      try {
        await connectWithOptions(localUri, 3000);
        hasConnectedOnce = true;
        console.warn(`⚠️ Atlas unreachable from local network; connected to local MongoDB at ${localUri}`);
        return mongoose.connection;
      } catch (localError) {
        console.warn(`⚠️ Local MongoDB fallback at ${localUri} unavailable: ${localError.message}`);
      }
    }

    const isPortOrNetworkBlock = /ServerSelectionError/i.test(String(error?.name || ''));
    const hint = isPortOrNetworkBlock
      ? ' (Check that outbound TCP port 27017 is allowed on your network/firewall and your IP is allowed in MongoDB Atlas Network Access.)'
      : '';
    console.error(`❌ MongoDB connection error at ${safeUri}: ${error.message}${hint}`);

    // If in development or test, try in-memory fallback when no explicit Atlas URI is configured
    if (process.env.NODE_ENV !== 'production' && !isSrv) {
      try {
        console.log('🔄 Attempting development in-memory MongoDB fallback...');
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
        hasConnectedOnce = true;
        console.log(`✅ MongoDB connected to in-memory fallback instance at ${memUri}`);
        return mongoose.connection;
      } catch (memError) {
        console.error('❌ Failed to initialize in-memory MongoDB fallback:', memError.message);
      }
    }

    throw error;
  } finally {
    suppressConnectionErrorLog = false;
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
    hasConnectedOnce = false;
  } catch (err) {
    console.error('Error disconnecting MongoDB:', err);
  }
}

mongoose.connection.on('disconnected', () => {
  if (hasConnectedOnce) {
    console.log('ℹ️ MongoDB disconnected');
  }
});

mongoose.connection.on('error', (err) => {
  if (!suppressConnectionErrorLog) {
    console.error('❌ MongoDB connection error:', err);
  }
});

export default mongoose;
