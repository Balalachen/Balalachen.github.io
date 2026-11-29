import { useEffect, useState } from "react"
import {
  deleteCollectionDoc,
  fetchWorkHistory,
  saveWorkHistoryItem,
  updateCollectionOrder,
} from "../../lib/cmsApi"
import { reorderById, useDragReorder } from "../../hooks/useDragReorder"
import {
  WORK_LABEL_OPTIONS,
  type WorkHistoryItem,
  type WorkHistoryLabel,
} from "../../types/portfolio"
import { IconGrip } from "../Icons"
import { Modal } from "../Modal"
import { StringListInput } from "../StringListInput"

const WORK_FORM_ID = "work-history-editor-form"

function createEmptyWork(order: number): Omit<WorkHistoryItem, "id"> {
  return {
    order,
    company: "",
    department: null,
    position: null,
    fromtime: null,
    totime: null,
    url: null,
    label: "all",
    selection: true,
    notes: [],
  }
}

export function WorkHistoryEditor() {
  const [items, setItems] = useState<WorkHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "experience" | "short">("all")
  const [editingId, setEditingId] = useState<string | "NEW" | null>(null)
  const [draft, setDraft] = useState<Omit<WorkHistoryItem, "id"> | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  async function load() {
    setLoading(true)
    try {
      const list = await fetchWorkHistory()
      setItems(list)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取經歷失敗",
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
    const withOrder = reordered.map((it, idx) => ({ ...it, order: idx }))
    setItems(withOrder)
    setNotice(null)
    try {
      await updateCollectionOrder(
        "workHistory",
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
    setDraft(createEmptyWork(items.length))
    setNotice(null)
  }

  function startEdit(item: WorkHistoryItem) {
    setEditingId(item.id)
    setDraft({ ...item })
    setNotice(null)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setSaving(true)
    setNotice(null)
    try {
      await saveWorkHistoryItem(
        draft,
        editingId && editingId !== "NEW" ? editingId : undefined
      )
      setEditingId(null)
      setDraft(null)
      await load()
      setNotice({ type: "ok", text: "經歷項目已儲存！" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "儲存失敗",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: WorkHistoryItem) {
    if (!window.confirm(`確定要刪除「${item.company}」嗎？`)) return
    setNotice(null)
    try {
      await deleteCollectionDoc("workHistory", item.id)
      if (editingId === item.id) {
        setEditingId(null)
        setDraft(null)
      }
      await load()
      setNotice({ type: "ok", text: `已刪除「${item.company}」` })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "刪除失敗",
      })
    }
  }

  if (loading) return <p className="hint">載入經歷與演講列表中…</p>

  const filteredItems = items.filter(it => {
    if (filter === "short") return it.label === "short"
    if (filter === "experience") return it.label !== "short"
    return true
  })

  return (
    <div className="section-wrap">
      <div className="section-header">
        <div>
          <h2>經歷與演講（Work History / Talks · {items.length}）</h2>
          <p className="hint">
            按住左側拖曳手把即可調整排序；依 <code>label</code>{" "}
            分配至側邊欄時間軸、Experience 或 Talk / Workshop
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={startNew}
        >
          + 新增經歷 / 演講
        </button>
      </div>

      <div className="filter-pills">
        <button
          type="button"
          className={`btn-chip ${filter === "all" ? "btn-chip-active" : ""}`}
          onClick={() => setFilter("all")}
        >
          全部 ({items.length})
        </button>
        <button
          type="button"
          className={`btn-chip ${
            filter === "experience" ? "btn-chip-active" : ""
          }`}
          onClick={() => setFilter("experience")}
        >
          經歷 / 學歷 ({items.filter(i => i.label !== "short").length})
        </button>
        <button
          type="button"
          className={`btn-chip ${filter === "short" ? "btn-chip-active" : ""}`}
          onClick={() => setFilter("short")}
        >
          Talk / Workshop ({items.filter(i => i.label === "short").length})
        </button>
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

      <div className="item-list">
        {filteredItems.map(item => {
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
                  <strong>{item.company}</strong>
                  <span className="badge">{item.label}</span>
                  {item.selection && (
                    <span className="badge badge-ok">精選</span>
                  )}
                </div>
                <p className="item-meta">
                  {[item.position, item.department].filter(Boolean).join(" · ") ||
                    "無職稱/部門"}
                  {(item.fromtime || item.totime) &&
                    ` · ${item.fromtime || ""} - ${item.totime || "present"}`}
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

      <Modal
        open={Boolean(draft)}
        size="lg"
        title={
          editingId === "NEW"
            ? "新增經歷 / 演講"
            : `編輯：${draft?.company || ""}`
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
              form={WORK_FORM_ID}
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
            id={WORK_FORM_ID}
            className="editor-form"
            onSubmit={handleSave}
          >
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label">
                  公司 / 單位 / 活動名稱（company）*
                </label>
                <input
                  type="text"
                  className="input"
                  required
                  value={draft.company}
                  onChange={e =>
                    setDraft({ ...draft, company: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  部門 / 主題說明（department）
                </label>
                <input
                  type="text"
                  className="input"
                  value={draft.department || ""}
                  onChange={e =>
                    setDraft({ ...draft, department: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">職稱 / 身分（position）</label>
                <input
                  type="text"
                  className="input"
                  value={draft.position || ""}
                  onChange={e =>
                    setDraft({ ...draft, position: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">顯示區塊（label）</label>
                <select
                  className="input"
                  value={draft.label}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      label: e.target.value as WorkHistoryLabel,
                    })
                  }
                >
                  {WORK_LABEL_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">
                  開始時間（fromtime，例如 2018/12）
                </label>
                <input
                  type="text"
                  className="input"
                  value={draft.fromtime || ""}
                  onChange={e =>
                    setDraft({ ...draft, fromtime: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  結束時間（totime，例如 present 或 2024/02）
                </label>
                <input
                  type="text"
                  className="input"
                  value={draft.totime || ""}
                  onChange={e =>
                    setDraft({ ...draft, totime: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">相關網址（url）</label>
                <input
                  type="url"
                  className="input"
                  value={draft.url || ""}
                  onChange={e =>
                    setDraft({ ...draft, url: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group checkbox-align">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={draft.selection}
                    onChange={e =>
                      setDraft({ ...draft, selection: e.target.checked })
                    }
                  />
                  <span>預設精選展開顯示（selection）</span>
                </label>
              </div>
            </div>

            <StringListInput
              label="備註 / 授課紀錄（notes）"
              values={draft.notes}
              placeholder="例如 2020 Fall, 技專校院高等教育深耕計畫業界教師"
              onChange={notes => setDraft({ ...draft, notes })}
            />
          </form>
        )}
      </Modal>
    </div>
  )
}
