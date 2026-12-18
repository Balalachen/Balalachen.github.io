import { useEffect, useMemo, useState } from "react"
import {
  deleteCollectionDoc,
  fetchActivities,
  saveActivity,
} from "../../lib/cmsApi"
import {
  ACTIVITY_CATEGORY_OPTIONS,
  extractActivityYear,
  type ActivityCategory,
  type ActivityItem,
} from "../../types/portfolio"
import { Modal } from "../Modal"

const ACTIVITY_FORM_ID = "activity-editor-form"
const HOST_DATALIST_ID = "activity-host-suggestions"

function createEmptyActivity(order: number): Omit<ActivityItem, "id"> {
  return {
    order,
    title: "",
    category: "Workshop",
    host: "",
    hostZh: null,
    department: null,
    date: "",
    endDate: null,
    url: null,
    selection: false,
    notes: null,
  }
}

export function ActivitiesEditor() {
  const [items, setItems] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | ActivityCategory
  >("all")
  const [yearFilter, setYearFilter] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<string | "NEW" | null>(null)
  const [draft, setDraft] = useState<Omit<ActivityItem, "id"> | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  async function load() {
    setLoading(true)
    try {
      const list = await fetchActivities()
      setItems(list)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取演講與工作坊失敗",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const knownHosts = useMemo(() => {
    const map = new Map<string, { en: string; zh: string | null }>()
    for (const item of items) {
      const key = item.host.trim().toLowerCase()
      if (!key) continue
      if (!map.has(key)) {
        map.set(key, { en: item.host.trim(), zh: item.hostZh })
      } else {
        const cur = map.get(key)!
        if (!cur.zh && item.hostZh) cur.zh = item.hostZh
      }
    }
    return Array.from(map.values()).sort((a, b) => a.en.localeCompare(b.en))
  }, [items])

  const availableYears = useMemo(() => {
    const years = new Set<string>()
    for (const it of items) {
      const y = extractActivityYear(it.date)
      if (y) years.add(y)
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a))
  }, [items])

  function closeModal() {
    if (saving) return
    setEditingId(null)
    setDraft(null)
  }

  function startNew() {
    setEditingId("NEW")
    setDraft(createEmptyActivity(items.length))
    setNotice(null)
  }

  function startEdit(item: ActivityItem) {
    setEditingId(item.id)
    setDraft({ ...item })
    setNotice(null)
  }

  function handleHostChange(value: string) {
    if (!draft) return
    const matched = knownHosts.find(
      h => h.en.toLowerCase() === value.trim().toLowerCase()
    )
    setDraft({
      ...draft,
      host: value,
      hostZh: draft.hostZh || (matched ? matched.zh : null),
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setSaving(true)
    setNotice(null)
    try {
      await saveActivity(
        draft,
        editingId && editingId !== "NEW" ? editingId : undefined
      )
      setEditingId(null)
      setDraft(null)
      await load()
      setNotice({ type: "ok", text: "活動紀錄已儲存！" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "儲存失敗",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: ActivityItem) {
    if (!window.confirm(`確定要刪除「${item.title}」嗎？`)) return
    setNotice(null)
    try {
      await deleteCollectionDoc("activities", item.id)
      if (editingId === item.id) {
        setEditingId(null)
        setDraft(null)
      }
      await load()
      setNotice({ type: "ok", text: `已刪除「${item.title}」` })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "刪除失敗",
      })
    }
  }

  if (loading) return <p className="hint">載入演講與工作坊列表中…</p>

  const keyword = search.trim().toLowerCase()
  const filteredItems = items.filter(it => {
    if (categoryFilter !== "all" && it.category !== categoryFilter) return false
    if (yearFilter !== "all" && extractActivityYear(it.date) !== yearFilter) {
      return false
    }
    if (keyword) {
      const haystack = [
        it.title,
        it.host,
        it.hostZh,
        it.department,
        it.date,
        it.endDate,
        it.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      if (!haystack.includes(keyword)) return false
    }
    return true
  })

  return (
    <div className="section-wrap">
      <div className="section-header">
        <div>
          <h2>演講、工作坊與內訓（Talks &amp; Workshops · {items.length}）</h2>
          <p className="hint">
            依活動日期自動由新到舊排序，免手動拖曳；主辦單位統一填寫英文名，活動標題可保留原語言（中或英）。
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={startNew}
        >
          + 新增活動紀錄
        </button>
      </div>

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
          {ACTIVITY_CATEGORY_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              className={`btn-chip ${
                categoryFilter === opt.value ? "btn-chip-active" : ""
              }`}
              onClick={() => setCategoryFilter(opt.value)}
            >
              {opt.value} ({items.filter(i => i.category === opt.value).length})
            </button>
          ))}
        </div>

        <div className="btn-row">
          <select
            className="input input-compact filter-select"
            value={yearFilter}
            onChange={e => setYearFilter(e.target.value)}
            aria-label="篩選年份"
          >
            <option value="all">全部年份</option>
            {availableYears.map(y => (
              <option key={y} value={y}>
                {y} ({items.filter(i => extractActivityYear(i.date) === y).length})
              </option>
            ))}
          </select>

          <input
            type="search"
            className="input input-compact search-compact"
            placeholder="搜尋標題、主辦單位或日期…"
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
        <p className="hint">沒有符合條件的活動紀錄。</p>
      ) : (
        <div className="item-list">
          {filteredItems.map(item => {
            const period = item.endDate
              ? `${item.date} – ${item.endDate}`
              : item.date
            return (
              <div key={item.id} className="item-card">
                <div className="item-main">
                  <div className="item-title-row">
                    <strong>{item.title}</strong>
                    <span
                      className={`badge ${
                        item.category === "Training" ? "badge-warn" : ""
                      }`}
                    >
                      {item.category}
                    </span>
                    {item.selection && (
                      <span className="badge badge-ok">精選</span>
                    )}
                  </div>
                  <p className="item-meta">
                    {item.host}
                    {item.hostZh ? ` (${item.hostZh})` : ""}
                    {item.department ? ` · ${item.department}` : ""}
                    {period ? ` · ${period}` : ""}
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
            ? "新增演講 / 工作坊 / 企業內訓"
            : `編輯：${draft?.title || ""}`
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
              form={ACTIVITY_FORM_ID}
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
            id={ACTIVITY_FORM_ID}
            className="editor-form"
            onSubmit={handleSave}
          >
            <datalist id={HOST_DATALIST_ID}>
              {knownHosts.map(h => (
                <option key={h.en} value={h.en}>
                  {h.zh || h.en}
                </option>
              ))}
            </datalist>

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label">活動標題（title）*</label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="例如 觸覺回饋工作坊 或 Enterprise Internal Training - Unity"
                  value={draft.title}
                  onChange={e => setDraft({ ...draft, title: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label">活動類型（category）*</label>
                <select
                  className="input"
                  value={draft.category}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      category: e.target.value as ActivityCategory,
                    })
                  }
                >
                  {ACTIVITY_CATEGORY_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">
                  主辦單位英文名稱（host）*
                </label>
                <input
                  type="text"
                  list={HOST_DATALIST_ID}
                  className="input"
                  required
                  placeholder="例如 National Cheng Kung University 或 Trend Micro"
                  value={draft.host}
                  onChange={e => handleHostChange(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  主辦單位中文名稱（hostZh，選填對照）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 國立成功大學 或 趨勢科技"
                  value={draft.hostZh || ""}
                  onChange={e =>
                    setDraft({ ...draft, hostZh: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  系所 / 計畫單位（department，選填）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 Department of Arts and Design"
                  value={draft.department || ""}
                  onChange={e =>
                    setDraft({ ...draft, department: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">相關網址（url，選填）</label>
                <input
                  type="url"
                  className="input"
                  placeholder="活動頁、簡報或錄影連結"
                  value={draft.url || ""}
                  onChange={e =>
                    setDraft({ ...draft, url: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  開始／活動日期（date，例如 2025/05）*
                </label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="2025/05"
                  value={draft.date}
                  onChange={e => setDraft({ ...draft, date: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  結束日期（endDate，僅跨月活動填寫）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="選填，例如 2025/12"
                  value={draft.endDate || ""}
                  onChange={e =>
                    setDraft({ ...draft, endDate: e.target.value || null })
                  }
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">備註（notes，選填）</label>
              <input
                type="text"
                className="input"
                placeholder="例如 對象、主題補充或合作單位"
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
                <span>首頁預設精選顯示（selection）</span>
              </label>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
