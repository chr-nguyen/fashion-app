import { startTransition, useEffect, useRef, useState } from "react";
import Dropzone from "./Dropzone.jsx";
import LayerCard from "./LayerCard.jsx";
import {
  autoArrangeLayers,
  createLayerFromFile,
  createModelFromFile,
  drawPreviewScene,
  getCategoryLabel,
  getSourceLabel,
  placeNewLayer,
  refreshLayerCutout,
  resizeDataUrl,
  resetLayerPosition,
  sortLayers,
} from "../lib/layer-lab.js";

export default function LayerLabStudio() {
  const [baseMode, setBaseMode] = useState("mannequin");
  const [baseModel, setBaseModel] = useState(null);
  const [busyMessage, setBusyMessage] = useState("");
  const [garmentDragActive, setGarmentDragActive] = useState(false);
  const [layers, setLayers] = useState([]);
  const [modelDragActive, setModelDragActive] = useState(false);
  const [previewMode, setPreviewMode] = useState("board");
  const [styleNotes, setStyleNotes] = useState("");
  const [tryOnError, setTryOnError] = useState("");
  const [tryOnMeta, setTryOnMeta] = useState(null);
  const [tryOnResults, setTryOnResults] = useState([]);
  const canvasRef = useRef(null);
  const layersRef = useRef(layers);
  const [selectedTryOnIndex, setSelectedTryOnIndex] = useState(0);

  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    drawPreviewScene(canvas, { baseMode, baseModel, layers });
  }, [baseMode, baseModel, layers]);

  const visibleCount = layers.filter((layer) => layer.visible).length;
  const featuredTryOn = tryOnResults[selectedTryOnIndex] ?? null;
  const baseStateLabel =
    baseMode === "model" && baseModel
      ? baseModel.name
      : baseModel
        ? "Model Ready"
        : "Mannequin";

  function clearTryOnResults() {
    setPreviewMode("board");
    setTryOnError("");
    setTryOnMeta(null);
    setTryOnResults([]);
    setSelectedTryOnIndex(0);
  }

  async function handleGarmentFiles(fileList) {
    const files = Array.from(fileList ?? []).filter((file) =>
      file.type.startsWith("image/")
    );

    if (!files.length) {
      return;
    }

    clearTryOnResults();
    setBusyMessage(
      `Processing ${files.length} garment${files.length > 1 ? "s" : ""}`
    );

    try {
      const processed = [];
      for (const file of files) {
        processed.push(await createLayerFromFile(file));
      }

      startTransition(() => {
        setLayers((currentLayers) => {
          const hadLayers = currentLayers.length > 0;
          const nextLayers = [...currentLayers];

          for (const layer of processed) {
            nextLayers.push(hadLayers ? placeNewLayer(nextLayers, layer) : layer);
          }

          return hadLayers ? sortLayers(nextLayers) : autoArrangeLayers(nextLayers);
        });
      });
    } finally {
      setBusyMessage("");
    }
  }

  async function handleModelFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      return;
    }

    clearTryOnResults();
    setBusyMessage("Preparing model");

    try {
      const model = await createModelFromFile(file);
      setBaseModel(model);
      setBaseMode("model");
    } finally {
      setBusyMessage("");
    }
  }

  function handleLayerFieldChange(layerId, field, value) {
    clearTryOnResults();
    setLayers((currentLayers) =>
      currentLayers.map((layer) =>
        layer.id === layerId ? { ...layer, [field]: value } : layer
      )
    );
  }

  function handleCategoryChange(layerId, category) {
    clearTryOnResults();
    setLayers((currentLayers) =>
      sortLayers(
        currentLayers.map((layer) =>
          layer.id === layerId
            ? resetLayerPosition({ ...layer, category })
            : layer
        )
      )
    );
  }

  async function handleSourceModeChange(layerId, sourceMode) {
    const currentLayer = layersRef.current.find((layer) => layer.id === layerId);
    if (!currentLayer) {
      return;
    }

    clearTryOnResults();
    setBusyMessage("Refreshing cutout");

    try {
      const nextLayer = resetLayerPosition({ ...currentLayer, sourceMode });
      const refreshedLayer = await refreshLayerCutout(nextLayer);

      setLayers((currentLayers) =>
        sortLayers(
          currentLayers.map((layer) =>
            layer.id === layerId ? refreshedLayer : layer
          )
        )
      );
    } finally {
      setBusyMessage("");
    }
  }

  async function handleResetLayer(layerId) {
    const currentLayer = layersRef.current.find((layer) => layer.id === layerId);
    if (!currentLayer) {
      return;
    }

    clearTryOnResults();
    setBusyMessage("Refreshing cutout");

    try {
      const resetLayer = resetLayerPosition(currentLayer);
      const refreshedLayer = await refreshLayerCutout(resetLayer);

      setLayers((currentLayers) =>
        currentLayers.map((layer) =>
          layer.id === layerId ? refreshedLayer : layer
        )
      );
    } finally {
      setBusyMessage("");
    }
  }

  function handleRemoveLayer(layerId) {
    clearTryOnResults();
    setLayers((currentLayers) =>
      currentLayers.filter((layer) => layer.id !== layerId)
    );
  }

  function handleAutoArrange() {
    clearTryOnResults();
    setLayers((currentLayers) => autoArrangeLayers(currentLayers));
  }

  function handleClearBoard() {
    clearTryOnResults();
    setLayers([]);
    setBaseModel(null);
    setBaseMode("mannequin");
  }

  async function handleGenerateTryOn() {
    if (!baseModel) {
      setTryOnError("Upload a reference model photo before generating a try-on.");
      return;
    }

    const visibleLayers = sortLayers(layers).filter((layer) => layer.visible);
    if (!visibleLayers.length) {
      setTryOnError("Add at least one visible garment layer before generating.");
      return;
    }

    setTryOnError("");
    setBusyMessage("Generating AI try-on");

    try {
      const baseModelImage = await resizeDataUrl(baseModel.image.src, {
        maxDimension: 1600,
        mimeType: "image/jpeg",
        quality: 0.92,
      });

      const garments = await Promise.all(
        visibleLayers.slice(0, 4).map(async (layer) => ({
          category: layer.category,
          categoryLabel: getCategoryLabel(layer.category),
          dataUrl: await resizeDataUrl(layer.previewUrl, {
            maxDimension: 1200,
            mimeType: "image/png",
          }),
          name: layer.name,
          sourceLabel: getSourceLabel(layer.sourceMode),
          sourceMode: layer.sourceMode,
        }))
      );

      const response = await fetch("/api/try-on", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          baseModelImage: {
            dataUrl: baseModelImage,
            name: baseModel.name,
          },
          garments,
          styleNotes,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Try-on generation failed.");
      }

      setTryOnResults(data.images ?? []);
      setSelectedTryOnIndex(0);
      setPreviewMode("ai");
      setTryOnMeta(data);
    } catch (error) {
      setTryOnError(
        error instanceof Error ? error.message : "Try-on generation failed."
      );
    } finally {
      setBusyMessage("");
    }
  }

  function handleDownload() {
    const stamp = new Date().toISOString().slice(0, 10);

    if (previewMode === "ai" && featuredTryOn?.dataUrl) {
      const link = document.createElement("a");
      link.href = featuredTryOn.dataUrl;
      link.download = `layer-lab-try-on-${stamp}.png`;
      link.click();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `layer-lab-look-${stamp}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <>
      <div aria-hidden="true" className="ambient-noise"></div>

      <main className="app-shell">
        <section className="hero card">
          <div className="hero-copy">
            <p className="eyebrow">Virtual Styling Sandbox</p>
            <h1>Layer Lab</h1>
            <p className="hero-text">
              Drop garment photos or outfit shots, peel them away from the
              background, and stage the combined look on a virtual model.
            </p>
          </div>

          <div className="hero-actions">
            <button className="ghost-button" onClick={handleAutoArrange} type="button">
              Auto Arrange
            </button>
            <button className="ghost-button" onClick={handleClearBoard} type="button">
              Clear Board
            </button>
            <button className="primary-button" onClick={handleDownload} type="button">
              Download Look
            </button>
          </div>
        </section>

        <section className="studio-grid">
          <aside className="panel card panel-intake">
            <div className="panel-head">
              <p className="eyebrow">01</p>
              <h2>Source Rack</h2>
            </div>

            <p className="panel-copy">
              Bring in flat-lay garments, e-commerce cutouts, or photos of
              someone already wearing the clothes.
            </p>

            <Dropzone
              accept="image/*"
              isDragging={garmentDragActive}
              label="Drop clothing images"
              multiple
              onDragChange={setGarmentDragActive}
              onFiles={handleGarmentFiles}
              subcopy="Click to browse or drag several files at once"
            />

            <Dropzone
              accept="image/*"
              isDragging={modelDragActive}
              label="Add a reference model"
              onDragChange={setModelDragActive}
              onFiles={handleModelFile}
              subdued
              subcopy="Optional: use your own model photo instead of the mannequin"
            />

            {baseModel ? (
              <button
                className="text-button"
                onClick={() => {
                  setBaseModel(null);
                  setBaseMode("mannequin");
                }}
                type="button"
              >
                Remove uploaded model
              </button>
            ) : null}

            <div className="panel-section">
              <div className="split-heading">
                <h3>Pipeline</h3>
                <span className="badge">
                  {busyMessage || "Heuristic Cutout"}
                </span>
              </div>

              <ul className="notes-list">
                <li>Best with clean backgrounds and strong clothing contrast.</li>
                <li>
                  <span className="inline-pill">On-person</span> mode keeps the
                  center body area and soft-removes likely skin tones.
                </li>
                <li>
                  Swap the local cutout step for a real segmentation or try-on
                  API when you move past the prototype stage.
                </li>
              </ul>
            </div>

            <div className="panel-section">
              <div className="split-heading">
                <h3>AI Direction</h3>
                <span className="badge subtle-badge">Optional</span>
              </div>

              <label className="note-input">
                <span className="control-label">Styling notes for Gemini</span>
                <textarea
                  onChange={(event) => {
                    clearTryOnResults();
                    setStyleNotes(event.target.value);
                  }}
                  placeholder="Example: clean studio lighting, realistic denim texture, fitted silhouette, premium editorial finish."
                  rows="4"
                  value={styleNotes}
                ></textarea>
              </label>
            </div>

            <div className="panel-section metrics">
              <div className="metric">
                <span className="metric-label">Garments</span>
                <strong>{layers.length}</strong>
              </div>
              <div className="metric">
                <span className="metric-label">Visible layers</span>
                <strong>{visibleCount}</strong>
              </div>
              <div className="metric">
                <span className="metric-label">Base</span>
                <strong>{baseStateLabel}</strong>
              </div>
            </div>
          </aside>

          <section className="panel card panel-layers">
            <div className="panel-head">
              <p className="eyebrow">02</p>
              <h2>Layer Board</h2>
            </div>

            <p className="panel-copy">
              Categories set the default body zone. Then you can finesse
              position, rotation, scale, and stacking until the look reads
              correctly.
            </p>

            <div className="layer-toolbar">
              <button
                className="primary-button"
                disabled={!baseModel || !visibleCount || Boolean(busyMessage)}
                onClick={handleGenerateTryOn}
                type="button"
              >
                {busyMessage === "Generating AI try-on"
                  ? "Generating..."
                  : "Generate AI Try-On"}
              </button>
              <button
                className={`chip ${baseMode === "mannequin" ? "active" : ""}`}
                onClick={() => setBaseMode("mannequin")}
                type="button"
              >
                Use Mannequin
              </button>
              <button
                className={`chip ${baseMode === "model" ? "active" : ""}`}
                disabled={!baseModel}
                onClick={() => {
                  if (baseModel) {
                    setBaseMode("model");
                  }
                }}
                type="button"
              >
                Use Uploaded Model
              </button>
            </div>

            <div className="layer-list">
              {layers.length ? (
                layers.map((layer) => (
                  <LayerCard
                    key={layer.id}
                    layer={layer}
                    onCategoryChange={handleCategoryChange}
                    onFieldChange={handleLayerFieldChange}
                    onRemove={handleRemoveLayer}
                    onReset={handleResetLayer}
                    onSourceModeChange={handleSourceModeChange}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <p>Nothing on the rack yet.</p>
                  <span>
                    Drop a few tops, bottoms, dresses, or outfit shots to start
                    building a virtual look.
                  </span>
                </div>
              )}
            </div>
          </section>

          <section className="panel card panel-preview">
            <div className="panel-head">
              <p className="eyebrow">03</p>
              <h2>Fitting Room</h2>
            </div>

            <p className="panel-copy">
              Use the board preview to stage the outfit, then generate an
              AI-rendered try-on from your uploaded model photo.
            </p>

            <div className="preview-toolbar">
              <button
                className={`chip ${previewMode === "board" ? "active" : ""}`}
                onClick={() => setPreviewMode("board")}
                type="button"
              >
                Board Preview
              </button>
              <button
                className={`chip ${previewMode === "ai" ? "active" : ""}`}
                disabled={!featuredTryOn}
                onClick={() => {
                  if (featuredTryOn) {
                    setPreviewMode("ai");
                  }
                }}
                type="button"
              >
                AI Try-On
              </button>
            </div>

            {!baseModel ? (
              <p className="preview-note">
                Upload a real model image to enable Gemini try-on rendering.
              </p>
            ) : null}
            {tryOnError ? <p className="preview-error">{tryOnError}</p> : null}
            {tryOnMeta?.truncatedGarments ? (
              <p className="preview-note">
                Gemini is using the first 4 visible garments for this render.
              </p>
            ) : null}

            <div className="preview-frame">
              <canvas
                aria-label="Virtual styling preview"
                className={previewMode === "board" ? "" : "hidden"}
                height="960"
                ref={canvasRef}
                width="768"
              ></canvas>
              {featuredTryOn ? (
                <img
                  alt="Generated AI try-on"
                  className={`generated-preview ${previewMode === "ai" ? "" : "hidden"}`}
                  src={featuredTryOn.dataUrl}
                />
              ) : null}
              <div
                className={`preview-overlay ${
                  previewMode === "board" && visibleCount ? "hidden" : previewMode === "ai" && featuredTryOn ? "hidden" : ""
                }`}
              >
                <p>Drop garments to start styling.</p>
              </div>
            </div>

            {tryOnResults.length ? (
              <div className="results-strip">
                {tryOnResults.map((result, index) => (
                  <button
                    className={`result-card ${
                      index === selectedTryOnIndex ? "active" : ""
                    }`}
                    key={`${result.dataUrl.slice(0, 48)}-${index}`}
                    onClick={() => {
                      setSelectedTryOnIndex(index);
                      setPreviewMode("ai");
                    }}
                    type="button"
                  >
                    <img alt={`Try-on result ${index + 1}`} src={result.dataUrl} />
                    <span>Result {index + 1}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {tryOnMeta?.promptSummary ? (
              <p className="preview-note">
                AI prompt basis: {tryOnMeta.promptSummary}
              </p>
            ) : null}

            <div className="legend">
              <div className="legend-item">
                <span className="legend-swatch top"></span>
                <span>Upper body</span>
              </div>
              <div className="legend-item">
                <span className="legend-swatch middle"></span>
                <span>Core layer</span>
              </div>
              <div className="legend-item">
                <span className="legend-swatch lower"></span>
                <span>Lower body</span>
              </div>
            </div>
          </section>
        </section>
      </main>
    </>
  );
}
