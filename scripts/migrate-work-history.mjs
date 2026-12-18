#!/usr/bin/env node
/**
 * 將舊版 Firestore `workHistory`（或本地 JSON）安全轉換遷移至三個新集合：
 *   - experiences
 *   - teaching
 *   - activities
 *
 * 安全機制：
 *   1. 預設提供 --dry-run 完整預覽，不寫入 Firestore。
 *   2. 正式寫入前會先將現有 Firestore `workHistory` 備份至本地 `.backup-workHistory-*.json`。
 *   3. 絕對不會刪除舊的 `workHistory` 集合，方便隨時回滾。
 *
 * 用法：
 *   1. 連線 Firestore 預覽（不寫入）：
 *      node migrate-work-history.mjs --key ./service-account.json --database portfolio --dry-run
 *
 *   2. 離線 JSON 預覽（測試轉換結果）：
 *      node migrate-work-history.mjs --from-json ./snapshot.json --dry-run
 *
 *   3. 正式遷移至 Firestore：
 *      node migrate-work-history.mjs --key ./service-account.json --database portfolio
 *
 *   4. 額外輸出為本地 content/*.yaml（可與 --from-json 或 Firestore 並用）：
 *      node migrate-work-history.mjs --from-json ./snapshot.json --write-yaml ../content
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import yaml from "js-yaml"
import { cert, initializeApp } from "firebase-admin/app"
import { FieldValue, getFirestore } from "firebase-admin/firestore"
import { transformWorkHistoryRecords } from "./lib/workHistoryTransform.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function parseArgs(argv) {
  const args = {
    keyPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || "",
    keyJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",
    databaseId: process.env.FIRESTORE_DATABASE_ID || "",
    fromJson: "",
    writeYamlDir: "",
    dryRun: false,
    forceOverwrite: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === "--key" && argv[i + 1]) {
      args.keyPath = argv[++i]
    } else if (token === "--database" && argv[i + 1]) {
      args.databaseId = argv[++i]
    } else if (token === "--from-json" && argv[i + 1]) {
      args.fromJson = path.resolve(argv[++i])
    } else if (token === "--write-yaml" && argv[i + 1]) {
      args.writeYamlDir = path.resolve(argv[++i])
    } else if (token === "--dry-run") {
      args.dryRun = true
    } else if (token === "--force") {
      args.forceOverwrite = true
    } else if (token === "--help" || token === "-h") {
      printUsage()
      process.exit(0)
    }
  }
  return args
}

function printUsage() {
  console.log(`
workHistory -> experiences / teaching / activities 遷移工具

用法：
  node migrate-work-history.mjs --key ./service-account.json --database portfolio --dry-run
  node migrate-work-history.mjs --key ./service-account.json --database portfolio
  node migrate-work-history.mjs --from-json <workHistory.json> --dry-run

選項：
  --key <path>         Firebase Service Account JSON 路徑
  --database <id>      Firestore Database ID（預設 "(default)"）
  --from-json <path>   從本地 JSON 陣列（或 page-data.json）讀取舊資料
  --write-yaml <dir>   將轉換結果輸出為 experiences.yaml / teaching.yaml / activities.yaml
  --dry-run            僅預覽轉換結果，不寫入 Firestore
  --force              若目標集合已有文件，允許覆蓋既有固定 ID 文件（exp-xxx / teach-xxx / act-xxx）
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

function loadFromJsonFile(filePath) {
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"))
  if (Array.isArray(parsed)) return parsed
  if (parsed?.result?.data?.history?.nodes) {
    return parsed.result.data.history.nodes
  }
  throw new Error("無法識別 JSON 結構：預期為陣列或 Gatsby page-data.json")
}

function dumpYaml(data) {
  return yaml.dump(data, {
    lineWidth: -1,
    noRefs: true,
    quotingType: '"',
  })
}

function toYamlPayloads({ experiences, teaching, activities }) {
  return {
    experiencesYaml: experiences.map(d => ({
      type: d.type,
      organization: d.organization,
      department: d.department,
      role: d.role,
      startDate: d.startDate,
      endDate: d.endDate,
      url: d.url,
      showInTimeline: Boolean(d.showInTimeline),
      selection: Boolean(d.selection),
      highlights: d.highlights?.length ? d.highlights : null,
    })),
    teachingYaml: teaching.map(d => ({
      institution: d.institution,
      institutionZh: d.institutionZh,
      department: d.department,
      courseName: d.courseName,
      role: d.role,
      terms: d.terms?.length ? d.terms : [],
      url: d.url,
      showInTimeline: Boolean(d.showInTimeline),
      selection: Boolean(d.selection),
      notes: d.notes,
    })),
    activitiesYaml: activities.map(d => ({
      title: d.title,
      category: d.category,
      host: d.host,
      hostZh: d.hostZh,
      department: d.department,
      date: d.date,
      endDate: d.endDate,
      url: d.url,
      selection: Boolean(d.selection),
      notes: d.notes,
    })),
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  let db = null
  let rawWorkHistory = []

  if (args.fromJson) {
    console.log(`讀取本地 JSON 來源：${args.fromJson}`)
    rawWorkHistory = loadFromJsonFile(args.fromJson)
  } else {
    const serviceAccount = loadServiceAccount(args)
    console.log(`連線 Firebase 專案：${serviceAccount.project_id}`)
    console.log(`Firestore Database：${args.databaseId || "(default)"}`)

    const app = initializeApp({
      credential: cert(serviceAccount),
    })
    db = args.databaseId ? getFirestore(app, args.databaseId) : getFirestore(app)

    const snap = await db.collection("workHistory").orderBy("order", "asc").get()
    rawWorkHistory = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  }

  console.log(`\n共讀取舊版 workHistory：${rawWorkHistory.length} 筆`)

  const result = transformWorkHistoryRecords(rawWorkHistory)
  const { experiences, teaching, activities, log } = result

  const talkCount = activities.filter(a => a.category === "Talk").length
  const workshopCount = activities.filter(a => a.category === "Workshop").length
  const trainingCount = activities.filter(a => a.category === "Training").length
  const schoolCount = new Set(
    teaching.map(t => t.institution.trim().toLowerCase())
  ).size

  console.log("\n=== 轉換摘要 ===")
  console.log(`- experiences : ${experiences.length} 筆`)
  console.log(`- teaching    : ${teaching.length} 門課（${schoolCount} 所學校）`)
  console.log(
    `- activities  : ${activities.length} 筆（Talk ${talkCount} / Workshop ${workshopCount} / Training ${trainingCount}）`
  )

  if (log.length > 0) {
    console.log("\n=== 特殊處理紀錄 ===")
    for (const line of log) {
      console.log(`  ${line}`)
    }
  }

  console.log("\n--- Experiences ---")
  for (const e of experiences) {
    console.log(
      `  [${e.type}] ${e.organization} | ${e.role} | ${e.startDate || ""} - ${e.endDate || ""} | timeline:${e.showInTimeline} | sel:${e.selection}`
    )
  }

  console.log("\n--- Teaching ---")
  for (const t of teaching) {
    console.log(
      `  [${t.role}] ${t.institution} (${t.department || "-"}) — ${t.courseName} | terms(${t.terms.length}): ${t.terms.join(", ")} | timeline:${t.showInTimeline} | sel:${t.selection}`
    )
  }

  console.log("\n--- Activities ---")
  for (const a of activities) {
    const period = a.endDate ? `${a.date} - ${a.endDate}` : a.date
    console.log(
      `  [${a.category}] ${a.title} | ${a.host} (${a.hostZh || "-"}) | ${period} | sel:${a.selection}`
    )
  }

  if (args.writeYamlDir) {
    const { experiencesYaml, teachingYaml, activitiesYaml } =
      toYamlPayloads(result)
    fs.mkdirSync(args.writeYamlDir, { recursive: true })
    fs.writeFileSync(
      path.join(args.writeYamlDir, "experiences.yaml"),
      dumpYaml(experiencesYaml),
      "utf8"
    )
    fs.writeFileSync(
      path.join(args.writeYamlDir, "teaching.yaml"),
      dumpYaml(teachingYaml),
      "utf8"
    )
    fs.writeFileSync(
      path.join(args.writeYamlDir, "activities.yaml"),
      dumpYaml(activitiesYaml),
      "utf8"
    )
    console.log(`\n✓ 已輸出 YAML 至：${args.writeYamlDir}`)
  }

  if (args.dryRun || !db) {
    console.log(
      `\n[${args.dryRun ? "DRY-RUN" : "LOCAL"}] 預覽完成，未寫入 Firestore。`
    )
    return
  }

  // 寫入前先檢查目標集合是否已有資料
  const [expSnap, teachSnap, actSnap] = await Promise.all([
    db.collection("experiences").limit(1).get(),
    db.collection("teaching").limit(1).get(),
    db.collection("activities").limit(1).get(),
  ])
  if (
    !args.forceOverwrite &&
    (!expSnap.empty || !teachSnap.empty || !actSnap.empty)
  ) {
    throw new Error(
      "偵測到 Firestore 的 experiences / teaching / activities 集合已有資料！為避免重複寫入已中止；若確認要覆蓋，請加上 --force。"
    )
  }

  // 1. 備份舊 workHistory 至本地 JSON（不入版控）
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const backupPath = path.join(__dirname, `.backup-workHistory-${stamp}.json`)
  fs.writeFileSync(backupPath, JSON.stringify(rawWorkHistory, null, 2), "utf8")
  console.log(`\n✓ 已備份舊版 workHistory 至：${backupPath}`)

  // 2. 寫入三個新集合（保留舊 workHistory 不刪除）
  const timestamp = FieldValue.serverTimestamp()
  const batch = db.batch()

  experiences.forEach((item, idx) => {
    const docId = `exp-${String(idx + 1).padStart(3, "0")}`
    batch.set(db.collection("experiences").doc(docId), {
      ...item,
      updatedAt: timestamp,
    })
  })

  teaching.forEach((item, idx) => {
    const docId = `teach-${String(idx + 1).padStart(3, "0")}`
    batch.set(db.collection("teaching").doc(docId), {
      ...item,
      updatedAt: timestamp,
    })
  })

  activities.forEach((item, idx) => {
    const docId = `act-${String(idx + 1).padStart(3, "0")}`
    batch.set(db.collection("activities").doc(docId), {
      ...item,
      updatedAt: timestamp,
    })
  })

  await batch.commit()
  console.log(
    "✓ Firestore 遷移完成！（已寫入 experiences / teaching / activities，舊 workHistory 集合已完整保留）"
  )
}

main().catch(err => {
  console.error("\n[ERROR]", err.message || err)
  process.exit(1)
})
