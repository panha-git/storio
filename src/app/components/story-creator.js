'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteLocalDraft,
  duplicateLocalDraft,
  loadLocalDraftById,
  loadLocalDrafts,
  LocalDraftStorageError,
  MAX_LOCAL_PHOTOS,
  MAX_LOCAL_PHOTO_BYTES,
  MAX_SAVED_LOCAL_DRAFTS,
  PRIMARY_LOCAL_DRAFT_ID,
  saveLocalDraft,
} from '../../lib/drafts/local-draft-storage';

const privacyOptions = [
  { value: 'private', label: 'Private', description: 'Not shared or published. Your draft stays in this browser.' },
  { value: 'unlisted', label: 'Unlisted', description: 'Link sharing will be available when publishing is added.' },
  { value: 'public', label: 'Public', description: 'Public publishing is not available yet.' },
];

const categories = [
  'Family',
  'Friends',
  'Travel',
  'Celebration',
  'Everyday',
  'Milestone',
  'Other',
];

const templates = [
  {
    id: 'day',
    title: "A Day I'll Never Forget",
    description: 'Hold on to the details that made one day feel different from all the rest.',
    image: 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Friends sharing a warm moment outdoors',
    sections: ['Before it began', 'The moment everything changed', 'What I remember most'],
    questions: [
      'Where were you, and what was happening before the moment?',
      'Which small detail has stayed with you?',
      'How did the day feel different afterward?',
    ],
  },
  {
    id: 'travel',
    title: 'My Travel Journal',
    description: 'Remember a place through its sounds, small surprises, and the way it felt to be there.',
    image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'A quiet mountain lake in the morning',
    sections: ['The journey there', 'A place I found', 'What I brought home'],
    questions: [
      'What was the first thing you noticed when you arrived?',
      'Was there an unexpected turn or favorite place?',
      'What do you still carry with you from the trip?',
    ],
  },
  {
    id: 'people',
    title: 'The People Who Matter',
    description: 'Tell the story of someone who made an ordinary or important moment feel like yours.',
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Friends spending time together',
    sections: ['How we came together', 'A moment that feels like them', 'What I hope they know'],
    questions: [
      'What is something only this person would do?',
      'Which moment captures your relationship?',
      'What would you like to remember about them years from now?',
    ],
  },
  {
    id: 'beginning',
    title: 'A New Beginning',
    description: 'Capture the first steps, mixed feelings, and hopes around a fresh chapter.',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'A path leading toward a wide open landscape',
    sections: ['The moment it started', 'What felt uncertain', 'What I hope comes next'],
    questions: [
      'What changed, and when did you know it was time?',
      'What felt exciting or difficult about beginning?',
      'What would you tell yourself at the start?',
    ],
  },
  {
    id: 'achievement',
    title: 'My Achievements',
    description: 'Celebrate the effort, people, and small wins behind something you are proud of.',
    image: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Graduates celebrating together',
    sections: ['The work behind it', 'The moment it became real', 'Who helped me get here'],
    questions: [
      'What did it take to reach this point?',
      'What do you remember about the moment you found out?',
      'Who would you like to thank or celebrate with?',
    ],
  },
  {
    id: 'ordinary',
    title: 'An Ordinary Day Worth Remembering',
    description: 'Notice the small rituals and familiar details that quietly became important.',
    image: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'A family sharing an everyday moment outdoors',
    sections: ['The familiar rhythm', 'A small thing that made me smile', 'Why I want to keep it'],
    questions: [
      'What would someone else have missed about this day?',
      'Which sound, taste, or little detail brings it back?',
      'Why does this ordinary moment matter to you now?',
    ],
  },
];

const emptyDraft = {
  version: 2,
  title: '',
  subtitle: '',
  date: '',
  location: '',
  story: '',
  people: [],
  category: '',
  tags: [],
  photos: [],
  privacy: 'private',
  templateId: '',
  previewStyle: 'journal',
  updatedAt: '',
};

const supportedImageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

const extensionsToMime = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function splitCommaList(value, maxItems, maxLength) {
  return value
    .split(',')
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function storageErrorMessage(error) {
  if (error instanceof LocalDraftStorageError) {
    if (error.code === 'quota-exceeded') {
      return 'This browser is out of space for drafts. Remove photos or free some browser storage, then try again.';
    }
    if (error.code === 'photos-unavailable') {
      return 'This browser could not store the photos. Try another browser or remove the photos and save the story again.';
    }
    if (error.code === 'photo-missing') {
      return 'A photo file is missing from this browser. Remove that photo before saving or duplicating the draft.';
    }
    if (error.code === 'invalid-draft') {
      return 'Some story details could not be saved. Check the fields and try again.';
    }
    if (error.code === 'draft-limit') {
      return `You have reached the limit of ${MAX_SAVED_LOCAL_DRAFTS} saved drafts. Delete one before making another copy.`;
    }
    if (error.code === 'draft-library-corrupt') {
      return 'Saved copies could not be updated because their local index is unreadable. Existing drafts have been left untouched.';
    }
    if (error.code === 'draft-corrupt') {
      return 'The existing draft could not be safely replaced. It has been left untouched.';
    }
    if (error.code === 'save-rollback-failed') {
      return 'The draft could not be saved, and temporary photo data could not be cleaned up. Your previous draft was not replaced.';
    }
    if (error.code === 'discard-failed') {
      return 'This browser could not fully remove the draft. Your saved copy is still available.';
    }
    if (error.code === 'draft-not-found') {
      return 'This draft could not be found. Refresh the page to see the latest saved copies.';
    }
  }

  return 'This browser could not save the draft. Check browser storage settings and try again.';
}

function createId(prefix) {
  if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  const values = new Uint32Array(4);
  window.crypto.getRandomValues(values);
  return `${prefix}-${Array.from(values, (value) => value.toString(16)).join('')}`;
}

function formatMemoryDate(value) {
  if (!value) return '';
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function templateFor(id) {
  return templates.find((template) => template.id === id);
}

function draftDisplayTitle(draft) {
  const title = draft.title.trim();
  if (title) return title;
  const template = templateFor(draft.templateId);
  return template ? `Untitled · ${template.title}` : 'Untitled memory';
}

function draftDateLabel(value) {
  if (!value) return 'Not dated';
  return formatMemoryDate(value.slice(0, 10));
}

export default function StoryCreator() {
  const [draft, setDraft] = useState(emptyDraft);
  const [drafts, setDrafts] = useState([]);
  const [activeDraftId, setActiveDraftId] = useState(PRIMARY_LOCAL_DRAFT_ID);
  const [primaryAvailable, setPrimaryAvailable] = useState(true);
  const [libraryAvailable, setLibraryAvailable] = useState(true);
  const [photoBlobs, setPhotoBlobs] = useState(() => new Map());
  const [photoUrls, setPhotoUrls] = useState({});
  const [peopleInput, setPeopleInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [view, setView] = useState('welcome');
  const [saveState, setSaveState] = useState('loading');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('Checking this browser for saved stories…');
  const [photoMessage, setPhotoMessage] = useState('');
  const [photoDialogOpen, setPhotoDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [duplicateBusyId, setDuplicateBusyId] = useState('');

  const saveQueueRef = useRef(Promise.resolve());
  const revisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const saveRequestRef = useRef(0);
  const discardEpochRef = useRef(0);
  const pendingPhotoWritesRef = useRef(new Set());
  const hasUnsavedChangesRef = useRef(false);
  const persistSnapshotRef = useRef(null);
  const titleInputRef = useRef(null);
  const screenTitleRef = useRef(null);
  const photoDialogRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const photoInputRef = useRef(null);
  const photoTriggerRef = useRef(null);

  const refreshDrafts = useCallback(async () => {
    const result = await loadLocalDrafts();
    setDrafts(result.drafts);
    setPrimaryAvailable(result.primaryAvailable);
    setLibraryAvailable(result.libraryAvailable);
    if (result.message) setFeedback(result.message);
    return result;
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadLocalDrafts()
      .then((result) => {
        if (cancelled) return;
        setDrafts(result.drafts);
        setPrimaryAvailable(result.primaryAvailable);
        setLibraryAvailable(result.libraryAvailable);
        setFeedback(result.message);
        setSaveState('idle');
        setIsReady(true);
      })
      .catch((error) => {
        if (cancelled) return;
        setSaveState('error');
        setFeedback(storageErrorMessage(error));
        setIsReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const urls = {};
    for (const [photoId, blob] of photoBlobs) {
      urls[photoId] = URL.createObjectURL(blob);
    }

    setPhotoUrls(urls);
    return () => {
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photoBlobs]);

  useEffect(() => {
    const dialog = photoDialogRef.current;
    if (!dialog) return;
    if (photoDialogOpen && !dialog.open) dialog.showModal();
    if (!photoDialogOpen && dialog.open) dialog.close();
  }, [photoDialogOpen]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget && !dialog.open) dialog.showModal();
    if (!deleteTarget && dialog.open) dialog.close();
  }, [deleteTarget]);

  useEffect(() => {
    if (!isReady || view === 'welcome' || saveState !== 'dirty' || isBusy) {
      return undefined;
    }

    const snapshot = { ...draft };
    const blobs = new Map(photoBlobs);
    const revision = revisionRef.current;
    const draftId = activeDraftId;
    const pendingPhotoIds = new Set(pendingPhotoWritesRef.current);
    const timer = window.setTimeout(() => {
      persistSnapshotRef.current?.(snapshot, blobs, revision, draftId, pendingPhotoIds);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [activeDraftId, draft, isBusy, isReady, photoBlobs, saveState, view]);

  useEffect(() => {
    if (view === 'editor') titleInputRef.current?.focus();
    else screenTitleRef.current?.focus();
  }, [view]);

  useEffect(() => {
    function protectUnload(event) {
      if (!hasUnsavedChangesRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', protectUnload);
    return () => window.removeEventListener('beforeunload', protectUnload);
  }, []);

  const persistSnapshot = useCallback(async (snapshot, blobs, revision, draftId, pendingPhotoIds) => {
    const requestId = ++saveRequestRef.current;
    const discardEpoch = discardEpochRef.current;
    setSaveState('saving');
    setFeedback('Saving in this browser…');

    const operation = saveQueueRef.current
      .catch(() => {})
      .then(() => {
        if (discardEpoch !== discardEpochRef.current) return null;
        return saveLocalDraft(snapshot, blobs, draftId, {
          photoIdsToWrite: pendingPhotoIds,
          newPhotoIds: [...pendingPhotoIds],
        });
      });
    saveQueueRef.current = operation;

    try {
      const result = await operation;
      if (
        !result ||
        discardEpoch !== discardEpochRef.current ||
        requestId !== saveRequestRef.current
      ) {
        return false;
      }

      pendingPhotoIds.forEach((photoId) => pendingPhotoWritesRef.current.delete(photoId));
      if (revision !== revisionRef.current) {
        setSaveState('dirty');
        setFeedback('Newer edits are waiting to be saved…');
        return false;
      }

      savedRevisionRef.current = revision;
      hasUnsavedChangesRef.current = false;
      setDraft((currentDraft) => ({
        ...currentDraft,
        updatedAt: result.draft.updatedAt,
      }));
      setSaveState('saved');
      setFeedback(
        result.warning ||
          `Saved in this browser at ${new Date(result.draft.updatedAt).toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          })}.`,
      );

      try {
        const collection = await loadLocalDrafts();
        setDrafts(collection.drafts);
        setPrimaryAvailable(collection.primaryAvailable);
        setLibraryAvailable(collection.libraryAvailable);
      } catch {
        setFeedback('Draft saved, but the saved-story list could not be refreshed.');
      }
      return true;
    } catch (error) {
      if (discardEpoch !== discardEpochRef.current || requestId !== saveRequestRef.current) {
        return false;
      }

      if (revision !== revisionRef.current) {
        setSaveState('dirty');
        setFeedback('A save failed while newer edits were made. Trying again…');
        return false;
      }

      setSaveState('error');
      setFeedback(storageErrorMessage(error));
      return false;
    }
  }, []);
  persistSnapshotRef.current = persistSnapshot;

  function markDirty(message = 'Unsaved changes. Saving automatically…') {
    revisionRef.current += 1;
    hasUnsavedChangesRef.current = true;
    setSaveState('dirty');
    setFeedback(message);
  }

  function setCleanDraft(nextDraft, nextPhotoBlobs, draftId, nextView = 'editor') {
    setDraft(nextDraft || emptyDraft);
    setPhotoBlobs(nextPhotoBlobs || new Map());
    setPeopleInput(nextDraft?.people.join(', ') || '');
    setTagsInput(nextDraft?.tags.join(', ') || '');
    setActiveDraftId(draftId);
    pendingPhotoWritesRef.current = new Set();
    revisionRef.current = 0;
    savedRevisionRef.current = 0;
    hasUnsavedChangesRef.current = false;
    setErrors({});
    setPhotoMessage('');
    setSaveState(nextDraft ? 'saved' : 'idle');
    setFeedback('');
    setView(nextView);
  }

  function startNewStory(templateId = '') {
    const hasPrimary = drafts.some((item) => item.id === PRIMARY_LOCAL_DRAFT_ID);
    const useLibrary = hasPrimary || !primaryAvailable;
    if (useLibrary && !libraryAvailable) {
      setFeedback('Saved copies are unavailable right now. Continue an existing story or try again after refreshing.');
      return;
    }

    const nextDraft = {
      ...emptyDraft,
      templateId,
    };
    const nextId = useLibrary ? createId('draft') : PRIMARY_LOCAL_DRAFT_ID;
    setCleanDraft(nextDraft, new Map(), nextId);
    if (templateId) {
      markDirty('Template ready. Change anything you like, then begin your story.');
    } else {
      setSaveState('idle');
      setFeedback('Your draft will save automatically as you write.');
    }
  }

  async function continueDraft(draftId) {
    setIsBusy(true);
    setFeedback('Opening your story…');
    try {
      const result = await loadLocalDraftById(draftId);
      if (!result.draft) {
        setFeedback(result.message);
        await refreshDrafts();
        return;
      }

      setCleanDraft(result.draft, result.photoBlobs, draftId);
      setSaveState('saved');
      setFeedback(result.message);
    } catch (error) {
      setFeedback(storageErrorMessage(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function duplicateDraft(draftId) {
    setDuplicateBusyId(draftId);
    setFeedback('Making a separate copy of this story…');
    try {
      const duplicate = await duplicateLocalDraft(draftId);
      setFeedback(`“${draftDisplayTitle(duplicate.draft)}” was duplicated. The original is unchanged.`);
      try {
        const collection = await loadLocalDrafts();
        setDrafts(collection.drafts);
        setPrimaryAvailable(collection.primaryAvailable);
        setLibraryAvailable(collection.libraryAvailable);
      } catch {
        setFeedback('The copy was saved, but the saved-story list could not be refreshed.');
      }
    } catch (error) {
      setFeedback(storageErrorMessage(error));
    } finally {
      setDuplicateBusyId('');
    }
  }

  async function saveDraftNow() {
    if (!isReady || isBusy) return false;
    return persistSnapshot(
      { ...draft },
      new Map(photoBlobs),
      revisionRef.current,
      activeDraftId,
      new Set(pendingPhotoWritesRef.current),
    );
  }

  async function navigateToDrafts() {
    if (hasUnsavedChangesRef.current) {
      const shouldSave = window.confirm('Save your changes before leaving this editor? Choose Cancel to keep writing.');
      if (!shouldSave) return;
      const saved = await saveDraftNow();
      if (!saved) return;
    }
    try {
      await refreshDrafts();
      setView('welcome');
    } catch (error) {
      setFeedback(storageErrorMessage(error));
    }
  }

  async function navigateHome(event) {
    if (!hasUnsavedChangesRef.current) return;
    event.preventDefault();
    const shouldSave = window.confirm('Save your changes before leaving STORIO? Choose Cancel to stay here.');
    if (!shouldSave) return;
    const saved = await saveDraftNow();
    if (saved) window.location.assign('/');
  }

  function updateDraft(field, value) {
    setDraft((currentDraft) => ({ ...currentDraft, [field]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [field]: '' }));
    markDirty();
  }

  function updateList(field, input, maxItems, maxLength) {
    const values = splitCommaList(input, maxItems, maxLength);
    if (field === 'people') setPeopleInput(input);
    if (field === 'tags') setTagsInput(input);
    updateDraft(field, values);
  }

  function handlePhotoSelection(event) {
    const files = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = '';
    closePhotoDialog();

    const room = MAX_LOCAL_PHOTOS - draft.photos.length;
    const accepted = [];
    const rejected = [];

    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase() || '';
      const mimeType = file.type || extensionsToMime[extension];
      if (!supportedImageTypes.has(mimeType)) {
        rejected.push(`${file.name}: use a JPEG, PNG, WebP, AVIF or GIF image.`);
      } else if (file.size === 0 || file.size > MAX_LOCAL_PHOTO_BYTES) {
        rejected.push(`${file.name}: each image must be larger than 0 bytes and no more than 8 MB.`);
      } else if (accepted.length >= room) {
        rejected.push(`You can add up to ${MAX_LOCAL_PHOTOS} photos.`);
      } else {
        accepted.push(file);
      }
    }

    if (accepted.length === 0) {
      if (rejected.length > 0) setPhotoMessage(rejected.join(' '));
      return;
    }

    let newPhotos;
    try {
      newPhotos = accepted.map((file, index) => ({
        id: createId('photo'),
        caption: '',
        isCover: draft.photos.length === 0 && index === 0,
      }));
    } catch {
      setPhotoMessage('This browser could not create photo identifiers. Try updating your browser.');
      return;
    }

    setPhotoMessage(rejected.join(' '));
    newPhotos.forEach((photo) => pendingPhotoWritesRef.current.add(photo.id));
    setDraft((currentDraft) => ({
      ...currentDraft,
      photos: [...currentDraft.photos, ...newPhotos],
    }));
    setPhotoBlobs((currentBlobs) => {
      const nextBlobs = new Map(currentBlobs);
      newPhotos.forEach((photo, index) => nextBlobs.set(photo.id, accepted[index]));
      return nextBlobs;
    });

    markDirty(`${accepted.length} photo${accepted.length === 1 ? '' : 's'} added. Saving automatically…`);
  }

  function cancelPhotoSelection() {
    if (photoInputRef.current) photoInputRef.current.value = '';
    closePhotoDialog();
  }

  function closePhotoDialog() {
    setPhotoDialogOpen(false);
    window.setTimeout(() => photoTriggerRef.current?.focus(), 0);
  }

  function updatePhoto(photoId, field, value) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      photos: currentDraft.photos.map((photo) => (
        photo.id === photoId ? { ...photo, [field]: value } : photo
      )),
    }));
    markDirty();
  }

  function selectCover(photoId) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      photos: currentDraft.photos.map((photo) => ({
        ...photo,
        isCover: photo.id === photoId,
      })),
    }));
    markDirty();
  }

  function removePhoto(photoId) {
    setDraft((currentDraft) => {
      const photos = currentDraft.photos.filter((photo) => photo.id !== photoId);
      if (photos.length > 0 && !photos.some((photo) => photo.isCover)) {
        photos[0] = { ...photos[0], isCover: true };
      }
      return { ...currentDraft, photos };
    });
    setPhotoBlobs((currentBlobs) => {
      const nextBlobs = new Map(currentBlobs);
      nextBlobs.delete(photoId);
      return nextBlobs;
    });
    pendingPhotoWritesRef.current.delete(photoId);
    markDirty('Photo removed. Saving the updated draft…');
  }

  function previewStory(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!draft.title.trim()) nextErrors.title = 'Add a title for this memory.';
    if (!draft.story.trim()) nextErrors.story = 'Write a few words about what happened.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFeedback('A title and story are needed before you can preview.');
      requestAnimationFrame(() => {
        if (nextErrors.title) titleInputRef.current?.focus();
        else document.getElementById('story-text')?.focus();
      });
      return;
    }

    setFeedback('');
    setView('preview');
  }

  function openDeleteDialog(draftId, title) {
    setDeleteTarget({ id: draftId, title });
  }

  async function confirmDeleteDraft() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsBusy(true);
    setFeedback('Removing this draft from this browser…');

    if (target.id === activeDraftId) {
      discardEpochRef.current += 1;
      saveRequestRef.current += 1;
    }

    try {
      await saveQueueRef.current.catch(() => {});
      const result = await deleteLocalDraft(target.id);
      if (target.id === activeDraftId) {
        setCleanDraft(null, new Map(), PRIMARY_LOCAL_DRAFT_ID, 'welcome');
      }
      setFeedback(result.warning || 'Draft deleted from this browser.');
      setDeleteTarget(null);
      try {
        const collection = await loadLocalDrafts();
        setDrafts(collection.drafts);
        setPrimaryAvailable(collection.primaryAvailable);
        setLibraryAvailable(collection.libraryAvailable);
      } catch {
        setFeedback('Draft deleted from this browser, but the saved-story list could not be refreshed.');
      }
    } catch (error) {
      setFeedback(storageErrorMessage(error));
    } finally {
      setIsBusy(false);
    }
  }

  const selectedTemplate = templateFor(draft.templateId);
  const selectedPrivacy = privacyOptions.find((option) => option.value === draft.privacy);
  const coverPhoto = draft.photos.find((photo) => photo.isCover) || draft.photos[0];
  const galleryPhotos = draft.photos.filter((photo) => photo.id !== coverPhoto?.id);
  const storyParagraphs = draft.story.trim().split(/\n[ \t]*\n/).filter(Boolean);
  const wordCount = draft.story.trim() ? draft.story.trim().split(/\s+/).length : 0;
  const readingTime = wordCount === 0
    ? 'No reading time yet'
    : `${Math.max(1, Math.ceil(wordCount / 200))} min read`;
  const isUnsaved = saveState === 'dirty' || saveState === 'saving' || saveState === 'error';

  return (
    <div className="page-shell">
      <header className="creator-header">
        <Link className="brand" href="/" onClick={navigateHome} aria-label="STORIO home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>STORIO</span>
        </Link>
        {view === 'editor' ? (
          <button className="creator-back-link creator-nav-button" type="button" onClick={navigateToDrafts}>
            My stories
          </button>
        ) : (
          <Link className="creator-back-link" href="/">Back to home</Link>
        )}
      </header>

      <main className={`creator-main${view === 'welcome' ? ' creator-main-wide' : ''}`}>
        {view === 'welcome' && (
          <section className="creator-welcome" aria-labelledby="creator-welcome-title">
            <div className="creator-intro">
              <p className="eyebrow"><span className="eyebrow-dot" />A place for your moments</p>
              <h1 id="creator-welcome-title" ref={screenTitleRef} tabIndex={-1}>
                Every memory starts <span>somewhere.</span>
              </h1>
              <p>Choose a gentle prompt, continue a story you started, or begin with a blank page. Make it yours as you go.</p>
            </div>

            {feedback && (
              <p className="creator-feedback creator-welcome-feedback" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            {drafts.length > 0 && (
              <section className="creator-saved-section" aria-labelledby="saved-stories-title">
                <div className="creator-section-heading">
                  <div>
                    <p className="eyebrow">Your stories</p>
                    <h2 id="saved-stories-title">Pick up where you left off.</h2>
                  </div>
                  <span>{drafts.length} saved {drafts.length === 1 ? 'draft' : 'drafts'}</span>
                </div>
                <div className="creator-saved-grid">
                  {drafts.map((savedDraft) => (
                    <article
                      className={`creator-saved-card${savedDraft.draft.photos[0] ? ' creator-saved-card-with-photo' : ''}`}
                      key={savedDraft.id}
                    >
                      {savedDraft.draft.photos[0] && (
                        <div className="creator-saved-thumb">
                          <span aria-hidden="true">✳</span>
                        </div>
                      )}
                      <div className="creator-saved-copy">
                        <p>
                          {savedDraft.copiedFrom
                            ? 'A separate copy'
                            : templateFor(savedDraft.draft.templateId)?.title || 'Personal memory'}
                        </p>
                        <h3>{draftDisplayTitle(savedDraft.draft)}</h3>
                        <small>{draftDateLabel(savedDraft.draft.updatedAt)}</small>
                      </div>
                      <div className="creator-saved-actions">
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => continueDraft(savedDraft.id)}
                          disabled={isBusy}
                        >
                          Continue editing
                        </button>
                        <button
                          className="creator-secondary-button"
                          type="button"
                          onClick={() => duplicateDraft(savedDraft.id)}
                          disabled={!libraryAvailable || Boolean(duplicateBusyId) || isBusy}
                        >
                          {duplicateBusyId === savedDraft.id ? 'Duplicating…' : 'Duplicate'}
                        </button>
                        <button
                          className="creator-discard-button"
                          type="button"
                          onClick={() => openDeleteDialog(savedDraft.id, draftDisplayTitle(savedDraft.draft))}
                          disabled={isBusy}
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                {!libraryAvailable && (
                  <p className="creator-warning" role="status">
                    The saved-copy list is unreadable. Existing primary drafts remain available, and no saved copies were changed.
                  </p>
                )}
              </section>
            )}

            <section className="creator-template-section" aria-labelledby="template-section-title">
              <div className="creator-section-heading">
                <div>
                  <p className="eyebrow">A little inspiration</p>
                  <h2 id="template-section-title">How would you like to begin?</h2>
                  <p>Templates offer optional prompts. Every word and section can be changed or removed.</p>
                </div>
              </div>

              <div className="creator-template-grid">
                {templates.map((template, index) => (
                  <article className="creator-template-card" key={template.id}>
                    <img
                      src={template.image}
                      alt={template.imageAlt}
                      loading="lazy"
                    />
                    <div className="creator-template-copy">
                      <span className="creator-template-number">0{index + 1}</span>
                      <h3>{template.title}</h3>
                      <p>{template.description}</p>
                      <div className="creator-template-outline" aria-label={`${template.title} suggested structure`}>
                        <strong>A few ideas</strong>
                        <ol>
                          {template.sections.map((section) => <li key={section}>{section}</li>)}
                        </ol>
                      </div>
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => startNewStory(template.id)}
                        disabled={!isReady || isBusy}
                      >
                        Use this template <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="creator-scratch">
                <div>
                  <h3>Prefer a blank page?</h3>
                  <p>Start from scratch and write in your own way.</p>
                </div>
                <button
                  className="creator-secondary-button"
                  type="button"
                  onClick={() => startNewStory()}
                  disabled={!isReady || isBusy}
                >
                  Start from scratch
                </button>
              </div>
            </section>
          </section>
        )}

        {view === 'editor' && (
          <>
            <section className="creator-intro" aria-labelledby="creator-title">
              <p className="eyebrow"><span className="eyebrow-dot" />A moment, in your words</p>
              <h1 id="creator-title" ref={screenTitleRef} tabIndex={-1}>
                Start with a <span>memory.</span>
              </h1>
              <p>Take your time. The little details, feelings, and unexpected moments are what make a story yours.</p>
            </section>

            <div className="creator-methods" aria-label="Story creation method">
              <div className="creator-method is-active" aria-current="step">
                <span className="creator-method-number">01</span>
                <span><strong>Write manually</strong><small>Your words, at your pace</small></span>
              </div>
              <div className="creator-method is-upcoming">
                <span className="creator-method-number">02</span>
                <span><strong>AI writing help</strong><small>Coming in a future update</small></span>
              </div>
            </div>

            <form className="creator-form" onSubmit={previewStory} noValidate>
              <fieldset disabled={!isReady || isBusy} className="creator-fieldset">
                <legend className="visually-hidden">Write your story</legend>
                {selectedTemplate && (
                  <div className="creator-template-selected">
                    <span>Writing with a prompt</span>
                    <strong>{selectedTemplate.title}</strong>
                    <button
                      type="button"
                      onClick={() => updateDraft('templateId', '')}
                      aria-label="Remove writing template"
                    >
                      Remove prompt
                    </button>
                  </div>
                )}

                <div className="creator-field">
                  <label htmlFor="story-title">
                    Story title <span>Required for preview</span>
                  </label>
                  <input
                    ref={titleInputRef}
                    id="story-title"
                    name="title"
                    type="text"
                    maxLength={120}
                    value={draft.title}
                    onChange={(event) => updateDraft('title', event.target.value)}
                    placeholder={selectedTemplate?.title || 'The afternoon we found our way back'}
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={errors.title ? 'title-error' : 'title-hint'}
                  />
                  {errors.title ? (
                    <small className="creator-error" id="title-error">{errors.title}</small>
                  ) : (
                    <small className="creator-hint" id="title-hint">A few words to help you remember this moment.</small>
                  )}
                </div>

                <div className="creator-field">
                  <label htmlFor="story-subtitle">A little about this memory <span>Optional</span></label>
                  <input
                    id="story-subtitle"
                    type="text"
                    maxLength={240}
                    value={draft.subtitle}
                    onChange={(event) => updateDraft('subtitle', event.target.value)}
                    placeholder="Why this moment still matters to you"
                  />
                </div>

                <div className="creator-field creator-date-field">
                  <label htmlFor="story-date">Date of the memory <span>Optional</span></label>
                  <input
                    id="story-date"
                    name="date"
                    type="date"
                    value={draft.date}
                    onChange={(event) => updateDraft('date', event.target.value)}
                  />
                </div>

                <div className="creator-field creator-writing-field">
                  <div className="creator-writing-label">
                    <label htmlFor="story-text">Your story <span>Required for preview</span></label>
                    <span className="creator-writing-stats" aria-label={`${wordCount} words, ${readingTime}`}>
                      {wordCount} {wordCount === 1 ? 'word' : 'words'} · {readingTime}
                    </span>
                  </div>
                  <textarea
                    id="story-text"
                    name="story"
                    rows={12}
                    maxLength={10000}
                    value={draft.story}
                    onChange={(event) => updateDraft('story', event.target.value)}
                    placeholder="Start anywhere. What happened? Who was there? What do you remember most — a sound, a small detail, or the way you felt?"
                    aria-invalid={Boolean(errors.story)}
                    aria-describedby={errors.story ? 'story-error' : 'story-hint'}
                  />
                  {errors.story ? (
                    <small className="creator-error" id="story-error">{errors.story}</small>
                  ) : (
                    <small className="creator-hint" id="story-hint">
                      Leave a blank line between paragraphs. Your words stay as you wrote them.
                    </small>
                  )}
                </div>

                {selectedTemplate && (
                  <details className="creator-writing-guide">
                    <summary>Writing prompts <span>Optional · {selectedTemplate.questions.length} gentle questions</span></summary>
                    <ol>
                      {selectedTemplate.questions.map((question) => <li key={question}>{question}</li>)}
                    </ol>
                    <p>Use any of these, change them, or skip them. They are only here to help you begin.</p>
                  </details>
                )}

                <details className="creator-details">
                  <summary>
                    <span>Add story details <small>Optional · date, place, people and tags</small></span>
                    <span aria-hidden="true">＋</span>
                  </summary>
                  <div className="creator-details-content creator-details-grid">
                    <div className="creator-field">
                      <label htmlFor="story-location">Where did it happen?</label>
                      <input
                        id="story-location"
                        type="text"
                        maxLength={120}
                        value={draft.location}
                        onChange={(event) => updateDraft('location', event.target.value)}
                        placeholder="A place you’d like to remember"
                      />
                    </div>
                    <div className="creator-field">
                      <label htmlFor="story-people">Who was there?</label>
                      <input
                        id="story-people"
                        type="text"
                        maxLength={1000}
                        value={peopleInput}
                        onChange={(event) => updateList('people', event.target.value, 12, 80)}
                        placeholder="Add names, separated by commas"
                      />
                    </div>
                    <div className="creator-field">
                      <label htmlFor="story-category">Memory category</label>
                      <select
                        id="story-category"
                        value={draft.category}
                        onChange={(event) => updateDraft('category', event.target.value)}
                      >
                        <option value="">Choose a category</option>
                        {categories.map((category) => (
                          <option value={category} key={category}>{category}</option>
                        ))}
                      </select>
                    </div>
                    <div className="creator-field">
                      <label htmlFor="story-tags">Tags</label>
                      <input
                        id="story-tags"
                        type="text"
                        maxLength={600}
                        value={tagsInput}
                        onChange={(event) => updateList('tags', event.target.value, 12, 40)}
                        placeholder="summer, first home, Sunday lunch"
                      />
                      <small className="creator-hint">Separate tags with commas.</small>
                    </div>
                  </div>
                </details>

                <section className="creator-photo-section" aria-labelledby="photo-section-title">
                  <div className="creator-section-heading">
                    <div>
                      <h2 id="photo-section-title">Photos <span>Optional</span></h2>
                      <p>Small details in a photo can bring a whole memory back.</p>
                    </div>
                    <button
                      ref={photoTriggerRef}
                      className="creator-add-photo"
                      type="button"
                      onClick={() => setPhotoDialogOpen(true)}
                      disabled={draft.photos.length >= MAX_LOCAL_PHOTOS || isBusy}
                    >
                      <span aria-hidden="true">＋</span>
                      {draft.photos.length > 0 ? 'Add photo' : 'Add a photo'}
                    </button>
                  </div>
                  <p className="creator-hint">Stored in this browser · up to {MAX_LOCAL_PHOTOS} photos · 8 MB each</p>
                  {photoMessage && (
                    <p className="creator-photo-feedback" role="alert" aria-live="polite">
                      {photoMessage}
                    </p>
                  )}

                  {draft.photos.length > 0 ? (
                    <div className="creator-photo-grid">
                      {draft.photos.map((photo, index) => (
                        <article className="creator-photo-card" key={photo.id}>
                          {photoUrls[photo.id] ? (
                            <img
                              src={photoUrls[photo.id]}
                              alt={photo.caption || `Uploaded memory ${index + 1}`}
                            />
                          ) : (
                            <div className="creator-photo-missing" role="img" aria-label="Photo unavailable in this browser">
                              Photo unavailable
                            </div>
                          )}
                          <div className="creator-photo-fields">
                            <label htmlFor={`photo-caption-${index}`}>Caption</label>
                            <input
                              id={`photo-caption-${index}`}
                              type="text"
                              maxLength={200}
                              value={photo.caption}
                              onChange={(event) => updatePhoto(photo.id, 'caption', event.target.value)}
                              placeholder="What would you like to remember about this photo?"
                            />
                            <label className="photo-cover-choice">
                              <input
                                type="radio"
                                name="cover-photo"
                                checked={photo.isCover}
                                onChange={() => selectCover(photo.id)}
                              />
                              Use as cover photo
                            </label>
                            <button
                              className="creator-discard-button"
                              type="button"
                              onClick={() => removePhoto(photo.id)}
                              aria-label={`Remove photo ${index + 1}`}
                            >
                              Remove photo
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <button
                      className="creator-photo-empty"
                      type="button"
                      onClick={() => setPhotoDialogOpen(true)}
                      disabled={isBusy}
                    >
                      <span aria-hidden="true">＋</span>
                      <strong>Add a photo when you’re ready</strong>
                      <small>Your story works beautifully with or without one.</small>
                    </button>
                  )}
                </section>

                <details className="creator-details creator-privacy-details">
                  <summary>
                    <span>Visibility preference <small>Not published</small></span>
                    <span aria-hidden="true">＋</span>
                  </summary>
                  <div className="creator-details-content">
                    <fieldset className="creator-privacy">
                      <legend>Who could see this story if you publish it later?</legend>
                      <p>This preference is stored locally only. STORIO does not publish or share stories yet.</p>
                      <div className="privacy-options">
                        {privacyOptions.map((option) => (
                          <label className="privacy-option" key={option.value}>
                            <input
                              type="radio"
                              name="privacy"
                              value={option.value}
                              checked={draft.privacy === option.value}
                              onChange={(event) => updateDraft('privacy', event.target.value)}
                            />
                            <span className="privacy-option-copy">
                              <strong>{option.label}</strong>
                              <small>{option.description}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                </details>
              </fieldset>

              <div className="creator-actions">
                <button className="primary-button" type="submit" disabled={!isReady || isBusy}>
                  Preview story <span aria-hidden="true">↗</span>
                </button>
                <button
                  className="creator-secondary-button"
                  type="button"
                  onClick={saveDraftNow}
                  disabled={!isReady || isBusy || saveState === 'saving'}
                >
                  Save draft
                </button>
                <button
                  className="creator-secondary-button"
                  type="button"
                  onClick={() => openDeleteDialog(activeDraftId, draftDisplayTitle(draft))}
                  disabled={!isReady || isBusy}
                >
                  Delete draft
                </button>
              </div>
              <p className={`creator-save-status is-${saveState}`} role="status" aria-live="polite">
                <span className="creator-save-dot" aria-hidden="true" />
                <strong>
                  {saveState === 'saving'
                    ? 'Saving'
                    : saveState === 'saved'
                      ? 'Saved'
                      : saveState === 'error'
                        ? 'Save failed'
                        : saveState === 'dirty'
                          ? 'Unsaved'
                          : 'Draft status'}
                </strong>
                <span>{feedback || (isUnsaved ? 'Unsaved changes' : 'Changes are stored in this browser only.')}</span>
              </p>
              <p className="creator-local-note">
                Your draft stays in this browser and on this site address. It is not published or saved to a cloud account.
              </p>
            </form>
          </>
        )}

        {view === 'preview' && (
          <section className={`story-preview preview-${draft.previewStyle}`} aria-labelledby="preview-title">
            <div className="preview-topline">
              <p className="eyebrow"><span className="eyebrow-dot" />Story preview</p>
              <span className="preview-status">Not published</span>
            </div>

            <div className="preview-style-control" role="group" aria-label="Story presentation style">
              <span>Reading style</span>
              <button
                type="button"
                aria-pressed={draft.previewStyle === 'journal'}
                onClick={() => updateDraft('previewStyle', 'journal')}
              >
                Classic Journal
              </button>
              <button
                type="button"
                aria-pressed={draft.previewStyle === 'editorial'}
                onClick={() => updateDraft('previewStyle', 'editorial')}
              >
                Editorial Story
              </button>
            </div>

            <article className="preview-paper">
              <header className="preview-story-heading">
                {draft.date && <p className="preview-date">{formatMemoryDate(draft.date)}</p>}
                {draft.location && <p className="preview-location">{draft.location}</p>}
                <h1 id="preview-title" ref={screenTitleRef} tabIndex={-1}>{draft.title}</h1>
                {draft.subtitle && <p className="preview-subtitle">{draft.subtitle}</p>}
                {draft.category && <span className="preview-category">{draft.category}</span>}
              </header>

              {coverPhoto && photoUrls[coverPhoto.id] && (
                <figure className="preview-cover">
                  <img src={photoUrls[coverPhoto.id]} alt={coverPhoto.caption || draft.title} />
                  {coverPhoto.caption && <figcaption>{coverPhoto.caption}</figcaption>}
                </figure>
              )}

              <div className="preview-divider" aria-hidden="true"><span>✳</span></div>
              <div className="preview-story-content">
                {storyParagraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph.slice(0, 20)}`}>{paragraph}</p>
                ))}
              </div>

              {galleryPhotos.length > 0 && (
                <div className="preview-gallery" aria-label="Additional story photos">
                  {galleryPhotos.map((photo, index) => photoUrls[photo.id] && (
                    <figure key={photo.id}>
                      <img src={photoUrls[photo.id]} alt={photo.caption || `Story photo ${index + 1}`} />
                      {photo.caption && <figcaption>{photo.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              )}

              {(draft.people.length > 0 || draft.tags.length > 0) && (
                <footer className="preview-story-footer">
                  {draft.people.length > 0 && (
                    <p><span>Remembered with</span> {draft.people.join(', ')}</p>
                  )}
                  {draft.tags.length > 0 && (
                    <div className="preview-tags" aria-label="Story tags">
                      {draft.tags.map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                  )}
                </footer>
              )}
              <p className="preview-privacy">Visibility preference: <strong>{selectedPrivacy?.label}</strong></p>
            </article>

            <div className="preview-actions">
              <button className="primary-button" type="button" onClick={() => setView('editor')}>
                Back to editing <span aria-hidden="true">←</span>
              </button>
              <button
                className="creator-secondary-button"
                type="button"
                onClick={saveDraftNow}
                disabled={saveState === 'saving' || isBusy}
              >
                Save draft
              </button>
              <button
                className="creator-secondary-button"
                type="button"
                onClick={navigateToDrafts}
                disabled={isBusy}
              >
                My stories
              </button>
            </div>
            <p className={`creator-save-status is-${saveState}`} role="status" aria-live="polite">
              <span className="creator-save-dot" aria-hidden="true" />
              <strong>{saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Save failed' : saveState === 'saving' ? 'Saving' : 'Preview'}</strong>
              <span>{feedback || 'This is a private preview on your device, not a published story.'}</span>
            </p>
          </section>
        )}
      </main>

      <input
        ref={photoInputRef}
        className="visually-hidden"
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif"
        multiple
        tabIndex={-1}
        aria-label="Choose photos from your device"
        onChange={handlePhotoSelection}
        onCancel={cancelPhotoSelection}
      />

      <dialog
        ref={photoDialogRef}
        className="creator-dialog"
        aria-labelledby="photo-dialog-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            cancelPhotoSelection();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          cancelPhotoSelection();
        }}
        onClose={cancelPhotoSelection}
        onClick={(event) => {
          if (event.target === event.currentTarget) cancelPhotoSelection();
        }}
      >
        <div className="creator-dialog-content">
          <p className="eyebrow"><span className="eyebrow-dot" />Bring a detail along</p>
          <h2 id="photo-dialog-title">Add a photo</h2>
          <p>Choose an image from this device. You can add up to {MAX_LOCAL_PHOTOS} photos, each up to 8 MB.</p>
          <p className="creator-dialog-hint">JPEG, PNG, WebP, AVIF and GIF are supported. Photos stay in this browser.</p>
          <div className="creator-dialog-actions">
            <button
              className="primary-button"
              type="button"
              onClick={() => photoInputRef.current?.click()}
            >
              Choose from device
            </button>
            <button className="creator-secondary-button" type="button" onClick={cancelPhotoSelection}>
              Cancel
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={deleteDialogRef}
        className="creator-dialog creator-confirm-dialog"
        aria-labelledby="delete-dialog-title"
        onClose={() => setDeleteTarget(null)}
      >
        <div className="creator-dialog-content">
          <p className="eyebrow"><span className="eyebrow-dot" />This cannot be undone</p>
          <h2 id="delete-dialog-title">Delete this draft?</h2>
          <p>
            “{deleteTarget?.title || 'Untitled memory'}” and its photos will be removed from this browser.
            This will not affect any other draft.
          </p>
          <div className="creator-dialog-actions">
            <button
              className="creator-discard-button creator-confirm-delete"
              type="button"
              onClick={confirmDeleteDraft}
              disabled={isBusy}
            >
              Delete draft
            </button>
            <button
              className="creator-secondary-button"
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={isBusy}
              autoFocus
            >
              Keep draft
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
