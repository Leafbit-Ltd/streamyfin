import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { atom, useSetAtom } from "jotai";
import { useCallback } from "react";

// What a video playlist takes. The server expands a series or a season into
// its episodes as it adds them, so the containers go in by their own id.
const VIDEO_PLAYLIST_ITEM_TYPES: ReadonlySet<BaseItemKind> = new Set([
  "Movie",
  "Episode",
  "Video",
  "MusicVideo",
  "Series",
  "Season",
]);

export const canAddToVideoPlaylist = (item: BaseItemDto): boolean =>
  !!item.Id && !!item.Type && VIDEO_PLAYLIST_ITEM_TYPES.has(item.Type);

// The item being added. One pair of sheets is mounted at the root
// (AddToPlaylistSheets), so a poster's long-press menu can open them without
// mounting its own.
export const addToPlaylistItemAtom = atom<BaseItemDto | null>(null);

/** Opens the video playlist picker for an item. */
export const useOpenAddToPlaylist = () => {
  const setItem = useSetAtom(addToPlaylistItemAtom);
  return useCallback((item: BaseItemDto) => setItem(item), [setItem]);
};
