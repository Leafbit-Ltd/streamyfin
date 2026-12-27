import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { showActionSheetWithOptions } from "@/test-utils/actionSheet";
import { useItemActionSheet } from "./useItemActionSheet";

type SheetCallback = (selectedIndex?: number) => void | Promise<void>;

const mockShowActionSheet = jest.mocked(
  showActionSheetWithOptions as jest.Mock<
    void,
    [{ options: string[] }, SheetCallback]
  >,
);
const mockMarkAsPlayed = jest.fn(async (_played: boolean) => {});
const mockOpenAddToPlaylist = jest.fn((_item: BaseItemDto) => {});

jest.mock("@/hooks/useMarkAsPlayed", () => ({
  useMarkAsPlayed: () => mockMarkAsPlayed,
}));
jest.mock("@/hooks/useFavorite", () => ({
  useFavorite: () => ({ isFavorite: false, toggleFavorite: () => {} }),
}));
jest.mock("@/utils/atoms/addToPlaylist", () => ({
  ...jest.requireActual("@/utils/atoms/addToPlaylist"),
  useOpenAddToPlaylist: () => mockOpenAddToPlaylist,
}));
jest.mock("@/providers/DownloadProvider", () => ({
  useDownload: () => ({ deleteFile: () => {} }),
}));
jest.mock(
  "@/providers/OfflineModeProvider",
  () => jest.requireActual("@/test-utils/stubModules").onlineModule,
);

// Hands the "sheet closed" promise back inside an object: returned bare,
// awaiting the render would also wait for a sheet nobody has answered yet.
const present = async (type: BaseItemKind | undefined) => {
  const item: BaseItemDto = { Id: "item-1", Type: type };
  const { result } = await renderHook(() => useItemActionSheet(item));
  return { closed: result.current() };
};

describe("useItemActionSheet", () => {
  beforeEach(() => {
    mockShowActionSheet.mockReset();
    mockMarkAsPlayed.mockClear();
    mockOpenAddToPlaylist.mockClear();
  });

  // Jellyfin 12 (web #8063) lets a folder be marked played, the way a series
  // already could; before this only Movie, Episode and Series opened the sheet.
  test.each<BaseItemKind>([
    "Movie",
    "Episode",
    "Video",
    "Series",
    "Season",
    "BoxSet",
    "Folder",
  ])("offers the played actions for a %s", async (type) => {
    await present(type);

    expect(mockShowActionSheet).toHaveBeenCalledTimes(1);
    expect(mockShowActionSheet.mock.calls[0][0].options).toEqual(
      expect.arrayContaining([
        "common.mark_as_played",
        "common.mark_as_not_played",
      ]),
    );
  });

  test.each<BaseItemKind | undefined>([
    "Person",
    "CollectionFolder",
    "Playlist",
    undefined,
  ])("presents nothing for a %s and resolves at once", async (type) => {
    const { closed } = await present(type);

    await expect(closed).resolves.toBeUndefined();
    expect(mockShowActionSheet).not.toHaveBeenCalled();
  });

  test("marks a folder played through the shared played mutation", async () => {
    const { closed } = await present("Folder");
    await mockShowActionSheet.mock.calls[0][1](0);
    await closed;

    expect(mockMarkAsPlayed).toHaveBeenCalledWith(true);
  });

  test("marks a season unplayed through the shared played mutation", async () => {
    const { closed } = await present("Season");
    await mockShowActionSheet.mock.calls[0][1](1);
    await closed;

    expect(mockMarkAsPlayed).toHaveBeenCalledWith(false);
  });

  // Films and episodes go into video playlists; the picker opens at the root.
  test.each<BaseItemKind>(["Movie", "Episode", "Series", "Season"])(
    "opens the playlist picker for a %s",
    async (type) => {
      const { closed } = await present(type);
      const { options } = mockShowActionSheet.mock.calls[0][0];
      await mockShowActionSheet.mock.calls[0][1](
        options.indexOf("music.track_options.add_to_playlist"),
      );
      await closed;

      expect(mockOpenAddToPlaylist).toHaveBeenCalledWith(
        expect.objectContaining({ Id: "item-1", Type: type }),
      );
    },
  );

  test("offers no playlist for a box set", async () => {
    await present("BoxSet");

    expect(mockShowActionSheet.mock.calls[0][0].options).not.toContain(
      "music.track_options.add_to_playlist",
    );
  });

  describe("as a playlist entry", () => {
    const presentEntry = async (
      onRemove: (item: BaseItemDto) => void,
      type: BaseItemKind = "Video",
    ) => {
      const item: BaseItemDto = { Id: "item-1", Type: type };
      const { result } = await renderHook(() =>
        useItemActionSheet(item, onRemove),
      );
      return { item, closed: result.current() };
    };

    test("offers Remove from playlist as the destructive row above Cancel", async () => {
      await presentEntry(jest.fn());

      const [config] = mockShowActionSheet.mock.calls[0];
      expect(config.options.slice(-2)).toEqual([
        "music.track_options.remove_from_playlist",
        "common.cancel",
      ]);
      expect(config).toMatchObject({
        destructiveButtonIndex: config.options.length - 2,
        cancelButtonIndex: config.options.length - 1,
      });
    });

    // A video playlist can hold music videos, which the played actions do not
    // list: the entry can still be taken out of the playlist.
    test("offers Remove from playlist for a music video entry", async () => {
      const onRemove = jest.fn();
      const { item, closed } = await presentEntry(onRemove, "MusicVideo");

      expect(mockShowActionSheet).toHaveBeenCalledTimes(1);
      const [config, onSelect] = mockShowActionSheet.mock.calls[0];
      expect(config.options).toContain(
        "music.track_options.remove_from_playlist",
      );
      await onSelect(config.options.length - 2);
      await closed;
      expect(onRemove).toHaveBeenCalledWith(item);
    });

    test("hands the entry to the remove callback", async () => {
      const onRemove = jest.fn();
      const { item, closed } = await presentEntry(onRemove);
      const removeIndex =
        mockShowActionSheet.mock.calls[0][0].options.length - 2;

      await mockShowActionSheet.mock.calls[0][1](removeIndex);
      await closed;

      expect(onRemove).toHaveBeenCalledWith(item);
    });

    test("does not remove on Cancel", async () => {
      const onRemove = jest.fn();
      const { closed } = await presentEntry(onRemove);
      const cancelIndex =
        mockShowActionSheet.mock.calls[0][0].options.length - 1;

      await mockShowActionSheet.mock.calls[0][1](cancelIndex);
      await closed;

      expect(onRemove).not.toHaveBeenCalled();
    });

    test("offers no such row without the callback", async () => {
      await present("Video");

      expect(mockShowActionSheet.mock.calls[0][0].options).not.toContain(
        "music.track_options.remove_from_playlist",
      );
    });
  });

  // iPadOS centres an action sheet that has no view to point at, far from
  // the poster that was pressed.
  describe("anchor", () => {
    const setDevice = (isPad: boolean) => {
      jest.replaceProperty(Platform, "OS", "ios");
      Object.defineProperty(Platform, "isPad", {
        value: isPad,
        configurable: true,
      });
    };
    const isPadDescriptor = Object.getOwnPropertyDescriptor(Platform, "isPad");
    afterEach(() => {
      jest.restoreAllMocks();
      if (isPadDescriptor) {
        Object.defineProperty(Platform, "isPad", isPadDescriptor);
      } else {
        delete (Platform as { isPad?: boolean }).isPad;
      }
    });

    const presentWithAnchor = async () => {
      const item: BaseItemDto = { Id: "item-1", Type: "Movie" };
      const { result } = await renderHook(() => useItemActionSheet(item));
      result.current(42);
      return mockShowActionSheet.mock.calls[0][0] as { anchor?: number };
    };

    test("points the sheet at the pressed view on iPad", async () => {
      setDevice(true);

      expect((await presentWithAnchor()).anchor).toBe(42);
    });

    test("leaves the iPhone sheet as it was", async () => {
      setDevice(false);

      expect((await presentWithAnchor()).anchor).toBeUndefined();
    });
  });
});
