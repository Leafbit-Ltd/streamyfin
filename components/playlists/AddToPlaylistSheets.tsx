import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtom } from "jotai";
import { useCallback, useState } from "react";
import { CreatePlaylistModal } from "@/components/music/CreatePlaylistModal";
import { PlaylistPickerSheet } from "@/components/music/PlaylistPickerSheet";
import { addToPlaylistItemAtom } from "@/utils/atoms/addToPlaylist";

/**
 * The playlist picker and the "new playlist" sheet for films and episodes.
 * Rendered once, in the root layout, next to the global modal.
 */
export const AddToPlaylistSheets = () => {
  const [item, setItem] = useAtom(addToPlaylistItemAtom);
  const [createItem, setCreateItem] = useState<BaseItemDto | null>(null);

  const setPickerOpen = useCallback(
    (open: boolean) => {
      if (!open) setItem(null);
    },
    [setItem],
  );
  const setCreateOpen = useCallback((open: boolean) => {
    if (!open) setCreateItem(null);
  }, []);

  // The picker closes itself before calling this, which clears the atom, so
  // the item is captured first.
  const handleCreateNew = useCallback(() => {
    setCreateItem(item);
  }, [item]);

  return (
    <>
      <PlaylistPickerSheet
        open={!!item}
        setOpen={setPickerOpen}
        trackToAdd={item}
        onCreateNew={handleCreateNew}
        mediaType='Video'
      />
      <CreatePlaylistModal
        open={!!createItem}
        setOpen={setCreateOpen}
        initialTrackId={createItem?.Id ?? undefined}
        mediaType='Video'
      />
    </>
  );
};
