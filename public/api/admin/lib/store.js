const { get, put, head, BlobNotFoundError, BlobPreconditionFailedError } = require('@vercel/blob');
const { mergeRosterRecords, trimItems } = require('./roster');

const PATH = 'admin/inquiries.json';
const MAX_ITEMS = 500;

function emptyDoc() {
  return { revision: 0, items: [] };
}

function configured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function readStream(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function missingBlob(err) {
  return err instanceof BlobNotFoundError || err?.name === 'BlobNotFoundError';
}

function preconditionFailed(err) {
  return err instanceof BlobPreconditionFailedError || err?.name === 'BlobPreconditionFailedError';
}

async function readBody() {
  let result;
  try {
    result = await get(PATH, { access: 'private', useCache: false });
  } catch (err) {
    if (missingBlob(err)) return null;
    throw err;
  }
  if (!result) return null;
  // A 304 has no body. Treating it as an empty inbox would wipe the file on the next save.
  if (result.statusCode === 304 || !result.stream) {
    const err = new Error('Could not read inquiries. Try again.');
    err.code = 'STORE_RETRY';
    throw err;
  }
  const text = await readStream(result.stream);
  let doc = emptyDoc();
  try {
    const parsed = JSON.parse(text);
    if (parsed && Array.isArray(parsed.items)) doc = parsed;
  } catch (_) {
    doc = emptyDoc();
  }
  return doc;
}

async function readEtag() {
  try {
    const meta = await head(PATH);
    return meta?.etag || null;
  } catch (err) {
    if (missingBlob(err)) return null;
    throw err;
  }
}

async function readState(withEtag) {
  if (!configured()) {
    return { configured: false, etag: null, doc: emptyDoc() };
  }
  const doc = await readBody();
  if (!doc) return { configured: true, etag: null, doc: emptyDoc() };
  let etag = null;
  if (withEtag) {
    try {
      etag = await readEtag();
    } catch (err) {
      console.error('Inquiry etag lookup failed:', err);
    }
  }
  return { configured: true, etag, doc };
}

async function writeDoc(doc, etag) {
  const saved = await put(PATH, JSON.stringify(doc), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
    ...(etag ? { ifMatch: etag } : {}),
  });
  return saved.etag;
}

async function mutate(mutator) {
  if (!configured()) {
    const err = new Error('Inquiry storage is not connected.');
    err.code = 'STORE_UNCONFIGURED';
    throw err;
  }
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    let state;
    try {
      state = await readState(true);
    } catch (err) {
      lastError = err;
      if (err.code === 'STORE_RETRY') continue;
      throw err;
    }
    const next = mutator({
      revision: state.doc.revision || 0,
      items: Array.isArray(state.doc.items) ? state.doc.items.slice() : [],
    });
    next.revision = (state.doc.revision || 0) + 1;
    next.items = trimItems(next.items, MAX_ITEMS);
    // The download ETag does not match the store ETag, so a conditional write
    // can fail on every retry. The last attempt overwrites with the fresh copy.
    const etag = attempt < 3 ? state.etag : null;
    try {
      await writeDoc(next, etag);
      return next;
    } catch (err) {
      lastError = err;
      if (preconditionFailed(err)) continue;
      throw err;
    }
  }
  console.error('Inquiry save failed:', lastError);
  throw new Error('Could not save inquiries. Try again.');
}

async function listInquiries() {
  const state = await readState(false);
  return {
    configured: state.configured,
    items: state.doc.items || [],
  };
}

async function appendInquiry(item) {
  if (!configured()) return { stored: false };
  const doc = await mutate((current) => {
    if (item && item.source === 'roster' && item.email) {
      return { revision: current.revision, items: mergeRosterRecords(current.items, [item]).items };
    }
    const items = current.items.filter((row) => row.id !== item.id);
    items.unshift(item);
    return { revision: current.revision, items };
  });
  return { stored: true, items: doc.items };
}

async function mergeRosterImports(people) {
  const stats = { added: 0, updated: 0, unchanged: 0 };
  const doc = await mutate((current) => {
    const merged = mergeRosterRecords(current.items, people);
    stats.added = merged.added;
    stats.updated = merged.updated;
    stats.unchanged = merged.unchanged;
    return { revision: current.revision, items: merged.items };
  });
  return { ...stats, items: doc.items };
}

async function updateInquiryStatus(id, status) {
  const allowed = new Set(['new', 'reviewed', 'closed', 'spam']);
  if (!allowed.has(status)) {
    const err = new Error('Choose a valid status.');
    err.status = 400;
    throw err;
  }
  let updated = null;
  const doc = await mutate((current) => {
    updated = null;
    const items = current.items.map((row) => {
      if (row.id !== id) return row;
      updated = { ...row, status, updatedAt: new Date().toISOString() };
      return updated;
    });
    return { revision: current.revision, items };
  });
  if (!updated) {
    const err = new Error('Inquiry not found.');
    err.status = 404;
    throw err;
  }
  return { item: updated, items: doc.items };
}

module.exports = {
  listInquiries,
  appendInquiry,
  updateInquiryStatus,
  mergeRosterImports,
};
