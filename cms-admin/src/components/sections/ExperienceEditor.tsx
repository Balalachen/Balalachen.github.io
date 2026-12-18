import { useEffect, useState } from "react"
import {
  deleteCollectionDoc,
  fetchExperiences,
  saveExperience,
  updateCollectionOrder,
} from "../../lib/cmsApi"
import { reorderById, useDragReorder } from "../../hooks/useDragReorder"
import {
  EXPERIENCE_TYPE_OPTIONS,
  type ExperienceItem,
  type ExperienceType,
} from "../../types/portfolio"
import { IconGrip } from "../Icons"
import { Modal } from "../Modal"
import { StringListInput } from "../StringListInput"

const EXP_FORM_ID = "experience-editor-form"

function createEmptyExperience(order: number): Omit<ExperienceItem, "id"> {
  return {
    order,
    type: "work",
    organization: "",
    department: null,
    role: "",
    startDate: null,
    endDate: null,
    url: null,
    showInTimeline: true,
    selection: true,
    highlights: [],
  }
}

export function ExperienceEditor() {
  const [items, setItems] = useState<ExperienceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | ExperienceType>("all")
  const [editingId, setEditingId] = useState<string | "NEW" | null>(null)
  const [draft, setDraft] = useState<Omit<ExperienceItem, "id"> | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  async function load() {
    setLoading(true)
    try {
      const list = await fetchExperiences()
      setItems(list)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取職涯與學歷失敗",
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
        "experiences",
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
    setDraft(createEmptyExperience(0))
    setNotice(null)
  }

  function startEdit(item: ExperienceItem) {
    setEditingId(item.id)
    setDraft({ ...item, highlights: [...item.highlights] })
    setNotice(null)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    setSaving(true)
    setNotice(null)
    try {
      const savedId = await saveExperience(
        draft,
        editingId && editingId !== "NEW" ? editingId : undefined
      )
      if (editingId === "NEW") {
        await updateCollectionOrder("experiences", [
          savedId,
          ...items.map(i => i.id),
        ])
      }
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

  async function handleDelete(item: ExperienceItem) {
    if (!window.confirm(`確定要刪除「${item.organization}」嗎？`)) return
    setNotice(null)
    try {
      await deleteCollectionDoc("experiences", item.id)
      if (editingId === item.id) {
        setEditingId(null)
        setDraft(null)
      }
      await load()
      setNotice({ type: "ok", text: `已刪除「${item.organization}」` })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "刪除失敗",
      })
    }
  }

  if (loading) return <p className="hint">載入職涯與學歷列表中…</p>

  const filteredItems =
    filter === "all" ? items : items.filter(it => it.type === filter)

  return (
    <div className="section-wrap">
      <div className="section-header">
        <div>
          <h2>職涯與學歷（Experience · {items.length}）</h2>
          <p className="hint">
            按住左側拖曳手把調整順序；工作與學歷皆顯示於首頁 Experience，勾選「時間軸」可同步顯示於左側 Sidebar。
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={startNew}
        >
          + 新增經歷 / 學歷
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
          className={`btn-chip ${filter === "work" ? "btn-chip-active" : ""}`}
          onClick={() => setFilter("work")}
        >
          Work ({items.filter(i => i.type === "work").length})
        </button>
        <button
          type="button"
          className={`btn-chip ${
            filter === "education" ? "btn-chip-active" : ""
          }`}
          onClick={() => setFilter("education")}
        >
          Education ({items.filter(i => i.type === "education").length})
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

      {filteredItems.length === 0 ? (
        <p className="hint">
          目前尚無符合條件的紀錄；若尚未遷移舊資料，請先執行{" "}
          <code>npm --prefix scripts run migrate</code>。
        </p>
      ) : (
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
                    <strong>{item.organization}</strong>
                    <span className="badge">
                      {item.type === "education" ? "Education" : "Work"}
                    </span>
                    {item.showInTimeline && (
                      <span className="badge badge-warn">時間軸</span>
                    )}
                    {item.selection && (
                      <span className="badge badge-ok">精選</span>
                    )}
                  </div>
                  <p className="item-meta">
                    {[item.role, item.department].filter(Boolean).join(" · ") ||
                      "無職稱/系所"}
                    {(item.startDate || item.endDate) &&
                      ` · ${item.startDate || ""} – ${item.endDate || "present"}`}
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
            ? "新增經歷 / 學歷"
            : `編輯：${draft?.organization || ""}`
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
              form={EXP_FORM_ID}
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
            id={EXP_FORM_ID}
            className="editor-form"
            onSubmit={handleSave}
          >
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label">類型（type）</label>
                <select
                  className="input"
                  value={draft.type}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      type: e.target.value as ExperienceType,
                    })
                  }
                >
                  {EXPERIENCE_TYPE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">
                  公司 / 學校英文名稱（organization）*
                </label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="例如 Awespire 或 National Taiwan University"
                  value={draft.organization}
                  onChange={e =>
                    setDraft({ ...draft, organization: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">職稱 / 學位（role）*</label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="例如 Technical Director 或 Ph.D."
                  value={draft.role}
                  onChange={e => setDraft({ ...draft, role: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  部門 / 系所英文名稱（department）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如 Graduate Institute of Networking and Multimedia"
                  value={draft.department || ""}
                  onChange={e =>
                    setDraft({ ...draft, department: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  開始時間（startDate，例如 2018/12）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="2018/12"
                  value={draft.startDate || ""}
                  onChange={e =>
                    setDraft({ ...draft, startDate: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">
                  結束時間（endDate，例如 present 或 2024/02）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="present"
                  value={draft.endDate || ""}
                  onChange={e =>
                    setDraft({ ...draft, endDate: e.target.value || null })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">相關網址（url）</label>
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

            <div className="checkbox-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.showInTimeline}
                  onChange={e =>
                    setDraft({ ...draft, showInTimeline: e.target.checked })
                  }
                />
                <span>顯示於左側時間軸（showInTimeline）</span>
              </label>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.selection}
                  onChange={e =>
                    setDraft({ ...draft, selection: e.target.checked })
                  }
                />
                <span>首頁預設精選展開（selection）</span>
              </label>
            </div>

            <StringListInput
              label="重點摘要（highlights，選填）"
              values={draft.highlights}
              placeholder="例如 Leading VR/XR system architecture and graphics R&D"
              onChange={highlights => setDraft({ ...draft, highlights })}
            />
          </form>
        )}
      </Modal>
    </div>
  )
}
