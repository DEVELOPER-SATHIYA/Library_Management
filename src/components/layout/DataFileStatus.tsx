import { useState } from "react";
import { useLibrary } from "../../context/LibraryContext";
import { useToast } from "../../context/ToastContext";
import { Button, IconButton } from "../../styles/ui";
import { Icon } from "../common/Icon";
import { FileChip } from "./layout.styles";

/**
 * Header control for the Excel data file: connect a file, see whether the latest
 * change has been saved into it, and retry a failed save.
 */
export const DataFileStatus = () => {
  const { status, source, save, fileSupported, openFile, retrySave } = useLibrary();
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    try {
      await openFile();
    } catch (e) {
      notify("error", "Couldn't open the file", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  if (status !== "ready") return null;

  if (source.kind === "sample")
    return fileSupported ? (
      <Button
        type="button"
        $variant="secondary"
        $size="sm"
        disabled={busy}
        onClick={open}
        title="Changes are only kept until you refresh. Open your LibraryData.xlsx to save every change into it."
      >
        <Icon name="file" />
        Open Excel file
      </Button>
    ) : (
      <FileChip $tone="warning" title="Saving into an Excel file needs Google Chrome or Microsoft Edge.">
        <Icon name="alert" size={15} />
        <span>Not saved — use Chrome or Edge</span>
      </FileChip>
    );

  const label =
    save.state === "saving"
      ? "Saving…"
      : save.state === "pending"
        ? "Unsaved changes"
        : save.state === "error"
          ? "Not saved"
          : "Saved";
  const tone = save.state === "error" ? "danger" : save.state === "saved" ? "success" : "neutral";

  return (
    <>
      <FileChip
        $tone={tone}
        role="status"
        title={save.state === "error" ? save.error : `Changes are saved into ${source.name}`}
      >
        <Icon name={save.state === "error" ? "alert" : save.state === "saved" ? "check" : "file"} size={15} />
        <span>
          <strong>{source.name}</strong>
          <small>{label}</small>
        </span>
      </FileChip>
      {save.state === "error" ? (
        <Button type="button" $size="sm" onClick={() => void retrySave()}>
          Retry
        </Button>
      ) : (
        <IconButton type="button" title="Open a different Excel file" aria-label="Open a different Excel file" onClick={open} disabled={busy}>
          <Icon name="file" />
        </IconButton>
      )}
    </>
  );
};
