import { useEffect, useState } from "react"
import { fetchSocialList, saveSocialItem } from "../../lib/cmsApi"
import { reorderById, useDragReorder } from "../../hooks/useDragReorder"
import { SOCIAL_PLATFORMS, type SocialItem } from "../../types/portfolio"
import { IconGrip } from "../Icons"

export function SocialEditor() {
  const [items, setItems] = useState<SocialItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    type: "ok" | "error"
    text: string
  } | null>(null)

  async function load() {
    setLoading(true)
    try {
      const existing = await fetchSocialList()
      const map = new Map(existing.map(it => [it.name.toLowerCase(), it]))
      const merged: SocialItem[] = [...existing]
      for (const platform of SOCIAL_PLATFORMS) {
        if (!map.has(platform)) {
          merged.push({
            id: platform,
            order: merged.length,
            name: platform,
            url: null,
          })
        }
      }
      setItems(merged)
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "讀取社群連結失敗",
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
      await Promise.all(
        withOrder.map(it =>
          saveSocialItem(
            { order: it.order, name: it.name, url: it.url },
            it.id
          )
        )
      )
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "更新順序失敗",
      })
      await load()
    }
  })

  function updateUrl(id: string, nextUrl: string) {
    setItems(prev =>
      prev.map(it =>
        it.id === id ? { ...it, url: nextUrl.trim() ? nextUrl : null } : it
      )
    )
  }

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      await Promise.all(
        items.map((item, idx) =>
          saveSocialItem(
            { order: idx, name: item.name, url: item.url },
            item.id
          )
        )
      )
      await load()
      setNotice({ type: "ok", text: "社群連結已全部儲存！" })
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "儲存失敗",
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="hint">載入社群連結中…</p>

  return (
    <form className="editor-form" onSubmit={handleSaveAll}>
      <div className="section-header">
        <div>
          <h2>社群連結（Social）</h2>
          <p className="hint">
            按住左側拖曳手把調整順序；有填寫網址的平台才會顯示於側邊欄 Connect
          </p>
        </div>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={saving}
        >
          {saving ? "儲存中…" : "儲存全部社群連結"}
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
        {items.map((item, idx) => {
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
              className={`social-row ${rowDrag.className}`}
            >
              <span {...drag.getHandleProps(item.id)}>
                <IconGrip />
              </span>

              <div className="social-name">
                <span className="order-pill">#{idx + 1}</span>
                <strong className="mono">{item.name}</strong>
                {item.url ? (
                  <span className="badge badge-ok">啟用</span>
                ) : (
                  <span className="badge">未設定</span>
                )}
              </div>

              <input
                type="url"
                className="input"
                value={item.url || ""}
                placeholder={`https://... (${item.name} 個人連結)`}
                onChange={e => updateUrl(item.id, e.target.value)}
              />
            </div>
          )
        })}
      </div>
    </form>
  )
}
