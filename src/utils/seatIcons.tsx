import type { ReactNode } from 'react';

import {
  SeatBaseballIcon,
  SeatDiamondIcon,
  SeatEyeIcon,
  SeatMegaphoneIcon,
  SeatTentIcon,
  SeatUtensilsIcon,
  SeatZapIcon,
} from '../components/icons/SeatCategoryIcons';
import type { SeatCategory } from './stadiumData';

export const SEAT_ICONS: Record<SeatCategory, ReactNode> = {
    CHEERING: <SeatMegaphoneIcon className="w-5 h-5 text-orange-500" />,
    TABLE: <SeatUtensilsIcon className="w-5 h-5 text-primary dark:text-primary-light" />,
    PREMIUM: <SeatDiamondIcon className="w-5 h-5 text-blue-500" />,
    EXCITING: <SeatZapIcon className="w-5 h-5 text-yellow-500" />,
    COMFORT: <SeatEyeIcon className="w-5 h-5 text-green-600" />,
    SPECIAL: <SeatTentIcon className="w-5 h-5 text-muted-foreground" />,
    OUTFIELD: <SeatBaseballIcon className="h-5 w-5 text-muted-foreground" />
};
