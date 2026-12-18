import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore"
import {
  getDownloadURL,
  listAll,
  ref,
  uploadBytes,
} from "firebase/storage"
import { db, storage } from "./firebase"
import {
  computeMergedPublicationPayload,
  type PlannedImportItem,
} from "./citationParser"
import {
  activityDateRank,
  sortTeachingTermsDesc,
  type ActivityCategory,
  type ActivityItem,
  type ExperienceItem,
  type ExperienceType,
  type ProfileData,
  type ProjectItem,
  type PublicationItem,
  type PublicationVenueType,
  type SocialItem,
  type StorageImageEntry,
  type TeachingItem,
  type TeachingRole,
} from "../types/portfolio"

function requireDb() {
  if (!db) throw new Error("Firestore 尚未初始化")
  return db
}

function requireStorage() {
  if (!storage) throw new Error("Firebase Storage 尚未初始化")
  return storage
}

function strOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null
  const s = String(val).trim()
  return s === "" ? null : s
}

function strArray(val: unknown): string[] {
  if (!Array.isArray(val)) return []
  return val.map(v => String(v))
}

export async function fetchProfile(): Promise<ProfileData> {
  const firestore = requireDb()
  const snap = await getDoc(doc(firestore, "siteConfig", "profile"))
  const d = snap.exists() ? snap.data() : {}
  return {
    initials: String(d.initials || ""),
    name: String(d.name || ""),
    fullname: String(d.fullname || ""),
    profession: String(d.profession || ""),
    image: strOrNull(d.image),
    location: String(d.location || ""),
    relocation: Boolean(d.relocation),
    company: String(d.company || ""),
    for_hire: Boolean(d.for_hire),
    focus: String(d.focus || ""),
    focus_url: strOrNull(d.focus_url),
    about: typeof d.about === "string" ? d.about : "",
    skills: strArray(d.skills),
    tools: strArray(d.tools),
  }
}

export async function saveProfile(data: ProfileData): Promise<void> {
  const firestore = requireDb()
  await setDoc(doc(firestore, "siteConfig", "profile"), {
    initials: data.initials.trim(),
    name: data.name.trim(),
    fullname: data.fullname.trim(),
    profession: data.profession.trim(),
    image: strOrNull(data.image),
    location: data.location.trim(),
    relocation: Boolean(data.relocation),
    company: data.company.trim(),
    for_hire: Boolean(data.for_hire),
    focus: data.focus.trim(),
    focus_url: strOrNull(data.focus_url),
    about: data.about,
    skills: data.skills.map(s => s.trim()).filter(Boolean),
    tools: data.tools.map(t => t.trim()).filter(Boolean),
    updatedAt: serverTimestamp(),
  })
}

export async function fetchSocialList(): Promise<SocialItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(
    query(collection(firestore, "social"), orderBy("order", "asc"))
  )
  return snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      name: String(d.name || docSnap.id),
      url: strOrNull(d.url),
    }
  })
}

export async function saveSocialItem(
  item: Omit<SocialItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const docId = existingId || item.name.trim().toLowerCase()
  const payload = {
    order: item.order,
    name: item.name.trim().toLowerCase(),
    url: strOrNull(item.url),
    updatedAt: serverTimestamp(),
  }
  await setDoc(doc(firestore, "social", docId), payload)
  return docId
}

export async function fetchProjects(): Promise<ProjectItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(
    query(collection(firestore, "projects"), orderBy("order", "asc"))
  )
  return snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      name: String(d.name || ""),
      description: typeof d.description === "string" ? d.description : "",
      selection: Boolean(d.selection),
      status: strOrNull(d.status),
      position: strOrNull(d.position),
      tags: strArray(d.tags),
      image: strOrNull(d.image),
      url: strArray(d.url),
      awards: strArray(d.awards),
      exhibitions: strArray(d.exhibitions),
    }
  })
}

export async function saveProject(
  item: Omit<ProjectItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const payload = {
    order: item.order,
    name: item.name.trim(),
    description: item.description,
    selection: Boolean(item.selection),
    status: strOrNull(item.status),
    position: strOrNull(item.position),
    tags: item.tags.map(s => s.trim()).filter(Boolean),
    image: strOrNull(item.image),
    url: item.url.map(s => s.trim()).filter(Boolean),
    awards: item.awards.filter(s => s.trim() !== ""),
    exhibitions: item.exhibitions.filter(s => s.trim() !== ""),
    updatedAt: serverTimestamp(),
  }
  if (existingId) {
    await setDoc(doc(firestore, "projects", existingId), payload)
    return existingId
  }
  const refDoc = await addDoc(collection(firestore, "projects"), payload)
  return refDoc.id
}

// ── Experiences (Work & Education) ───────────────────────────────────────────

export async function fetchExperiences(): Promise<ExperienceItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(collection(firestore, "experiences"))
  const items = snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    const rawType = strOrNull(d.type)
    const expType: ExperienceType =
      rawType === "education" ? "education" : "work"
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      type: expType,
      organization: String(d.organization || ""),
      department: strOrNull(d.department),
      role: String(d.role || ""),
      startDate: strOrNull(d.startDate),
      endDate: strOrNull(d.endDate),
      url: strOrNull(d.url),
      showInTimeline: Boolean(d.showInTimeline),
      selection: Boolean(d.selection),
      highlights: strArray(d.highlights),
    }
  })
  return items.sort((a, b) => a.order - b.order)
}

export async function saveExperience(
  item: Omit<ExperienceItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const payload = {
    order: item.order,
    type: item.type === "education" ? "education" : "work",
    organization: item.organization.trim(),
    department: strOrNull(item.department),
    role: item.role.trim(),
    startDate: strOrNull(item.startDate),
    endDate: strOrNull(item.endDate),
    url: strOrNull(item.url),
    showInTimeline: Boolean(item.showInTimeline),
    selection: Boolean(item.selection),
    highlights: item.highlights.map(s => s.trim()).filter(Boolean),
    updatedAt: serverTimestamp(),
  }
  if (existingId) {
    await setDoc(doc(firestore, "experiences", existingId), payload)
    return existingId
  }
  const refDoc = await addDoc(collection(firestore, "experiences"), payload)
  return refDoc.id
}

// ── Teaching (Course-level) ──────────────────────────────────────────────────

function parseTeachingRole(val: unknown): TeachingRole {
  const s = strOrNull(val)
  if (s === "Industry Mentor" || s === "Guest Lecturer") return s
  return "Lecturer"
}

export async function fetchTeaching(): Promise<TeachingItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(collection(firestore, "teaching"))
  const items = snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      institution: String(d.institution || ""),
      institutionZh: strOrNull(d.institutionZh),
      department: strOrNull(d.department),
      courseName: String(d.courseName || ""),
      role: parseTeachingRole(d.role),
      terms: sortTeachingTermsDesc(strArray(d.terms)),
      url: strOrNull(d.url),
      showInTimeline: Boolean(d.showInTimeline),
      selection: Boolean(d.selection),
      notes: strOrNull(d.notes),
    }
  })
  return items.sort((a, b) => a.order - b.order)
}

export async function saveTeachingItem(
  item: Omit<TeachingItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const payload = {
    order: item.order,
    institution: item.institution.trim(),
    institutionZh: strOrNull(item.institutionZh),
    department: strOrNull(item.department),
    courseName: item.courseName.trim(),
    role: parseTeachingRole(item.role),
    terms: sortTeachingTermsDesc(item.terms),
    url: strOrNull(item.url),
    showInTimeline: Boolean(item.showInTimeline),
    selection: Boolean(item.selection),
    notes: strOrNull(item.notes),
    updatedAt: serverTimestamp(),
  }
  if (existingId) {
    await setDoc(doc(firestore, "teaching", existingId), payload)
    return existingId
  }
  const refDoc = await addDoc(collection(firestore, "teaching"), payload)
  return refDoc.id
}

// ── Activities (Talks, Workshops & Training) ─────────────────────────────────

function parseActivityCategory(val: unknown): ActivityCategory {
  const s = strOrNull(val)
  if (s === "Workshop" || s === "Training") return s
  return "Talk"
}

export async function fetchActivities(): Promise<ActivityItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(collection(firestore, "activities"))
  const items = snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      title: String(d.title || ""),
      category: parseActivityCategory(d.category),
      host: String(d.host || ""),
      hostZh: strOrNull(d.hostZh),
      department: strOrNull(d.department),
      date: String(d.date || ""),
      endDate: strOrNull(d.endDate),
      url: strOrNull(d.url),
      selection: Boolean(d.selection),
      notes: strOrNull(d.notes),
    }
  })
  return items.sort((a, b) => {
    const diff = activityDateRank(b.date) - activityDateRank(a.date)
    if (diff !== 0) return diff
    const endDiff = activityDateRank(b.endDate) - activityDateRank(a.endDate)
    if (endDiff !== 0) return endDiff
    return a.order - b.order
  })
}

export async function saveActivity(
  item: Omit<ActivityItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const payload = {
    order: item.order,
    title: item.title.trim(),
    category: parseActivityCategory(item.category),
    host: item.host.trim(),
    hostZh: strOrNull(item.hostZh),
    department: strOrNull(item.department),
    date: item.date.trim(),
    endDate: strOrNull(item.endDate),
    url: strOrNull(item.url),
    selection: Boolean(item.selection),
    notes: strOrNull(item.notes),
    updatedAt: serverTimestamp(),
  }
  if (existingId) {
    await setDoc(doc(firestore, "activities", existingId), payload)
    return existingId
  }
  const refDoc = await addDoc(collection(firestore, "activities"), payload)
  return refDoc.id
}

// ── Publications ─────────────────────────────────────────────────────────────

export async function fetchPublications(): Promise<PublicationItem[]> {
  const firestore = requireDb()
  const snap = await getDocs(
    query(collection(firestore, "publications"), orderBy("order", "asc"))
  )
  return snap.docs.map((docSnap, idx) => {
    const d = docSnap.data()
    return {
      id: docSnap.id,
      order: typeof d.order === "number" ? d.order : idx,
      title: String(d.title || ""),
      authors: String(d.authors || ""),
      proceedings: strOrNull(d.proceedings),
      published: strOrNull(d.published),
      venueType:
        (strOrNull(d.venueType) as PublicationVenueType | null) || null,
      selection: Boolean(d.selection),
      award: strOrNull(d.award),
      dwlink: strOrNull(d.dwlink),
      videolink: strOrNull(d.videolink),
    }
  })
}

export async function savePublication(
  item: Omit<PublicationItem, "id">,
  existingId?: string
): Promise<string> {
  const firestore = requireDb()
  const payload = {
    order: item.order,
    title: item.title.trim(),
    authors: item.authors.trim(),
    proceedings: strOrNull(item.proceedings),
    published: strOrNull(item.published),
    venueType: strOrNull(item.venueType),
    selection: Boolean(item.selection),
    award: strOrNull(item.award),
    dwlink: strOrNull(item.dwlink),
    videolink: strOrNull(item.videolink),
    updatedAt: serverTimestamp(),
  }
  if (existingId) {
    await setDoc(doc(firestore, "publications", existingId), payload)
    return existingId
  }
  const refDoc = await addDoc(collection(firestore, "publications"), payload)
  return refDoc.id
}

export async function patchPublicationVenueType(
  docId: string,
  venueType: PublicationVenueType | null
): Promise<void> {
  const firestore = requireDb()
  await updateDoc(doc(firestore, "publications", docId), {
    venueType: strOrNull(venueType),
    updatedAt: serverTimestamp(),
  })
}

export async function applyPublicationImportPlan(
  planItems: PlannedImportItem[],
  existingList: PublicationItem[],
  insertPosition: "top" | "bottom" = "top"
): Promise<{ created: number; updated: number; skipped: number }> {
  const firestore = requireDb()
  const batch = writeBatch(firestore)
  const pubCol = collection(firestore, "publications")

  const newEntries: Array<Omit<PublicationItem, "id">> = []
  const updatesById = new Map<string, Omit<PublicationItem, "id">>()
  let skipped = 0

  for (const planItem of planItems) {
    const payload = computeMergedPublicationPayload(planItem)
    if (!payload) {
      skipped++
      continue
    }
    if (planItem.matchedExisting && planItem.action !== "create") {
      updatesById.set(planItem.matchedExisting.id, payload)
    } else {
      newEntries.push(payload)
    }
  }

  const shift = insertPosition === "top" ? newEntries.length : 0

  existingList.forEach((ex, idx) => {
    const updatedPayload = updatesById.get(ex.id)
    const nextOrder = idx + shift
    const docRef = doc(firestore, "publications", ex.id)

    if (updatedPayload) {
      batch.set(docRef, {
        ...updatedPayload,
        order: nextOrder,
        updatedAt: serverTimestamp(),
      })
    } else if (shift > 0) {
      batch.update(docRef, {
        order: nextOrder,
        updatedAt: serverTimestamp(),
      })
    }
  })

  const startOrder = insertPosition === "top" ? 0 : existingList.length
  newEntries.forEach((entry, idx) => {
    const newRef = doc(pubCol)
    batch.set(newRef, {
      ...entry,
      order: startOrder + idx,
      updatedAt: serverTimestamp(),
    })
  })

  if (newEntries.length > 0 || updatesById.size > 0) {
    await batch.commit()
  }

  return {
    created: newEntries.length,
    updated: updatesById.size,
    skipped,
  }
}

export type CmsCollectionName =
  | "social"
  | "projects"
  | "experiences"
  | "teaching"
  | "activities"
  | "publications"

export async function deleteCollectionDoc(
  collectionName: CmsCollectionName,
  docId: string
): Promise<void> {
  const firestore = requireDb()
  await deleteDoc(doc(firestore, collectionName, docId))
}

export async function updateCollectionOrder(
  collectionName: CmsCollectionName,
  orderedIds: string[]
): Promise<void> {
  const firestore = requireDb()
  const batch = writeBatch(firestore)
  orderedIds.forEach((id, index) => {
    batch.update(doc(firestore, collectionName, id), {
      order: index,
      updatedAt: serverTimestamp(),
    })
  })
  await batch.commit()
}

export async function resolveStorageImageUrl(
  storagePath: string | null
): Promise<string | null> {
  if (!storagePath) return null
  const st = requireStorage()
  const clean = storagePath.replace(/^\/+/, "")
  return getDownloadURL(ref(st, clean))
}

export async function listStorageImages(): Promise<StorageImageEntry[]> {
  const st = requireStorage()
  const listRes = await listAll(ref(st, "images"))
  const entries = await Promise.all(
    listRes.items.map(async itemRef => ({
      path: itemRef.fullPath,
      name: itemRef.name,
      url: await getDownloadURL(itemRef),
    }))
  )
  return entries.sort((a, b) => a.name.localeCompare(b.name))
}

export async function uploadStorageImage(
  file: File
): Promise<StorageImageEntry> {
  const st = requireStorage()
  if (!file.type.startsWith("image/")) {
    throw new Error("僅支援上傳圖片檔案（image/*）")
  }
  if (file.size >= 15 * 1024 * 1024) {
    throw new Error("圖片大小不可超過 15 MB")
  }
  const safeName = file.name.replace(/[/\\?#%]/g, "_")
  const storagePath = `images/${safeName}`
  const fileRef = ref(st, storagePath)
  await uploadBytes(fileRef, file, { contentType: file.type })
  const url = await getDownloadURL(fileRef)
  return {
    path: storagePath,
    name: safeName,
    url,
  }
}
