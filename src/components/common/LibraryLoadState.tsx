import { useState } from "react";
import { useLibrary } from "../../context/LibraryContext";
import { useToast } from "../../context/ToastContext";
import { Button } from "../../styles/ui";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";

/** Loading / reconnect / error placeholder shown until the library data is ready. Renders nothing once ready. */
export const LibraryLoadState = () => {
  const { status, error, pendingFile, reload, reconnectFile, openFile, switchToSample, fileSupported } = useLibrary();
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  const run = (action: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      notify("error", "Couldn't open the file", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  if (status === "loading") return <EmptyState icon="clock" title="Loading books…" message="Fetching the book list." />;

  if (status === "reconnect")
    return (
      <EmptyState
        icon="file"
        title={`Reconnect to ${pendingFile}`}
        message={`Your library data is saved in ${pendingFile}. After a refresh the browser needs your OK to open it again.`}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <Button type="button" disabled={busy} onClick={run(reconnectFile)}>
              <Icon name="file" />
              Reconnect
            </Button>
            <Button type="button" $variant="ghost" disabled={busy} onClick={switchToSample}>
              Use sample data instead
            </Button>
          </div>
        }
      />
    );

  if (status === "error")
    return (
      <EmptyState
        icon="alert"
        title="Couldn't load the book list"
        message={error}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <Button type="button" $variant="secondary" disabled={busy} onClick={reload}>
              Try again
            </Button>
            {fileSupported && (
              <Button type="button" $variant="secondary" disabled={busy} onClick={run(openFile)}>
                Open another file
              </Button>
            )}
            <Button type="button" $variant="ghost" disabled={busy} onClick={switchToSample}>
              Use sample data
            </Button>
          </div>
        }
      />
    );
  return null;
};
