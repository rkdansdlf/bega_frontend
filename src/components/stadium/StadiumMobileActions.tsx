import { useCallback, useEffect, useState } from 'react';

import { useMediaQuery } from '../../hooks/useMediaQuery';
import type { Stadium } from '../../types/stadium';
import { getStadiumDisplayName } from '../../utils/stadiumDisplay';
import MobilePageActions, { mobilePageActionClass, mobilePageActionLabelClass } from '../layout/MobilePageActions';
import { MateTicketIcon } from '../icons/MateFlowIcons';
import { MapPinIcon } from '../icons/StadiumGuideIcons';
import PlainDialog from '../ui/plain-dialog';

type StadiumMobileActionsProps = {
  stadiums: Stadium[];
  selectedStadiumId?: string;
  disabled: boolean;
  onChangeStadium: (stadiumId: string) => void;
  onShowSeats: () => void;
};

export default function StadiumMobileActions({
  stadiums,
  selectedStadiumId,
  disabled,
  onChangeStadium,
  onShowSeats,
}: StadiumMobileActionsProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const closePicker = useCallback(() => setIsPickerOpen(false), []);

  useEffect(() => {
    if (isDesktop) closePicker();
  }, [closePicker, isDesktop]);

  return (
    <>
      <MobilePageActions label="구장가이드 하단 메뉴" testId="stadium-mobile-bottom-nav">
        <button
          type="button"
          className={mobilePageActionClass}
          onClick={(event) => {
            event.currentTarget.focus();
            setIsPickerOpen(true);
          }}
          disabled={disabled}
          aria-label="구장 변경"
          aria-haspopup="dialog"
          aria-expanded={isPickerOpen && !isDesktop}
        >
          <MapPinIcon aria-hidden="true" className="h-5 w-5" />
          <span className={mobilePageActionLabelClass}>구장 변경</span>
        </button>
        <button
          type="button"
          className={mobilePageActionClass}
          onClick={onShowSeats}
          aria-label="좌석 안내"
        >
          <MateTicketIcon aria-hidden="true" className="h-5 w-5" />
          <span className={mobilePageActionLabelClass}>좌석 안내</span>
        </button>
      </MobilePageActions>
      <PlainDialog
        open={isPickerOpen && !isDesktop}
        onClose={closePicker}
        placement="bottom"
        title="구장 선택"
        bodyClassName="flex flex-col gap-1"
      >
        {stadiums.map((stadium) => (
          <button
            key={stadium.stadiumId}
            type="button"
            aria-pressed={stadium.stadiumId === selectedStadiumId}
            className="min-h-11 rounded-xl px-3 py-2 text-left font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-pressed:bg-primary/10"
            onClick={() => {
              closePicker();
              if (stadium.stadiumId !== selectedStadiumId) onChangeStadium(stadium.stadiumId);
            }}
          >
            {getStadiumDisplayName(stadium)}
          </button>
        ))}
      </PlainDialog>
    </>
  );
}
