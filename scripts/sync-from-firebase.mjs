#!/usr/bin/env node
/**
 * 從 Firebase Firestore 與 Cloud Storage 同步資料並輸出為 Gatsby 所需的 content/ 格式。
 *
 * 使用方式：
 *   1. 本地測試（使用金鑰檔）：
 *      node sync-from-firebase.mjs --key ./service-account.json --database portfolio --bucket portfolio-admin-fe051.firebasestorage.app
 *
 *   2. CI 環境（透過環境變數 FIREBASE_SERVICE_ACCOUNT_JSON）：
 *      FIREBASE_SERVICE_ACCOUNT_JSON='{"type":...}' node sync-from-firebase.mjs --database portfolio --bucket portfolio-admin-fe051.firebasestorage.app
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import yaml from "js-yaml"
import { cert, initializeApp } from "firebase-admin/app"
import { getFirestore } from "firebase-admin/firestore"
import { getStorage } from "firebase-admin/storage"
import {
  sortTermsDesc,
  transformWorkHistoryRecords,
} from "./lib/workHistoryTransform.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, "..")
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, "content")

function parseArgs(argv) {
  const args = {
    keyPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || "",
    keyJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",
    bucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    databaseId: process.env.FIRESTORE_DATABASE_ID || "",
    outDir: DEFAULT_OUT_DIR,
    dryRun: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === "--key" && argv[i + 1]) {
      args.keyPath = argv[++i]
    } else if (token === "--bucket" && argv[i + 1]) {
      args.bucket = argv[++i]
    } else if (token === "--database" && argv[i + 1]) {
      args.databaseId = argv[++i]
    } else if (token === "--out-dir" && argv[i + 1]) {
      args.outDir = path.resolve(argv[++i])
    } else if (token === "--dry-run") {
      args.dryRun = true
    } else if (token === "--help" || token === "-h") {
      printUsage()
      process.exit(0)
    }
  }
  return args
}

function printUsage() {
  console.log(`
Firebase -> Gatsby content/ 同步工具

用法：
  node sync-from-firebase.mjs --key ./service-account.json --database portfolio --bucket <bucket>

選項：
  --key <path>        Service Account JSON 檔案路徑 (或設 GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_SERVICE_ACCOUNT_JSON)
  --database <id>     Firestore Database ID（預設為 "(default)"，或設 FIRESTORE_DATABASE_ID）
  --bucket <name>     Storage Bucket 名稱（或設 FIREBASE_STORAGE_BUCKET）
  --out-dir <dir>     輸出目錄（預設為 ../content）
  --dry-run           僅連線讀取並印出摘要，不寫入檔案或下載圖片
`)
}

function loadServiceAccount(args) {
  if (args.keyJson && args.keyJson.trim()) {
    return JSON.parse(args.keyJson)
  }
  if (args.keyPath) {
    const resolved = path.resolve(args.keyPath)
    if (!fs.existsSync(resolved)) {
      throw new Error(`找不到 Service Account 金鑰檔：${resolved}`)
    }
    return JSON.parse(fs.readFileSync(resolved, "utf8"))
  }
  throw new Error(
    "請提供 Firebase Service Account 金鑰（--key <path> 或環境變數 FIREBASE_SERVICE_ACCOUNT_JSON / GOOGLE_APPLICATION_CREDENTIALS）"
  )
}

function strOrNull(val) {
  if (val === undefined || val === null) return null
  const s = String(val).trim()
  return s === "" ? null : s
}

function strArray(val) {
  if (!Array.isArray(val)) return []
  return val.map(v => String(v))
}

function nonEmptyArrayOrNull(val) {
  if (!Array.isArray(val) || val.length === 0) return null
  return val.map(v => String(v))
}

function normalizeImagePath(val) {
  const s = strOrNull(val)
  if (!s) return null
  return s.replace(/^\/+/, "")
}

function dumpYaml(data) {
  return yaml.dump(data, {
    lineWidth: -1,
    noRefs: true,
    quotingType: '"',
  })
}

function dateRank(dateStr) {
  const clean = String(dateStr || "").trim()
  if (!clean) return 0
  if (clean.toLowerCase() === "present") return 99999999
  const parts = clean.split(/[/-]/).map(n => Number(n) || 0)
  return (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0)
}

async function fetchOrderedCollection(db, name) {
  const snapshot = await db.collection(name).get()
  const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  return docs.sort((a, b) => {
    const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER
    const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER
    return ao - bo
  })
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const serviceAccount = loadServiceAccount(args)
  const storageBucket =
    args.bucket || `${serviceAccount.project_id}.firebasestorage.app`

  console.log(`連線 Firebase 專案：${serviceAccount.project_id}`)
  console.log(`讀取 Firestore Database：${args.databaseId || "(default)"}`)
  console.log(`讀取 Storage Bucket：${storageBucket}`)

  const app = initializeApp({
    credential: cert(serviceAccount),
    storageBucket,
  })

  const db = args.databaseId
    ? getFirestore(app, args.databaseId)
    : getFirestore(app)
  const bucket = getStorage(app).bucket()

  const profileSnap = await db.collection("siteConfig").doc("profile").get()
  if (!profileSnap.exists) {
    throw new Error("Firestore 找不到 siteConfig/profile 文件")
  }
  const rawProfile = profileSnap.data()

  const [
    rawSocial,
    rawProjects,
    rawPublications,
    fetchedExperiences,
    fetchedTeaching,
    fetchedActivities,
  ] = await Promise.all([
    fetchOrderedCollection(db, "social"),
    fetchOrderedCollection(db, "projects"),
    fetchOrderedCollection(db, "publications"),
    fetchOrderedCollection(db, "experiences"),
    fetchOrderedCollection(db, "teaching"),
    fetchOrderedCollection(db, "activities"),
  ])

  let rawExperiences = fetchedExperiences
  let rawTeaching = fetchedTeaching
  let rawActivities = fetchedActivities

  // 過渡保護：若三個新集合皆尚未遷移，自動從舊 workHistory 即時轉換以免建置中斷
  if (
    rawExperiences.length === 0 &&
    rawTeaching.length === 0 &&
    rawActivities.length === 0
  ) {
    const legacyWorkHistory = await fetchOrderedCollection(db, "workHistory")
    if (legacyWorkHistory.length > 0) {
      console.warn(
        `\n[WARN] Firestore 的 experiences / teaching / activities 皆為空，暫時由舊版 workHistory（${legacyWorkHistory.length} 筆）即時轉換。請儘速執行 migrate-work-history.mjs 完成正式遷移。`
      )
      const transformed = transformWorkHistoryRecords(legacyWorkHistory)
      rawExperiences = transformed.experiences
      rawTeaching = transformed.teaching
      rawActivities = transformed.activities
    }
  }

  // Activities 依 date 降冪排序
  rawActivities = [...rawActivities].sort((a, b) => {
    const diff = dateRank(b.date) - dateRank(a.date)
    if (diff !== 0) return diff
    const endDiff = dateRank(b.endDate) - dateRank(a.endDate)
    if (endDiff !== 0) return endDiff
    const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER
    const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER
    return ao - bo
  })

  const profileImage = normalizeImagePath(rawProfile.image)

  // gatsby-transformer-yaml 預期 profile.yaml 為單元素陣列
  const profileYamlData = [
    {
      profile: null,
      initials: strOrNull(rawProfile.initials) || "",
      name: strOrNull(rawProfile.name) || "",
      fullname: strOrNull(rawProfile.fullname) || "",
      profession: strOrNull(rawProfile.profession) || "",
      image: profileImage,
      location: strOrNull(rawProfile.location) || "",
      relocation: Boolean(rawProfile.relocation),
      company: strOrNull(rawProfile.company) || "",
      for_hire: Boolean(rawProfile.for_hire),
      focus: strOrNull(rawProfile.focus) || "",
      focus_url: strOrNull(rawProfile.focus_url),
      about: typeof rawProfile.about === "string" ? rawProfile.about : "",
      skills: strArray(rawProfile.skills),
      tools: strArray(rawProfile.tools),
    },
  ]

  const socialYamlData = rawSocial.map(d => ({
    name: strOrNull(d.name) || "",
    url: strOrNull(d.url),
  }))

  const experiencesYamlData = rawExperiences.map(d => ({
    type: strOrNull(d.type) === "education" ? "education" : "work",
    organization: strOrNull(d.organization) || "",
    department: strOrNull(d.department),
    role: strOrNull(d.role) || "",
    startDate: strOrNull(d.startDate),
    endDate: strOrNull(d.endDate),
    url: strOrNull(d.url),
    showInTimeline: Boolean(d.showInTimeline),
    selection: Boolean(d.selection),
    highlights: nonEmptyArrayOrNull(d.highlights),
  }))

  const teachingYamlData = rawTeaching.map(d => ({
    institution: strOrNull(d.institution) || "",
    institutionZh: strOrNull(d.institutionZh),
    department: strOrNull(d.department),
    courseName: strOrNull(d.courseName) || "",
    role: strOrNull(d.role) || "Lecturer",
    terms: sortTermsDesc(strArray(d.terms)),
    url: strOrNull(d.url),
    showInTimeline: Boolean(d.showInTimeline),
    selection: Boolean(d.selection),
    notes: strOrNull(d.notes),
  }))

  const activitiesYamlData = rawActivities.map(d => ({
    title: strOrNull(d.title) || "",
    category: strOrNull(d.category) || "Talk",
    host: strOrNull(d.host) || "",
    hostZh: strOrNull(d.hostZh),
    department: strOrNull(d.department),
    date: strOrNull(d.date) || "",
    endDate: strOrNull(d.endDate),
    url: strOrNull(d.url),
    selection: Boolean(d.selection),
    notes: strOrNull(d.notes),
  }))

  const projectsYamlData = rawProjects.map(d => ({
    selection: Boolean(d.selection),
    name: strOrNull(d.name) || "",
    position: strOrNull(d.position),
    description: typeof d.description === "string" ? d.description : "",
    status: strOrNull(d.status),
    tags: nonEmptyArrayOrNull(d.tags),
    image: normalizeImagePath(d.image),
    awards: nonEmptyArrayOrNull(d.awards),
    exhibitions: nonEmptyArrayOrNull(d.exhibitions),
    url: nonEmptyArrayOrNull(d.url),
  }))

  const publicationsYamlData = rawPublications.map(d => ({
    selection: Boolean(d.selection),
    title: strOrNull(d.title) || "",
    authors: strOrNull(d.authors) || "",
    proceedings: strOrNull(d.proceedings),
    published: strOrNull(d.published),
    venueType: strOrNull(d.venueType),
    award: strOrNull(d.award),
    dwlink: strOrNull(d.dwlink),
    videolink: strOrNull(d.videolink),
  }))

  const referencedImages = new Set()
  if (profileImage) referencedImages.add(profileImage)
  for (const proj of projectsYamlData) {
    if (proj.image) referencedImages.add(proj.image)
  }

  console.log("\n=== 讀取摘要 ===")
  console.log(`- profile.yaml      : 1 筆`)
  console.log(`- social.yaml       : ${socialYamlData.length} 筆`)
  console.log(`- experiences.yaml  : ${experiencesYamlData.length} 筆`)
  console.log(`- teaching.yaml     : ${teachingYamlData.length} 筆`)
  console.log(`- activities.yaml   : ${activitiesYamlData.length} 筆`)
  console.log(`- projectsMod.yaml  : ${projectsYamlData.length} 筆`)
  console.log(`- publications.yaml : ${publicationsYamlData.length} 筆`)
  console.log(`- 引用圖片           : ${referencedImages.size} 個檔案`)

  if (args.dryRun) {
    console.log("\n[DRY-RUN] 完成讀取檢查，未寫入本地檔案。")
    return
  }

  fs.mkdirSync(args.outDir, { recursive: true })
  fs.mkdirSync(path.join(args.outDir, "images"), { recursive: true })

  fs.writeFileSync(
    path.join(args.outDir, "profile.yaml"),
    dumpYaml(profileYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "social.yaml"),
    dumpYaml(socialYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "experiences.yaml"),
    dumpYaml(experiencesYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "teaching.yaml"),
    dumpYaml(teachingYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "activities.yaml"),
    dumpYaml(activitiesYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "projectsMod.yaml"),
    dumpYaml(projectsYamlData),
    "utf8"
  )
  fs.writeFileSync(
    path.join(args.outDir, "publications.yaml"),
    dumpYaml(publicationsYamlData),
    "utf8"
  )
  console.log(`✓ YAML 檔案已寫入：${args.outDir}`)

  for (const storagePath of referencedImages) {
    const destPath = path.join(args.outDir, storagePath)
    fs.mkdirSync(path.dirname(destPath), { recursive: true })
    const file = bucket.file(storagePath)
    const [exists] = await file.exists()
    if (!exists) {
      throw new Error(`Firebase Storage 找不到被引用的圖片：${storagePath}`)
    }
    await file.download({ destination: destPath })
    console.log(`✓ 已下載圖片：${storagePath}`)
  }

  console.log("\n全部同步完成！")
}

main().catch(err => {
  console.error("\n[ERROR]", err.message || err)
  process.exit(1)
})
