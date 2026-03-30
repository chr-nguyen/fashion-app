export default function Dropzone({
  label,
  subcopy,
  accept,
  multiple = false,
  subdued = false,
  isDragging = false,
  onFiles,
  onDragChange,
}) {
  const classes = [
    "dropzone",
    subdued ? "subdued" : "",
    isDragging ? "is-dragging" : "",
  ]
    .filter(Boolean)
    .join(" ");

  function handleChange(event) {
    if (multiple) {
      onFiles(event.target.files);
    } else {
      onFiles(event.target.files?.[0] ?? null);
    }

    event.target.value = "";
  }

  function handleDragState(event, active) {
    event.preventDefault();
    event.stopPropagation();
    onDragChange(active);
  }

  function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    onDragChange(false);

    const files = event.dataTransfer?.files;
    if (!files?.length) {
      return;
    }

    if (multiple) {
      onFiles(files);
    } else {
      onFiles(files[0]);
    }
  }

  return (
    <label
      className={classes}
      onDragEnter={(event) => handleDragState(event, true)}
      onDragOver={(event) => handleDragState(event, true)}
      onDragLeave={(event) => handleDragState(event, false)}
      onDrop={handleDrop}
    >
      <input
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        type="file"
      />
      <span className="dropzone-label">{label}</span>
      <span className="dropzone-subcopy">{subcopy}</span>
    </label>
  );
}
