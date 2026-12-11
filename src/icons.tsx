// Material Symbols (Apache-2.0) embebidos como SVG: sin fuente de íconos ni peticiones externas.
import add from "@material-symbols/svg-400/outlined/add.svg?raw";
import arrowBack from "@material-symbols/svg-400/outlined/arrow_back.svg?raw";
import backspace from "@material-symbols/svg-400/outlined/backspace.svg?raw";
import bookmarks from "@material-symbols/svg-400/outlined/bookmarks.svg?raw";
import cancel from "@material-symbols/svg-400/outlined/cancel.svg?raw";
import check from "@material-symbols/svg-400/outlined/check.svg?raw";
import checkCircle from "@material-symbols/svg-400/outlined/check_circle.svg?raw";
import checkCircleFill from "@material-symbols/svg-400/outlined/check_circle-fill.svg?raw";
import chevronRight from "@material-symbols/svg-400/outlined/chevron_right.svg?raw";
import close from "@material-symbols/svg-400/outlined/close.svg?raw";
import darkMode from "@material-symbols/svg-400/outlined/dark_mode.svg?raw";
import del from "@material-symbols/svg-400/outlined/delete.svg?raw";
import dialpad from "@material-symbols/svg-400/outlined/dialpad.svg?raw";
import directionsBus from "@material-symbols/svg-400/outlined/directions_bus.svg?raw";
import dragIndicator from "@material-symbols/svg-400/outlined/drag_indicator.svg?raw";
import edit from "@material-symbols/svg-400/outlined/edit.svg?raw";
import gesture from "@material-symbols/svg-400/outlined/gesture.svg?raw";
import lock from "@material-symbols/svg-400/outlined/lock.svg?raw";
import logout from "@material-symbols/svg-400/outlined/logout.svg?raw";
import menu from "@material-symbols/svg-400/outlined/menu.svg?raw";
import receiptLong from "@material-symbols/svg-400/outlined/receipt_long.svg?raw";
import share from "@material-symbols/svg-400/outlined/share.svg?raw";
import download from "@material-symbols/svg-400/outlined/download.svg?raw";
import qrCodeScanner from "@material-symbols/svg-400/outlined/qr_code_scanner.svg?raw";
import schedule from "@material-symbols/svg-400/outlined/schedule.svg?raw";
import settings from "@material-symbols/svg-400/outlined/settings.svg?raw";
import starFill from "@material-symbols/svg-400/outlined/star-fill.svg?raw";
import wifiOff from "@material-symbols/svg-400/outlined/wifi_off.svg?raw";

function d(svg: string) {
  return [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]!);
}

const ICONOS = {
  add, arrowBack, backspace, bookmarks, cancel, check, checkCircle, checkCircleFill, chevronRight, close,
  darkMode, del, dialpad, directionsBus, dragIndicator, edit, gesture, lock, logout, menu, qrCodeScanner,
  schedule, settings, starFill, wifiOff, receiptLong, share, download,
};

export type IconName = keyof typeof ICONOS;

const PATHS = Object.fromEntries(Object.entries(ICONOS).map(([k, v]) => [k, d(v)])) as Record<IconName, string[]>;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`icono ${className ?? ""}`}
      width={size}
      height={size}
      viewBox="0 -960 960 960"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((p, i) => (
        <path key={i} d={p} />
      ))}
    </svg>
  );
}
