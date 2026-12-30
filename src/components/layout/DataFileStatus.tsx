import { useCallback, useState } from "react";
import { useLibrary } from "../../context/LibraryContext";
import { Button } from "../../styles/ui";
import { Icon } from "../common/Icon";
import { FileChip, HeaderIconButton } from "./layout.styles";
import { UploadExcelDialog } from "./UploadExcelDialog";

/** Header control for the Google Sheet: is everything saved, get the latest data, upload an Excel file. */
export const DataFileStatus = () => {
  const { status, save, refreshing, reload } = useLibrary();
  const [uploading, setUploading] = useState(false);
  const closeUpload = useCallback(() => setUploading(false), []);

  if (status !== "ready") return null;

  const failed = save.state === "error";
  const label = failed ? "Last change not saved" : save.state === "saving" ? "Saving…" : refreshing ? "Updating…" : "Saved";

  return (
    <>
      <FileChip
        $tone={failed ? "danger" : save.state === "saving" || refreshing ? "neutral" : "success"}
        role="status"
        title={failed ? save.error : "Every change is saved in the library's Google Sheet"}
      >
        <Icon name={failed ? "alert" : save.state === "saving" || refreshing ? "clock" : "check"} size={15} />
        <span>
          <strong>Google Sheet</strong>
          <small>{label}</small>
        </span>
      </FileChip>
      <HeaderIconButton
        type="button"
        title="Get the latest data"
        aria-label="Get the latest data"
        disabled={refreshing || save.state === "saving"}
        onClick={reload}
      >
        <Icon name="refresh" />
      </HeaderIconButton>
      <UploadButton onClick={() => setUploading(true)} />
      {uploading && <UploadExcelDialog onClose={closeUpload} />}
    </>
  );
};

const UploadButton = ({ onClick }: { onClick: () => void }) => (
  <Button type="button" $variant="secondary" $size="sm" onClick={onClick} aria-label="Upload Excel file">
    <Icon name="upload" />
    <span>Upload Excel</span>
  </Button>
);
