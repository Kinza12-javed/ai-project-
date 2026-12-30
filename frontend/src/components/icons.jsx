// Small line icons drawn in code. They are decorative: the button around them carries the label.
function Icon({ children, size = 20, filled = false }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"
      fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const PlusIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;
export const MinusIcon = () => <Icon><path d="M5 12h14" /></Icon>;
export const CloseIcon = () => <Icon><path d="m6 6 12 12M18 6 6 18" /></Icon>;
export const SendIcon = () => <Icon><path d="M12 20V5M6 11l6-6 6 6" /></Icon>;
export const BackIcon = () => <Icon><path d="m14 6-6 6 6 6" /></Icon>;
export const NextIcon = () => <Icon><path d="m10 6 6 6-6 6" /></Icon>;
export const PauseIcon = () => <Icon><path d="M9 6v12M15 6v12" /></Icon>;
export const PlayIcon = () => <Icon filled><path d="M8 6v12l10-6z" /></Icon>;
export const StopIcon = () => <Icon filled><rect x="7" y="7" width="10" height="10" rx="1.5" /></Icon>;
export const ReplayIcon = () => <Icon><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.7M4.5 4v4.7h4.7" /></Icon>;
export const CaptionsIcon = () => <Icon><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10.5 10.4a2.2 2.2 0 1 0 0 3.2M17 10.4a2.2 2.2 0 1 0 0 3.2" /></Icon>;
export const SoundOffIcon = () => <Icon><path d="M5 10v4h3l4 4V6l-4 4zM16 10l5 5M21 10l-5 5" /></Icon>;
export const SpeakerIcon = () => <Icon><path d="M5 10v4h3l4 4V6l-4 4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></Icon>;
export const MicIcon = () => <Icon><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></Icon>;
export const FileIcon = () => <Icon size={18}><path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" /></Icon>;
export const BinIcon = () => <Icon size={18}><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></Icon>;
export const CheckIcon = () => <Icon size={18}><path d="m5 13 4 4L19 7" /></Icon>;
