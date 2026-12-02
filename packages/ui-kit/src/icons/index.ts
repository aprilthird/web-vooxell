// SVG icons turned into React components with SVGR (vite-plugin-svgr) at build time.
// Decorative by default (aria-hidden); they inherit text color/size (currentColor, 1em).
import type { FunctionComponent, SVGProps } from 'react';
import AlertSvg from './svg/alert.svg?react';
import ArrowLeftSvg from './svg/arrow-left.svg?react';
import CheckCircleSvg from './svg/check-circle.svg?react';
import ClockSvg from './svg/clock.svg?react';
import EditSvg from './svg/edit.svg?react';
import FilterSvg from './svg/filter.svg?react';
import PlusSvg from './svg/plus.svg?react';
import RefreshSvg from './svg/refresh.svg?react';
import XCircleSvg from './svg/x-circle.svg?react';

export type IconComponent = FunctionComponent<SVGProps<SVGSVGElement> & { title?: string }>;

export const IconAlert: IconComponent = AlertSvg;
export const IconArrowLeft: IconComponent = ArrowLeftSvg;
export const IconCheckCircle: IconComponent = CheckCircleSvg;
export const IconClock: IconComponent = ClockSvg;
export const IconEdit: IconComponent = EditSvg;
export const IconFilter: IconComponent = FilterSvg;
export const IconPlus: IconComponent = PlusSvg;
export const IconRefresh: IconComponent = RefreshSvg;
export const IconXCircle: IconComponent = XCircleSvg;
