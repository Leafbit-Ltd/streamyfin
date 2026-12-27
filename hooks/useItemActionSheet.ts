import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useActionSheet } from "@/hooks/useActionSheet";
import { useFavorite } from "@/hooks/useFavorite";
import { useMarkAsPlayed } from "@/hooks/useMarkAsPlayed";
import { useDownload } from "@/providers/DownloadProvider";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import {
  canAddToVideoPlaylist,
  useOpenAddToPlaylist,
} from "@/utils/atoms/addToPlaylist";

// What the sheet opens for. The containers (Series, Season, BoxSet, Folder) go
// through the same played call as a single video: the server walks down from
// the id it is given and marks every child.
const ACTION_SHEET_ITEM_TYPES: ReadonlySet<BaseItemKind> = new Set([
  "Movie",
  "Episode",
  "Video",
  "Series",
  "Season",
  "BoxSet",
  "Folder",
]);

/**
 * The long-press action sheet for a media item: played state, favorite, adding
 * a film or episode to a playlist, and — offline — deleting the download.
 *
 * Returns a function that presents the sheet and resolves once it closes, so a
 * caller that mounts it on demand knows when to unmount again. Unsupported item
 * types present nothing and resolve immediately.
 *
 * `anchor` is the native tag of the pressed view. iPadOS shows an action sheet
 * as a popover, and without a view to point at it centres it on the screen,
 * far from the poster that was pressed. The iPhone sheet always rises from the
 * bottom, so it is only passed on iPad.
 */
export function useItemActionSheet(
  item: BaseItemDto,
  // Set where the item is an entry of a playlist the user can edit: adds the
  // destructive "Remove from playlist" row.
  onRemoveFromPlaylist?: (item: BaseItemDto) => void,
) {
  const { t } = useTranslation();
  const { showActionSheetWithOptions } = useActionSheet();
  const markAsPlayedStatus = useMarkAsPlayed([item]);
  const { isFavorite, toggleFavorite } = useFavorite(item);
  const isOffline = useOfflineMode();
  const { deleteFile } = useDownload();
  const openAddToPlaylist = useOpenAddToPlaylist();
  // Playlists live on the server, and the picker is a bottom sheet TV has not.
  const canAddToPlaylist =
    !isOffline && !Platform.isTV && canAddToVideoPlaylist(item);

  return useCallback(
    (anchor?: number): Promise<void> => {
      // A playlist entry can always be removed, whatever its type: a video
      // playlist holds music videos, which the played actions do not list.
      if (
        !onRemoveFromPlaylist &&
        (!item.Type || !ACTION_SHEET_ITEM_TYPES.has(item.Type))
      ) {
        return Promise.resolve();
      }

      const options: string[] = [
        t("common.mark_as_played"),
        t("common.mark_as_not_played"),
        isFavorite
          ? t("music.track_options.remove_from_favorites")
          : t("music.track_options.add_to_favorites"),
        ...(canAddToPlaylist ? [t("music.track_options.add_to_playlist")] : []),
        ...(isOffline ? [t("home.downloads.delete_download")] : []),
        ...(onRemoveFromPlaylist
          ? [t("music.track_options.remove_from_playlist")]
          : []),
        t("common.cancel"),
      ];
      const cancelButtonIndex = options.length - 1;
      // The destructive rows sit last, just above Cancel.
      const destructiveCount =
        (isOffline ? 1 : 0) + (onRemoveFromPlaylist ? 1 : 0);
      const firstDestructive = cancelButtonIndex - destructiveCount;
      // A lone row keeps the plain number the sheet has always been given.
      const destructiveButtonIndex =
        destructiveCount === 0
          ? undefined
          : destructiveCount === 1
            ? firstDestructive
            : [firstDestructive, firstDestructive + 1];
      const removeIndex = onRemoveFromPlaylist ? cancelButtonIndex - 1 : -1;

      return new Promise<void>((resolve) => {
        showActionSheetWithOptions(
          {
            options,
            cancelButtonIndex,
            destructiveButtonIndex,
            anchor:
              Platform.OS === "ios" && Platform.isPad ? anchor : undefined,
          },
          async (selectedIndex) => {
            if (selectedIndex === 0) {
              await markAsPlayedStatus(true);
            } else if (selectedIndex === 1) {
              await markAsPlayedStatus(false);
            } else if (selectedIndex === 2) {
              toggleFavorite();
            } else if (canAddToPlaylist && selectedIndex === 3) {
              openAddToPlaylist(item);
            } else if (isOffline && selectedIndex === 3 && item.Id) {
              deleteFile(item.Id);
            } else if (
              selectedIndex !== undefined &&
              selectedIndex === removeIndex
            ) {
              onRemoveFromPlaylist?.(item);
            }
            resolve();
          },
        );
      });
    },
    [
      showActionSheetWithOptions,
      isFavorite,
      markAsPlayedStatus,
      toggleFavorite,
      isOffline,
      deleteFile,
      canAddToPlaylist,
      openAddToPlaylist,
      onRemoveFromPlaylist,
      item,
      t,
    ],
  );
}
