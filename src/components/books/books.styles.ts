import styled from "styled-components";

export const TitleCell = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 220px;

  strong { display: block; font-weight: 600; }
  small { color: ${({ theme }) => theme.colors.textMuted}; font-size: 12px; }
`;

/** Small cloth-bound spine (two gilt bands) shown beside a title. */
export const BookSpine = styled.span<{ $color: string }>`
  width: 9px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 2px;
  background:
    linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)) 0 6px / 100% 2px no-repeat,
    linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)) 0 24px / 100% 2px no-repeat,
    ${({ $color }) => $color};
`;

export const Actions = styled.div`
  display: flex;
  gap: 2px;
  justify-content: flex-end;
`;
