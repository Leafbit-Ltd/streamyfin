import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { RoundButton } from "@/components/RoundButton";
import { useOpenAddToPlaylist } from "@/utils/atoms/addToPlaylist";

interface Props extends ViewProps {
  item: BaseItemDto;
}

/** The header button that adds a film, episode or series to a playlist. */
export const AddToPlaylistButton: FC<Props> = ({ item, ...props }) => {
  const { t } = useTranslation();
  const openAddToPlaylist = useOpenAddToPlaylist();

  return (
    <View {...props}>
      <RoundButton
        size='large'
        onPress={() => openAddToPlaylist(item)}
        accessibilityLabel={t("music.track_options.add_to_playlist")}
      >
        <HeaderIcon name='playlistAdd' />
      </RoundButton>
    </View>
  );
};
