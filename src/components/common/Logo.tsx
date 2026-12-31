import { useState } from "react";
import styled from "styled-components";
import { LOGO_URL } from "../../config";
import { AppIcon } from "./AppIcon";

/** White tile, so the crest's dark lines stay visible on the teal header and menu. */
const Tile = styled.div<{ $height: number }>`
  height: ${({ $height }) => $height}px;
  width: ${({ $height }) => Math.round($height * 0.8)}px;
  padding: ${({ $height }) => Math.round($height * 0.05)}px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: ${({ theme }) => theme.radius.sm};
  background: #fff;
  color: ${({ theme }) => theme.colors.sidebar};

  img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
`;

/** College crest; falls back to the book icon if the image can't be loaded. */
export const Logo = ({ height }: { height: number }) => {
  const [failed, setFailed] = useState(false);
  return (
    <Tile $height={height}>
      {failed ? (
        <AppIcon size={Math.round(height * 0.5)} />
      ) : (
        <img src={LOGO_URL} alt="College logo" onError={() => setFailed(true)} />
      )}
    </Tile>
  );
};
