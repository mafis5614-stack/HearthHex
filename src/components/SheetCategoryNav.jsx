import { useEffect, useRef } from 'react'

export const DEFAULT_CATEGORIES = [
  { id: 'abilities', label: 'Abilities & Saves', group: 'Combat & Core' },
  { id: 'skills', label: 'Skills', group: 'Combat & Core' },
  { id: 'actions', label: 'Actions', group: 'Combat & Core' },
  { id: 'spells', label: 'Spells', group: 'Combat & Core' },
  { id: 'inventory', label: 'Inventory', group: 'Gear & Mobility' },
  { id: 'defenses', label: 'Speed & Defenses', group: 'Gear & Mobility' },
  { id: 'features', label: 'Features & Traits', group: 'Gear & Mobility' },
  { id: 'proficiencies', label: 'Proficiencies', group: 'Gear & Mobility' },
  { id: 'background', label: 'Background', group: 'Story & Extras' },
  { id: 'notes', label: 'Notes', group: 'Story & Extras' },
  { id: 'extras', label: 'Extras / Creatures', group: 'Story & Extras' },
]

const STORAGE_KEY = 'hearthhex_sheet_category_order'

export function loadCategoryOrder() {
  const defaultIds = DEFAULT_CATEGORIES.map(c => c.id)
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (!Array.isArray(saved)) return defaultIds
    const valid = saved.filter(id => defaultIds.includes(id))
    const missing = defaultIds.filter(id => !valid.includes(id))
    return [...valid, ...missing]
  } catch {
    return defaultIds
  }
}

export function saveCategoryOrder(order) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(order))
  } catch {
    // abaikan jika storage diblokir
  }
}

export default function SheetCategoryNav({
  categoryOrder,
  activeCategory,
  onSelectCategory,
  onReorderCategories,
  onResetOrder,
  counts = {},
  popupOpen,
  onOpenPopup,
  onClosePopup,
}) {
  const pillRefs = useRef({})

  useEffect(() => {
    const activePill = pillRefs.current[activeCategory]
    if (activePill && typeof activePill.scrollIntoView === 'function') {
      activePill.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      })
    }
  }, [activeCategory])

  const catMap = Object.fromEntries(DEFAULT_CATEGORIES.map(c => [c.id, c]))
  const orderedCats = categoryOrder.map(id => catMap[id]).filter(Boolean)
  const activeIdx = orderedCats.findIndex(c => c.id === activeCategory)

  function moveCategory(index, direction) {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= categoryOrder.length) return
    const next = [...categoryOrder]
    const [moved] = next.splice(index, 1)
    next.splice(targetIdx, 0, moved)
    onReorderCategories(next)
  }

  return (
    <>
      <div className="ddb-cat-bar-wrap">
        <div className="ddb-cat-scroll" role="tablist">
          {orderedCats.map(cat => {
            const count = counts[cat.id]
            const isActive = cat.id === activeCategory
            return (
              <button
                key={cat.id}
                ref={el => {
                  pillRefs.current[cat.id] = el
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ddb-tab-btn ${isActive ? 'active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
              >
                {cat.label}
                {typeof count === 'number' ? ` (${count})` : ''}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className="ddb-cat-menu-btn"
          onClick={onOpenPopup}
          title="Pilih & urutkan 11 kategori"
        >
          ☰ {activeIdx >= 0 ? activeIdx + 1 : 1}/{orderedCats.length}
        </button>
      </div>

      {popupOpen && (
        <div className="ddb-modal-backdrop" onClick={onClosePopup}>
          <div
            className="ddb-modal-card ddb-cat-popup"
            onClick={event => event.stopPropagation()}
          >
            <div className="ddb-modal-header">
              <h3>Kategori Sheet (11)</h3>
              <button
                type="button"
                className="ddb-mini-btn"
                onClick={onClosePopup}
              >
                ✕
              </button>
            </div>

            <p className="ddb-cat-popup-hint">
              Tap nama kategori untuk membuka, atau pakai ▲▼ untuk mengatur urutan.
            </p>

            <div className="ddb-cat-popup-list">
              {orderedCats.map((cat, idx) => {
                const isActive = cat.id === activeCategory
                const count = counts[cat.id]
                return (
                  <div
                    key={cat.id}
                    className={`ddb-cat-popup-row ${isActive ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="ddb-cat-popup-pick"
                      onClick={() => {
                        onSelectCategory(cat.id)
                        onClosePopup()
                      }}
                    >
                      <span className="ddb-cat-num">{idx + 1}.</span>
                      <span className="ddb-cat-pick-text">
                        <strong>
                          {cat.label}
                          {typeof count === 'number' ? ` (${count})` : ''}
                        </strong>
                        <small>{cat.group}</small>
                      </span>
                    </button>

                    <div className="ddb-cat-reorder-btns">
                      <button
                        type="button"
                        className="ddb-mini-btn"
                        disabled={idx === 0}
                        onClick={() => moveCategory(idx, -1)}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        className="ddb-mini-btn"
                        disabled={idx === orderedCats.length - 1}
                        onClick={() => moveCategory(idx, 1)}
                      >
                        ▼
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="ddb-cat-popup-footer">
              <button
                type="button"
                className="ddb-mini-btn"
                onClick={onResetOrder}
              >
                Reset Urutan Default
              </button>
              <button
                type="button"
                className="ddb-srd-add-btn"
                onClick={onClosePopup}
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}