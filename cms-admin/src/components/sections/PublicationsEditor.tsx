import { useEffect, useRef, useState } from "react"
import {
  applyPublicationImportPlan,
  deleteCollectionDoc,
  fetchProfile,
  fetchPublications,
  patchPublicationVenueType,
  savePublication,
  updateCollectionOrder,
} from "../../lib/cmsApi"
import {
  buildImportPlan,
  parseCitations,
  recomputeItemDiff,
  type CitationFormat,
  type MergeAction,
  type PlannedImportItem,
} from "../../lib/citationParser"
import { reorderById, useDragReorder } from "../../hooks/useDragReorder"
import {
  getPublicationMainCategory,
  PUBLICATION_VENUE_OPTIONS,
  type PublicationItem,
  type PublicationMainCategory,
  type PublicationVenueType,
} from "../../types/portfolio"
import { IconGrip } from "../Icons"
import { Modal } from "../Modal"

const PUB_FORM_ID = "publication-editor-form"

function createEmptyPub(order: number): Omit<PublicationItem, "id"> {
  return {
    order,
    title: "",
    authors: "",
    proceedings: null,
    published: null,
    venueType: null,
    selection: false,
    award: null,
    dwlink: null,
    videolink: null,
  }
}

type CategoryFilter = "all" | PublicationMainCategory | "uncategorized"

const FIELD_LABEL_MAP: Record<string, string> = {
  title: "標題",
  authors: "作者",
  proceedings: "會議/期刊",
  published: "日期",
  venueType: "分類",
  dwlink: "論文連結",
}

export function PublicationsEditor() {
  const [items, setItems] = useState<PublicationItem[]>([])
  const [ownerFullname, setOwnerFullname] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all")
  const [editingId, setEditingId] = useState<string | "NEW" | null>(null)
  const [draft, setDraft] = useState<Omit<PublicationItem, "id"> | null>(null)
  const [singleCitationText, setSingleCitationText] = useState("")
  const [singleCitationWarning, setSingleCitationWarning] = useState<string | null>(
    null
  )
  const [saving, setSaving] = useState(false)
  const [patchingId, setPatchingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  // Batch BibTeX / APA Import modal state
  const [importOpen, setImportOpen] = useState(false)
  const [importFormat, setImportFormat] = useState<CitationFormat>("auto")
  const [importRawText, setImportRawText] = useState("")
  const [importPlan, setImportPlan] = useState<PlannedImportItem[]>([])
  const [importError, setImportError] = useState<string | null>(null)
  const [insertPosition, setInsertPosition] = useState<"top" | "bottom">("top")
  const [importing, setImporting] = useState(false)
  const bibFileRef = useRef<HTMLInputElement>(null)

  async function load() {
    setLoading(true)
    try {
      const [list, profile] = await Promise.all([
        fetchPublications(),
        fetchProfile().catch(() => null),
      ])
      setItems(list)
      if (profile?.fullname) {
        setOwnerFullname(profile.fullname)
      }
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取論文列表失敗",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const drag = useDragReorder(async (dragId, targetId, position) => {
    const reordered = reorderById(
      items,
      it => it.id,
      dragId,
      targetId,
      position
    )
    if (!reordered) return
    const withOrder = reordered.map((it, i) => ({ ...it, order: i }))
    setItems(withOrder)
    setNotice(null)
    try {
      await updateCollectionOrder(
        "publications",
        withOrder.map(it => it.id)
      )
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "更新排序失敗",
      })
      await load()
    }
  })

  function closeEditModal() {
    if (saving) return
    setEditingId(null)
    setDraft(null)
  }

  function closeImportModal() {
    if (importing) return
    setImportOpen(false)
    setImportError(null)
  }

  function startNew() {
    setImportOpen(false)
    setEditingId("NEW")
    setDraft(createEmptyPub(0))
    setSingleCitationText("")
    setSingleCitationWarning(null)
    setNotice(null)
  }

  function startEdit(item: PublicationItem) {
    setImportOpen(false)
    setEditingId(item.id)
    setDraft({ ...item })
    setSingleCitationText("")
    setSingleCitationWarning(null)
    setNotice(null)
  }

  function handleQuickFillSingleForm() {
    if (!draft) return
    const parsed = parseCitations(singleCitationText, "auto", ownerFullname)
    if (parsed.length === 0) {
      setSingleCitationWarning(
        "無法解析輸入文字，請確認為標準 BibTeX（@article / @inproceedings ...）或 APA 引用格式。"
      )
      return
    }

    const first = parsed[0]
    const plan = buildImportPlan([first], items)[0]
    const warnings: string[] = [...first.warnings]
    if (parsed.length > 1) {
      warnings.push(
        `偵測到 ${parsed.length} 筆引用，單筆表單僅帶入第 1 筆；如需多筆匯入請改用上方「BibTeX / APA 匯入」。`
      )
    }
    if (plan?.matchedExisting && plan.matchedExisting.id !== editingId) {
      warnings.push(
        `提醒：Firestore 已有相同或高度相似論文「${plan.matchedExisting.title}」，建議改用「BibTeX / APA 匯入」進行安全合併，避免重複建立。`
      )
    }

    setDraft({
      ...draft,
      title: first.title || draft.title,
      authors: first.authors || draft.authors,
      proceedings: first.proceedings || draft.proceedings,
      published: first.published || draft.published,
      venueType: first.venueType || draft.venueType,
      dwlink: first.dwlink || draft.dwlink,
    })
    setSingleCitationWarning(warnings.length > 0 ? warnings.join(" ") : null)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setSaving(true)
    setNotice(null)
    try {
      if (editingId === "NEW") {
        const newId = await savePublication({ ...draft, order: 0 })
        await updateCollectionOrder("publications", [
          newId,
          ...items.map(it => it.id),
        ])
      } else if (editingId) {
        await savePublication(draft, editingId)
      }
      setEditingId(null)
      setDraft(null)
      await load()
      setNotice({ type: "ok", text: "論文項目已儲存！" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "儲存失敗",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickVenueChange(
    item: PublicationItem,
    nextVal: string
  ) {
    const nextVenue = (nextVal || null) as PublicationVenueType | null
    setPatchingId(item.id)
    setNotice(null)
    setItems(prev =>
      prev.map(it => (it.id === item.id ? { ...it, venueType: nextVenue } : it))
    )
    try {
      await patchPublicationVenueType(item.id, nextVenue)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "更新分類失敗",
      })
      await load()
    } finally {
      setPatchingId(null)
    }
  }

  async function handleDelete(item: PublicationItem) {
    if (!window.confirm(`確定要刪除論文「${item.title}」嗎？`)) return
    setNotice(null)
    try {
      await deleteCollectionDoc("publications", item.id)
      if (editingId === item.id) {
        setEditingId(null)
        setDraft(null)
      }
      await load()
      setNotice({ type: "ok", text: "已刪除論文項目" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "刪除失敗",
      })
    }
  }

  // --- Batch BibTeX / APA Import handlers ---
  function handleParseBatch() {
    setImportError(null)
    const parsed = parseCitations(importRawText, importFormat, ownerFullname)
    if (parsed.length === 0) {
      setImportPlan([])
      setImportError(
        "未解析出任何有效的 BibTeX 或 APA 引用內容，請確認貼上的格式是否正確。"
      )
      return
    }
    const plan = buildImportPlan(parsed, items)
    setImportPlan(plan)
  }

  function handleBibFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : ""
      setImportRawText(content)
      setImportFormat("bibtex")
      setImportError(null)
      const parsed = parseCitations(content, "bibtex", ownerFullname)
      setImportPlan(buildImportPlan(parsed, items))
    }
    reader.readAsText(file, "utf-8")
  }

  function updatePlanItem(
    tempId: string,
    updater: (item: PlannedImportItem) => PlannedImportItem
  ) {
    setImportPlan(prev =>
      prev.map(it => (it.tempId === tempId ? recomputeItemDiff(updater(it)) : it))
    )
  }

  function applyGlobalDuplicateAction(action: Exclude<MergeAction, "create">) {
    setImportPlan(prev =>
      prev.map(it => {
        if (!it.matchedExisting) return it
        if (action === "fill-missing" && it.fillFields.length === 0) {
          return { ...it, action: "skip" }
        }
        return { ...it, action }
      })
    )
  }

  async function handleCommitImport() {
    if (importPlan.length === 0) return
    setImporting(true)
    setImportError(null)
    try {
      const result = await applyPublicationImportPlan(
        importPlan,
        items,
        insertPosition
      )
      setImportPlan([])
      setImportRawText("")
      setImportOpen(false)
      await load()
      setNotice({
        type: "ok",
        text: `匯入完成：新增 ${result.created} 筆、合併更新 ${result.updated} 筆、略過 ${result.skipped} 筆（既有精選、得獎與影片欄位均已完整保留）。`,
      })
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "批次匯入失敗")
    } finally {
      setImporting(false)
    }
  }

  if (loading) return <p className="hint">載入論文列表中…</p>

  const countByCat = {
    Journal: items.filter(
      it => getPublicationMainCategory(it.venueType) === "Journal"
    ).length,
    Conference: items.filter(
      it => getPublicationMainCategory(it.venueType) === "Conference"
    ).length,
    Demo: items.filter(
      it => getPublicationMainCategory(it.venueType) === "Demo"
    ).length,
    uncategorized: items.filter(it => !getPublicationMainCategory(it.venueType))
      .length,
  }

  const keyword = search.trim().toLowerCase()
  const filtered = items.filter(it => {
    const mainCat = getPublicationMainCategory(it.venueType)
    if (categoryFilter === "uncategorized" && mainCat !== null) return false
    if (
      categoryFilter !== "all" &&
      categoryFilter !== "uncategorized" &&
      mainCat !== categoryFilter
    ) {
      return false
    }
    if (!keyword) return true
    return (
      it.title.toLowerCase().includes(keyword) ||
      it.authors.toLowerCase().includes(keyword) ||
      (it.proceedings || "").toLowerCase().includes(keyword) ||
      (it.published || "").toLowerCase().includes(keyword)
    )
  })

  const planSummary = {
    create: importPlan.filter(p => p.action === "create").length,
    merge: importPlan.filter(
      p => p.action === "fill-missing" || p.action === "overwrite-bib"
    ).length,
    skip: importPlan.filter(p => p.action === "skip").length,
    duplicates: importPlan.filter(p => p.matchedExisting !== null).length,
  }

  return (
    <div className="section-wrap">
      <div className="section-header">
        <div>
          <h2>論文發表（Publications · {items.length}）</h2>
          <p className="hint">
            按住左側拖曳手把調整順序；支援三大類別與 BibTeX / APA 智慧比對匯入
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setEditingId(null)
              setDraft(null)
              setImportError(null)
              setImportOpen(true)
            }}
          >
            BibTeX / APA 匯入
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={startNew}
          >
            + 新增論文
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`alert ${
            notice.type === "ok" ? "alert-ok" : "alert-error"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Filter Pills + Search */}
      <div className="filter-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`btn-chip ${
              categoryFilter === "all" ? "btn-chip-active" : ""
            }`}
            onClick={() => setCategoryFilter("all")}
          >
            全部 ({items.length})
          </button>
          <button
            type="button"
            className={`btn-chip ${
              categoryFilter === "Journal" ? "btn-chip-active" : ""
            }`}
            onClick={() => setCategoryFilter("Journal")}
          >
            Journal ({countByCat.Journal})
          </button>
          <button
            type="button"
            className={`btn-chip ${
              categoryFilter === "Conference" ? "btn-chip-active" : ""
            }`}
            onClick={() => setCategoryFilter("Conference")}
          >
            Conference ({countByCat.Conference})
          </button>
          <button
            type="button"
            className={`btn-chip ${
              categoryFilter === "Demo" ? "btn-chip-active" : ""
            }`}
            onClick={() => setCategoryFilter("Demo")}
          >
            Demo ({countByCat.Demo})
          </button>
          {countByCat.uncategorized > 0 && (
            <button
              type="button"
              className={`btn-chip ${
                categoryFilter === "uncategorized" ? "btn-chip-active" : ""
              }`}
              onClick={() => setCategoryFilter("uncategorized")}
            >
              未分類 ({countByCat.uncategorized})
            </button>
          )}
        </div>

        <input
          type="search"
          className="input search-compact"
          value={search}
          placeholder="搜尋論文標題、作者、會議或年份…"
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Publications List */}
      <div className="item-list">
        {filtered.map(item => {
          const globalIdx = items.findIndex(i => i.id === item.id)
          const rowDrag = drag.getRowProps(item.id)
          return (
            <div
              key={item.id}
              draggable={rowDrag.draggable}
              onDragStart={rowDrag.onDragStart}
              onDragOver={rowDrag.onDragOver}
              onDragLeave={rowDrag.onDragLeave}
              onDrop={rowDrag.onDrop}
              onDragEnd={rowDrag.onDragEnd}
              className={`item-card ${rowDrag.className}`}
            >
              <span {...drag.getHandleProps(item.id)}>
                <IconGrip />
              </span>

              <div className="item-main">
                <div className="item-title-row">
                  <span className="order-pill">#{globalIdx + 1}</span>
                  <strong>{item.title}</strong>
                  {item.selection && (
                    <span className="badge badge-ok">精選</span>
                  )}
                  {item.award && (
                    <span className="badge badge-warn">{item.award}</span>
                  )}
                </div>
                <p className="item-meta">
                  {item.proceedings || "未填會議/期刊"}
                  {item.published ? ` · ${item.published}` : ""} · {item.authors}
                </p>
              </div>

              <div className="row-actions">
                <select
                  className="input input-compact venue-quick-select"
                  aria-label="快速設定發表分類"
                  value={item.venueType || ""}
                  disabled={patchingId === item.id}
                  onChange={e =>
                    void handleQuickVenueChange(item, e.target.value)
                  }
                >
                  <option value="">未分類</option>
                  {PUBLICATION_VENUE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => startEdit(item)}
                >
                  編輯
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => void handleDelete(item)}
                >
                  刪除
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Floating Modal: Batch BibTeX / APA Import & Merge */}
      <Modal
        open={importOpen}
        size="lg"
        title="BibTeX / APA 批次解析與智慧合併"
        subtitle="系統會先與 Firestore 現有論文比對，絕不覆蓋既有的精選、得獎與影片連結"
        onClose={closeImportModal}
        footer={
          importPlan.length > 0 ? (
            <div className="modal-footer-spread">
              <label className="checkbox-label">
                <span>新論文插入位置：</span>
                <select
                  className="input input-compact"
                  style={{ width: "auto" }}
                  value={insertPosition}
                  onChange={e =>
                    setInsertPosition(e.target.value as "top" | "bottom")
                  }
                >
                  <option value="top">插入列表最上方（推薦）</option>
                  <option value="bottom">附加在列表尾端</option>
                </select>
              </label>

              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={importing}
                  onClick={closeImportModal}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={
                    importing ||
                    (planSummary.create === 0 && planSummary.merge === 0)
                  }
                  onClick={() => void handleCommitImport()}
                >
                  {importing
                    ? "寫入 Firestore 中…"
                    : `確認寫入（新增 ${planSummary.create} · 合併 ${planSummary.merge}）`}
                </button>
              </div>
            </div>
          ) : (
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={closeImportModal}
              >
                關閉
              </button>
            </div>
          )
        }
      >
        <div className="import-panel">
          {importError && (
            <div className="alert alert-error">{importError}</div>
          )}

          <div className="filter-bar">
            <div className="filter-pills">
              {(
                [
                  { value: "auto", label: "自動偵測" },
                  { value: "bibtex", label: "BibTeX" },
                  { value: "apa", label: "APA" },
                ] as const
              ).map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  className={`btn-chip ${
                    importFormat === opt.value ? "btn-chip-active" : ""
                  }`}
                  onClick={() => setImportFormat(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <input
                ref={bibFileRef}
                type="file"
                accept=".bib,.txt"
                className="hidden-input"
                onChange={handleBibFileUpload}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => bibFileRef.current?.click()}
              >
                上傳 .bib 檔
              </button>
            </div>
          </div>

          <textarea
            className="textarea mono"
            rows={6}
            value={importRawText}
            placeholder={
              "貼上 BibTeX（可一次貼多筆 @article / @inproceedings）或 APA 引用文字（每行一筆）…"
            }
            onChange={e => setImportRawText(e.target.value)}
          />

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!importRawText.trim()}
              onClick={handleParseBatch}
            >
              解析並比對現有資料
            </button>
            {importPlan.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setImportPlan([])}
              >
                清除預覽
              </button>
            )}
          </div>

          {importPlan.length > 0 && (
            <div className="import-preview">
              <div className="import-toolbar">
                <div className="btn-row">
                  <span className="badge badge-ok">
                    將新增 {planSummary.create} 筆
                  </span>
                  <span className="badge badge-warn">
                    將合併 {planSummary.merge} 筆
                  </span>
                  <span className="badge">略過 {planSummary.skip} 筆</span>
                </div>

                {planSummary.duplicates > 0 && (
                  <div className="btn-row">
                    <span className="field-help">重複項批次策略：</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyGlobalDuplicateAction("fill-missing")}
                    >
                      僅補空缺
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyGlobalDuplicateAction("skip")}
                    >
                      全部略過
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        applyGlobalDuplicateAction("overwrite-bib")
                      }
                    >
                      覆蓋書目欄位
                    </button>
                  </div>
                )}
              </div>

              <div className="import-plan-list">
                {importPlan.map(item => {
                  const isDup = Boolean(item.matchedExisting)
                  return (
                    <div
                      key={item.tempId}
                      className={`import-item-card ${
                        item.action === "skip" ? "import-item-skipped" : ""
                      }`}
                    >
                      <div className="import-item-head">
                        <div className="item-title-row">
                          {isDup ? (
                            <span className="badge badge-warn">
                              重複 ·{" "}
                              {item.matchReason === "doi"
                                ? "同 DOI"
                                : item.matchReason === "exact-title"
                                  ? "完全同名"
                                  : `相似標題 ${Math.round(item.matchScore * 100)}%`}
                            </span>
                          ) : (
                            <span className="badge badge-ok">新論文</span>
                          )}
                          <span className="badge">
                            {item.parsed.sourceFormat.toUpperCase()}
                          </span>
                          <strong>{item.parsed.title || "(無標題)"}</strong>
                        </div>

                        <div className="import-item-controls">
                          <select
                            className="input input-compact"
                            aria-label="發表分類"
                            value={item.venueTypeOverride || ""}
                            onChange={e =>
                              updatePlanItem(item.tempId, cur => ({
                                ...cur,
                                venueTypeOverride: (e.target.value ||
                                  null) as PublicationVenueType | null,
                              }))
                            }
                          >
                            <option value="">未分類</option>
                            {PUBLICATION_VENUE_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <select
                            className="input input-compact"
                            aria-label="合併動作"
                            value={item.action}
                            onChange={e =>
                              updatePlanItem(item.tempId, cur => ({
                                ...cur,
                                action: e.target.value as MergeAction,
                              }))
                            }
                          >
                            {isDup ? (
                              <>
                                <option value="skip">略過（保持不變）</option>
                                <option value="fill-missing">
                                  僅補齊空缺欄位
                                  {item.fillFields.length > 0
                                    ? ` (${item.fillFields.map(f => FIELD_LABEL_MAP[f] || f).join("、")})`
                                    : "（目前無空缺）"}
                                </option>
                                <option value="overwrite-bib">
                                  覆蓋書目欄位（保留精選/得獎/影片）
                                </option>
                              </>
                            ) : (
                              <>
                                <option value="create">新增至清單</option>
                                <option value="skip">略過不匯入</option>
                              </>
                            )}
                          </select>
                        </div>
                      </div>

                      <p className="item-meta">
                        {item.parsed.proceedings || "未辨識會議/期刊"}
                        {item.parsed.published
                          ? ` · ${item.parsed.published}`
                          : ""}
                        {" · "}
                        {item.parsed.authors || "無作者"}
                      </p>

                      {item.matchedExisting && (
                        <p className="import-match-note">
                          比對到現有文件：「{item.matchedExisting.title}」
                          {item.matchedExisting.proceedings
                            ? `（${item.matchedExisting.proceedings}）`
                            : ""}
                          {item.action === "fill-missing" &&
                            (item.fillFields.length > 0
                              ? ` → 將補入：${item.fillFields.map(f => FIELD_LABEL_MAP[f] || f).join("、")}`
                              : " → 沒有空缺欄位需要補入")}
                          {item.action === "overwrite-bib" &&
                            ` → 將更新書目欄位，同時保留精選=${item.matchedExisting.selection ? "是" : "否"}、得獎與影片連結`}
                        </p>
                      )}

                      {item.parsed.warnings.length > 0 && (
                        <p className="import-warn-note">
                          ⚠ {item.parsed.warnings.join("；")}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Floating Modal: Single Publication Add / Edit */}
      <Modal
        open={Boolean(draft)}
        size="lg"
        title={editingId === "NEW" ? "新增論文" : "編輯論文"}
        onClose={closeEditModal}
        footer={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={saving}
              onClick={closeEditModal}
            >
              取消
            </button>
            <button
              type="submit"
              form={PUB_FORM_ID}
              className="btn btn-primary btn-sm"
              disabled={saving}
            >
              {saving ? "儲存中…" : "儲存論文"}
            </button>
          </div>
        }
      >
        {draft && (
          <form
            id={PUB_FORM_ID}
            className="editor-form"
            onSubmit={handleSave}
          >
            <div className="quick-paste-box">
              <label className="field-label">
                從單筆 BibTeX 或 APA 快速帶入欄位（選用）
              </label>
              <textarea
                className="textarea mono"
                rows={3}
                value={singleCitationText}
                placeholder="貼上單筆 BibTeX 或 APA 引用文字，點擊按鈕自動拆解填入下方表單…"
                onChange={e => setSingleCitationText(e.target.value)}
              />
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!singleCitationText.trim()}
                  onClick={handleQuickFillSingleForm}
                >
                  自動解析並填入表單
                </button>
                {singleCitationText && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setSingleCitationText("")
                      setSingleCitationWarning(null)
                    }}
                  >
                    清空
                  </button>
                )}
              </div>
              {singleCitationWarning && (
                <p className="import-warn-note">⚠ {singleCitationWarning}</p>
              )}
            </div>

            <div className="field-group">
              <label className="field-label">論文標題（title）*</label>
              <input
                type="text"
                className="input"
                required
                value={draft.title}
                onChange={e => setDraft({ ...draft, title: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label">作者清單（authors）*</label>
              <input
                type="text"
                className="input"
                required
                placeholder="Author A, Yang-Sheng Chen, Author B"
                value={draft.authors}
                onChange={e => setDraft({ ...draft, authors: e.target.value })}
              />
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label">發表分類（venueType）</label>
                <select
                  className="input"
                  value={draft.venueType || ""}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      venueType: (e.target.value ||
                        null) as PublicationVenueType | null,
                    })
                  }
                >
                  <option value="">未分類</option>
                  {PUBLICATION_VENUE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">會議 / 期刊（proceedings）</label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 ACM SIGGRAPH 2020 Posters"
                  value={draft.proceedings || ""}
                  onChange={e =>
                    setDraft({ ...draft, proceedings: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  發表年份 / 日期（published）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 2020/8/7 或 2020"
                  value={draft.published || ""}
                  onChange={e =>
                    setDraft({ ...draft, published: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">得獎名稱（award，選填）</label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 Best Demo Award"
                  value={draft.award || ""}
                  onChange={e =>
                    setDraft({ ...draft, award: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  論文連結（dwlink，留空前台會顯示 Accepted）
                </label>
                <input
                  type="url"
                  className="input"
                  value={draft.dwlink || ""}
                  onChange={e =>
                    setDraft({ ...draft, dwlink: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  影片連結（videolink，選填）
                </label>
                <input
                  type="url"
                  className="input"
                  value={draft.videolink || ""}
                  onChange={e =>
                    setDraft({ ...draft, videolink: e.target.value || null })
                  }
                />
              </div>
            </div>

            <div className="checkbox-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.selection}
                  onChange={e =>
                    setDraft({ ...draft, selection: e.target.checked })
                  }
                />
                <span>預設精選顯示（selection）</span>
              </label>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
