const CURRENT_DRAFT_KEY = 'storio-story-draft-v2';
const LEGACY_DRAFT_KEY = 'storio-story-draft-v1';
const DRAFT_LIBRARY_KEY = 'storio-story-drafts-library-v1';
const PHOTO_DATABASE = 'storio-local-draft-photos';
const PHOTO_STORE = 'photos';
const MAX_PHOTOS = 4;
const MAX_SAVED_DRAFTS = 20;
const PRIMARY_DRAFT_ID = 'primary';
const privacyValues = new Set(['private', 'unlisted', 'public']);
const previewStyles = new Set(['journal', 'editorial']);
const templateIds = new Set([
  'day',
  'travel',
  'people',
  'beginning',
  'achievement',
  'ordinary',
]);

export class LocalDraftStorageError extends Error {
  constructor(code) {
    super(code);
    this.name = 'LocalDraftStorageError';
    this.code = code;
  }
}

function isValidDate(value) {
  if (value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function normalizeTextList(value, maxItems, maxLength) {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  if (!value.every((item) => typeof item === 'string' && item.length <= maxLength)) {
    return null;
  }

  return value.map((item) => item.trim()).filter(Boolean);
}

export function normalizeDraft(value) {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    (value.version !== undefined && value.version !== 1 && value.version !== 2) ||
    typeof value.title !== 'string' ||
    value.title.length > 120 ||
    typeof value.date !== 'string' ||
    !isValidDate(value.date) ||
    typeof value.story !== 'string' ||
    value.story.length > 10000 ||
    !privacyValues.has(value.privacy)
  ) {
    return null;
  }

  const subtitle = value.subtitle ?? '';
  const location = value.location ?? '';
  const category = value.category ?? '';
  const people = value.people ?? [];
  const tags = value.tags ?? [];
  const photos = value.photos ?? [];
  const updatedAt = value.updatedAt ?? '';
  const templateId = value.templateId ?? '';
  const previewStyle = value.previewStyle ?? 'journal';

  if (
    typeof subtitle !== 'string' ||
    subtitle.length > 240 ||
    typeof location !== 'string' ||
    location.length > 120 ||
    typeof category !== 'string' ||
    category.length > 48 ||
    typeof updatedAt !== 'string' ||
    updatedAt.length > 80 ||
    typeof templateId !== 'string' ||
    (templateId !== '' && !templateIds.has(templateId)) ||
    !previewStyles.has(previewStyle)
  ) {
    return null;
  }

  const normalizedPeople = normalizeTextList(people, 12, 80);
  const normalizedTags = normalizeTextList(tags, 12, 40);
  if (normalizedPeople === null || normalizedTags === null) return null;
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) return null;

  const normalizedPhotos = [];
  const seenPhotoIds = new Set();
  for (const photo of photos) {
    if (
      photo === null ||
      typeof photo !== 'object' ||
      typeof photo.id !== 'string' ||
      photo.id.length === 0 ||
      photo.id.length > 80 ||
      seenPhotoIds.has(photo.id) ||
      typeof (photo.caption ?? '') !== 'string' ||
      (photo.caption ?? '').length > 200 ||
      typeof (photo.isCover ?? false) !== 'boolean'
    ) {
      return null;
    }

    seenPhotoIds.add(photo.id);
    normalizedPhotos.push({
      id: photo.id,
      caption: photo.caption ?? '',
      isCover: Boolean(photo.isCover) && !normalizedPhotos.some((item) => item.isCover),
    });
  }

  if (normalizedPhotos.length > 0 && !normalizedPhotos.some((photo) => photo.isCover)) {
    normalizedPhotos[0].isCover = true;
  }

  return {
    version: 2,
    title: value.title,
    subtitle,
    date: value.date,
    location,
    story: value.story,
    people: normalizedPeople,
    category,
    tags: normalizedTags,
    photos: normalizedPhotos,
    privacy: value.privacy,
    templateId,
    previewStyle,
    updatedAt,
  };
}

function readDraftRecord(key) {
  let serialized;
  try {
    serialized = window.localStorage.getItem(key);
  } catch {
    throw new LocalDraftStorageError('storage-unavailable');
  }

  if (serialized === null) return { status: 'empty', draft: null };

  try {
    const draft = normalizeDraft(JSON.parse(serialized));
    return draft
      ? { status: 'valid', draft }
      : { status: 'invalid', draft: null };
  } catch {
    return { status: 'invalid', draft: null };
  }
}

function readDraftLibrary() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(DRAFT_LIBRARY_KEY);
  } catch {
    throw new LocalDraftStorageError('storage-unavailable');
  }

  if (serialized === null) return { entries: [] };

  let library;
  try {
    library = JSON.parse(serialized);
  } catch {
    throw new LocalDraftStorageError('draft-library-corrupt');
  }

  if (
    library === null ||
    typeof library !== 'object' ||
    library.version !== 1 ||
    !Array.isArray(library.entries) ||
    library.entries.length > MAX_SAVED_DRAFTS
  ) {
    throw new LocalDraftStorageError('draft-library-corrupt');
  }

  const ids = new Set();
  const entries = [];
  for (const entry of library.entries) {
    const draft = normalizeDraft(entry?.draft);
    if (
      typeof entry?.id !== 'string' ||
      entry.id.length === 0 ||
      entry.id === PRIMARY_DRAFT_ID ||
      ids.has(entry.id) ||
      typeof entry.createdAt !== 'string' ||
      (entry.copiedFrom !== undefined && typeof entry.copiedFrom !== 'string') ||
      !draft
    ) {
      throw new LocalDraftStorageError('draft-library-corrupt');
    }

    ids.add(entry.id);
    entries.push({
      id: entry.id,
      createdAt: entry.createdAt,
      copiedFrom: entry.copiedFrom || '',
      draft,
    });
  }

  return { entries };
}

function writeDraftLibrary(entries) {
  try {
    window.localStorage.setItem(
      DRAFT_LIBRARY_KEY,
      JSON.stringify({ version: 1, entries }),
    );
  } catch (error) {
    if (
      error?.name === 'QuotaExceededError' ||
      error?.code === 22 ||
      error?.code === 1014
    ) {
      throw new LocalDraftStorageError('quota-exceeded');
    }
    throw new LocalDraftStorageError('storage-unavailable');
  }
}

function openPhotoDatabase() {
  if (!window.indexedDB) {
    return Promise.reject(new LocalDraftStorageError('photos-unavailable'));
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(PHOTO_DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PHOTO_STORE)) {
        database.createObjectStore(PHOTO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new LocalDraftStorageError('photos-unavailable'));
    request.onblocked = () => reject(new LocalDraftStorageError('photos-unavailable'));
  });
}

function transactionResult(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(new LocalDraftStorageError('photos-unavailable'));
    transaction.onabort = () => reject(new LocalDraftStorageError('photos-unavailable'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new LocalDraftStorageError('photos-unavailable'));
  });
}

async function loadPhotoBlobs(photos) {
  const photoBlobs = new Map();
  if (photos.length === 0) return { photoBlobs, warning: '' };

  let database;
  try {
    database = await openPhotoDatabase();
    const transaction = database.transaction(PHOTO_STORE, 'readonly');
    const complete = transactionResult(transaction);
    const store = transaction.objectStore(PHOTO_STORE);
    const blobs = await Promise.all(
      photos.map((photo) => requestResult(store.get(photo.id))),
    );
    await complete;

    photos.forEach((photo, index) => {
      if (blobs[index] instanceof Blob) photoBlobs.set(photo.id, blobs[index]);
    });
  } catch {
    return {
      photoBlobs,
      warning: 'Some saved photos could not be loaded from this browser.',
    };
  } finally {
    database?.close();
  }

  const missingPhotos = photos.length - photoBlobs.size;
  return {
    photoBlobs,
    warning: missingPhotos
      ? 'Some saved photos are missing from this browser. Remove them before saving this draft.'
      : '',
  };
}

function removeInvalidDrafts(keys) {
  try {
    keys.forEach((key) => window.localStorage.removeItem(key));
    return '';
  } catch {
    return ' Invalid saved data could not be cleared.';
  }
}

function readPrimaryDraft() {
  const current = readDraftRecord(CURRENT_DRAFT_KEY);
  const legacy = readDraftRecord(LEGACY_DRAFT_KEY);

  if (current.status === 'valid') {
    return { draft: current.draft, legacy: false, message: '' };
  }
  if (legacy.status === 'valid') {
    return {
      draft: legacy.draft,
      legacy: true,
      message: 'Your earlier local draft was restored. Saving it will upgrade its format.',
    };
  }

  const invalidKeys = [];
  if (current.status === 'invalid') invalidKeys.push(CURRENT_DRAFT_KEY);
  if (legacy.status === 'invalid') invalidKeys.push(LEGACY_DRAFT_KEY);
  return {
    draft: null,
    legacy: false,
    message: invalidKeys.length
      ? `An unreadable saved draft was ignored.${removeInvalidDrafts(invalidKeys)}`
      : '',
  };
}

async function loadDraftRecord(draft, message) {
  if (!draft) return { draft: null, photoBlobs: new Map(), message };

  const { photoBlobs, warning } = await loadPhotoBlobs(draft.photos);
  return {
    draft,
    photoBlobs,
    message: warning || message || 'Your draft was restored from this browser.',
  };
}

export async function loadLocalDraft() {
  const primary = readPrimaryDraft();
  return loadDraftRecord(primary.draft, primary.message);
}

export async function loadLocalDraftById(draftId) {
  if (draftId === PRIMARY_DRAFT_ID) return loadLocalDraft();

  const { entries } = readDraftLibrary();
  const entry = entries.find((item) => item.id === draftId);
  if (!entry) {
    return { draft: null, photoBlobs: new Map(), message: 'This draft is no longer available.' };
  }

  return loadDraftRecord(entry.draft, 'Draft restored from this browser.');
}

export async function loadLocalDrafts() {
  const primary = readPrimaryDraft();
  const primaryLoaded = await loadDraftRecord(primary.draft, primary.message);
  const drafts = [];

  if (primaryLoaded.draft) {
    drafts.push({
      id: PRIMARY_DRAFT_ID,
      draft: primaryLoaded.draft,
      createdAt: primaryLoaded.draft.updatedAt,
      message: primaryLoaded.message,
    });
  }

  let libraryAvailable = true;
  let message = primaryLoaded.message;
  try {
    const { entries } = readDraftLibrary();
    drafts.push(...entries);
  } catch (error) {
    if (!(error instanceof LocalDraftStorageError)) throw error;
    libraryAvailable = false;
    message = message || 'Some saved copies could not be read. They have been left untouched.';
  }

  drafts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return {
    drafts,
    libraryAvailable,
    primaryAvailable: !primary.draft,
    message,
  };
}

async function readPhotoIds(key) {
  const record = readDraftRecord(key);
  return record.status === 'valid' ? record.draft.photos.map((photo) => photo.id) : [];
}

async function writePhotoBlobs(photos, photoBlobs, photoIdsToWrite) {
  for (const photo of photos) {
    if (!(photoBlobs.get(photo.id) instanceof Blob)) {
      throw new LocalDraftStorageError('photo-missing');
    }
  }

  const ids = photoIdsToWrite
    ? [...photoIdsToWrite]
    : photos.map((photo) => photo.id);
  if (ids.length === 0) return;

  let database;
  try {
    database = await openPhotoDatabase();
    const transaction = database.transaction(PHOTO_STORE, 'readwrite');
    const complete = transactionResult(transaction);
    const store = transaction.objectStore(PHOTO_STORE);
    ids.forEach((id) => store.put(photoBlobs.get(id), id));
    await complete;
  } catch (error) {
    if (error instanceof LocalDraftStorageError) throw error;
    throw new LocalDraftStorageError('photos-unavailable');
  } finally {
    database?.close();
  }
}

async function deletePhotoBlobs(photoIds) {
  if (photoIds.length === 0) return;

  let database;
  try {
    database = await openPhotoDatabase();
    const transaction = database.transaction(PHOTO_STORE, 'readwrite');
    const complete = transactionResult(transaction);
    const store = transaction.objectStore(PHOTO_STORE);
    photoIds.forEach((photoId) => store.delete(photoId));
    await complete;
  } catch (error) {
    if (error instanceof LocalDraftStorageError) throw error;
    throw new LocalDraftStorageError('photos-unavailable');
  } finally {
    database?.close();
  }
}

function writeDraftRecord(draft) {
  try {
    window.localStorage.setItem(CURRENT_DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    if (
      error?.name === 'QuotaExceededError' ||
      error?.code === 22 ||
      error?.code === 1014
    ) {
      throw new LocalDraftStorageError('quota-exceeded');
    }
    throw new LocalDraftStorageError('storage-unavailable');
  }
}

function createId(prefix) {
  if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  const values = new Uint32Array(4);
  window.crypto.getRandomValues(values);
  return `${prefix}-${Array.from(values, (value) => value.toString(16)).join('')}`;
}

async function getReferencedPhotoIds(excludeDraftId = '') {
  const ids = new Set([
    ...(await readPhotoIds(CURRENT_DRAFT_KEY)),
    ...(await readPhotoIds(LEGACY_DRAFT_KEY)),
  ]);
  const { entries } = readDraftLibrary();

  entries
    .filter((entry) => entry.id !== excludeDraftId)
    .forEach((entry) => entry.draft.photos.forEach((photo) => ids.add(photo.id)));

  return ids;
}

async function removeUnreferencedPhotoIds(photoIds, excludeDraftId = '') {
  try {
    const references = await getReferencedPhotoIds(excludeDraftId);
    const unreferenced = photoIds.filter((photoId) => !references.has(photoId));
    await deletePhotoBlobs(unreferenced);
    return '';
  } catch {
    return 'The draft was updated, but some old photo files could not be cleared.';
  }
}

export async function saveLocalDraft(
  value,
  photoBlobs,
  draftId = PRIMARY_DRAFT_ID,
  { photoIdsToWrite, newPhotoIds = [], copiedFrom = '' } = {},
) {
  const draft = normalizeDraft({
    ...value,
    version: 2,
    updatedAt: new Date().toISOString(),
  });
  if (!draft) throw new LocalDraftStorageError('invalid-draft');

  if (draftId === PRIMARY_DRAFT_ID) {
    const current = readDraftRecord(CURRENT_DRAFT_KEY);
    const legacy = readDraftRecord(LEGACY_DRAFT_KEY);
    if (current.status === 'invalid' && legacy.status !== 'valid') {
      throw new LocalDraftStorageError('draft-corrupt');
    }

    const oldPhotoIds = new Set([
      ...(current.draft?.photos.map((photo) => photo.id) || []),
      ...(legacy.draft?.photos.map((photo) => photo.id) || []),
    ]);

    await writePhotoBlobs(draft.photos, photoBlobs, photoIdsToWrite);
    try {
      writeDraftRecord(draft);
    } catch (error) {
      if (newPhotoIds.length > 0) {
        try {
          await deletePhotoBlobs(newPhotoIds);
        } catch {
          throw new LocalDraftStorageError('save-rollback-failed');
        }
      }
      throw error;
    }

    if (legacy.status === 'valid') {
      try {
        window.localStorage.removeItem(LEGACY_DRAFT_KEY);
      } catch {
        return {
          draft,
          warning: 'The draft was saved, but its older copy could not be removed.',
        };
      }
    }

    const currentPhotoIds = new Set(draft.photos.map((photo) => photo.id));
    const removedPhotoIds = [...oldPhotoIds].filter((id) => !currentPhotoIds.has(id));
    const warning = await removeUnreferencedPhotoIds(removedPhotoIds);
    return { draft, warning };
  }

  const { entries } = readDraftLibrary();
  const existingIndex = entries.findIndex((entry) => entry.id === draftId);
  if (existingIndex < 0 && entries.length >= MAX_SAVED_DRAFTS) {
    throw new LocalDraftStorageError('draft-limit');
  }

  const existing = existingIndex >= 0 ? entries[existingIndex] : null;
  const oldPhotoIds = existing?.draft.photos.map((photo) => photo.id) || [];
  await writePhotoBlobs(draft.photos, photoBlobs, photoIdsToWrite);

  const nextEntries = [...entries];
  const nextEntry = {
    id: draftId,
    createdAt: existing?.createdAt || draft.updatedAt,
    copiedFrom: copiedFrom || existing?.copiedFrom || '',
    draft,
  };
  if (existingIndex >= 0) nextEntries[existingIndex] = nextEntry;
  else nextEntries.unshift(nextEntry);

  try {
    writeDraftLibrary(nextEntries);
  } catch (error) {
    if (newPhotoIds.length > 0) {
      try {
        await deletePhotoBlobs(newPhotoIds);
      } catch {
        throw new LocalDraftStorageError('save-rollback-failed');
      }
    }
    throw error;
  }

  const currentPhotoIds = new Set(draft.photos.map((photo) => photo.id));
  const removedPhotoIds = oldPhotoIds.filter((id) => !currentPhotoIds.has(id));
  const warning = await removeUnreferencedPhotoIds(removedPhotoIds, draftId);
  return { draft, warning };
}

export async function duplicateLocalDraft(draftId) {
  const { draft, photoBlobs } = await loadLocalDraftById(draftId);
  if (!draft) throw new LocalDraftStorageError('draft-not-found');

  const duplicateId = createId('draft');
  const copiedPhotoBlobs = new Map();
  const copiedPhotos = draft.photos.map((photo) => {
    const blob = photoBlobs.get(photo.id);
    if (!(blob instanceof Blob)) throw new LocalDraftStorageError('photo-missing');

    const id = createId('photo');
    copiedPhotoBlobs.set(id, blob);
    return { ...photo, id };
  });

  const duplicate = { ...draft, photos: copiedPhotos, updatedAt: '' };
  const result = await saveLocalDraft(
    duplicate,
    copiedPhotoBlobs,
    duplicateId,
    {
      photoIdsToWrite: new Set(copiedPhotoBlobs.keys()),
      newPhotoIds: [...copiedPhotoBlobs.keys()],
      copiedFrom: draftId,
    },
  );

  return { id: duplicateId, draft: result.draft, photoBlobs: copiedPhotoBlobs };
}

export async function deleteLocalDraft(draftId) {
  const photoIds = new Set();

  if (draftId === PRIMARY_DRAFT_ID) {
    [
      ...(await readPhotoIds(CURRENT_DRAFT_KEY)),
      ...(await readPhotoIds(LEGACY_DRAFT_KEY)),
    ].forEach((photoId) => photoIds.add(photoId));

    try {
      window.localStorage.removeItem(CURRENT_DRAFT_KEY);
      window.localStorage.removeItem(LEGACY_DRAFT_KEY);
    } catch {
      throw new LocalDraftStorageError('discard-failed');
    }
  } else {
    const { entries } = readDraftLibrary();
    const existing = entries.find((entry) => entry.id === draftId);
    if (!existing) return { warning: '' };

    existing.draft.photos.forEach((photo) => photoIds.add(photo.id));
    try {
      writeDraftLibrary(entries.filter((entry) => entry.id !== draftId));
    } catch (error) {
      throw error;
    }
  }

  const warning = await removeUnreferencedPhotoIds([...photoIds], draftId);
  return { warning };
}

export async function discardLocalDraft() {
  return deleteLocalDraft(PRIMARY_DRAFT_ID);
}

export const MAX_LOCAL_PHOTOS = MAX_PHOTOS;
export const MAX_LOCAL_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_SAVED_LOCAL_DRAFTS = MAX_SAVED_DRAFTS;
export const PRIMARY_LOCAL_DRAFT_ID = PRIMARY_DRAFT_ID;
