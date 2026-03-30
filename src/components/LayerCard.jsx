import {
  CATEGORIES,
  SOURCE_MODES,
  getCategoryLabel,
} from "../lib/layer-lab.js";

function RangeControl({ label, suffix, min, max, step, value, onChange }) {
  return (
    <label className="control">
      <span className="control-label">
        <span>{label}</span>
        <output>
          {value}
          {suffix}
        </output>
      </span>
      <input
        max={max}
        min={min}
        onChange={onChange}
        step={step}
        type="range"
        value={value}
      />
    </label>
  );
}

export default function LayerCard({
  layer,
  onCategoryChange,
  onFieldChange,
  onRemove,
  onReset,
  onSourceModeChange,
}) {
  return (
    <article className="layer-card">
      <div className="layer-card-top">
        <div className="thumb-wrap">
          <img alt={layer.name} src={layer.previewUrl} />
        </div>

        <div className="layer-meta">
          <h3>{layer.name}</h3>
          <p>{getCategoryLabel(layer.category)} layer</p>
        </div>

        <label className="visibility-toggle">
          <input
            checked={layer.visible}
            onChange={(event) =>
              onFieldChange(layer.id, "visible", event.target.checked)
            }
            type="checkbox"
          />
          <span>Visible</span>
        </label>
      </div>

      <div className="control-grid">
        <label className="control">
          <span className="control-label">
            <span>Category</span>
          </span>
          <select
            onChange={(event) => onCategoryChange(layer.id, event.target.value)}
            value={layer.category}
          >
            {CATEGORIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="control">
          <span className="control-label">
            <span>Source</span>
          </span>
          <select
            onChange={(event) => onSourceModeChange(layer.id, event.target.value)}
            value={layer.sourceMode}
          >
            {SOURCE_MODES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <RangeControl
          label="Scale"
          max={180}
          min={60}
          onChange={(event) =>
            onFieldChange(layer.id, "scale", Number(event.target.value) / 100)
          }
          step={1}
          suffix="%"
          value={Math.round(layer.scale * 100)}
        />

        <RangeControl
          label="Side"
          max={180}
          min={-180}
          onChange={(event) =>
            onFieldChange(layer.id, "offsetX", Number(event.target.value))
          }
          step={1}
          suffix=" px"
          value={Math.round(layer.offsetX)}
        />

        <RangeControl
          label="Lift"
          max={220}
          min={-220}
          onChange={(event) =>
            onFieldChange(layer.id, "offsetY", Number(event.target.value))
          }
          step={1}
          suffix=" px"
          value={Math.round(layer.offsetY)}
        />

        <RangeControl
          label="Rotate"
          max={45}
          min={-45}
          onChange={(event) =>
            onFieldChange(layer.id, "rotation", Number(event.target.value))
          }
          step={1}
          suffix="°"
          value={Math.round(layer.rotation)}
        />

        <RangeControl
          label="Opacity"
          max={100}
          min={10}
          onChange={(event) =>
            onFieldChange(layer.id, "opacity", Number(event.target.value) / 100)
          }
          step={1}
          suffix="%"
          value={Math.round(layer.opacity * 100)}
        />
      </div>

      <div className="layer-actions">
        <button onClick={() => onReset(layer.id)} type="button">
          Reset
        </button>
        <button onClick={() => onRemove(layer.id)} type="button">
          Remove
        </button>
      </div>
    </article>
  );
}
