import './HomebrewItemFields.css'

const WEAPON_PROPERTIES = [
  'Finesse',
  'Light',
  'Heavy',
  'Two-Handed',
  'Versatile',
  'Thrown',
  'Reach',
  'Ammunition',
  'Loading',
]

const WEAPON_MASTERIES = [
  '',
  'Cleave',
  'Graze',
  'Nick',
  'Push',
  'Sap',
  'Slow',
  'Topple',
  'Vex',
]

const RARITY_OPTIONS = [
  'Common',
  'Uncommon',
  'Rare',
  'Very Rare',
  'Legendary',
  'Artifact',
]

export const DEFAULT_HOMEBREW_ITEM_FORM = {
  name: '',
  category: 'weapon',
  weaponType: 'Martial Melee',
  armorType: 'Light Armor',
  statType: 'auto',
  damage: '',
  armorClass: '',
  magicBonus: 0,
  mastery: '',
  properties: [],
  stealth: '',
  strength: '',
  rarity: 'Common',
  requiresAttunement: false,
  weight: '',
  cost: '',
  description: '',
}

function HomebrewItemFields({ form, setForm, onCancel, isEditing }) {
  const updateField = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const toggleProperty = (prop) => {
    setForm(prev => {
      const current = Array.isArray(prev.properties) ? prev.properties : []
      const exists = current.includes(prop)
      return {
        ...prev,
        properties: exists
          ? current.filter(item => item !== prop)
          : [...current, prop],
      }
    })
  }

  const isWeapon = form.category === 'weapon'
  const isArmor = form.category === 'armor'

  return (
    <div className="hb-item-fields">
      <div className="compendium-form-grid">
        <label>
          Nama Item *
          <input
            required
            value={form.name}
            onChange={e => updateField('name', e.target.value)}
            placeholder="Contoh: Pedang Hitam / Cloak of Protection"
          />
        </label>

        <label>
          Kategori
          <select
            value={form.category}
            onChange={e => updateField('category', e.target.value)}
          >
            <option value="weapon">Senjata (Weapon)</option>
            <option value="armor">Armor & Shield</option>
            <option value="wondrous">Wondrous / Aksesoris</option>
            <option value="consumable">Consumable / Potion</option>
            <option value="tool">Tools</option>
            <option value="gear">Adventuring Gear</option>
          </select>
        </label>

        <label>
          Rarity
          <select
            value={form.rarity || 'Common'}
            onChange={e => updateField('rarity', e.target.value)}
          >
            {RARITY_OPTIONS.map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>

        <label className="hb-checkbox-field">
          <span>Attunement</span>
          <div className="hb-checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(form.requiresAttunement)}
              onChange={e => updateField('requiresAttunement', e.target.checked)}
            />
            <span>Butuh Attunement</span>
          </div>
        </label>
      </div>

      {isWeapon && (
        <div className="hb-subtype-panel">
          <div className="hb-panel-title">Statistik & Aturan Senjata</div>
          <div className="compendium-form-grid">
            <label>
              Tipe Senjata
              <select
                value={form.weaponType || 'Martial Melee'}
                onChange={e => updateField('weaponType', e.target.value)}
              >
                <option value="Simple Melee">Simple Melee</option>
                <option value="Martial Melee">Martial Melee</option>
                <option value="Simple Ranged">Simple Ranged</option>
                <option value="Martial Ranged">Martial Ranged</option>
              </select>
            </label>

            <label>
              Stat Type (Modifier Serangan)
              <select
                value={form.statType || 'auto'}
                onChange={e => updateField('statType', e.target.value)}
              >
                <option value="auto">Otomatis (STR / DEX / Finesse)</option>
                <option value="finesse">Finesse (Tertinggi STR / DEX)</option>
                <option value="strength">Strength (STR)</option>
                <option value="dexterity">Dexterity (DEX)</option>
                <option value="charisma">Charisma (CHA - Hex/Pact)</option>
                <option value="wisdom">Wisdom (WIS)</option>
                <option value="intelligence">Intelligence (INT)</option>
                <option value="none">Tanpa Modifier Stat (0)</option>
              </select>
            </label>

            <label>
              Damage Dasar
              <input
                value={form.damage}
                onChange={e => updateField('damage', e.target.value)}
                placeholder="Contoh: 1d8 Slashing"
              />
            </label>

            <label>
              Bonus Sihir / Kutukan (Hit & Dmg)
              <select
                value={Number(form.magicBonus) || 0}
                onChange={e => updateField('magicBonus', Number(e.target.value))}
              >
                <option value={-3}>-3 (Cursed)</option>
                <option value={-2}>-2 (Cursed)</option>
                <option value={-1}>-1 (Cursed)</option>
                <option value={0}>0 (Normal)</option>
                <option value={1}>+1 Magic Weapon</option>
                <option value={2}>+2 Magic Weapon</option>
                <option value={3}>+3 Magic Weapon</option>
              </select>
            </label>

            <label>
              Weapon Mastery (D&amp;D 2024)
              <select
                value={form.mastery || ''}
                onChange={e => updateField('mastery', e.target.value)}
              >
                {WEAPON_MASTERIES.map(m => (
                  <option key={m || 'none'} value={m}>
                    {m || '— Tidak Ada —'}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="hb-props-block">
            <span className="hb-props-label">Properti Senjata</span>
            <div className="hb-props-chips">
              {WEAPON_PROPERTIES.map(prop => {
                const active = (form.properties || []).includes(prop)
                return (
                  <button
                    key={prop}
                    type="button"
                    className={`hb-prop-chip ${active ? 'active' : ''}`}
                    onClick={() => toggleProperty(prop)}
                  >
                    {active ? `✓ ${prop}` : prop}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {isArmor && (
        <div className="hb-subtype-panel">
          <div className="hb-panel-title">Statistik & Aturan Armor / Shield</div>
          <div className="compendium-form-grid">
            <label>
              Tipe Armor
              <select
                value={form.armorType || 'Light Armor'}
                onChange={e => updateField('armorType', e.target.value)}
              >
                <option value="Light Armor">Light Armor (+DEX penuh)</option>
                <option value="Medium Armor">Medium Armor (+DEX maks +2)</option>
                <option value="Heavy Armor">Heavy Armor (Tanpa DEX)</option>
                <option value="Shield">Shield (+2 AC dasar)</option>
              </select>
            </label>

            <label>
              Base Armor Class (Angka)
              <input
                value={form.armorClass}
                onChange={e => updateField('armorClass', e.target.value)}
                placeholder={form.armorType === 'Shield' ? '2' : 'Contoh: 14'}
              />
            </label>

            <label>
              Bonus Sihir / Kutukan (AC)
              <select
                value={Number(form.magicBonus) || 0}
                onChange={e => updateField('magicBonus', Number(e.target.value))}
              >
                <option value={-2}>-2 (Cursed)</option>
                <option value={-1}>-1 (Cursed)</option>
                <option value={0}>0 (Normal)</option>
                <option value={1}>+1 Magic Armor/Shield</option>
                <option value={2}>+2 Magic Armor/Shield</option>
                <option value={3}>+3 Magic Armor/Shield</option>
              </select>
            </label>

            <label>
              Stealth Check
              <select
                value={form.stealth || ''}
                onChange={e => updateField('stealth', e.target.value)}
              >
                <option value="">Normal</option>
                <option value="Disadvantage">Disadvantage</option>
              </select>
            </label>

            <label>
              Syarat Minimum Strength
              <input
                value={form.strength || ''}
                onChange={e => updateField('strength', e.target.value)}
                placeholder="Kosongkan atau isi: Str 13 / Str 15"
              />
            </label>
          </div>
        </div>
      )}

      {!isWeapon && !isArmor && (
        <div className="hb-subtype-panel">
          <div className="hb-panel-title">Efek Pasif Item (Opsional)</div>
          <div className="compendium-form-grid">
            <label>
              Bonus AC Pasif saat Dipakai (Equip)
              <input
                value={form.armorClass}
                onChange={e => updateField('armorClass', e.target.value)}
                placeholder="Contoh: +1 (untuk Ring/Cloak of Protection)"
              />
            </label>
          </div>
        </div>
      )}

      <div className="compendium-form-grid">
        <label>
          Berat
          <input
            value={form.weight}
            onChange={e => updateField('weight', e.target.value)}
            placeholder="Contoh: 3 lb."
          />
        </label>

        <label>
          Harga / Nilai
          <input
            value={form.cost}
            onChange={e => updateField('cost', e.target.value)}
            placeholder="Contoh: 150 GP"
          />
        </label>
      </div>

      <label className="compendium-description-field">
        Deskripsi & Efek Khusus
        <textarea
          rows="4"
          value={form.description}
          onChange={e => updateField('description', e.target.value)}
          placeholder="Jelaskan efek pasif, charges, syarat penggunaan, atau lore item..."
        />
      </label>

      <div className="compendium-form-actions">
        <button
          type="button"
          className="compendium-cancel-button"
          onClick={onCancel}
        >
          Batal
        </button>
        <button type="submit" className="campaign-open-button">
          {isEditing ? 'Simpan Perubahan' : 'Simpan Item'}
        </button>
      </div>
    </div>
  )
}

export default HomebrewItemFields
