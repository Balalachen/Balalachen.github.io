import { useEffect, useMemo, useState } from "react"
import {
  deleteCollectionDoc,
  fetchTeaching,
  saveTeachingItem,
  updateCollectionOrder,
} from "../../lib/cmsApi"
import { reorderById, useDragReorder } from "../../hooks/useDragReorder"
import {
  formatTeachingTermsSummary,
  sortTeachingTermsDesc,
  TEACHING_ROLE_OPTIONS,
  TEACHING_SEASON_OPTIONS,
  type TeachingItem,
  type TeachingRole,
  type TeachingSeason,
} from "../../types/portfolio"
import { IconGrip } from "../Icons"
import { Modal } from "../Modal"

const TEACHING_FORM_ID = "teaching-editor-form"
const SCHOOL_DATALIST_ID = "teaching-institution-suggestions"

function createEmptyTeaching(order: number): Omit<TeachingItem, "id"> {
  return {
    order,
    institution: "",
    institutionZh: null,
    department: null,
    courseName: "",
    role: "Lecturer",
    terms: [],
    url: null,
    showInTimeline: false,
    selection: true,
    notes: null,
  }
}

export function TeachingEditor() {
  const [items, setItems] = useState<TeachingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [roleFilter, setRoleFilter] = useState<"all" | TeachingRole>("all")
  const [schoolFilter, setSchoolFilter] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<string | "NEW" | null>(null)
  const [draft, setDraft] = useState<Omit<TeachingItem, "id"> | null>(null)
  const [termYear, setTermYear] = useState<string>(
    String(new Date().getFullYear())
  )
  const [termSeason, setTermSeason] = useState<TeachingSeason>("Spring")
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  async function load() {
    setLoading(true)
    try {
      const list = await fetchTeaching()
      setItems(list)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取授課紀錄失敗",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const knownSchools = useMemo(() => {
    const map = new Map<
      string,
      { en: string; zh: string | null; url: string | null }
    >()
    for (const item of items) {
      const key = item.institution.trim().toLowerCase()
      if (!key) continue
      if (!map.has(key)) {
        map.set(key, {
          en: item.institution.trim(),
          zh: item.institutionZh,
          url: item.url,
        })
      } else {
        const cur = map.get(key)!
        if (!cur.zh && item.institutionZh) cur.zh = item.institutionZh
        if (!cur.url && item.url) cur.url = item.url
      }
    }
    return Array.from(map.values()).sort((a, b) => a.en.localeCompare(b.en))
  }, [items])

  const drag = useDragReorder(async (dragId, targetId, position) => {
    const reordered = reorderById(
      items,
      it => it.id,
      dragId,
      targetId,
      position
    )
    if (!reordered) return
    const withOrder = reordered.map((it, idx) => ({ ...it, order: idx }))
    setItems(withOrder)
    setNotice(null)
    try {
      await updateCollectionOrder(
        "teaching",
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

  function closeModal() {
    if (saving) return
    setEditingId(null)
    setDraft(null)
  }

  function startNew() {
    setEditingId("NEW")
    setDraft(createEmptyTeaching(0))
    setNotice(null)
  }

  function startEdit(item: TeachingItem) {
    setEditingId(item.id)
    setDraft({ ...item, terms: [...item.terms] })
    setNotice(null)
  }

  function handleInstitutionChange(value: string) {
    if (!draft) return
    const matched = knownSchools.find(
      s => s.en.toLowerCase() === value.trim().toLowerCase()
    )
    setDraft({
      ...draft,
      institution: value,
      institutionZh:
        draft.institutionZh || (matched ? matched.zh : null),
      url: draft.url || (matched ? matched.url : null),
    })
  }

  function handleAddTerm() {
    if (!draft) return
    const y = termYear.trim()
    if (!/^\d{4}$/.test(y)) return
    const label = `${y} ${termSeason}`
    const nextTerms = sortTeachingTermsDesc([...draft.terms, label])
    setDraft({ ...draft, terms: nextTerms })
  }

  function handleRemoveTerm(term: string) {
    if (!draft) return
    setDraft({
      ...draft,
      terms: draft.terms.filter(t => t !== term),
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setSaving(true)
    setNotice(null)
    try {
      const savedId = await saveTeachingItem(
        draft,
        editingId && editingId !== "NEW" ? editingId : undefined
      )
      if (editingId === "NEW") {
        await updateCollectionOrder("teaching", [
          savedId,
          ...items.map(i => i.id),
        ])
      }
      setEditingId(null)
      setDraft(null)
      await load()
      setNotice({ type: "ok", text: "課程授課紀錄已儲存！" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "儲存失敗",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: TeachingItem) {
    if (
      !window.confirm(
        `確定要刪除「${item.institution} — ${item.courseName}」嗎？`
      )
    ) {
      return
    }
    setNotice(null)
    try {
      await deleteCollectionDoc("teaching", item.id)
      if (editingId === item.id) {
        setEditingId(null)
        setDraft(null)
      }
      await load()
      setNotice({ type: "ok", text: `已刪除「${item.courseName}」` })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "刪除失敗",
      })
    }
  }

  if (loading) return <p className="hint">載入授課列表中…</p>

  const keyword = search.trim().toLowerCase()
  const filteredItems = items.filter(it => {
    if (roleFilter !== "all" && it.role !== roleFilter) return false
    if (
      schoolFilter !== "all" &&
      it.institution.trim().toLowerCase() !== schoolFilter
    ) {
      return false
    }
    if (keyword) {
      const haystack = [
        it.institution,
        it.institutionZh,
        it.department,
        it.courseName,
        it.notes,
        ...it.terms,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      if (!haystack.includes(keyword)) return false
    }
    return true
  })

  const isFiltered =
    roleFilter !== "all" || schoolFilter !== "all" || keyword !== ""

  return (
    <div className="section-wrap">
      <div className="section-header">
        <div>
          <h2>
            課程教學（Teaching · {items.length} 門課 / {knownSchools.length} 校）
          </h2>
          <p className="hint">
            以「每門課一筆」維護；同校課程將於前台自動合併為單張學校卡片並壓縮學期顯示。
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={startNew}
        >
          + 新增授課課程
        </button>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`btn-chip ${
              roleFilter === "all" ? "btn-chip-active" : ""
            }`}
            onClick={() => setRoleFilter("all")}
          >
            全部 ({items.length})
          </button>
          {TEACHING_ROLE_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              className={`btn-chip ${
                roleFilter === opt.value ? "btn-chip-active" : ""
              }`}
              onClick={() => setRoleFilter(opt.value)}
            >
              {opt.value} ({items.filter(i => i.role === opt.value).length})
            </button>
          ))}
        </div>

        <div className="btn-row">
          <select
            className="input input-compact filter-select"
            value={schoolFilter}
            onChange={e => setSchoolFilter(e.target.value)}
            aria-label="篩選學校"
          >
            <option value="all">全部學校 ({knownSchools.length})</option>
            {knownSchools.map(s => (
              <option key={s.en} value={s.en.toLowerCase()}>
                {s.en}
                {s.zh ? ` (${s.zh})` : ""}
              </option>
            ))}
          </select>

          <input
            type="search"
            className="input input-compact search-compact"
            placeholder="搜尋課名、學校或學期…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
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

      {filteredItems.length === 0 ? (
        <p className="hint">沒有符合條件的授課紀錄。</p>
      ) : (
        <div className="item-list">
          {filteredItems.map(item => {
            const globalIdx = items.findIndex(i => i.id === item.id)
            const rowDrag = drag.getRowProps(item.id)
            return (
              <div
                key={item.id}
                draggable={!isFiltered && rowDrag.draggable}
                onDragStart={rowDrag.onDragStart}
                onDragOver={rowDrag.onDragOver}
                onDragLeave={rowDrag.onDragLeave}
                onDrop={rowDrag.onDrop}
                onDragEnd={rowDrag.onDragEnd}
                className={`item-card ${!isFiltered ? rowDrag.className : ""}`}
              >
                {!isFiltered && (
                  <span {...drag.getHandleProps(item.id)}>
                    <IconGrip />
                  </span>
                )}

                <div className="item-main">
                  <div className="item-title-row">
                    <span className="order-pill">#{globalIdx + 1}</span>
                    <strong>{item.courseName}</strong>
                    <span className="badge">{item.role}</span>
                    {item.showInTimeline && (
                      <span className="badge badge-warn">時間軸</span>
                    )}
                    {item.selection && (
                      <span className="badge badge-ok">精選</span>
                    )}
                  </div>
                  <p className="item-meta">
                    {item.institution}
                    {item.institutionZh ? ` (${item.institutionZh})` : ""}
                    {item.department ? ` · ${item.department}` : ""}
                    {" · "}
                    {formatTeachingTermsSummary(item.terms)}
                  </p>
                </div>

                <div className="row-actions">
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
      )}

      <Modal
        open={Boolean(draft)}
        size="lg"
        title={
          editingId === "NEW"
            ? "新增授課課程"
            : `編輯：${draft?.courseName || ""}`
        }
        onClose={closeModal}
        footer={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={saving}
              onClick={closeModal}
            >
              取消
            </button>
            <button
              type="submit"
              form={TEACHING_FORM_ID}
              className="btn btn-primary btn-sm"
              disabled={saving}
            >
              {saving ? "儲存中…" : "儲存變更"}
            </button>
          </div>
        }
      >
        {draft && (
          <form
            id={TEACHING_FORM_ID}
            className="editor-form"
            onSubmit={handleSave}
          >
            <datalist id={SCHOOL_DATALIST_ID}>
              {knownSchools.map(s => (
                <option key={s.en} value={s.en}>
                  {s.zh || s.en}
                </option>
              ))}
            </datalist>

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label">
                  學校英文名稱（institution，同校自動合併）*
                </label>
                <input
                  type="text"
                  list={SCHOOL_DATALIST_ID}
                  className="input"
                  required
                  placeholder="例如 Tainan National University of the Arts"
                  value={draft.institution}
                  onChange={e => handleInstitutionChange(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  學校中文名稱（institutionZh，選填對照）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 臺南藝術大學"
                  value={draft.institutionZh || ""}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      institutionZh: e.target.value || null,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  系所英文名稱（department）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 Department of Art History"
                  value={draft.department || ""}
                  onChange={e =>
                    setDraft({ ...draft, department: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">課程名稱（courseName）*</label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="例如 虛擬實境（無英文課名直接填中文）"
                  value={draft.courseName}
                  onChange={e =>
                    setDraft({ ...draft, courseName: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">授課身分（role）</label>
                <select
                  className="input"
                  value={draft.role}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      role: e.target.value as TeachingRole,
                    })
                  }
                >
                  {TEACHING_ROLE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">系所 / 課程網址（url）</label>
                <input
                  type="url"
                  className="input"
                  placeholder="https://..."
                  value={draft.url || ""}
                  onChange={e =>
                    setDraft({ ...draft, url: e.target.value || null })
                  }
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">
                開課學期（terms · {draft.terms.length} 學期）
              </label>
              <p className="field-help">
                選擇年份與學期後點「+ 新增學期」，系統會自動去重並由新到舊排序；前台預覽摘要：
                <strong>{formatTeachingTermsSummary(draft.terms)}</strong>
              </p>

              <div className="add-row">
                <input
                  type="number"
                  min={2010}
                  max={2040}
                  className="input term-year-input"
                  value={termYear}
                  onChange={e => setTermYear(e.target.value)}
                  aria-label="學期年份"
                />
                <select
                  className="input term-season-select"
                  value={termSeason}
                  onChange={e =>
                    setTermSeason(e.target.value as TeachingSeason)
                  }
                  aria-label="學期別"
                >
                  {TEACHING_SEASON_OPTIONS.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddTerm}
                >
                  + 新增學期
                </button>
              </div>

              {draft.terms.length > 0 && (
                <div className="term-chip-list">
                  {draft.terms.map(term => (
                    <span key={term} className="term-chip">
                      <span>{term}</span>
                      <button
                        type="button"
                        className="term-chip-remove"
                        aria-label={`移除 ${term}`}
                        onClick={() => handleRemoveTerm(term)}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="field-group">
              <label className="field-label">課程備註（notes，選填）</label>
              <input
                type="text"
                className="input"
                placeholder="例如 課程簡述或合作計畫說明"
                value={draft.notes || ""}
                onChange={e =>
                  setDraft({ ...draft, notes: e.target.value || null })
                }
              />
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
                <span>首頁預設顯示該校精選卡片（selection）</span>
              </label>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.showInTimeline}
                  onChange={e =>
                    setDraft({ ...draft, showInTimeline: e.target.checked })
                  }
                />
                <span>
                  顯示於左側時間軸（showInTimeline，同校任一門課勾選即生效）
                </span>
              </label>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
